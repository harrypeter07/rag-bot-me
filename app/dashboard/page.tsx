"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ChatLayout from "@/components/chat/ChatLayout";
import ChatWindow, { type ChatMessage } from "@/components/chat/ChatWindow";
import ChatInput from "@/components/chat/ChatInput";
import DocumentsRail from "@/components/chat/DocumentsRail";
import type { AskResponse } from "@/app/types/chat";
import type { User } from "@/app/types/auth";

/** Avoid mounting two document rails (and two file uploaders) on lg+ viewports. */
function useIsDesktopLg() {
	const [lg, setLg] = useState(false);
	useLayoutEffect(() => {
		const mq = window.matchMedia("(min-width: 1024px)");
		const sync = () => setLg(mq.matches);
		sync();
		mq.addEventListener("change", sync);
		return () => mq.removeEventListener("change", sync);
	}, []);
	return lg;
}

export default function DashboardPage() {
	const router = useRouter();
	const isDesktopLg = useIsDesktopLg();
	const [user, setUser] = useState<User | null>(null);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [input, setInput] = useState("");
	const [loading, setLoading] = useState(false);
	const [assistantTyping, setAssistantTyping] = useState(false);
	const [memoryClearedNotice, setMemoryClearedNotice] = useState(false);
	const MEMORY_KEY = "ragbot_user_memory_v1";

	type SessionMemory = {
		userName?: string;
		lastUserQuestion?: string;
		lastAssistantAnswer?: string;
		recentTopic?: string;
	};

	const safeReadUserMemory = (): SessionMemory | undefined => {
		try {
			const raw = window.sessionStorage.getItem(MEMORY_KEY);
			if (!raw) return undefined;
			const parsed = JSON.parse(raw) as SessionMemory;
			return parsed && typeof parsed === "object" ? parsed : undefined;
		} catch {
			return undefined;
		}
	};

	const safeWriteSessionMemory = (patch: SessionMemory) => {
		try {
			const prev = safeReadUserMemory() ?? {};
			const next = { ...prev, ...patch };
			window.sessionStorage.setItem(
				MEMORY_KEY,
				JSON.stringify(next),
			);
		} catch {
			// ignore
		}
	};

	const extractUserNameFromText = (text: string): string | null => {
		// Very small heuristic: "i am X", "i'm X", "my name is X"
		const m = text
			.trim()
			.match(/\b(?:i am|i'm|im|my name is)\s+([A-Za-z][A-Za-z\s-]{0,40})/i);
		if (!m) return null;
		const cleaned = m[1].replace(/[^A-Za-z\s-]/g, "").trim();
		if (!cleaned) return null;
		// Keep it short (first 3 words max).
		const parts = cleaned.split(/\s+/).filter(Boolean).slice(0, 3);
		return parts.join(" ");
	};

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			try {
				const res = await fetch("/api/auth/session", { cache: "no-store" });
				if (res.status === 401) {
					router.replace("/login");
					return;
				}
				const data = (await res.json()) as {
					authenticated?: boolean;
					user?: User;
				};
				if (!cancelled && data.authenticated && data.user) {
					setUser(data.user);
				}
			} catch {
				// ignore
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [router]);

	const handleLogout = async () => {
		try {
			await fetch("/api/auth/logout", { method: "POST" });
		} finally {
			setUser(null);
			router.push("/login");
			router.refresh();
		}
	};

	const submitQuestion = async (rawQuestion: string) => {
		const question = rawQuestion.trim();
		if (!question || loading) return;
		// Minimal chat memory sent to the backend for follow-up retrieval.
		const history = messages
			.slice(-6)
			.map((m) => ({
				role: m.role === "bot" ? "assistant" : "user",
				content: m.content,
			}))
			.filter((h) => h.content.trim().length > 0);

		// Lightweight session memory for conversational continuity.
		const existingMemory = safeReadUserMemory();
		const extractedName = extractUserNameFromText(question);
		const nextMemory: SessionMemory = {
			...(existingMemory ?? {}),
			lastUserQuestion: question,
			...(extractedName ? { userName: extractedName } : {}),
			// Keep a short topic hint; backend uses this for vague follow-ups like "more".
			recentTopic:
				question.length > 120 ? question.slice(0, 120).trim() : question,
		};
		safeWriteSessionMemory(nextMemory);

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
				body: JSON.stringify({ question, history, memory: nextMemory }),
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
			safeWriteSessionMemory({
				lastAssistantAnswer:
					data.answer.length > 240 ? `${data.answer.slice(0, 240)}...` : data.answer,
			});
		} catch (error) {
			const errText = error instanceof Error ? error.message : "Unexpected error";
			const safeErr =
				errText.toLowerCase().includes("qdrant") || errText.toLowerCase().includes("fetch")
					? "An error occurred while searching policy documents. Please retry."
					: errText;
			setMessages((prev) => [
				...prev,
				{
					id: `${Date.now()}-e`,
					role: "bot",
					content: `I ran into an issue: ${safeErr}`,
					timestamp: Date.now(),
					sources: [],
					retryQuestion: question,
				},
			]);
		} finally {
			setLoading(false);
		}
	};

	const handleSend = async () => {
		await submitQuestion(input);
	};

	const handleNewChat = () => {
		// Clear both visible chat and lightweight user memory.
		setMessages([]);
		try {
			window.sessionStorage.removeItem(MEMORY_KEY);
		} catch {
			// ignore
		}
		setMemoryClearedNotice(true);
		window.setTimeout(() => setMemoryClearedNotice(false), 2200);
	};

	return (
		<ChatLayout
			onNewChat={handleNewChat}
			user={user}
			onLogout={handleLogout}
			rightPanel={user?.role === "admin" ? <DocumentsRail /> : null}
		>
			<div className="h-full flex flex-col min-h-0">
				{memoryClearedNotice ? (
					<div className="fixed top-16 md:top-20 right-4 z-70 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm">
						Memory cleared
					</div>
				) : null}
				<ChatWindow
					messages={messages}
					loading={loading}
					onSuggestionSelect={(q) => setInput(q)}
					onRetryQuestion={(q) => void submitQuestion(q)}
					onAssistantTypingChange={setAssistantTyping}
				/>
				<ChatInput
					value={input}
					onChange={setInput}
					onSubmit={() => void handleSend()}
					disabled={loading || assistantTyping}
				/>
				{user?.role === "admin" && !isDesktopLg ? (
					<details className="lg:hidden shrink-0 border-t border-brand-border bg-brand-white rounded-none">
						<summary className="px-4 py-3 text-sm font-semibold text-brand-black cursor-pointer list-none flex items-center justify-between">
							<span>Upload &amp; indexed documents</span>
							<span className="text-brand-gray-mid text-xs">▼</span>
						</summary>
						<DocumentsRail variant="embedded" />
					</details>
				) : null}
			</div>
		</ChatLayout>
	);
}
