import { NextRequest, NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
import { getEmbedding, generateAnswer } from "@/app/lib/gemini";
import type { AskRequest, AskResponse, AskResponseSuccess, AskResponseError, SourceChunk, QdrantSearchResult } from "@/app/types/chat";

// Initialize Qdrant client
const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL || "http://localhost:6333",
  apiKey: process.env.QDRANT_API_KEY,
});

const COLLECTION_NAME = "company_documents";

// System prompt for the assistant
const SYSTEM_PROMPT = `You are a helpful company assistant. Answer questions ONLY based on the provided context from company documents.

Rules:
1. Only answer based on the provided context
2. If the answer is not available in the context, respond with "I couldn't find this information in the available documents"
3. Be concise and professional
4. If there are multiple relevant pieces of information, organize them clearly
5. Always maintain objectivity and accuracy`;

export async function POST(request: NextRequest): Promise<NextResponse<AskResponse>> {
  try {
    // Validate environment variables
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json<AskResponseError>(
        {
          success: false,
          error: "GEMINI_API_KEY not configured",
        },
        { status: 500 }
      );
    }

    if (!process.env.QDRANT_URL) {
      return NextResponse.json<AskResponseError>(
        {
          success: false,
          error: "Qdrant URL not configured",
        },
        { status: 500 }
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
        { status: 400 }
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
        { status: 400 }
      );
    }

    const cleanQuestion = question.trim();

    // Step 1: Generate embedding for the question using Gemini
    let questionEmbedding: number[];
    try {
      questionEmbedding = await getEmbedding(cleanQuestion);
      
      // Verify embedding size
      if (questionEmbedding.length !== 768) {
        console.warn(
          `Expected embedding size 768, got ${questionEmbedding.length}`
        );
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Embedding generation error:", errorMessage);
      return NextResponse.json<AskResponseError>(
        {
          success: false,
          error: `Failed to generate embedding: ${errorMessage}`,
        },
        { status: 500 }
      );
    }

    // Step 2: Search Qdrant for similar vectors
    let searchResults: QdrantSearchResult[] = [];
    try {
      const response = await qdrant.search(COLLECTION_NAME, {
        vector: questionEmbedding,
        limit: 5,
      });

      // Type guard for search results
      if (Array.isArray(response)) {
        searchResults = response as QdrantSearchResult[];
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Qdrant search error:", errorMessage);

      // Return a default response if Qdrant is unavailable
      return NextResponse.json<AskResponseSuccess>(
        {
          success: true,
          answer: "Qdrant vector database is not available. Please ensure it's running and configured correctly.",
          sources: [],
        },
        { status: 200 }
      );
    }

    // Step 3: Extract context from search results
    const contextChunks: SourceChunk[] = [];
    let contextText = "";

    if (searchResults && searchResults.length > 0) {
      for (const result of searchResults) {
        const text = result.payload?.text;
        if (text) {
          contextChunks.push({
            text,
            score: result.score || 0,
          });
          contextText += `${text}\n\n`;
        }
      }
    }

    // Step 4: Create the message for Gemini
    const userMessage = contextChunks.length > 0
      ? `${SYSTEM_PROMPT}

Context:
${contextText}

Question: ${cleanQuestion}`
      : `${SYSTEM_PROMPT}

Context: No relevant documents found.

Question: ${cleanQuestion}`;

    // Step 5: Send to Gemini chat model
    let answer = "";
    try {
      answer = await generateAnswer(userMessage);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error("Gemini chat error:", errorMessage);
      return NextResponse.json<AskResponseError>(
        {
          success: false,
          error: `Failed to generate response: ${errorMessage}`,
        },
        { status: 500 }
      );
    }

    // Handle empty response
    if (!answer) {
      return NextResponse.json<AskResponseError>(
        {
          success: false,
          error: "Empty response from OpenAI",
        },
        { status: 500 }
      );
    }

    // Step 6: Return response with sources
    return NextResponse.json<AskResponseSuccess>(
      {
        success: true,
        answer,
        sources: contextChunks.slice(0, 3), // Return top 3 sources
      },
      { status: 200 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Unexpected error in /api/ask:", errorMessage);
    return NextResponse.json<AskResponseError>(
      {
        success: false,
        error: `An unexpected error occurred: ${errorMessage}`,
      },
      { status: 500 }
    );
  }
}
