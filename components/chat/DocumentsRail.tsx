// Bridgestone AI — DocumentsRail
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PDFUploader from "@/app/components/PDFUploader";
import type { DocumentsResponse, DocumentSummary } from "@/app/types/chat";

interface DocumentsRailProps {
	/** Desktop right column; false = full-width block (e.g. mobile accordion). */
	variant?: "rail" | "embedded";
}

export default function DocumentsRail({
	variant = "rail",
}: DocumentsRailProps) {
	const [documents, setDocuments] = useState<DocumentSummary[]>([]);
	const [totalChunks, setTotalChunks] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const fetchDocuments = useCallback(async () => {
		setLoading(true);
		setError(null);
		const maxAttempts = 4;
		let lastMessage = "Failed to load documents";
		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			try {
				const response = await fetch("/api/documents", { cache: "no-store" });
				const data = (await response.json()) as DocumentsResponse;
				if (!response.ok || !data.success) {
					throw new Error("error" in data ? data.error : "Failed to load documents");
				}
				setDocuments(data.documents);
				setTotalChunks(data.totalChunks);
				setLoading(false);
				return;
			} catch (e) {
				lastMessage = e instanceof Error ? e.message : "Failed to load";
				if (attempt < maxAttempts) {
					await new Promise((r) =>
						setTimeout(r, Math.min(400 * 2 ** (attempt - 1), 2000)),
					);
				}
			}
		}
		setError(lastMessage);
		setLoading(false);
	}, []);

	useEffect(() => {
		void fetchDocuments();
	}, [fetchDocuments]);

	const latestUpload = useMemo(() => {
		const d = documents.find((x) => x.uploadedAt);
		return d?.uploadedAt ? new Date(d.uploadedAt).toLocaleString() : "—";
	}, [documents]);

	const inner = (
		<>
			<div
				className={
					variant === "rail"
						? "p-4 border-b border-brand-border"
						: "p-3 border-b border-brand-border bg-brand-white"
				}
			>
				<p className="text-[11px] font-semibold tracking-[1.5px] text-brand-gray-mid uppercase">
					Library
				</p>
				<h2 className="text-lg font-bold text-brand-black mt-1">Documents</h2>
				<p className="text-xs text-brand-gray-mid mt-1">
					{totalChunks} chunks indexed · {documents.length} files
				</p>
				<p className="text-[11px] text-brand-gray-mid mt-1">
					Last upload: {latestUpload}
				</p>
			</div>

			<div
				className={
					variant === "rail"
						? "p-4 border-b border-brand-border"
						: "p-3 border-b border-brand-border bg-brand-bg-light/50"
				}
			>
				<PDFUploader onUploadComplete={() => void fetchDocuments()} />
			</div>

			<div className={variant === "rail" ? "p-4 flex-1" : "p-3 flex-1 bg-brand-white"}>
				<div className="flex items-center justify-between mb-2">
					<p className="text-xs font-semibold text-brand-black">Indexed files</p>
					<button
						type="button"
						onClick={() => void fetchDocuments()}
						className="text-[11px] text-brand-red hover:text-brand-red-dark font-medium"
					>
						Refresh
					</button>
				</div>
				{loading && <p className="text-xs text-brand-gray-mid">Loading…</p>}
				{error && <p className="text-xs text-brand-red">{error}</p>}
				{!loading && !error && documents.length === 0 && (
					<p className="text-xs text-brand-gray-mid">
						No documents yet. Upload a PDF or DOCX.
					</p>
				)}
				<ul className="space-y-2 mt-2 max-h-48 overflow-y-auto chat-scrollbar">
					{documents.map((doc) => (
						<li
							key={doc.fileName}
							className="rounded-lg border border-brand-border p-2 bg-brand-bg-light"
						>
							<p className="text-xs font-medium text-brand-black break-all leading-snug">
								{doc.fileName}
							</p>
							<p className="text-[10px] text-brand-gray-mid mt-0.5">
								{doc.chunkCount} chunks
								{doc.uploadedAt
									? ` · ${new Date(doc.uploadedAt).toLocaleDateString()}`
									: ""}
							</p>
						</li>
					))}
				</ul>
			</div>
		</>
	);

	if (variant === "embedded") {
		return (
			<div className="flex flex-col w-full bg-brand-white rounded-b-lg border border-t-0 border-brand-border overflow-hidden">
				{inner}
			</div>
		);
	}

	return (
		<div className="flex flex-col min-h-0 flex-1 bg-brand-white">
			{inner}
		</div>
	);
}
