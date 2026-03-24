/**
 * Setup Qdrant Collection
 * Creates the company_documents collection with 768-dimensional vectors
 */

import { QdrantClient } from "@qdrant/js-client-rest";
import dotenv from "dotenv";
import { getEmbedding } from "@/app/lib/gemini";

// Load environment variables
dotenv.config({ path: ".env.local" });

const qdrant = new QdrantClient({
	url: process.env.QDRANT_URL || "http://localhost:6333",
	apiKey: process.env.QDRANT_API_KEY,
	checkCompatibility: false,
});

const COLLECTION_NAME = "company_documents";

function getCollectionVectorSize(config: unknown): number | null {
	if (
		config &&
		typeof config === "object" &&
		"params" in config &&
		config.params &&
		typeof config.params === "object" &&
		"vectors" in config.params &&
		config.params.vectors &&
		typeof config.params.vectors === "object" &&
		"size" in config.params.vectors &&
		typeof config.params.vectors.size === "number"
	) {
		return config.params.vectors.size;
	}

	return null;
}

async function setupCollection() {
	console.log(`\n🔧 Setting up Qdrant collection...`);
	const probeEmbedding = await getEmbedding("Qdrant collection setup probe");
	const vectorSize = probeEmbedding.length;
	console.log(`Detected embedding size: ${vectorSize}`);

	try {
		const collections = await qdrant.getCollections();
		const exists = collections.collections.some(
			(c) => c.name === COLLECTION_NAME
		);

		if (exists) {
			console.log(`⚠ Collection already exists`);
			const collection = await qdrant.getCollection(COLLECTION_NAME);
			const currentVectorSize = getCollectionVectorSize(collection);

			if (currentVectorSize === vectorSize) {
				console.log(
					`✓ Collection already has correct vector size (${vectorSize})`,
				);
				return;
			}

			console.log(
				`♻ Recreating collection: current vector size=${currentVectorSize ?? "unknown"}, expected=${vectorSize}`,
			);
			await qdrant.deleteCollection(COLLECTION_NAME);
			await qdrant.createCollection(COLLECTION_NAME, {
				vectors: {
					size: vectorSize,
					distance: "Cosine",
				},
			});
			console.log(`✓ Collection recreated successfully`);
		} else {
			console.log(`Creating collection "${COLLECTION_NAME}"...`);

			await qdrant.createCollection(COLLECTION_NAME, {
				vectors: {
					size: vectorSize,
					distance: "Cosine",
				},
			});

			console.log(`✓ Collection created successfully`);
		}
	} catch (error) {
		const errorMsg =
			error instanceof Error ? error.message : String(error);
		const detailedMessage =
			errorMsg.includes("ENOTFOUND") || errorMsg.includes("fetch failed")
				? `${errorMsg}. Check QDRANT_URL DNS/cluster host and internet connectivity.`
				: errorMsg;
		console.error(`✗ Setup failed: ${detailedMessage}`);
		throw new Error(detailedMessage);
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
