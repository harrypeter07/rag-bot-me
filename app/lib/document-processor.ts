/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Document Processing Utilities
 * Handles PDF/DOCX extraction and text chunking
 */

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 100;

/**
 * Extract text from PDF buffer using pdfjs-dist legacy build
 */
export async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
	try {
		// Use the legacy .mjs build for Node.js compatibility
		const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
		const getDocument = pdfjsLib.getDocument;

		// Convert Buffer to Uint8Array
		const uint8Array = new Uint8Array(pdfBuffer);

		const pdf = await getDocument({ data: uint8Array }).promise;
		let fullText = "";

		for (let i = 1; i <= pdf.numPages; i++) {
			const page = await pdf.getPage(i);
			const content = await page.getTextContent();
			const pageText = content.items
				.map((item: any) => item.str || "")
				.join("");
			fullText += pageText + "\n";
		}

		if (!fullText || fullText.trim().length === 0) {
			throw new Error("No text content found in PDF");
		}

		return fullText;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to extract text from PDF: ${errorMessage}`);
	}
}

/**
 * Extract text from DOCX buffer using mammoth
 */
export async function extractTextFromDOCX(docxBuffer: Buffer): Promise<string> {
	try {
		const mammoth = await import("mammoth");
		const { value } = await mammoth.extractRawText({ buffer: docxBuffer });
		if (!value || value.trim().length === 0) {
			throw new Error("No text content found in DOCX");
		}
		return value;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to extract text from DOCX: ${errorMessage}`);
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

/**
 * Full pipeline: DOCX -> clean -> chunk
 */
export async function processDOCX(
	docxBuffer: Buffer,
	chunkSize: number = CHUNK_SIZE,
	overlap: number = CHUNK_OVERLAP,
): Promise<string[]> {
	const text = await extractTextFromDOCX(docxBuffer);
	const cleaned = cleanText(text);
	return chunkText(cleaned, chunkSize, overlap);
}
