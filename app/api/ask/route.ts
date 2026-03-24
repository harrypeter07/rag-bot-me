export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
import { getEmbedding, generateAnswer } from "@/app/lib/gemini";
import type {
	AskRequest,
	AskResponse,
	AskResponseSuccess,
	AskResponseError,
	SourceChunk,
	QdrantSearchResult,
} from "@/app/types/chat";

// Initialize Qdrant client with lazy initialization
let qdrantClient: QdrantClient | null = null;

function getQdrantClient(): QdrantClient {
	if (qdrantClient) return qdrantClient;

	const url = process.env.QDRANT_URL || "http://localhost:6333";
	const apiKey = process.env.QDRANT_API_KEY;

	qdrantClient = new QdrantClient({
		url,
		apiKey,
		checkCompatibility: false, // Avoid initial compatibility check that can fail
	});

	return qdrantClient;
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
		message.includes("enotfound") ||
		causeCode === "enotfound"
	);
}

async function searchQdrantWithRetry(
	collection: string,
	vector: number[],
	limit: number,
): Promise<QdrantSearchResult[]> {
	const maxAttempts = 5;

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			const qdrant = getQdrantClient();
			const response = await qdrant.search(collection, {
				vector,
				limit,
			});
			return Array.isArray(response) ? (response as QdrantSearchResult[]) : [];
		} catch (error) {
			if (attempt === maxAttempts || !isTransientQdrantError(error)) {
				throw error;
			}
			// Reset client so next attempt can re-resolve DNS cleanly.
			qdrantClient = null;
			await new Promise((resolve) =>
				setTimeout(resolve, Math.min(300 * 2 ** (attempt - 1), 3000)),
			);
		}
	}

	return [];
}

const COLLECTION_NAME = "company_documents";

const GREETING_PATTERNS = [
	"hi",
	"hello",
	"hey",
	"good morning",
	"good afternoon",
	"good evening",
	"how are you",
	"thanks",
	"thank you",
];

function normalizeText(text: string): string {
	return text.toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
}

function isGreetingOrSmallTalk(question: string): boolean {
	const normalized = normalizeText(question);
	if (!normalized) return true;
	if (normalized.length <= 3) return true;

	return GREETING_PATTERNS.some(
		(pattern) =>
			normalized === pattern ||
			normalized.startsWith(`${pattern} `) ||
			normalized.endsWith(` ${pattern}`),
	);
}

function getQueryTerms(question: string): string[] {
	return normalizeText(question)
		.split(" ")
		.filter((word) => word.length > 3)
		.filter((word) => !["what", "when", "where", "which", "that", "with", "from"].includes(word));
}

function selectRelevantChunks(
	results: QdrantSearchResult[],
	question: string,
): SourceChunk[] {
	if (!results.length) return [];

	const bestScore = results[0]?.score ?? 0;
	const minScore = Math.max(0.2, bestScore * 0.78);
	const queryTerms = getQueryTerms(question);
	const selected: SourceChunk[] = [];
	const seen = new Set<string>();

	for (const result of results) {
		const score = result.score ?? 0;
		const text = String(result.payload?.text || "").trim();
		if (!text || text.length < 80) continue;
		if (score < minScore) continue;

		const normalizedText = normalizeText(text);
		const overlapCount = queryTerms.filter((term) =>
			normalizedText.includes(term),
		).length;
		const needsOverlap = queryTerms.length > 0;
		if (needsOverlap && overlapCount === 0) continue;

		const key = text.slice(0, 180);
		if (seen.has(key)) continue;
		seen.add(key);

		const rawName = result.payload?.file_name;
		const rawSource = result.payload?.source;
		const nameStr = String(rawName || "").trim();
		const sourceStr = String(rawSource || "").trim();
		const fileName = (nameStr || sourceStr).trim();
		const sourceDetail =
			nameStr && sourceStr && nameStr !== sourceStr ? sourceStr : undefined;
		selected.push({
			text,
			score,
			...(fileName ? { fileName } : {}),
			...(sourceDetail ? { sourceDetail } : {}),
		});
		if (selected.length >= 4) break;
	}

	return selected;
}

