/**
 * Document Upload and Processing API
 * Handles PDF/DOCX upload, text extraction, chunking, embedding generation, and storage in Qdrant
 */

export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
import { processDOCX, processPDF } from "@/app/lib/document-processor";
import { getEmbeddingsBatch } from "@/app/lib/gemini";
import {
	AUTH_TOKEN_NAME,
	AUTH_TOKEN_VALUE,
	USER_PROFILE_COOKIE,
} from "@/app/lib/auth-constants";
import type {
	UploadResponse,
	UploadResponseSuccess,
	UploadResponseError,
} from "@/app/types/chat";

const COLLECTION_NAME = "company_documents";
const BATCH_SIZE = 8; // Faster for small/medium documents
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

function getRoleFromRequest(request: NextRequest): "admin" | "user" | null {
	const token = request.cookies.get(AUTH_TOKEN_NAME)?.value;
	if (token !== AUTH_TOKEN_VALUE) return null;
	const raw = request.cookies.get(USER_PROFILE_COOKIE)?.value;
	if (!raw) return null;
	try {
		// Next.js may return the cookie value URI-encoded
		const decoded = raw.includes("%") ? decodeURIComponent(raw) : raw;
		const parsed = JSON.parse(decoded) as Partial<{ role: "admin" | "user" }>;
		if (parsed.role === "admin" || parsed.role === "user") return parsed.role;
		return null;
	} catch {
		return null;
	}
}

function getErrorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	return String(error);
}

function isTransientQdrantError(error: unknown): boolean {
	const message = getErrorMessage(error).toLowerCase();
	const causeCode =
		typeof error === "object" &&
		error !== null &&
		"cause" in error &&
		error.cause &&
		typeof error.cause === "object" &&
		"code" in error.cause &&
		typeof error.cause.code === "string"
			? error.cause.code.toLowerCase()
			: "";

	return (
		message.includes("fetch failed") ||
		message.includes("network error") ||
		message.includes("socket") ||
		message.includes("timeout") ||
		message.includes("enotfound") ||
		message.includes("econnreset") ||
		message.includes("econnrefused") ||
		message.includes("etimedout") ||
		message.includes("eai_again") ||
		message.includes("ehostunreachable") ||
		causeCode === "enotfound" ||
		causeCode === "econnreset"
	);
}

async function withQdrantRetry<T>(operation: () => Promise<T>): Promise<T> {
	// initial try + exactly 1 retry for transient network failures
	const maxAttempts = 2;
	let lastError: unknown;
	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			return await operation();
		} catch (error) {
			lastError = error;
			if (attempt === maxAttempts || !isTransientQdrantError(error)) {
				throw error;
			}
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}
	throw lastError;
}

// Initialize Qdrant client
function initializeQdrant(): QdrantClient {
	const url = process.env.QDRANT_URL;
	if (!url) {
		throw new Error("QDRANT_URL environment variable is not set");
	}
	return new QdrantClient({
		url,
		apiKey: process.env.QDRANT_API_KEY,
		checkCompatibility: false,
	});
}

/**
 * Ensure collection exists with correct configuration
 */
async function ensureCollection(
	client: QdrantClient,
	vectorSize: number,
): Promise<void> {
	try {
		const collection = await withQdrantRetry(() =>
			client.getCollection(COLLECTION_NAME),
		);
		const existingVectorSize = (
			collection as {
				config?: { params?: { vectors?: { size?: number } } };
			}
		).config?.params?.vectors?.size;
		if (
			typeof existingVectorSize === "number" &&
			existingVectorSize !== vectorSize
		) {
			throw new Error(
				`Collection vector size mismatch. Existing=${existingVectorSize}, required=${vectorSize}. Recreate collection with setup script.`,
			);
		}
		console.log(`✓ Collection "${COLLECTION_NAME}" exists`);
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : String(error);
		if (!errorMessage.includes("404")) {
			throw error;
		}

		console.log(`Creating collection "${COLLECTION_NAME}"...`);
		try {
			await withQdrantRetry(() =>
				client.createCollection(COLLECTION_NAME, {
				vectors: {
					size: vectorSize,
					distance: "Cosine",
				},
				}),
			);
			console.log(`✓ Collection "${COLLECTION_NAME}" created`);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			throw new Error(`Failed to create collection: ${errorMessage}`);
		}
	}
}

