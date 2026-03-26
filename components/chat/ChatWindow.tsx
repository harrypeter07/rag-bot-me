// Bridgestone AI — ChatWindow
"use client";

import { useEffect, useRef, useState, startTransition } from "react";
import MessageBubble from "./MessageBubble";
import SuggestedChips from "./SuggestedChips";
import TypingIndicator from "./TypingIndicator";
import type { SourcePanelItem } from "./SourcePanel";

export interface ChatMessage {
	id: string;
	role: "user" | "bot";
	content: string;
	timestamp: number;
	sources?: SourcePanelItem[];
	retryQuestion?: string;
}

interface ChatWindowProps {
	messages: ChatMessage[];
	loading: boolean;
	onSuggestionSelect: (value: string) => void;
	onCopy?: (text: string) => void;
	onRetryQuestion?: (question: string) => void;
	/** Fired when the typewriter effect is animating the latest bot reply */
	onAssistantTypingChange?: (typing: boolean) => void;
}

export default function ChatWindow({
	messages,
	loading,
	onSuggestionSelect,
	onCopy,
	onRetryQuestion,
	onAssistantTypingChange,
}: ChatWindowProps) {
	const empty = messages.length === 0;
	const [typingMessageId, setTypingMessageId] = useState<string | null>(null);
	const [typedCharCount, setTypedCharCount] = useState<Record<string, number>>({});
	const prevMessageCountRef = useRef(0);
	const endRef = useRef<HTMLDivElement | null>(null);

	// Start typewriter when a new bot message is appended
	useEffect(() => {
		if (messages.length === 0) {
			prevMessageCountRef.current = 0;
			startTransition(() => {
				setTypingMessageId(null);
				setTypedCharCount({});
			});
			return;
		}

		if (messages.length > prevMessageCountRef.current) {
			const last = messages[messages.length - 1];
			if (last.role === "bot") {
				startTransition(() => {
					setTypedCharCount((p) => ({ ...p, [last.id]: 0 }));
					setTypingMessageId(last.id);
				});
			}
		}
		prevMessageCountRef.current = messages.length;
	}, [messages]);

	useEffect(() => {
		onAssistantTypingChange?.(typingMessageId !== null);
	}, [typingMessageId, onAssistantTypingChange]);

	// Auto-scroll to the latest message when a new message arrives.
	useEffect(() => {
		if (messages.length === 0) return;
		queueMicrotask(() => {
			endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
		});
	}, [messages.length, loading]);

	useEffect(() => {
		if (!typingMessageId) return;
		const message = messages.find(
			(m) => m.id === typingMessageId && m.role === "bot",
		);
		if (!message) {
			startTransition(() => setTypingMessageId(null));
			return;
		}

		const interval = setInterval(() => {
			setTypedCharCount((prev) => {
				const current = prev[typingMessageId] ?? 0;
				const next = Math.min(current + 4, message.content.length);
				const done = next >= message.content.length;
				if (done) {
					queueMicrotask(() => {
						startTransition(() => setTypingMessageId(null));
					});
				}
				return { ...prev, [typingMessageId]: next };
			});
		}, 16);

		return () => clearInterval(interval);
	}, [typingMessageId, messages]);

	const getDisplayedContent = (message: ChatMessage): string | undefined => {
		if (message.role !== "bot") return undefined;
		const chars = typedCharCount[message.id];
		if (typeof chars !== "number") return undefined;
		return message.content.slice(0, chars);
	};

	return (
		<div className="flex-1 min-h-0 overflow-y-auto chat-scrollbar px-3 md:px-6 pb-32 text-brand-black">
			<div className="max-w-[780px] mx-auto pt-8 md:pt-10">
				{empty ? (
					<div className="min-h-[60vh] grid place-items-center text-center">
						<div>
							<img
								src="/logoimg.svg"
								alt="Bridgestone"
								className="h-12 w-auto mx-auto mb-4"
								draggable={false}
							/>
							<h2 className="text-[22px] font-extrabold text-brand-black">
								How can we help you today?
							</h2>
							<p className="mt-2 text-sm text-brand-gray-mid max-w-[420px] mx-auto">
								Ask anything about Bridgestone policies, leave rules, reimbursements,
								WFH guidelines, and safety protocols.
							</p>
							<div className="mt-6">
								<SuggestedChips variant="welcome" onSelect={onSuggestionSelect} />
							</div>
						</div>
					</div>
				) : (
					<div className="space-y-5">
						{messages.map((m, idx) => (
							<div key={m.id} className="animate-messageIn">
								<MessageBubble
									role={m.role}
									content={m.content}
									displayContent={getDisplayedContent(m)}
									timestamp={m.timestamp}
									sources={m.sources ?? []}
									onCopy={onCopy}
									onRetry={
										m.retryQuestion
											? () => onRetryQuestion?.(m.retryQuestion as string)
											: undefined
									}
								/>
								{m.role === "bot" && idx === messages.length - 1 && !loading && (
									<div className="mt-2 ml-10 max-sm:ml-0">
										<SuggestedChips variant="inline" onSelect={onSuggestionSelect} />
									</div>
								)}
							</div>
						))}
						{loading && <TypingIndicator />}
					</div>
				)}
				<div ref={endRef} />
			</div>
		</div>
	);
}
