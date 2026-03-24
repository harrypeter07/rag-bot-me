"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ChatBox from "@/app/components/ChatBox";
import PDFUploader from "@/app/components/PDFUploader";
import type { FormEvent } from "react";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-6xl mx-auto py-8 px-4">
        {/* Header */}
        <div className="mb-8">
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Area */}
          <div className="lg:col-span-2">
            <div className="h-screen lg:h-auto">
              <ChatBox />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* User Info Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">
                Account
              </h3>
              <div className="space-y-3">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 font-semibold uppercase">
                    Email
                  </p>
                  <p className="text-gray-800 font-mono text-sm mt-2">
                    admin@company.com
                  </p>
                </div>
                <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 p-4 rounded-lg">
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
            <PDFUploader />

            {/* Statistics Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">
                Statistics
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                  <span className="text-gray-600">Messages</span>
                  <span className="font-bold text-lg text-blue-600">0</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                  <span className="text-gray-600">Documents</span>
                  <span className="font-bold text-lg text-indigo-600">0</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Last Active</span>
                  <span className="font-bold text-lg text-green-600">Now</span>
                </div>
              </div>
            </div>

            {/* Info Card */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
              <h4 className="font-semibold text-gray-800 mb-2">
                About RAG Bot
              </h4>
              <p className="text-sm text-gray-700">
                Your Retrieval Augmented Generation chatbot for intelligent document analysis and question answering.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
