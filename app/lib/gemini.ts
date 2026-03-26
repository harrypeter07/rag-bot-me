/**
 * Google Gemini API Integration
 * Handles embeddings and answer generation using Gemini
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

// For Hugging Face fallback
let pipeline: any = null;

async function getHuggingFacePipeline() {
	if (pipeline) return pipeline;
	try {
		const { pipeline: hfPipeline } = await import("@xenova/transformers");
		pipeline = await hfPipeline(
			"feature-extraction",
			"Xenova/all-MiniLM-L6-v2",
		);
		return pipeline;
	} catch (error) {
		console.error("Failed to load Hugging Face pipeline:", error);
		throw error;
	}
}

let genAIInstance: GoogleGenerativeAI | null = null;

// Initialize Gemini client lazily
function getGenAI(): GoogleGenerativeAI {
	if (genAIInstance) return genAIInstance;

	const apiKey = process.env.GEMINI_API_KEY;

	if (!apiKey) {
		throw new Error("GEMINI_API_KEY environment variable is not set");
	}

	genAIInstance = new GoogleGenerativeAI(apiKey);
	return genAIInstance;
}

/**
 * List of Gemini models to use for embeddings, in order of preference
 */
const EMBEDDING_MODELS = [
	"gemini-embedding-001",
];

function extractRetryDelayMs(message: string): number | null {
	const secondsMatch = message.match(/retry in\s+(\d+)(?:\.\d+)?s/i);
	if (secondsMatch?.[1]) {
		return Number(secondsMatch[1]) * 1000;
	}
	return null;
}

function isQuotaError(message: string): boolean {
	return (
		message.toLowerCase().includes("429") ||
		message.toLowerCase().includes("quota exceeded") ||
		message.toLowerCase().includes("too many requests")
	);
}

/**
 * Generate embedding for text using Gemini with fallback models
 */
export async function getEmbedding(text: string): Promise<number[]> {
	let lastError: Error | null = null;

	for (const modelName of EMBEDDING_MODELS) {
		try {
			console.log(`Attempting to generate embedding with model: ${modelName}`);
			const genAI = getGenAI();
			const model = genAI.getGenerativeModel({
				model: modelName,
			});

			const result = await model.embedContent(text);

			const embedding = result.embedding?.values;

			if (!embedding || embedding.length === 0) {
				throw new Error(`Empty embedding from ${modelName}`);
			}

			return embedding;
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			if (isQuotaError(lastError.message)) {
				const retryDelayMs = extractRetryDelayMs(lastError.message) ?? 5000;
				console.warn(
					`Embedding quota hit for ${modelName}, retrying in ${Math.ceil(
						retryDelayMs / 1000,
					)}s...`,
				);
				await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
				try {
					const genAI = getGenAI();
					const model = genAI.getGenerativeModel({ model: modelName });
					const retryResult = await model.embedContent(text);
					const retryEmbedding = retryResult.embedding?.values;
					if (!retryEmbedding || retryEmbedding.length === 0) {
						throw new Error(`Empty embedding from ${modelName} after retry`);
					}
					return retryEmbedding;
				} catch (retryError) {
					lastError =
						retryError instanceof Error
							? retryError
							: new Error(String(retryError));
				}
			}
			console.warn(`Embedding model ${modelName} failed: ${lastError.message}`);
			// Continue to next model
			continue;
		}
	}

	// Optional fallback to Hugging Face only when explicitly enabled.
	if (process.env.ALLOW_HF_EMBEDDINGS === "true") {
		try {
			console.log(
				"Attempting to generate embedding with Hugging Face (local model)...",
			);
			const hf = await getHuggingFacePipeline();
			const output = await hf(text, { pooling: "mean", normalize: true });
			const embedding = Array.from(output.data) as number[];
			console.log(`✓ Generated HF embedding (size: ${embedding.length})`);
			return embedding;
		} catch (hfError) {
			console.error("Hugging Face fallback failed:", hfError);
		}
	}

	throw new Error(
		`All Gemini embedding models failed. Last error: ${lastError?.message || "Unknown error"}`,
	);
}

/**
 * Generate embeddings in batches (prevents rate limits)
 */
export async function getEmbeddingsBatch(
	texts: string[],
	batchSize: number = 5,
): Promise<number[][]> {
	const results: number[][] = [];

	for (let i = 0; i < texts.length; i += batchSize) {
		const batch = texts.slice(i, i + batchSize);
		// Parallelize within each batch for faster small/medium uploads.
		const batchResults = await Promise.all(batch.map((text) => getEmbedding(text)));

		results.push(...batchResults);

		// Small pacing delay to avoid rate limits on large uploads.
		if (i + batchSize < texts.length) {
			await new Promise((resolve) => setTimeout(resolve, 80));
		}
	}

	return results;
}

/**
 * List of Gemini models to use for chat, in order of preference
 */
const CHAT_MODELS = [
	"gemini-2.5-flash",
	"gemini-2.0-flash",
	"gemini-flash-latest",
	"gemini-pro-latest",
];

/**
 * Generate answer using Gemini with fallback models
 */
export async function generateAnswer(prompt: string): Promise<string> {
	let lastError: Error | null = null;

	for (const modelName of CHAT_MODELS) {
		try {
			console.log(`Attempting to generate answer with model: ${modelName}`);
			const genAI = getGenAI();
			const model = genAI.getGenerativeModel({
				model: modelName,
			});

			const result = await model.generateContent(prompt);

			// Safely access response and text
			if (!result.response) {
				throw new Error(`No response object from ${modelName}`);
			}

			// In case the response was blocked by safety filters
			let text = "";
			try {
				text = result.response.text();
			} catch (textError) {
				console.warn(
					`Safety filter might have blocked the response from ${modelName}:`,
					textError,
				);
				throw new Error(`Response from ${modelName} was blocked or empty.`);
			}

			if (!text) {
				throw new Error(`Empty text response from ${modelName}`);
			}

			return text;
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			console.warn(`Model ${modelName} failed: ${lastError.message}`);
			// Continue to next model
			continue;
		}
	}

	// If all models failed
	throw new Error(
		`All Gemini models failed. Last error: ${lastError?.message || "Unknown error"}`,
	);
}

/**
 * Validate Gemini API key
 */
export async function validateGeminiApiKey(): Promise<boolean> {
	try {
		const genAI = getGenAI();
		const model = genAI.getGenerativeModel({
			model: "gemini-2.0-flash",
		});

		await model.countTokens("test");

		return true;
	} catch {
		return false;
	}
}
