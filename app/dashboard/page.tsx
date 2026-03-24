"use client";

import { useMemo, useState } from "react";
import ChatLayout from "@/components/chat/ChatLayout";
import ChatWindow, { type ChatMessage } from "@/components/chat/ChatWindow";
import ChatInput from "@/components/chat/ChatInput";
import type { AskResponse } from "@/app/types/chat";

export default function DashboardPage() {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [loading, setLoading] = useState(false);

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
				sources: (data.sources || []).map((s, idx) => ({
					title: `Source ${idx + 1}`,
					excerpt: s.text,
					relevance: Math.max(0, Math.min(1, s.score ?? 0)),
				})),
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
			recentChats={recentChats}
			onNewChat={() => setMessages([])}
			onTopicSelect={(topic) => setInput(`Tell me about ${topic}`)}
		>
			<div className="h-full flex flex-col">
				<ChatWindow
					messages={messages}
					loading={loading}
					onSuggestionSelect={(q) => setInput(q)}
				/>
				<ChatInput
					value={input}
					onChange={setInput}
					onSubmit={() => void handleSend()}
					disabled={loading}
				/>
			</div>
		</ChatLayout>
	);
}
