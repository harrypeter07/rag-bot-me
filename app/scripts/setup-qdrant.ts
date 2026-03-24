/**
 * Setup Qdrant Collection
 * Creates the company_documents collection with 768-dimensional vectors
 */

import { QdrantClient } from "@qdrant/js-client-rest";
import dotenv from "dotenv";

// Load environment variables
dotenv.config({ path: ".env.local" });

const qdrant = new QdrantClient({
	url: process.env.QDRANT_URL || "http://localhost:6333",
	apiKey: process.env.QDRANT_API_KEY,
});

const COLLECTION_NAME = "company_documents";

async function setupCollection() {
	console.log(`\n🔧 Setting up Qdrant collection...`);

	try {
		// Try to get the collection first
		const collection = await qdrant.getCollection(COLLECTION_NAME);
		console.log(`✓ Collection "${COLLECTION_NAME}" already exists`);
		console.log(`  Vectors: ${collection.points_count || 0}`);
		return;
	} catch {
		// Collection doesn't exist, create it
		console.log(`Creating collection "${COLLECTION_NAME}"...`);

		try {
			await qdrant.createCollection(COLLECTION_NAME, {
				vectors: {
					size: 768,
					distance: "Cosine",
				},
			});

			console.log(`✓ Collection "${COLLECTION_NAME}" created successfully!`);
			console.log(`  Vector size: 768 (Gemini embedding-001)`);
			console.log(`  Distance metric: Cosine`);
		} catch (createError) {
			const errorMsg =
				createError instanceof Error
					? createError.message
					: String(createError);
			console.error(`✗ Failed to create collection: ${errorMsg}`);

			// More detailed error handling
			if (errorMsg.includes("already exists")) {
				console.log(`✓ Collection already exists`);
			} else {
				throw createError;
			}
		}
	}
}

async function main() {
	console.log(`
╔════════════════════════════════════════╗
║  Qdrant Collection Setup               ║
╚════════════════════════════════════════╝
`);

	try {
		await setupCollection();

		console.log(`
╔════════════════════════════════════════╗
║  ✓ Setup Complete!                     ║
╚════════════════════════════════════════╝

Ready to upload documents. Run:
  npx tsx app/scripts/upload-documents.ts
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
