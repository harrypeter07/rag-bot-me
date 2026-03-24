"use client";

import { useState } from "react";
import type { UploadResponse } from "@/app/types/chat";

export default function PDFUploader() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== "application/pdf") {
        setError("Please upload a PDF file");
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setError(null);
      setMessage(null);
    }
  };

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a PDF file");
      return;
    }

    setLoading(true);
    setProgress(0);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      setProgress(30);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      setProgress(70);

      if (!response.ok) {
        const errorData = (await response.json()) as UploadResponse;
        throw new Error(
          "error" in errorData
            ? errorData.error
            : "Upload failed with unknown error"
        );
      }

      const data = (await response.json()) as UploadResponse;

      if (!data.success) {
        throw new Error("error" in data ? data.error : "Upload failed");
      }

      setMessage(
        `✓ ${("chunksProcessed" in data && data.chunksProcessed) || 0} chunks processed and uploaded!`
      );
      setFile(null);
      setProgress(100);

      // Reset after 2 seconds
      setTimeout(() => {
        setMessage(null);
        setProgress(0);
      }, 2000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Upload failed";
      setError(errorMessage);
      setProgress(0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h3 className="text-xl font-bold text-gray-800 mb-4">Upload PDF</h3>

      <form onSubmit={handleUpload} className="space-y-4">
        {/* File Input */}
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-blue-500 transition-colors">
          <input
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            disabled={loading}
            className="w-full"
          />
          {file && (
            <p className="text-sm text-gray-600 mt-2">
              📄 Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        {/* Progress Bar */}
        {progress > 0 && (
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            ></div>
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
          {loading ? `Uploading... ${progress}%` : "Upload PDF"}
        </button>
      </form>

      {/* Info Box */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-gray-700">
        <p>
          <strong>Note:</strong> PDFs are automatically chunked, embedded, and
          indexed. You can start asking questions about them immediately after
          upload.
        </p>
      </div>
    </div>
  );
}
