export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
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

export async function GET(): Promise<NextResponse<DocumentsResponse>> {
	try {
		const qdrant = getQdrantClient();
		const docs = new Map<string, { chunkCount: number; uploadedAt?: string }>();
		let offset: QdrantOffset = undefined;
		let totalChunks = 0;

		// Scroll all points and aggregate by file name.
		for (;;) {
			const result = (await qdrant.scroll(COLLECTION_NAME, {
				limit: 256,
				offset,
				with_payload: true,
				with_vector: false,
			})) as {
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
		const errorMessage =
			error instanceof Error ? error.message : "Unknown documents error";
		return NextResponse.json<DocumentsResponseError>(
			{
				success: false,
				error: errorMessage,
			},
			{ status: 500 },
		);
	}
}
