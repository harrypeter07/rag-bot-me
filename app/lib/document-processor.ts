/**
 * Document Processing Utilities
 * Handles PDF/DOCX extraction and text chunking
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 100;

/**
 * Worker must be the pdfjs-dist nested under `pdf-parse` (e.g. 5.4.296). Do not use
 * `require.resolve` here — it can walk up to a hoisted 5.5.x. See `serverExternalPackages`
 * in next.config.ts so the main pdf.js API is not rebundled to another version.
 */
function resolvePdfWorkerSrc(): string {
	const workerPath = path.join(
		process.cwd(),
		"node_modules",
		"pdf-parse",
		"node_modules",
		"pdfjs-dist",
		"legacy",
		"build",
		"pdf.worker.mjs",
	);
	if (!fs.existsSync(workerPath)) {
		throw new Error(
			`PDF worker missing at ${workerPath}. Run npm install (expect pdfjs-dist under pdf-parse).`,
		);
	}
	return pathToFileURL(workerPath).href;
}

/**
 * Extract text from PDF using pdf-parse (pdf.js) with an explicit worker `file:` URL.
 * Next/Turbopack bundles break pdf.js dynamic `import(workerSrc)` unless workerSrc points at node_modules on disk.
 */
export async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
	try {
		const { PDFParse } = await import("pdf-parse");
		PDFParse.setWorker(resolvePdfWorkerSrc());

		const parser = new PDFParse({ data: pdfBuffer });
		try {
			const result = await parser.getText();
			const fullText = result.text ?? "";
			if (!fullText.trim()) {
				throw new Error("No text content found in PDF");
			}
			return fullText;
		} finally {
			await parser.destroy();
		}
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
