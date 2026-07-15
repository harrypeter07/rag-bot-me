export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
import {
	AUTH_TOKEN_NAME,
	AUTH_TOKEN_VALUE,
	USER_PROFILE_COOKIE,
} from "@/app/lib/auth-constants";
import type {
	DocumentsResponse,
	DocumentsResponseError,
	DocumentsResponseSuccess,
	DocumentSummary,
} from "@/app/types/chat";

const COLLECTION_NAME = "company_documents";

type QdrantPayload = {
	file_name?: string;
	source?: string;
	uploaded_at?: string;
};

type QdrantOffset = string | number | Record<string, unknown> | null | undefined;

function getRoleFromRequest(request: NextRequest): "admin" | "user" | null {
	const token = request.cookies.get(AUTH_TOKEN_NAME)?.value;
	if (token !== AUTH_TOKEN_VALUE) return null;

	const raw = request.cookies.get(USER_PROFILE_COOKIE)?.value;
	if (!raw) return null;

	try {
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
		message.includes("econnreset") ||
		message.includes("etimedout") ||
		message.includes("enotfound") ||
		message.includes("econnrefused") ||
		message.includes("eai_again") ||
		message.includes("ehostunreachable") ||
		causeCode === "enotfound" ||
		causeCode === "econnreset"
	);
}

async function withQdrantRetry<T>(operation: () => Promise<T>): Promise<T> {
	// initial try + exactly 1 retry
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

function getQdrantClient(): QdrantClient {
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

function deriveUploadedAt(payload: QdrantPayload, id: unknown): string | undefined {
	if (payload.uploaded_at) return payload.uploaded_at;
	if (typeof id === "number" && id > 1700000000000) {
		return new Date(id).toISOString();
	}
	return undefined;
}

export async function GET(request: NextRequest): Promise<NextResponse<DocumentsResponse>> {
	try {
		const role = getRoleFromRequest(request);
		if (role !== "admin") {
			return NextResponse.json<DocumentsResponseError>(
				{ success: false, error: "Forbidden" },
				{ status: 403 },
			);
		}

		const qdrant = getQdrantClient();
		const docs = new Map<string, { chunkCount: number; uploadedAt?: string }>();
		let offset: QdrantOffset = undefined;
		let totalChunks = 0;

		// Scroll all points and aggregate by file name.
		for (;;) {
			const result = (await withQdrantRetry(() =>
				qdrant.scroll(COLLECTION_NAME, {
					limit: 256,
					offset,
					with_payload: true,
					with_vector: false,
				}),
			)) as {
				points: Array<{ id: unknown; payload?: QdrantPayload }>;
				next_page_offset?: QdrantOffset;
			};

			const points = Array.isArray(result.points) ? result.points : [];
			if (points.length === 0) break;

			for (const point of points) {
				totalChunks += 1;
				const payload = point.payload || {};
				const fileName = payload.file_name || payload.source || "Unknown document";
				const uploadedAt = deriveUploadedAt(payload, point.id);

				const prev = docs.get(fileName);
				if (!prev) {
					docs.set(fileName, { chunkCount: 1, uploadedAt });
					continue;
				}

				prev.chunkCount += 1;
				if (
					uploadedAt &&
					(!prev.uploadedAt ||
						new Date(uploadedAt).getTime() > new Date(prev.uploadedAt).getTime())
				) {
					prev.uploadedAt = uploadedAt;
				}
			}

			offset = result.next_page_offset;
			if (!offset) break;
		}

		const documents: DocumentSummary[] = Array.from(docs.entries())
			.map(([fileName, value]) => ({
				fileName,
				chunkCount: value.chunkCount,
				uploadedAt: value.uploadedAt,
			}))
			.sort((a, b) => {
				const aTime = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
				const bTime = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
				return bTime - aTime || a.fileName.localeCompare(b.fileName);
			});

		return NextResponse.json<DocumentsResponseSuccess>(
			{
				success: true,
				documents,
				totalDocuments: documents.length,
				totalChunks,
			},
			{ status: 200 },
		);
	} catch (error) {
		// Avoid leaking infrastructure/network details to the client.
		return NextResponse.json<DocumentsResponseError>(
			{
				success: false,
				error: "An error occurred while fetching documents. Please retry.",
			},
			{ status: 500 },
		);
	}
}
