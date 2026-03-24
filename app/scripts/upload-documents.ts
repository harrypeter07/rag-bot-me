/**
 * Document Uploader Script for PDF/DOCX files
 * Handles extraction and uploads embeddings to Qdrant using Google Gemini
 */

import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import fs from "fs";
import path from "path";
import { QdrantClient } from "@qdrant/js-client-rest";
import {
	extractTextFromPDF,
	extractTextFromDOCX,
	chunkText,
	cleanText,
} from "@/app/lib/document-processor";
import { getEmbedding } from "@/app/lib/gemini";

const COLLECTION_NAME = "company_documents";
const DOCUMENTS_DIR = "./documents";
const MAX_DOCS = 20;
const EMBEDDING_BATCH_SIZE = 5;
const EMBEDDING_DELAY = 100;

function getCollectionVectorSize(config: unknown): number | null {
	if (
		config &&
		typeof config === "object" &&
		"config" in config &&
		config.config &&
		typeof config.config === "object" &&
		"params" in config.config &&
		config.config.params &&
		typeof config.config.params === "object" &&
		"vectors" in config.config.params &&
		config.config.params.vectors &&
		typeof config.config.params.vectors === "object" &&
		"size" in config.config.params.vectors &&
		typeof config.config.params.vectors.size === "number"
	) {
		return config.config.params.vectors.size;
	}

	return null;
}

const qdrant = new QdrantClient({
	url: process.env.QDRANT_URL || "http://localhost:6333",
	apiKey: process.env.QDRANT_API_KEY,
	checkCompatibility: false,
});

interface DocumentChunk {
	text: string;
	source: string;
	chunkIndex: number;
}

async function validateEnvironment() {
	if (!process.env.GEMINI_API_KEY) {
		throw new Error("GEMINI_API_KEY environment variable is not set");
	}
	if (!process.env.QDRANT_URL) {
		throw new Error("QDRANT_URL environment variable is not set");
	}
	console.log("✓ Environment variables validated");
}

async function validateCollection() {
	try {
		const collection = await qdrant.getCollection(COLLECTION_NAME);
		console.log(`✓ Collection "${COLLECTION_NAME}" exists`);
		console.log(`  Vectors: ${collection.points_count || 0}`);
		return collection;
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		if (errorMsg.includes("404")) {
			console.error(`✗ Collection "${COLLECTION_NAME}" not found`);
			console.log("Create it with: npx tsx app/scripts/setup-qdrant.ts");
			return null;
		}

		throw new Error(
			`Failed to connect to Qdrant while validating collection: ${errorMsg}`,
		);
	}
}

async function loadDocuments(): Promise<DocumentChunk[]> {
	if (!fs.existsSync(DOCUMENTS_DIR)) {
		console.log(`⚠ Directory "${DOCUMENTS_DIR}" not found`);
		return [];
	}

	const files = fs.readdirSync(DOCUMENTS_DIR);
	const supportedFiles = files
		.filter((f) => f.toLowerCase().endsWith(".pdf") || f.toLowerCase().endsWith(".docx"))
		.slice(0, MAX_DOCS);

	if (supportedFiles.length === 0) {
		console.log(`⚠ No PDF/DOCX files found`);
		return [];
	}

	console.log(`\nFound ${supportedFiles.length} document(s):`);

	let allChunks: DocumentChunk[] = [];

	for (const file of supportedFiles) {
		const filePath = path.join(DOCUMENTS_DIR, file);
		try {
			console.log(`  Processing: ${file}...`);
			const fileBuffer = fs.readFileSync(filePath);
			const isPdf = file.toLowerCase().endsWith(".pdf");
			const text = isPdf
				? await extractTextFromPDF(fileBuffer)
				: await extractTextFromDOCX(fileBuffer);
			const cleaned = cleanText(text);
			const chunks = chunkText(cleaned, 500, 100);
			console.log(`    ✓ ${chunks.length} chunk(s)`);

			const chunksWithSource = chunks.map((text, index) => ({
				text,
				source: file,
				chunkIndex: index,
			}));

			allChunks = [...allChunks, ...chunksWithSource];
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error);
			console.error(`  ✗ Failed to process ${file}: ${errorMsg}`);
		}
	}

	console.log(`\n✓ Total chunks: ${allChunks.length}`);
	return allChunks;
}

