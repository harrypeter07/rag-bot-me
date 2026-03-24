/**
 * Document Uploader Script
 * 
 * This script helps populate the Qdrant collection with document embeddings.
 * 
 * Usage:
 *   npx ts-node app/scripts/upload-documents.ts
 * 
 * Make sure to:
 * 1. Set OPENAI_API_KEY and QDRANT_URL in .env.local
 * 2. Create the collection first (see RAG_SETUP.md)
 * 3. Prepare your documents in a directory (e.g., documents/)
 */

import fs from "fs";
import path from "path";
import { OpenAI } from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";

const COLLECTION_NAME = "company_documents";
const CHUNK_SIZE = 500; // Characters per chunk
const CHUNK_OVERLAP = 100; // Overlap between chunks
const DOCUMENTS_DIR = "./documents"; // Directory containing text files

// Initialize clients
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL || "http://localhost:6333",
  apiKey: process.env.QDRANT_API_KEY,
});

interface DocumentChunk {
  text: string;
  source: string;
  chunkIndex: number;
}

/**
 * Validate environment variables
 */
async function validateEnvironment() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY environment variable is not set");
  }

  if (!process.env.QDRANT_URL) {
    throw new Error("QDRANT_URL environment variable is not set");
  }

  console.log("✓ Environment variables validated");
}

/**
 * Validate Qdrant collection exists
 */
async function validateCollection() {
  try {
    const collection = await qdrant.getCollection(COLLECTION_NAME);
    console.log(`✓ Collection "${COLLECTION_NAME}" exists`);
    console.log(`  Vectors: ${collection.points_count || 0}`);
    return true;
  } catch {
    console.error(`✗ Collection "${COLLECTION_NAME}" not found`);
    console.log("\nCreate it with:");
    console.log(
      `curl -X PUT ${process.env.QDRANT_URL}/collections/${COLLECTION_NAME} \\`
    );
    console.log(`  -H "Content-Type: application/json" \\`);
    console.log(`  -d '{
      "vectors": {
        "size": 1536,
        "distance": "Cosine"
      }
    }'`);
    return false;
  }
}

/**
 * Split text into overlapping chunks
 */
function chunkText(text: string): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    const chunkText = text.substring(start, end).trim();

    if (chunkText.length > 100) {
      // Only include chunks with meaningful content
      chunks.push({
        text: chunkText,
        source: "user-document",
        chunkIndex: index,
      });
      index++;
    }

    start += CHUNK_SIZE - CHUNK_OVERLAP;
  }

  return chunks;
}

/**
 * Load documents from directory
 */
function loadDocuments(): DocumentChunk[] {
  if (!fs.existsSync(DOCUMENTS_DIR)) {
    console.log(`\n⚠ Directory "${DOCUMENTS_DIR}" not found`);
    console.log(`
Example Usage:

1. Create documents directory:
   mkdir documents

2. Add text files:
   documents/policy.txt
   documents/handbook.md

3. Run this script:
   npm run upload-docs

Sample document content:
---
Our company remote work policy allows employees to work from home 
2 days per week. All meetings should be scheduled between 10 AM and 4 PM.
---
`);
    return [];
  }

  const files = fs.readdirSync(DOCUMENTS_DIR);
  const textFiles = files.filter(
    (f) =>
      f.endsWith(".txt") ||
      f.endsWith(".md") ||
      f.endsWith(".json") ||
      f.endsWith(".csv")
  );

  if (textFiles.length === 0) {
    console.log(`⚠ No documents found in "${DOCUMENTS_DIR}"`);
    return [];
  }

  console.log(`\n📄 Found ${textFiles.length} file(s):`);

  let allChunks: DocumentChunk[] = [];

  for (const file of textFiles) {
    const filePath = path.join(DOCUMENTS_DIR, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const chunks = chunkText(content);

    console.log(`  - ${file}: ${chunks.length} chunk(s)`);
    allChunks = [...allChunks, ...chunks];
  }

  console.log(`\n✓ Total chunks: ${allChunks.length}`);
  return allChunks;
}

/**
 * Create embeddings for chunks
 */
async function createEmbeddings(
  chunks: DocumentChunk[]
): Promise<Array<{ chunk: DocumentChunk; embedding: number[] }>> {
  const result = [];
  const batchSize = 10; // Process in batches

  console.log(`\n🔄 Generating embeddings (${chunks.length} chunks)...`);

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, Math.min(i + batchSize, chunks.length));
    const texts = batch.map((c) => c.text);

    try {
      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: texts,
      });

      for (let j = 0; j < batch.length; j++) {
        result.push({
          chunk: batch[j],
          embedding: response.data[j].embedding,
        });
      }

      const progress = Math.min(i + batchSize, chunks.length);
      console.log(`  ${progress}/${chunks.length} ✓`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`  Batch ${i / batchSize + 1} failed: ${errorMsg}`);
      throw error;
    }
  }

  console.log(`✓ Embeddings created`);
  return result;
}

/**
 * Upload embeddings to Qdrant
 */
async function uploadToQdrant(
  data: Array<{ chunk: DocumentChunk; embedding: number[] }>
) {
  console.log(`\n📤 Uploading to Qdrant...`);

  const points = data.map((item, index) => ({
    id: index,
    vector: item.embedding,
    payload: {
      text: item.chunk.text,
      source: item.chunk.source,
      chunk_index: item.chunk.chunkIndex,
    },
  }));

  // Upload in batches
  const batchSize = 100;

  for (let i = 0; i < points.length; i += batchSize) {
    const batch = points.slice(i, Math.min(i + batchSize, points.length));

    try {
      await qdrant.upsert(COLLECTION_NAME, {
        points: batch,
      });

      const progress = Math.min(i + batchSize, points.length);
      console.log(`  ${progress}/${points.length} vectors uploaded ✓`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`  Batch upload failed: ${errorMsg}`);
      throw error;
    }
  }

  console.log(`✓ All vectors uploaded to Qdrant`);
}

/**
 * Main script
 */
async function main() {
  console.log(`
╔════════════════════════════════════════╗
║  RAG Document Uploader                 ║
╚════════════════════════════════════════╝
`);

  try {
    await validateEnvironment();
    const collectionExists = await validateCollection();

    if (!collectionExists) {
      process.exit(1);
    }

    const chunks = loadDocuments();

    if (chunks.length === 0) {
      console.log("\n⚠ No documents to upload");
      process.exit(1);
    }

    const embeddings = await createEmbeddings(chunks);
    await uploadToQdrant(embeddings);

    console.log(`
╔════════════════════════════════════════╗
║  ✓ Upload Complete!                    ║
╚════════════════════════════════════════╝

Your RAG bot now has ${embeddings.length} chunks indexed.
Visit: http://localhost:3000/dashboard to start chatting!
`);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`\n✗ Error: ${errorMsg}`);
    process.exit(1);
  }
}

// Run if this is the main script
if (require.main === module) {
  main();
}

export { chunkText, loadDocuments, createEmbeddings, uploadToQdrant };
