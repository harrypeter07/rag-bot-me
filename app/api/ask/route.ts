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

/** Returns true when Qdrant says the collection doesn't exist yet (404 / Not Found). */
function isCollectionNotFoundError(error: unknown): boolean {
	const message = getErrorMessage(error).toLowerCase();
	return (
		message.includes("not found") ||
		message.includes("404") ||
		message.includes("doesn't exist") ||
		message.includes("collection not found")
	);
}

async function searchQdrantWithRetry(
	collection: string,
	vector: number[],
	limit: number,
): Promise<QdrantSearchResult[]> {
	// initial try + exactly 1 retry
	const maxAttempts = 2;

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			const qdrant = getQdrantClient();
			const response = await qdrant.search(collection, {
				vector,
				limit,
			});
			return Array.isArray(response) ? (response as QdrantSearchResult[]) : [];
		} catch (error) {
			// Collection doesn't exist yet — no documents uploaded. Return empty gracefully.
			if (isCollectionNotFoundError(error)) {
				return [];
			}
			if (attempt === maxAttempts || !isTransientQdrantError(error)) {
				throw error;
			}
			// Reset client so next attempt can re-resolve DNS cleanly.
			qdrantClient = null;
			await new Promise((resolve) => setTimeout(resolve, 500));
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
	const baseTerms = normalizeText(question)
		.split(" ")
		.filter((word) => word.length > 2)
		.filter((word) => !["what", "when", "where", "which", "that", "with", "from"].includes(word));

	const expanded = new Set<string>(baseTerms);
	for (const term of baseTerms) {
		if (term === "wfh") {
			expanded.add("work");
			expanded.add("home");
			expanded.add("remote");
		}
		if (term === "reimbursement" || term === "reimbursements") {
			expanded.add("reimburse");
			expanded.add("claim");
			expanded.add("claims");
			expanded.add("expense");
		}
		if (term === "guideline" || term === "guidelines") {
			expanded.add("policy");
			expanded.add("policies");
			expanded.add("rules");
		}
	}

	return Array.from(expanded);
}

