/**
 * Document Processing Utilities
 * Handles PDF/DOCX extraction and text chunking
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 100;

function ensureDomMatrixPolyfill() {
	// pdfjs-dist can reference DOMMatrix in Node; provide a minimal polyfill.
	if (typeof (globalThis as any).DOMMatrix !== "undefined") return;

	class DOMMatrixPolyfill {
		public a: number;
		public b: number;
		public c: number;
		public d: number;
		public e: number;
		public f: number;

		constructor(...args: any[]) {
			// Identity by default
			this.a = 1;
			this.b = 0;
			this.c = 0;
			this.d = 1;
			this.e = 0;
			this.f = 0;

			if (args.length === 6 && args.every((x) => typeof x === "number")) {
				[this.a, this.b, this.c, this.d, this.e, this.f] = args as number[];
				return;
			}

			if (args.length === 1) {
				const v = args[0];
				if (Array.isArray(v) && v.length >= 6) {
					[this.a, this.b, this.c, this.d, this.e, this.f] = v
						.slice(0, 6)
						.map((n: any) => Number(n));
					return;
				}
				if (v && typeof v === "object") {
					if (
						typeof v.a === "number" &&
						typeof v.b === "number" &&
						typeof v.c === "number" &&
						typeof v.d === "number" &&
						typeof v.e === "number" &&
						typeof v.f === "number"
					) {
						this.a = v.a;
						this.b = v.b;
						this.c = v.c;
						this.d = v.d;
						this.e = v.e;
						this.f = v.f;
					}
					return;
				}
				if (typeof v === "string") {
					const m = v.match(/matrix\(([^)]+)\)/i);
					if (m) {
						const nums = m[1]
							.split(/[,\s]+/)
							.map((s) => Number(s))
							.filter((n) => Number.isFinite(n));
						if (nums.length >= 6) {
							[this.a, this.b, this.c, this.d, this.e, this.f] = nums.slice(0, 6);
						}
					}
				}
			}
		}

		toFloat32Array() {
			return new Float32Array([this.a, this.b, this.c, this.d, this.e, this.f]);
		}

		multiply(other: DOMMatrixPolyfill) {
			// Affine multiplication using [a, b, c, d, e, f] ->:
			// x' = a*x + c*y + e
			// y' = b*x + d*y + f
			const a1 = this.a;
			const b1 = this.b;
			const c1 = this.c;
			const d1 = this.d;
			const e1 = this.e;
			const f1 = this.f;

			const a2 = other.a;
			const b2 = other.b;
			const c2 = other.c;
			const d2 = other.d;
			const e2 = other.e;
			const f2 = other.f;

			return new (DOMMatrixPolyfill as any)(
				a1 * a2 + c1 * b2,
				b1 * a2 + d1 * b2,
				a1 * c2 + c1 * d2,
				b1 * c2 + d1 * d2,
				a1 * e2 + c1 * f2 + e1,
				b1 * e2 + d1 * f2 + f1,
			);
		}
	}

	(globalThis as any).DOMMatrix = DOMMatrixPolyfill;
	(globalThis as any).DOMMatrixReadOnly = DOMMatrixPolyfill;
}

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

function resolvePdfjsMjsSrc(): string {
	const pdfMjsPath = path.join(
		process.cwd(),
		"node_modules",
		"pdf-parse",
		"node_modules",
		"pdfjs-dist",
		"legacy",
		"build",
		"pdf.mjs",
	);
	if (!fs.existsSync(pdfMjsPath)) {
		throw new Error(`pdfjs legacy pdf.mjs missing at ${pdfMjsPath}`);
	}
	return pathToFileURL(pdfMjsPath).href;
}

/**
 * Extract text from PDF using pdf-parse (pdf.js) with an explicit worker `file:` URL.
 * Next/Turbopack bundles break pdf.js dynamic `import(workerSrc)` unless workerSrc points at node_modules on disk.
 */
export async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
	try {
		ensureDomMatrixPolyfill();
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
		} catch {
			// Fallback to direct pdfjs-dist extraction (same version as pdf-parse)
			const pdfjsLib = await import(resolvePdfjsMjsSrc());
			// Ensure workerSrc is aligned.
			if (pdfjsLib?.GlobalWorkerOptions) {
				pdfjsLib.GlobalWorkerOptions.workerSrc = resolvePdfWorkerSrc();
			}
			const getDocument = pdfjsLib.getDocument;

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
