"use client";

import { useMemo, useState } from "react";
import ChatLayout from "@/components/chat/ChatLayout";
import ChatWindow, { type ChatMessage } from "@/components/chat/ChatWindow";
import ChatInput from "@/components/chat/ChatInput";
import DocumentsRail from "@/components/chat/DocumentsRail";
import type { AskResponse } from "@/app/types/chat";

export default function DashboardPage() {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [loading, setLoading] = useState(false);
	const [assistantTyping, setAssistantTyping] = useState(false);

	const recentChats = useMemo(
		() =>
			messages
				.filter((m) => m.role === "user")
				.map((m) => m.content)
				.reverse(),
		[messages],
	);

	const handleSend = async () => {
		const question = input.trim();
		if (!question || loading) return;
		setInput("");
		const userMessage: ChatMessage = {
			id: `${Date.now()}-u`,
			role: "user",
			content: question,
			timestamp: Date.now(),
		};
		setMessages((prev) => [...prev, userMessage]);
		setLoading(true);

		try {
			const response = await fetch("/api/ask", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ question }),
			});
			const data = (await response.json()) as AskResponse;
			if (!response.ok || !data.success) {
				throw new Error("error" in data ? data.error : "Failed to ask");
			}

			const botMessage: ChatMessage = {
				id: `${Date.now()}-b`,
				role: "bot",
				content: data.answer,
				timestamp: Date.now(),
				sources: (data.sources || []).map((s) => {
					const name =
						s.fileName?.trim() ||
						`Document excerpt`;
					const rel = Number(s.score);
					return {
						fileName: name,
						sourceDetail: s.sourceDetail?.trim() || undefined,
						excerpt: s.text,
						relevance: Number.isFinite(rel) ? Math.max(0, Math.min(1, rel)) : 0.5,
					};
				}),
			};
			setMessages((prev) => [...prev, botMessage]);
		} catch (error) {
			const errText = error instanceof Error ? error.message : "Unexpected error";
			setMessages((prev) => [
				...prev,
				{
					id: `${Date.now()}-e`,
					role: "bot",
					content: `I ran into an issue: ${errText}`,
					timestamp: Date.now(),
					sources: [],
				},
			]);
		} finally {
			setLoading(false);
		}
	};

	return (
		<ChatLayout
			rightPanel={<DocumentsRail />}
			recentChats={recentChats}
			onNewChat={() => setMessages([])}
			onTopicSelect={(topic) => setInput(`Tell me about ${topic}`)}
		>
			<div className="h-full flex flex-col min-h-0">
				<ChatWindow
					messages={messages}
					loading={loading}
					onSuggestionSelect={(q) => setInput(q)}
					onAssistantTypingChange={setAssistantTyping}
				/>
				<ChatInput
					value={input}
					onChange={setInput}
					onSubmit={() => void handleSend()}
					disabled={loading || assistantTyping}
				/>
				<details className="lg:hidden shrink-0 border-t border-brand-border bg-brand-white rounded-none">
					<summary className="px-4 py-3 text-sm font-semibold text-brand-black cursor-pointer list-none flex items-center justify-between">
						<span>Upload &amp; indexed documents</span>
						<span className="text-brand-gray-mid text-xs">▼</span>
					</summary>
					<DocumentsRail variant="embedded" />
				</details>
			</div>
		</ChatLayout>
	);
}
