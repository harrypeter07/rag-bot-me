"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import type { ChatMessage, AskResponse } from "@/app/types/chat";

interface ChatBoxProps {
	onMessagesChange?: (count: number) => void;
}

export default function ChatBox({ onMessagesChange }: ChatBoxProps) {
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [typingMessageId, setTypingMessageId] = useState<string | null>(null);
	const [typedCharCount, setTypedCharCount] = useState<Record<string, number>>({});
	const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>(
		{},
	);
	const messagesEndRef = useRef<HTMLDivElement>(null);

	// Auto-scroll to latest message
	const scrollToBottom = () => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	useEffect(() => {
		scrollToBottom();
	}, [messages, typedCharCount, loading]);

	useEffect(() => {
		onMessagesChange?.(messages.length);
	}, [messages.length, onMessagesChange]);

	useEffect(() => {
		if (!typingMessageId) return;
		const message = messages.find((m) => m.id === typingMessageId);
		if (!message) {
			setTypingMessageId(null);
			return;
		}

		const interval = setInterval(() => {
			setTypedCharCount((prev) => {
				const current = prev[typingMessageId] ?? 0;
				const next = Math.min(current + 4, message.content.length);
				if (next >= message.content.length) {
					setTypingMessageId(null);
				}
				return { ...prev, [typingMessageId]: next };
			});
		}, 16);

		return () => clearInterval(interval);
	}, [typingMessageId, messages]);

	const renderInline = (text: string) => {
		const segments = text.split(/(\*\*.*?\*\*)/g).filter(Boolean);
		return segments.map((segment, idx) => {
			if (segment.startsWith("**") && segment.endsWith("**")) {
				return <strong key={idx}>{segment.slice(2, -2)}</strong>;
			}
			return <span key={idx}>{segment}</span>;
		});
	};

	const renderFormattedContent = (text: string) => {
		const lines = text.split(/\r?\n/);
		return (
			<div className="space-y-2 leading-relaxed">
				{lines.map((line, idx) => {
					const trimmed = line.trim();
					if (!trimmed) return <div key={idx} className="h-2" />;

					if (/^(\*|-)\s+/.test(trimmed)) {
						const value = trimmed.replace(/^(\*|-)\s+/, "");
						return (
							<div key={idx} className="flex gap-2">
								<span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-current opacity-70" />
								<p className="wrap-break-word">{renderInline(value)}</p>
							</div>
						);
					}

					if (/^\d+\.\s+/.test(trimmed)) {
						const value = trimmed.replace(/^(\d+\.)\s+/, "$1 ");
						return (
							<p key={idx} className="wrap-break-word">
								{renderInline(value)}
							</p>
						);
					}

					return (
						<p key={idx} className="wrap-break-word">
							{renderInline(trimmed)}
						</p>
					);
				})}
			</div>
		);
	};

	const getDisplayedContent = (message: ChatMessage): string => {
		if (message.role !== "assistant") return message.content;
		const chars = typedCharCount[message.id];
		if (typeof chars !== "number") return message.content;
		return message.content.slice(0, chars);
	};

	const handleSendMessage = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!input.trim()) {
			return;
		}

		const userQuestion = input.trim();
		setInput("");
		setError(null);

		// Add user message to chat
		const userMessage: ChatMessage = {
			id: Date.now().toString(),
			role: "user",
			content: userQuestion,
			timestamp: Date.now(),
		};

		setMessages((prev) => [...prev, userMessage]);
		setLoading(true);

		try {
			const response = await fetch("/api/ask", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ question: userQuestion }),
			});

			if (!response.ok) {
				throw new Error(`HTTP error! status: ${response.status}`);
			}

			const data = (await response.json()) as AskResponse;

			if (!data.success) {
				throw new Error(data.error);
			}

			// Add assistant message
			const assistantMessage: ChatMessage = {
				id: (Date.now() + 1).toString(),
				role: "assistant",
				content: data.answer,
				timestamp: Date.now(),
				sources: data.sources,
			};

			setTypedCharCount((prev) => ({ ...prev, [assistantMessage.id]: 0 }));
			setTypingMessageId(assistantMessage.id);
			setMessages((prev) => [...prev, assistantMessage]);
		} catch (err) {
			const errorMessage =
				err instanceof Error ? err.message : "An error occurred";
			setError(errorMessage);

			// Add error message to chat
			const errorChatMessage: ChatMessage = {
				id: (Date.now() + 1).toString(),
				role: "assistant",
				content: `Error: ${errorMessage}`,
				timestamp: Date.now(),
			};

			setTypedCharCount((prev) => ({ ...prev, [errorChatMessage.id]: 0 }));
			setTypingMessageId(errorChatMessage.id);
			setMessages((prev) => [...prev, errorChatMessage]);
		} finally {
			setLoading(false);
		}
	};

	const handleClearChat = () => {
		setMessages([]);
		setError(null);
		setInput("");
		setTypingMessageId(null);
		setTypedCharCount({});
		setExpandedSources({});
	};

	const toggleSources = (messageId: string) => {
		setExpandedSources((prev) => ({
			...prev,
			[messageId]: !prev[messageId],
		}));
	};

	const canSend = useMemo(
		() => !loading && !typingMessageId && !!input.trim(),
		[loading, typingMessageId, input],
	);

	return (
		<div className="flex flex-col h-full min-h-0 bg-white rounded-xl shadow-lg overflow-hidden">
			{/* Header */}
			<div className="border-b border-gray-200 p-4 bg-linear-to-r from-blue-600 to-indigo-600">
				<div className="flex items-center justify-between">
					<h2 className="text-xl font-bold text-white">RAG Assistant</h2>
					<button
						onClick={handleClearChat}
						className="text-sm bg-white/20 hover:bg-white/30 text-white px-3 py-1 rounded-md transition-colors"
						title="Clear chat history"
					>
						Clear
					</button>
				</div>
			</div>

			{/* Messages Container */}
			<div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4 bg-linear-to-b from-gray-50 to-white">
				{messages.length === 0 ? (
					<div className="h-full flex items-center justify-center text-center">
						<div>
							<div className="text-5xl mb-4">💬</div>
							<p className="text-gray-800 text-lg font-semibold">
								Start a conversation by asking a question
							</p>
							<p className="text-gray-700 text-sm mt-2">
								Your questions will search through company documents
							</p>
						</div>
					</div>
				) : (
					<>
						{messages.map((message) => (
							<div
								key={message.id}
								className={`flex ${
									message.role === "user" ? "justify-end" : "justify-start"
								} animate-fadeIn`}
							>
								<div
									className={`max-w-xs lg:max-w-md xl:max-w-lg px-4 py-3 rounded-lg ${
										message.role === "user"
											? "bg-blue-600 text-white rounded-br-none"
											: "bg-gray-200 text-gray-800 rounded-bl-none"
									}`}
								>
									{renderFormattedContent(getDisplayedContent(message))}

									{/* Sources */}
									{message.sources && message.sources.length > 0 && (
										<div className="mt-3 pt-3 border-t border-gray-400/60 text-sm">
											<button
												type="button"
												onClick={() => toggleSources(message.id)}
												className="w-full flex items-center justify-between text-left text-xs font-semibold opacity-80 hover:opacity-100 transition-opacity"
											>
												<span>
													{expandedSources[message.id]
														? "Hide sources"
														: `Show sources (${Math.min(
																message.sources.length,
																3,
															)})`}
												</span>
												<span>{expandedSources[message.id] ? "▴" : "▾"}</span>
											</button>

											{expandedSources[message.id] && (
												<ul className="space-y-1 mt-2">
													{message.sources.slice(0, 3).map((source, idx) => (
														<li
															key={idx}
															className="text-xs opacity-75 line-clamp-3"
														>
															• {source.text}
														</li>
													))}
												</ul>
											)}
										</div>
									)}

									<div className="text-xs mt-2 opacity-70">
										{new Date(message.timestamp).toLocaleTimeString()}
									</div>
								</div>
							</div>
						))}

						{loading && (
							<div className="flex justify-start">
								<div className="bg-gray-200 text-gray-800 px-4 py-3 rounded-lg rounded-bl-none">
									<div className="flex gap-2 items-center">
										<div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce"></div>
										<div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce animation-delay-100"></div>
										<div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce animation-delay-200"></div>
									</div>
									<p className="text-sm mt-2">Thinking...</p>
								</div>
							</div>
						)}

						{error && (
							<div className="flex justify-start">
								<div className="bg-red-100 text-red-800 px-4 py-3 rounded-lg rounded-bl-none border border-red-300">
									<p className="text-sm font-semibold">Error</p>
									<p className="text-sm mt-1">{error}</p>
								</div>
							</div>
						)}

						<div ref={messagesEndRef} />
					</>
				)}
			</div>

			{/* Input Area */}
			<form
				onSubmit={handleSendMessage}
				className="border-t border-gray-200 p-4 bg-white"
			>
				<div className="flex gap-3">
					<input
						type="text"
						value={input}
						onChange={(e) => setInput(e.target.value)}
						placeholder="Ask your question..."
						disabled={loading || !!typingMessageId}
						className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors text-gray-800 placeholder-gray-500"
					/>
					<button
						type="submit"
						disabled={!canSend}
						className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md hover:shadow-lg disabled:cursor-not-allowed"
					>
						{loading ? "..." : typingMessageId ? "Typing..." : "Send"}
					</button>
				</div>
			</form>

			<style jsx>{`
				@keyframes fadeIn {
					from {
						opacity: 0;
						transform: translateY(10px);
					}
					to {
						opacity: 1;
						transform: translateY(0);
					}
				}

				.animate-fadeIn {
					animation: fadeIn 0.3s ease-in-out;
				}

				.animation-delay-100 {
					animation-delay: 0.1s;
				}

				.animation-delay-200 {
					animation-delay: 0.2s;
				}
			`}</style>
		</div>
	);
}