async function createEmbeddings(
	chunks: DocumentChunk[],
): Promise<Array<{ chunk: DocumentChunk; embedding: number[] }>> {
	const result = [];
	console.log(`\n🔄 Generating embeddings (${chunks.length} chunks)...`);

	for (let i = 0; i < chunks.length; i += EMBEDDING_BATCH_SIZE) {
		const batch = chunks.slice(
			i,
			Math.min(i + EMBEDDING_BATCH_SIZE, chunks.length),
		);

		try {
			for (const chunk of batch) {
				const embedding = await getEmbedding(chunk.text);
				result.push({ chunk, embedding });
			}

			const progress = Math.min(i + EMBEDDING_BATCH_SIZE, chunks.length);
			console.log(`  ${progress}/${chunks.length} ✓`);

			if (i + EMBEDDING_BATCH_SIZE < chunks.length) {
				await new Promise((resolve) => setTimeout(resolve, EMBEDDING_DELAY));
			}
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error);
			console.error(`  Batch failed: ${errorMsg}`);
			throw error;
		}
	}

	console.log(`✓ Embeddings created`);
	return result;
}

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
			file_name: item.chunk.source,
			uploaded_at: new Date().toISOString(),
			chunk_index: item.chunk.chunkIndex,
		},
	}));

	const batchSize = 100;
	for (let i = 0; i < points.length; i += batchSize) {
		const batch = points.slice(i, Math.min(i + batchSize, points.length));

		try {
			await qdrant.upsert(COLLECTION_NAME, { points: batch });
			const progress = Math.min(i + batchSize, points.length);
			console.log(`  ${progress}/${points.length} vectors uploaded ✓`);
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error);
			console.error(`  Batch upload failed: ${errorMsg}`);
			throw error;
		}
	}

	console.log(`✓ All vectors uploaded`);
}

async function main() {
	console.log(`
╔════════════════════════════════════════╗
║  RAG Document Uploader (PDF)           ║
╚════════════════════════════════════════╝
`);

	try {
		await validateEnvironment();
		const collection = await validateCollection();

		if (!collection) {
			console.log("\n⚠ Please create the collection first:");
			console.log("   npx tsx app/scripts/setup-qdrant.ts");
			process.exit(1);
		}

		const chunks = await loadDocuments();

		if (chunks.length === 0) {
			console.log("\n⚠ No documents to upload");
			process.exit(1);
		}

		const embeddings = await createEmbeddings(chunks);
		const expectedVectorSize = embeddings[0]?.embedding.length;
		const collectionVectorSize = getCollectionVectorSize(collection);
		if (
			typeof expectedVectorSize === "number" &&
			typeof collectionVectorSize === "number" &&
			expectedVectorSize !== collectionVectorSize
		) {
			throw new Error(
				`Embedding dimension mismatch (collection=${collectionVectorSize}, generated=${expectedVectorSize}). Recreate the collection with: npx tsx app/scripts/setup-qdrant.ts`,
			);
		}
		await uploadToQdrant(embeddings);

		console.log(`
╔════════════════════════════════════════╗
║  ✓ Upload Complete!                    ║
╚════════════════════════════════════════╝

PDFs Processed: ${embeddings.length} chunks indexed.
Visit: http://localhost:3000/dashboard to start chatting!
`);
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error(`\n✗ Error: ${errorMsg}`);
		process.exit(1);
	}
}

if (require.main === module) {
	main();
}

export { loadDocuments, createEmbeddings, uploadToQdrant };
