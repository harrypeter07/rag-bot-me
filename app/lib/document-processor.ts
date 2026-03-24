/**
 * Document Processing Utilities
 * Handles PDF extraction and text chunking
 */

import pdfParse from "pdf-parse";

const CHUNK_SIZE = 500; // Characters per chunk
const CHUNK_OVERLAP = 100; // Overlap between chunks

/**
 * Extract text from PDF buffer
 */
export async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(pdfBuffer);
    
    if (!data.text || data.text.trim().length === 0) {
      throw new Error("No text content found in PDF");
    }
    
    return data.text;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to extract text from PDF: ${errorMessage}`);
  }
}

/**
 * Split text into overlapping chunks
 */
export function chunkText(
  text: string,
  chunkSize: number = CHUNK_SIZE,
  overlap: number = CHUNK_OVERLAP
): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.substring(start, end).trim();

    // Only include chunks with meaningful content
    if (chunk.length > 50) {
      chunks.push(chunk);
    }

    start += chunkSize - overlap;
  }

  if (chunks.length === 0) {
    // If no chunks were created, return the original text as a single chunk
    chunks.push(text.trim());
  }

  return chunks;
}

/**
 * Clean and normalize text
 */
export function cleanText(text: string): string {
  return text
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .replace(/\n+/g, " ") // Replace newlines with space
    .trim();
}

/**
 * Extract text from PDF and chunk it
 */
export async function processPDF(
  pdfBuffer: Buffer,
  chunkSize: number = CHUNK_SIZE,
  overlap: number = CHUNK_OVERLAP
): Promise<string[]> {
  const text = await extractTextFromPDF(pdfBuffer);
  const cleanedText = cleanText(text);
  return chunkText(cleanedText, chunkSize, overlap);
}