function selectRelevantChunks(
	results: QdrantSearchResult[],
	question: string,
): SourceChunk[] {
	if (!results.length) return [];

	const bestScore = results[0]?.score ?? 0;
	const minScore = Math.max(0.1, bestScore * 0.62);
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
		const highSemanticMatch = score >= bestScore * 0.9;
		if (needsOverlap && overlapCount === 0 && !highSemanticMatch) continue;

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
		const chunk = {
			text,
			score,
			...(fileName ? { fileName } : {}),
			...(sourceDetail ? { sourceDetail } : {}),
		};
		selected.push(chunk);
		if (selected.length >= 4) break;
	}

	// Semantic fallback: if strict overlap yields nothing, keep top vector matches.
	if (selected.length === 0) {
		for (const result of results) {
			const score = result.score ?? 0;
			const text = String(result.payload?.text || "").trim();
			if (!text || text.length < 80) continue;
			if (score < Math.max(0.08, bestScore * 0.5)) continue;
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
			if (selected.length >= 3) break;
		}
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

function isUserNameQuestion(question: string): boolean {
	const t = question.toLowerCase().trim();
	// Focus only on identity/name questions; avoid broad "name" matches.
	return (
		t.includes("what is my name") ||
		t.includes("what's my name") ||
		t.includes("who am i") ||
		t.includes("my name") ||
		/what('?s| is)\s+my\s+name\b/.test(t) ||
		/(^|\b)(my name|who am i)\b/.test(t)
	);
}

function sanitizeName(raw: unknown): string | null {
	if (typeof raw !== "string") return null;
	const cleaned = raw.replace(/[^A-Za-z\s-]/g, "").trim();
	if (!cleaned) return null;
	return cleaned.split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
}

function normalizeHistory(
	history: AskRequest["history"],
): Array<{ role: "user" | "assistant"; content: string }> {
	if (!Array.isArray(history)) return [];
	return history
		.filter(
			(m): m is { role: "user" | "assistant"; content: string } =>
				!!m &&
				(m.role === "user" || m.role === "assistant") &&
				typeof m.content === "string" &&
				m.content.trim().length > 0,
		)
		.slice(-8)
		.map((m) => ({ role: m.role, content: m.content.trim() }));
}

function isVagueFollowUp(question: string): boolean {
	const q = question.toLowerCase().trim();
	if (!q) return false;
	if (q.split(/\s+/).length <= 2) return true;
	return (
		q === "more" ||
		q === "continue" ||
		q === "elaborate" ||
		q === "details" ||
		q.includes("more info") ||
		q.includes("tell me more") ||
		q.includes("in continuation") ||
		q.includes("continue this") ||
		q.includes("about this") ||
		q.includes("about that")
	);
}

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

		const { question, history, memory } = body as AskRequest;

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
		const historyArr = normalizeHistory(history);
		const conversationHistoryText = historyArr
			.map((m, idx) => `${idx + 1}. ${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
			.join("\n");

		// If user asked about their own name, answer using lightweight chat memory.
		// This is non-document/non-policy information; do NOT force a retrieval-grounded response.
		const userName = sanitizeName(memory?.userName);
		if (userName && isUserNameQuestion(cleanQuestion)) {
			return NextResponse.json<AskResponseSuccess>(
				{
					success: true,
					answer: `Your name is ${userName}.`,
					sources: [],
				},
				{ status: 200 },
			);
		}

		const isSmallTalk = isGreetingOrSmallTalk(cleanQuestion);
		const lastUserMessage = historyArr
			.slice()
			.reverse()
			.find(
				(m) =>
					m &&
					m.role === "user" &&
					typeof m.content === "string" &&
					m.content.trim().length > 0 &&
					m.content.trim().toLowerCase() !== cleanQuestion.toLowerCase(),
			)?.content.trim();
		const lastAssistantMessage = historyArr
			.slice()
			.reverse()
			.find(
				(m) =>
					m &&
					m.role === "assistant" &&
					typeof m.content === "string" &&
					m.content.trim().length > 0,
			)?.content.trim();
		const memoryTopic =
			typeof memory?.recentTopic === "string" && memory.recentTopic.trim()
				? memory.recentTopic.trim()
				: "";
		const memoryLastAssistant =
			typeof memory?.lastAssistantAnswer === "string" &&
			memory.lastAssistantAnswer.trim()
				? memory.lastAssistantAnswer.trim()
				: "";
		const followUp = isVagueFollowUp(cleanQuestion);
		// For vague follow-ups ("more", "give more info"), retrieval should stay anchored
		// to the last *user* topic (not the full assistant text), otherwise embeddings drift.
		const retrievalQuery = followUp
			? (lastUserMessage ||
						memoryTopic ||
						lastAssistantMessage ||
						memoryLastAssistant ||
						cleanQuestion)
			: cleanQuestion;

		// Handle greeting/small-talk directly without vector search.
		if (isSmallTalk) {
			const greetingPrompt = `${SYSTEM_PROMPT}

Conversation history in this session:
${conversationHistoryText || "(none)"}

User message: ${cleanQuestion}

Respond as a friendly assistant.
- Use session history when it helps.
- Do not say you "cannot remember past conversation" within this active session.
- Since this is casual conversation, do not mention missing documents and do not cite sources.`;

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

		// Step 1: Build a small retrieval "memory" for follow-up questions.
		// If the current question doesn't retrieve relevant chunks, we try again
		// using the last user message (and a lightweight merge with the new question).
		const candidates: string[] = followUp
			? [retrievalQuery, cleanQuestion]
			: [cleanQuestion];

		let contextChunks: SourceChunk[] = [];
		let lastSearchError: unknown = null;

		// Step 2: Search Qdrant using candidate retrieval queries
		for (const candidate of candidates) {
			try {
				const questionEmbedding = await getEmbedding(candidate);

				const searchResults = await searchQdrantWithRetry(
					COLLECTION_NAME,
					questionEmbedding,
					5,
				);

				const selected = selectRelevantChunks(searchResults, candidate);
				if (selected.length > 0) {
					contextChunks = selected;
					break;
				}
			} catch (error) {
				lastSearchError = error;
				// Try next candidate if retrieval is empty; otherwise we'll return below.
			}
		}

		// If all retrieval attempts failed due to infrastructure/network issues,
		// return a safe retryable error for the UI.
		if (!contextChunks.length && lastSearchError) {
			console.error("Qdrant retrieval failed:", getErrorMessage(lastSearchError));
			return NextResponse.json<AskResponseError>(
				{
					success: false,
					error: "An error occurred while searching documents. Please retry.",
				},
				{ status: 500 },
			);
		}

		// No documents uploaded yet — collection is empty or doesn't exist.
		if (!contextChunks.length && !lastSearchError && !isSmallTalk) {
			return NextResponse.json<AskResponseSuccess>(
				{
					success: true,
					answer:
						"No documents have been uploaded yet. Please ask an admin to upload company documents before asking questions.",
					sources: [],
				},
				{ status: 200 },
			);
		}

		// Step 3: Extract context from search results.
		// For follow-ups, if retrieval returns empty, fall back to the previous assistant answer
		// so "give more info" can expand what was already provided.
		let contextText = contextChunks
			.map((chunk, idx) => `Chunk ${idx + 1} (score: ${chunk.score.toFixed(3)}):\n${chunk.text}`)
			.join("\n\n");
		if (!contextText && followUp && (lastAssistantMessage || memoryLastAssistant)) {
			contextText = lastAssistantMessage || memoryLastAssistant || "";
		}

		// Step 4: Create the message for Gemini
		const userMessage = `${SYSTEM_PROMPT}

Session conversation history:
${conversationHistoryText || "(none)"}

Additional rule:
- Use the session conversation history for reference-based follow-up questions (for example "that", "it", "previous", "last question").
- Do not claim you have no memory within this active chat session.
- If the user asks for "more info" / "continue" / "details" and you already answered earlier,
  expand using the provided context (including earlier assistant text if retrieval returned nothing).

Context:
${contextText || "No relevant documents found."}

Question: ${cleanQuestion}

Resolved retrieval intent:
${retrievalQuery}`;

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
				error: "An error occurred while processing your request. Please retry.",
			},
			{ status: 500 },
		);
	}
}
