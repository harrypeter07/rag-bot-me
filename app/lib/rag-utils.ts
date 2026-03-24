/**
 * RAG System Utilities and Helpers
 */

import { OpenAI } from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";

/**
 * Initialize OpenAI client with error handling
 */
export function initializeOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY environment variable is not set");
  }
  return new OpenAI({ apiKey });
}

/**
 * Initialize Qdrant client with error handling
 */
export function initializeQdrantClient(): QdrantClient {
  const url = process.env.QDRANT_URL;
  if (!url) {
    throw new Error("QDRANT_URL environment variable is not set");
  }
  return new QdrantClient({
    url,
    apiKey: process.env.QDRANT_API_KEY,
  });
}

/**
 * Validate that all required environment variables are set
 */
export function validateEnvironment(): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!process.env.OPENAI_API_KEY) {
    errors.push("OPENAI_API_KEY is not set");
  }

  if (!process.env.QDRANT_URL) {
    errors.push("QDRANT_URL is not set");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Format error message for API responses
 */
export function formatErrorResponse(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "An unknown error occurred";
}

/**
 * Clean and validate question input
 */
export function validateQuestion(question: unknown): {
  isValid: boolean;
  cleanedQuestion?: string;
  error?: string;
} {
  if (typeof question !== "string") {
    return {
      isValid: false,
      error: "Question must be a string",
    };
  }

  const cleaned = question.trim();

  if (cleaned.length === 0) {
    return {
      isValid: false,
      error: "Question cannot be empty",
    };
  }

  if (cleaned.length > 2000) {
    return {
      isValid: false,
      error: "Question is too long (max 2000 characters)",
    };
  }

  return {
    isValid: true,
    cleanedQuestion: cleaned,
  };
}
