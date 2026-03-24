/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Document Processing Utilities
 * Handles PDF extraction and text chunking
 */

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 100;

/**
 * Extract text from PDF buffer (Next.js safe)
 */
export async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
	try {
		// Dynamic import to avoid build-time issues with pdf-parse
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const pdfParseModule = await import("pdf-parse");
		// pdf-parse exports as default in CommonJS, but in ESM context we need to handle it differently
		const pdfParse = (pdfParseModule as any).default || pdfParseModule;

		const data = await pdfParse(pdfBuffer);

		if (!data?.text || data.text.trim().length === 0) {
			throw new Error("No text content found in PDF");
		}

		return data.text;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to extract text from PDF: ${errorMessage}`);
	}
}

/**
 * Clean and normalize text
 */
export function cleanText(text: string): string {
	return text.replace(/\s+/g, " ").replace(/\n+/g, " ").trim();
}

/**
 * Split text into overlapping chunks
 */
export function chunkText(
	text: string,
	chunkSize: number = CHUNK_SIZE,
	overlap: number = CHUNK_OVERLAP,
): string[] {
	const chunks: string[] = [];
	let start = 0;

	while (start < text.length) {
		const end = Math.min(start + chunkSize, text.length);
		const chunk = text.slice(start, end).trim();

		if (chunk.length > 50) {
			chunks.push(chunk);
		}

		start += chunkSize - overlap;
	}

	if (chunks.length === 0 && text.trim().length > 0) {
		chunks.push(text.trim());
	}

	return chunks;
}

/**
 * Full pipeline: PDF → clean → chunk
 */
export async function processPDF(
	pdfBuffer: Buffer,
	chunkSize: number = CHUNK_SIZE,
	overlap: number = CHUNK_OVERLAP,
): Promise<string[]> {
	const text = await extractTextFromPDF(pdfBuffer);
	const cleaned = cleanText(text);
	return chunkText(cleaned, chunkSize, overlap);
}
