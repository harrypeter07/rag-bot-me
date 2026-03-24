"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ChatBox from "@/app/components/ChatBox";
import PDFUploader from "@/app/components/PDFUploader";
import type { FormEvent } from "react";
import type { DocumentsResponse, DocumentSummary } from "@/app/types/chat";

export default function DashboardPage() {
	const router = useRouter();
	const [loading, setLoading] = useState(false);
	const [messageCount, setMessageCount] = useState(0);
	const [documents, setDocuments] = useState<DocumentSummary[]>([]);
	const [docsLoading, setDocsLoading] = useState(true);
	const [docsError, setDocsError] = useState<string | null>(null);
	const [totalChunks, setTotalChunks] = useState(0);

	const fetchDocuments = useCallback(async () => {
		setDocsLoading(true);
		setDocsError(null);
		try {
			const response = await fetch("/api/documents", { cache: "no-store" });
			const data = (await response.json()) as DocumentsResponse;
			if (!response.ok || !data.success) {
				throw new Error("error" in data ? data.error : "Failed to fetch documents");
			}
			setDocuments(data.documents);
			setTotalChunks(data.totalChunks);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : "Failed to fetch documents";
			setDocsError(errorMessage);
		} finally {
			setDocsLoading(false);
		}
	}, []);

	useEffect(() => {
		void fetchDocuments();
	}, [fetchDocuments]);

	const latestUploadText = useMemo(() => {
		const firstWithDate = documents.find((doc) => !!doc.uploadedAt);
		if (!firstWithDate?.uploadedAt) return "N/A";
		return new Date(firstWithDate.uploadedAt).toLocaleString();
	}, [documents]);

	const handleLogout = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setLoading(true);

		try {
			const response = await fetch("/api/auth/logout", {
				method: "POST",
			});

			if (response.ok) {
				// Redirect to login after successful logout
				router.push("/login");
			}
		} catch (error) {
			console.error("Logout error:", error);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="h-screen overflow-hidden bg-linear-to-br from-blue-50 to-indigo-100">
			<div className="max-w-6xl mx-auto h-full py-6 px-4 flex flex-col">
				{/* Header */}
				<div className="mb-6 shrink-0">
					<div className="flex items-center justify-between">
						<div>
							<h1 className="text-4xl font-bold text-gray-800 mb-2">
								Dashboard
							</h1>
							<p className="text-gray-600">
								Welcome to RAG Bot - Your Intelligent Assistant
							</p>
						</div>
						<form onSubmit={handleLogout}>
							<button
								type="submit"
								disabled={loading}
								className="bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md"
							>
								{loading ? "Logging out..." : "Logout"}
							</button>
						</form>
					</div>
				</div>

				{/* Main Content Grid */}
				<div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
					{/* Chat Area */}
					<div className="lg:col-span-2 min-h-0">
						<div className="h-full min-h-0">
							<ChatBox onMessagesChange={setMessageCount} />
						</div>
					</div>

					{/* Sidebar */}
					<div className="space-y-6 overflow-y-auto pr-1">
						{/* User Info Card */}
						<div className="bg-white rounded-xl shadow-lg p-6">
							<h3 className="text-xl font-bold text-gray-800 mb-4">Account</h3>
							<div className="space-y-3">
								<div className="bg-linear-to-br from-blue-50 to-blue-100 p-4 rounded-lg">
									<p className="text-xs text-gray-600 font-semibold uppercase">
										Email
									</p>
									<p className="text-gray-800 font-mono text-sm mt-2">
										admin@company.com
									</p>
								</div>
								<div className="bg-linear-to-br from-indigo-50 to-indigo-100 p-4 rounded-lg">
									<p className="text-xs text-gray-600 font-semibold uppercase">
										Status
									</p>
									<p className="text-lg font-bold text-green-600 mt-2">
										Active
									</p>
								</div>
							</div>
						</div>

						{/* PDF Upload Card */}
						<PDFUploader onUploadComplete={fetchDocuments} />

						{/* Statistics Card */}
						<div className="bg-white rounded-xl shadow-lg p-6">
							<h3 className="text-xl font-bold text-gray-800 mb-4">
								Statistics
							</h3>
							<div className="space-y-3">
								<div className="flex justify-between items-center pb-3 border-b border-gray-200">
									<span className="text-gray-600">Messages</span>
									<span className="font-bold text-lg text-blue-600">
										{messageCount}
									</span>
								</div>
								<div className="flex justify-between items-center pb-3 border-b border-gray-200">
									<span className="text-gray-600">Documents</span>
									<span className="font-bold text-lg text-indigo-600">
										{documents.length}
									</span>
								</div>
								<div className="flex justify-between items-center pb-3 border-b border-gray-200">
									<span className="text-gray-600">Total Chunks</span>
									<span className="font-bold text-lg text-purple-600">
										{totalChunks}
									</span>
								</div>
								<div className="flex justify-between items-center">
									<span className="text-gray-600">Last Upload</span>
									<span className="font-bold text-sm text-green-700 text-right max-w-[170px]">
										{latestUploadText}
									</span>
								</div>
							</div>
						</div>

						{/* Uploaded Documents */}
						<div className="bg-white rounded-xl shadow-lg p-6">
							<div className="flex items-center justify-between mb-4">
								<h3 className="text-xl font-bold text-gray-800">
									Uploaded Documents
								</h3>
								<button
									type="button"
									onClick={() => void fetchDocuments()}
									className="text-xs px-2 py-1 rounded border border-gray-300 hover:bg-gray-50 text-gray-700"
								>
									Refresh
								</button>
							</div>

							{docsLoading ? (
								<p className="text-sm text-gray-600">Loading documents...</p>
							) : docsError ? (
								<p className="text-sm text-red-700">{docsError}</p>
							) : documents.length === 0 ? (
								<p className="text-sm text-gray-600">No documents indexed yet.</p>
							) : (
								<ul className="space-y-3 max-h-56 overflow-y-auto pr-1">
									{documents.map((doc) => (
										<li
											key={doc.fileName}
											className="border border-gray-200 rounded-lg p-3"
										>
											<p className="text-sm font-semibold text-gray-800 break-all">
												{doc.fileName}
											</p>
											<p className="text-xs text-gray-600 mt-1">
												Chunks: {doc.chunkCount}
											</p>
											<p className="text-xs text-gray-600">
												Uploaded:{" "}
												{doc.uploadedAt
													? new Date(doc.uploadedAt).toLocaleString()
													: "Unknown"}
											</p>
										</li>
									))}
								</ul>
							)}
						</div>

						{/* Info Card */}
						<div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
							<h4 className="font-semibold text-gray-800 mb-2">
								About RAG Bot
							</h4>
							<p className="text-sm text-gray-700">
								Your Retrieval Augmented Generation chatbot for intelligent
								document analysis and question answering.
							</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
