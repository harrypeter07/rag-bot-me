/**
 * PDF Upload and Processing API
 * Handles PDF upload, text extraction, chunking, embedding generation, and storage in Qdrant
 */

import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { QdrantClient } from "@qdrant/js-client-rest";
import { processPDF } from "@/app/lib/document-processor";
import { getEmbeddingsBatch } from "@/app/lib/gemini";
import type { UploadResponse, UploadResponseSuccess, UploadResponseError } from "@/app/types/chat";

const COLLECTION_NAME = "company_documents";
const BATCH_SIZE = 5; // Process embeddings in batches

// Initialize Qdrant client
function initializeQdrant(): QdrantClient {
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
 * Ensure collection exists with correct configuration
 */
async function ensureCollection(client: QdrantClient): Promise<void> {
  try {
    await client.getCollection(COLLECTION_NAME);
    console.log(`✓ Collection "${COLLECTION_NAME}" exists`);
  } catch {
    console.log(`Creating collection "${COLLECTION_NAME}"...`);
    try {
      await client.createCollection(COLLECTION_NAME, {
        vectors: {
          size: 768, // Gemini embedding-001 produces 768-dimensional vectors
          distance: "Cosine",
        },
      });
      console.log(`✓ Collection "${COLLECTION_NAME}" created`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to create collection: ${errorMessage}`);
    }
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<UploadResponse>> {
  try {
    // Validate environment variables
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: "GEMINI_API_KEY environment variable is not set",
        },
        { status: 500 }
      );
    }

    if (!process.env.QDRANT_URL) {
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: "QDRANT_URL environment variable is not set",
        },
        { status: 500 }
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
        { status: 400 }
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
        { status: 400 }
      );
    }

    // Validate file is PDF
    if (!file.type.includes("pdf")) {
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: "Only PDF files are supported",
        },
        { status: 400 }
      );
    }

    const fileName = file.name;
    const pdfBuffer = Buffer.from(await file.arrayBuffer());

    // Step 1: Extract text and chunk
    let chunks: string[];
    try {
      chunks = await processPDF(pdfBuffer);

      if (chunks.length === 0) {
        return NextResponse.json<UploadResponseError>(
          {
            success: false,
            error: "No text content found in PDF",
          },
          { status: 400 }
        );
      }

      console.log(`✓ Extracted ${chunks.length} chunks from PDF`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: `Failed to process PDF: ${errorMessage}`,
        },
        { status: 400 }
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
      const errorMessage = error instanceof Error ? error.message : String(error);
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: `Failed to generate embeddings: ${errorMessage}`,
        },
        { status: 500 }
      );
    }

    // Step 3: Initialize Qdrant and ensure collection exists
    const qdrant = initializeQdrant();

    try {
      await ensureCollection(qdrant);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: `Qdrant error: ${errorMessage}`,
        },
        { status: 500 }
      );
    }

    // Step 4: Upload vectors to Qdrant
    try {
      const points = chunks.map((chunk, index) => ({
        id: Math.random() * 10000000, // Simple ID generation
        vector: embeddings[index],
        payload: {
          text: chunk,
          file_name: fileName,
        },
      }));

      // Upload in batches
      const uploadBatchSize = 100;
      for (let i = 0; i < points.length; i += uploadBatchSize) {
        const batch = points.slice(
          i,
          Math.min(i + uploadBatchSize, points.length)
        );

        await qdrant.upsert(COLLECTION_NAME, {
          points: batch,
        });

        console.log(
          `✓ Uploaded ${Math.min(i + uploadBatchSize, points.length)}/${points.length} vectors`
        );
      }

      console.log(`✓ All vectors uploaded to Qdrant`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return NextResponse.json<UploadResponseError>(
        {
          success: false,
          error: `Failed to upload to Qdrant: ${errorMessage}`,
        },
        { status: 500 }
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
      { status: 200 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Unexpected error in /api/upload:", errorMessage);
    return NextResponse.json<UploadResponseError>(
      {
        success: false,
        error: `An unexpected error occurred: ${errorMessage}`,
      },
      { status: 500 }
    );
  }
}

/**
 * GET endpoint for checking upload endpoint status
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    {
      message: "PDF Upload API is running",
      supported_formats: ["application/pdf"],
      max_file_size: "50MB",
    },
    { status: 200 }
  );
}