export async function POST(
	request: NextRequest,
): Promise<NextResponse<UploadResponse>> {
	try {
		const role = getRoleFromRequest(request);
		if (role !== "admin") {
			return NextResponse.json<UploadResponseError>(
				{ success: false, error: "Forbidden" },
				{ status: 403 },
			);
		}

		// Validate environment variables
		if (!process.env.GEMINI_API_KEY) {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "GEMINI_API_KEY environment variable is not set",
				},
				{ status: 500 },
			);
		}

		if (!process.env.QDRANT_URL) {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "QDRANT_URL environment variable is not set",
				},
				{ status: 500 },
			);
		}

		// Parse form data
		let formData: FormData;
		try {
			formData = await request.formData();
		} catch {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "Failed to parse form data",
				},
				{ status: 400 },
			);
		}

		// Extract file
		const file = formData.get("file");
		if (!file || !(file instanceof File)) {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "No file provided or invalid file type",
				},
				{ status: 400 },
			);
		}

		const fileName = file.name;
		const fileExt = fileName.split(".").pop()?.toLowerCase();
		const isPdf = file.type.includes("pdf") || fileExt === "pdf";
		const isDocx =
			file.type.includes(
				"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			) || fileExt === "docx";
		if (!isPdf && !isDocx) {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "Only PDF and DOCX files are supported",
				},
				{ status: 400 },
			);
		}

		if (file.size > MAX_FILE_SIZE_BYTES) {
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "File is too large. Maximum size is 50MB.",
				},
				{ status: 400 },
			);
		}

		const fileBuffer = Buffer.from(await file.arrayBuffer());

		// Step 1: Extract text and chunk
		let chunks: string[];
		try {
			chunks = isPdf ? await processPDF(fileBuffer) : await processDOCX(fileBuffer);

			if (chunks.length === 0) {
				return NextResponse.json<UploadResponseError>(
					{
						success: false,
						error: `No text content found in ${isPdf ? "PDF" : "DOCX"}`,
					},
					{ status: 400 },
				);
			}

			console.log(
				`✓ Extracted ${chunks.length} chunks from ${isPdf ? "PDF" : "DOCX"}`,
			);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: `Failed to process document: ${errorMessage}`,
				},
				{ status: 400 },
			);
		}

		// Step 2: Generate embeddings in batches
		let embeddings: number[][];
		try {
			console.log(`Generating ${chunks.length} embeddings...`);
			embeddings = await getEmbeddingsBatch(chunks, BATCH_SIZE);

			if (embeddings.length !== chunks.length) {
				throw new Error("Embedding count mismatch with chunk count");
			}

			console.log(`✓ Generated ${embeddings.length} embeddings`);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			console.error("Embedding generation error:", errorMessage);
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "An error occurred while generating embeddings. Please retry.",
				},
				{ status: 500 },
			);
		}

		// Step 3: Initialize Qdrant and ensure collection exists
		const qdrant = initializeQdrant();

		try {
			const vectorSize = embeddings[0]?.length;
			if (!vectorSize) {
				throw new Error("Unable to detect embedding vector size");
			}
			await ensureCollection(qdrant, vectorSize);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			console.error("Qdrant initialization error:", errorMessage);
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "An error occurred while indexing your document. Please retry.",
				},
				{ status: 500 },
			);
		}

		// Step 4: Upload vectors to Qdrant
		try {
			const points = chunks.map((chunk, index) => ({
				id: Date.now() + index,
				vector: embeddings[index],
				payload: {
					text: chunk,
					file_name: fileName,
					uploaded_at: new Date().toISOString(),
				},
			}));

			// Upload in batches
			const uploadBatchSize = 100;
			for (let i = 0; i < points.length; i += uploadBatchSize) {
				const batch = points.slice(
					i,
					Math.min(i + uploadBatchSize, points.length),
				);

				await withQdrantRetry(() =>
					qdrant.upsert(COLLECTION_NAME, {
						points: batch,
					}),
				);

				console.log(
					`✓ Uploaded ${Math.min(i + uploadBatchSize, points.length)}/${points.length} vectors`,
				);
			}

			console.log(`✓ All vectors uploaded to Qdrant`);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			console.error("Qdrant upload error:", errorMessage);
			return NextResponse.json<UploadResponseError>(
				{
					success: false,
					error: "An error occurred while indexing your document. Please retry.",
				},
				{ status: 500 },
			);
		}

		// Success response
		return NextResponse.json<UploadResponseSuccess>(
			{
				success: true,
				message: `Successfully processed and uploaded ${chunks.length} chunks from ${fileName}`,
				chunksProcessed: chunks.length,
				fileName,
			},
			{ status: 200 },
		);
	} catch (error) {
		// Avoid leaking infrastructure/network details to the client.
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		console.error("Unexpected error in /api/upload:", errorMessage);
		return NextResponse.json<UploadResponseError>(
			{
				success: false,
				error: "An error occurred while uploading. Please retry.",
			},
			{ status: 500 },
		);
	}
}

/**
 * GET endpoint for checking upload endpoint status
 */
export async function GET(): Promise<NextResponse> {
	return NextResponse.json(
		{
			message: "Document Upload API is running",
			supported_formats: [
				"application/pdf",
				"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			],
			max_file_size: "50MB",
		},
		{ status: 200 },
	);
}
