/**
 * Google Gemini API Integration
 * Handles embeddings and answer generation using Gemini
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini client
function initializeGemini(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set");
  }
  return new GoogleGenerativeAI(apiKey);
}

const genAI = initializeGemini();

/**
 * Generate embedding for text using Gemini embedding model
 * Returns a 768-dimensional vector
 */
export async function getEmbedding(text: string): Promise<number[]> {
  try {
    const model = genAI.getGenerativeModel({ model: "embedding-001" });

    const result = await model.embedContent(text);
    const embedding = result.embedding.values;

    if (!embedding || embedding.length === 0) {
      throw new Error("Received empty embedding from Gemini");
    }

    // Verify embedding size is 768 (as expected from embedding-001)
    if (embedding.length !== 768) {
      console.warn(
        `Expected embedding size 768, got ${embedding.length}. Using as-is.`
      );
    }

    return embedding;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to generate embedding: ${errorMessage}`);
  }
}

/**
 * Generate answer using Gemini chat model
 * Takes a prompt and returns generated text
 */
export async function generateAnswer(prompt: string): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const result = await model.generateContent(prompt);

    if (!result.response) {
      throw new Error("No response from Gemini");
    }

    const text = result.response.text();

    if (!text) {
      throw new Error("Empty response from Gemini");
    }

    return text;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to generate answer: ${errorMessage}`);
  }
}

/**
 * Generate embeddings for multiple texts in parallel with rate limiting
 * Processes in batches to avoid overwhelming the API
 */
export async function getEmbeddingsBatch(
  texts: string[],
  batchSize: number = 5
): Promise<number[][]> {
  const results: number[][] = [];
  
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, Math.min(i + batchSize, texts.length));
    
    // Process batch in parallel
    const batchResults = await Promise.all(
      batch.map((text) => getEmbedding(text))
    );
    
    results.push(...batchResults);
    
    // Small delay between batches to avoid rate limiting
    if (i + batchSize < texts.length) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  
  return results;
}

/**
 * Validate Gemini API key
 */
export async function validateGeminiApiKey(): Promise<boolean> {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    // Try a simple count tokens call to validate the key
    await model.countTokens("test");
    return true;
  } catch {
    return false;
  }
}
