/**
 * Document Uploader Script
 *
 * This script helps populate the Qdrant collection with document embeddings using Google Gemini.
 *
 * Usage:
 *   npx tsx app/scripts/upload-documents.ts
 *
 * Make sure to:
 * 1. Set GEMINI_API_KEY and QDRANT_URL in .env.local
 * 2. Create the collection first (see GEMINI_QUICKSTART.md)
 * 3. Prepare your documents in a directory (e.g., documents/)
 */

// Load environment variables from .env.local
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import fs from "fs";
import path from "path";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { QdrantClient } from "@qdrant/js-client-rest";
import { extractTextFromPDF, chunkText, cleanText } from "@/app/lib/document-processor";

const COLLECTION_NAME = "company_documents";
const CHUNK_SIZE = 500; // Characters per chunk
const CHUNK_OVERLAP = 100; // Overlap between chunks
const DOCUMENTS_DIR = "./documents"; // Directory containing PDF files
const MAX_PDFS = 5; // Limit to 5 PDFs
const EMBEDDING_BATCH_SIZE = 5; // Gemini batch size
const EMBEDDING_DELAY = 100; // Delay between batches (ms)

// Initialize clients
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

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
	if (!process.env.GEMINI_API_KEY) {
		throw new Error("GEMINI_API_KEY environment variable is not set");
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
			`curl -X PUT ${process.env.QDRANT_URL}/collections/${COLLECTION_NAME} \\`,
		);
		console.log(`  -H "Content-Type: application/json" \\`);
		console.log(`  -d '{
      "vectors": {
        "size": 768,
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
 * Load PDFs from directory and extract text
 */
async function loadDocuments(): Promise<DocumentChunk[]> {
	if (!fs.existsSync(DOCUMENTS_DIR)) {
		console.log(`\n⚠ Directory "${DOCUMENTS_DIR}" not found`);
		console.log(`
Create documents directory:
   mkdir documents

Add PDF files:
   documents/document1.pdf
   documents/document2.pdf
`);
		return [];
	}

	const files = fs.readdirSync(DOCUMENTS_DIR);
	const pdfFiles = files.filter((f) => f.endsWith(".pdf")).slice(0, MAX_PDFS);

	if (pdfFiles.length === 0) {
		console.log(`⚠ No PDF files found in "${DOCUMENTS_DIR}"`);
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

/**pdfFiles.length} PDF file(s):`);

	let allChunks: DocumentChunk[] = [];

	for (const file of pdfFiles) {
		const filePath = path.join(DOCUMENTS_DIR, file);
		try {
			console.log(`  Processing: ${file}...`);
			const pdfBuffer = fs.readFileSync(filePath);

			// Extract text from PDF
			const text = await extractTextFromPDF(pdfBuffer);
			const cleaned = cleanText(text);

			// Split into chunks
			const chunks = chunkText(cleaned, CHUNK_SIZE, CHUNK_OVERLAP);

			console.log(`    ✓ ${chunks.length} chunk(s) extracted`);

			// Add file source to chunks
			const chunksWithSource = chunks.map((text, index) => ({
				text,
				source: file,
				chunkIndex: index,
			}));

			allChunks = [...allChunks, ...chunksWithSource];
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error);
			console.error(`  ✗ Failed to process ${file}: ${errorMsg}`);
		}{ model: "embedding-001" });

	for (let i = 0; i < chunks.length; i += EMBEDDING_BATCH_SIZE) {
		const batch = chunks.slice(
			i,
			Math.min(i + EMBEDDING_BATCH_SIZE, chunks.length),
		);
		const texts = batch.map((c) => c.text);

		try {
			for (const text of texts) {
				const response = await model.embedContent(text);
				result.push({
					chunk: batch[texts.indexOf(text)],
					embedding: response.embedding.values,
				});
			}

			const progress = Math.min(i + EMBEDDING_BATCH_SIZE, chunks.length);
			console.log(`  ${progress}/${chunks.length} ✓`);

			// Rate limiting delay between batches
			if (i + EMBEDDING_BATCH_SIZE < chunks.length) {
				await new Promise((resolve) => setTimeout(resolve, EMBEDDING_DELAY));
			}
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error);
			console.error(
				`  Batch ${Math.floor(i / EMBEDDING_BATCH_SIZE) + 1} failed: ${errorMsg}`,
			);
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
	data: Array<{ chunk: DocumentChunk; embedding: number[] }>,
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
			});(PDF)           ║
╚════════════════════════════════════════╝
`);

	try {
		await validateEnvironment();
		const collectionExists = await validateCollection();

		if (!collectionExists) {
			console.log("\n⚠ Please create the collection first:");
			console.log("   npx tsx app/scripts/setup-qdrant.ts");
			process.exit(1);
		}

		const chunks = await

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
