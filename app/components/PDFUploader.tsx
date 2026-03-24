"use client";

import { useState } from "react";
import type { UploadResponse } from "@/app/types/chat";

interface PDFUploaderProps {
	onUploadComplete?: () => void;
}

export default function PDFUploader({ onUploadComplete }: PDFUploaderProps) {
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
			xhr.upload.onprogress = (event) => {
				if (event.lengthComputable) {
					const uploaded = Math.round((event.loaded / event.total) * 50);
					setProgress(Math.max(5, uploaded));
					setStage("Uploading file...");
				}
			};
			xhr.onload = () => {
				try {
					const data = JSON.parse(xhr.responseText) as UploadResponse;
					if (xhr.status >= 200 && xhr.status < 300) {
						resolve(data);
						return;
					}
					reject(
						new Error(
							"error" in data && data.error
								? data.error
								: `Upload failed with status ${xhr.status}`,
						),
					);
				} catch {
					reject(new Error("Invalid response from upload API"));
				}
			};
			xhr.onerror = () => reject(new Error("Network error while uploading file"));
			xhr.send(formData);
		});

	const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		if (!file) {
			setError("Please select a PDF or DOCX file");
			return;
		}

		setLoading(true);
		setProgress(5);
		setStage("Preparing upload...");
		setError(null);
		setMessage(null);

		try {
			const formData = new FormData();
			formData.append("file", file);

			const data = await uploadWithProgress(formData);

			if (!data.success) {
				throw new Error("error" in data ? data.error : "Upload failed");
			}

			setStage("Indexing document embeddings...");
			setProgress(100);
			setMessage(
				`✓ ${("chunksProcessed" in data && data.chunksProcessed) || 0} chunks indexed from ${file.name}`,
			);
			onUploadComplete?.();
			setFile(null);

			// Reset after a short delay so user can read status
			setTimeout(() => {
				setMessage(null);
				setProgress(0);
				setStage("");
			}, 2500);
		} catch (err) {
			const errorMessage = err instanceof Error ? err.message : "Upload failed";
			setError(errorMessage);
			setProgress(0);
			setStage("");
		} finally {
			setLoading(false);
		}
	};

	const inputId = "rag-doc-upload-input";

	return (
		<div className="bg-white rounded-xl shadow-lg p-6 text-black min-w-0 max-w-full overflow-hidden">
			<h3 className="text-xl font-bold text-gray-800 mb-4">Upload Document</h3>

			<form onSubmit={handleUpload} className="space-y-4 min-w-0">
				{/* Hidden native input + button avoids long filenames breaking layout */}
				<div className="border-2 border-dashed border-gray-300 rounded-lg p-4 sm:p-6 hover:border-[#E31837] transition-colors bg-gray-50/80 min-w-0 max-w-full overflow-hidden">
					<p className="text-sm font-medium text-gray-900 mb-3">Choose PDF or DOCX</p>
					<input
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

				{/* Progress Bar */}
				{(progress > 0 || loading) && (
					<div className="space-y-2">
						<div className="w-full bg-gray-200 rounded-full h-2">
							<div
								className="bg-blue-600 h-2 rounded-full transition-all duration-300"
								style={{ width: `${progress}%` }}
							></div>
						</div>
						<p className="text-xs text-gray-700">
							{stage || (loading ? "Processing..." : "Completed")}
						</p>
					</div>
				)}

				{/* Error Message */}
				{error && (
					<div className="bg-red-100 border border-red-300 text-red-800 px-4 py-3 rounded-lg">
						<p className="font-semibold">Error</p>
						<p className="text-sm mt-1">{error}</p>
					</div>
				)}

				{/* Success Message */}
				{message && (
					<div className="bg-green-100 border border-green-300 text-green-800 px-4 py-3 rounded-lg">
						<p className="font-semibold">{message}</p>
					</div>
				)}

				{/* Upload Button */}
				<button
					type="submit"
					disabled={!file || loading}
					className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
				>
					{loading ? `Processing... ${progress}%` : "Upload and Index"}
				</button>
			</form>

			{/* Info Box */}
			<div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-gray-800">
				<p>
					<strong>Note:</strong> PDFs are automatically chunked, embedded, and
					indexed. DOCX files are also supported. You can start asking questions
					immediately after upload is complete.
				</p>
			</div>
		</div>
	);
}
