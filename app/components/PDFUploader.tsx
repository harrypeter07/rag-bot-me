"use client";

import { useId, useRef, useState } from "react";
import type { UploadResponse } from "@/app/types/chat";

interface PDFUploaderProps {
	onUploadComplete?: () => void;
}

export default function PDFUploader({ onUploadComplete }: PDFUploaderProps) {
	const uniqueId = useId();
	const inputId = `rag-doc-upload-${uniqueId.replace(/:/g, "")}`;
	const inputRef = useRef<HTMLInputElement>(null);
	const submittingRef = useRef(false);

	const [file, setFile] = useState<File | null>(null);
	const [loading, setLoading] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [progress, setProgress] = useState(0);
	const [stage, setStage] = useState<string>("");

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const selectedFile = e.target.files?.[0];
		if (selectedFile) {
			const name = selectedFile.name.toLowerCase();
			const isPdf = selectedFile.type === "application/pdf" || name.endsWith(".pdf");
			const isDocx =
				selectedFile.type ===
					"application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
				name.endsWith(".docx");
			if (!isPdf && !isDocx) {
				setError("Please upload a PDF or DOCX file");
				setFile(null);
				return;
			}
			if (selectedFile.size > 50 * 1024 * 1024) {
				setError("File too large. Maximum allowed size is 50MB.");
				setFile(null);
				return;
			}
			setFile(selectedFile);
			setError(null);
			setMessage(null);
			setStage("");
		}
	};

	const uploadWithProgress = (formData: FormData): Promise<UploadResponse> =>
		new Promise((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			xhr.open("POST", "/api/upload");
			xhr.timeout = 600_000; // 10 min — embedding large docs can be slow

			xhr.upload.onprogress = (event) => {
				if (event.lengthComputable) {
					const uploaded = Math.round((event.loaded / event.total) * 45);
					setProgress(Math.max(4, uploaded));
					setStage("Uploading file…");
				}
			};

			xhr.upload.onload = () => {
				setProgress(48);
				setStage("Processing on server (text + embeddings + Qdrant)…");
			};

			xhr.onload = () => {
				const raw = xhr.responseText?.trim() ?? "";
				if (!raw) {
					reject(
						new Error(
							xhr.status
								? `Empty response from server (HTTP ${xhr.status})`
								: "Empty response from server",
						),
					);
					return;
				}
				let data: UploadResponse;
				try {
					data = JSON.parse(raw) as UploadResponse;
				} catch {
					reject(
						new Error(
							`Upload failed (HTTP ${xhr.status}). ${raw.slice(0, 240)}`,
						),
					);
					return;
				}
				if (xhr.status >= 200 && xhr.status < 300 && data.success) {
					resolve(data);
					return;
				}
				const errText =
					"error" in data && data.error ? data.error : `HTTP ${xhr.status}`;
				reject(new Error(errText));
			};

			xhr.onerror = () =>
				reject(new Error("Network error while uploading — check your connection."));
			xhr.ontimeout = () =>
				reject(new Error("Upload timed out — try a smaller file or try again."));

			xhr.send(formData);
		});

	const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!file || loading || submittingRef.current) {
			if (!file) setError("Please select a PDF or DOCX file");
			return;
		}

		submittingRef.current = true;
		setLoading(true);
		setProgress(5);
		setStage("Preparing upload...");
		setError(null);
		setMessage(null);

		try {
			const formData = new FormData();
			formData.append("file", file);

			const data = await uploadWithProgress(formData);

			setProgress(100);
			setStage("Done");
			setMessage(
				`✓ ${("chunksProcessed" in data && data.chunksProcessed) || 0} chunks indexed from ${file.name}`,
			);
			onUploadComplete?.();
			setFile(null);
			if (inputRef.current) inputRef.current.value = "";

			setTimeout(() => {
				setMessage(null);
				setProgress(0);
				setStage("");
			}, 6000);
		} catch (err) {
			const errorMessage = err instanceof Error ? err.message : "Upload failed";
			setError(errorMessage);
			setProgress(0);
			setStage("");
		} finally {
			setLoading(false);
			submittingRef.current = false;
		}
	};

	const retryUpload = async () => {
		if (!file || loading) return;
		const fakeEvent = {
			preventDefault: () => undefined,
		} as React.FormEvent<HTMLFormElement>;
		await handleUpload(fakeEvent);
	};

	return (
		<div className="bg-white rounded-xl shadow-lg p-6 text-black min-w-0 max-w-full overflow-hidden relative">
			<h3 className="text-xl font-bold text-gray-800 mb-4">Upload Document</h3>

			<form onSubmit={handleUpload} className="space-y-4 min-w-0">
				<div className="border-2 border-dashed border-gray-300 rounded-lg p-4 sm:p-6 hover:border-[#E31837] transition-colors bg-gray-50/80 min-w-0 max-w-full overflow-hidden">
					<p className="text-sm font-medium text-gray-900 mb-3">Choose PDF or DOCX</p>
					<input
						ref={inputRef}
						id={inputId}
						type="file"
						accept="application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
						onChange={handleFileChange}
						disabled={loading}
						className="sr-only"
					/>
					<label
						htmlFor={inputId}
						className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold bg-[#E31837] text-white hover:bg-[#B8122B] cursor-pointer border border-[#C41230] shadow-sm ${loading ? "opacity-50 pointer-events-none" : ""}`}
					>
						Choose file
					</label>
					{file && (
						<div className="mt-3 min-w-0 space-y-1">
							<p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
								Selected
							</p>
							<p
								className="text-sm font-medium text-gray-900 break-all leading-snug"
								title={file.name}
							>
								📄 {file.name}
							</p>
							<p className="text-xs text-gray-600">
								{(file.size / 1024 / 1024).toFixed(2)} MB
							</p>
						</div>
					)}
				</div>

				{(progress > 0 || loading) && (
					<div className="space-y-2">
						<div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
							<div
								className="bg-blue-600 h-2 rounded-full transition-all duration-300"
								style={{ width: `${Math.min(100, progress)}%` }}
							/>
						</div>
						<p className="text-xs text-gray-800 font-medium">
							{stage || (loading ? "Working…" : "Completed")}
						</p>
					</div>
				)}

				<button
					type="submit"
					disabled={!file || loading}
					className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
				>
					{loading ? `Processing… ${Math.min(100, progress)}%` : "Upload and Index"}
				</button>
			</form>

			<div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-gray-800">
				<p>
					<strong>Note:</strong> PDFs are automatically chunked, embedded, and
					indexed. DOCX files are also supported. You can start asking questions
					immediately after upload is complete.
				</p>
			</div>

			{(error || message) && (
				<div
					className="fixed bottom-6 left-1/2 z-[300] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 rounded-xl border shadow-lg px-4 py-3 text-sm md:text-base"
					role="status"
					aria-live="polite"
				>
					{error && (
						<div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-3 py-2">
							<p className="font-semibold">Upload failed</p>
							<p className="mt-1 break-words">{error}</p>
							{file && (
								<button
									type="button"
									onClick={() => void retryUpload()}
									className="mt-3 h-8 px-3 rounded-md text-xs font-semibold bg-[#E31837] text-white hover:bg-[#B8122B] transition-colors"
								>
									Retry
								</button>
							)}
						</div>
					)}
					{message && (
						<div className="bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-lg px-3 py-2">
							<p className="font-semibold">Upload complete</p>
							<p className="mt-1 break-words">{message}</p>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