// System prompt for the assistant
const SYSTEM_PROMPT = `You are a helpful company assistant.

Rules:
1. For greetings or casual conversation, respond naturally and briefly.
2. For company-information questions, use only the provided context.
3. If the answer is not available in the context, say exactly: "I couldn't find this information in the available documents".
4. Be concise and professional.
5. If there are multiple relevant pieces of information, organize them clearly.
6. Do not quote raw OCR artifacts or noisy fragments.`;

export async function POST(
	request: NextRequest,
): Promise<NextResponse<AskResponse>> {
	try {
		// Validate environment variables
		if (!process.env.GEMINI_API_KEY) {
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "GEMINI_API_KEY not configured",
				},
				{ status: 500 },
			);
		}

		if (!process.env.QDRANT_URL) {
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "Qdrant URL not configured",
				},
				{ status: 500 },
			);
		}

		// Parse request body
		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "Invalid JSON in request body",
				},
				{ status: 400 },
			);
		}

		const { question } = body as AskRequest;

		// Validate input
		if (!question || typeof question !== "string" || !question.trim()) {
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "Question is required and must be a non-empty string",
				},
				{ status: 400 },
			);
		}

		const cleanQuestion = question.trim();
		const isSmallTalk = isGreetingOrSmallTalk(cleanQuestion);

		// Handle greeting/small-talk directly without vector search.
		if (isSmallTalk) {
			const greetingPrompt = `${SYSTEM_PROMPT}

User message: ${cleanQuestion}

Respond as a friendly assistant. Since this is casual conversation, do not mention missing documents and do not cite sources.`;

			const answer = await generateAnswer(greetingPrompt);
			return NextResponse.json<AskResponseSuccess>(
				{
					success: true,
					answer,
					sources: [],
				},
				{ status: 200 },
			);
		}

		// Step 1: Generate embedding for the question using Gemini (with HF fallback)
		let questionEmbedding: number[];
		try {
			questionEmbedding = await getEmbedding(cleanQuestion);

			console.log(`Generated embedding with size: ${questionEmbedding.length}`);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			console.error("Embedding generation error:", errorMessage);
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: `Failed to generate embedding: ${errorMessage}`,
				},
				{ status: 500 },
			);
		}

		// Step 2: Search Qdrant for similar vectors
		let searchResults: QdrantSearchResult[] = [];
		try {
			searchResults = await searchQdrantWithRetry(
				COLLECTION_NAME,
				questionEmbedding,
				5,
			);
		} catch (error) {
			const errorMessage = getErrorMessage(error);
			console.error("Qdrant search error:", errorMessage);

			// Return a helpful error if Qdrant is unavailable or collection missing
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: `Qdrant error: ${errorMessage}. Please ensure the database is running and the collection is created.`,
				},
				{ status: 500 },
			);
		}

		// Step 3: Extract context from search results
		const contextChunks = selectRelevantChunks(searchResults, cleanQuestion);
		const contextText = contextChunks
			.map((chunk, idx) => `Chunk ${idx + 1} (score: ${chunk.score.toFixed(3)}):\n${chunk.text}`)
			.join("\n\n");

		// Step 4: Create the message for Gemini
		const userMessage = `${SYSTEM_PROMPT}

Context:
${contextText || "No relevant documents found."}

Question: ${cleanQuestion}`;

		// Step 5: Send to Gemini chat model
		let answer = "";
		try {
			answer = await generateAnswer(userMessage);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.stack || error.message : String(error);
			console.error("Gemini chat error full details:", errorMessage);
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: `Failed to generate response: ${errorMessage}`,
				},
				{ status: 500 },
			);
		}

		// Handle empty response
		if (!answer) {
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "Empty response from Gemini",
				},
				{ status: 500 },
			);
		}

		const notFoundMessage =
			"I couldn't find this information in the available documents";
		const shouldHideSources = answer
			.toLowerCase()
			.includes(notFoundMessage.toLowerCase());

		// Step 6: Return response with sources
		return NextResponse.json<AskResponseSuccess>(
			{
				success: true,
				answer,
				sources: shouldHideSources ? [] : contextChunks.slice(0, 3),
			},
			{ status: 200 },
		);
	} catch (error) {
		const errorMessage =
			error instanceof Error ? error.message : "Unknown error";
		console.error("Unexpected error in /api/ask:", errorMessage);
		return NextResponse.json<AskResponseError>(
			{
				success: false,
				error: `An unexpected error occurred: ${errorMessage}`,
			},
			{ status: 500 },
		);
	}
}
