// Bridgestone AI — MessageBubble
"use client";

import { Fragment, useMemo, useState } from "react";
import type { ReactNode } from "react";
import SourcePanel, { type SourcePanelItem } from "./SourcePanel";

interface MessageBubbleProps {
	role: "user" | "bot";
	content: string;
	/** When set, only this substring is rendered (typing effect). */
	displayContent?: string;
	timestamp: number;
	sources?: SourcePanelItem[];
	onCopy?: (text: string) => void;
	onRetry?: () => void;
}

const BULLET_RING = [
	"bg-[#E31837]",
	"bg-emerald-500",
	"bg-sky-500",
	"bg-amber-500",
];

/** Renders `**bold**` as <strong>; leaves odd/unmatched ** as text. */
function renderInlineWithBold(text: string, keyPrefix: string): ReactNode[] {
	const parts = text.split(/(\*\*[^*]*\*\*)/g);
	return parts.map((part, i) => {
		if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
			return (
				<strong
					key={`${keyPrefix}-b-${i}`}
					className="font-semibold text-[#1A1A1A]"
				>
					{part.slice(2, -2)}
				</strong>
			);
		}
		return <Fragment key={`${keyPrefix}-t-${i}`}>{part}</Fragment>;
	});
}

function listLineContent(raw: string): string {
	const t = raw.trimStart();
	const m = t.match(/^(?:[-*•]\s+|\d+\.\s+)([\s\S]*)$/);
	return m ? m[1] ?? "" : raw;
}

function isListLine(line: string): boolean {
	const t = line.trimStart();
	if (t.startsWith("**")) return false;
	return /^(?:[-*•]\s+|\d+\.\s+)/.test(t);
}

function formatMarkdown(text: string) {
	const lines = text.split("\n");
	const blocks: ReactNode[] = [];
	let listItems: string[] = [];
	let listStartKey = 0;

	const flushList = () => {
		if (listItems.length === 0) return;
		const key = `ul-${listStartKey}`;
		blocks.push(
			<ul key={key} className="my-2 space-y-2 pl-0 list-none">
				{listItems.map((item, idx) => (
					<li key={`${key}-li-${idx}`} className="flex gap-2.5 items-start">
						<span
							className={`mt-2 h-2 w-2 shrink-0 rounded-full ${BULLET_RING[idx % BULLET_RING.length]}`}
							aria-hidden
						/>
						<span className="min-w-0 flex-1 text-brand-black leading-relaxed">
							{renderInlineWithBold(listLineContent(item), `${key}-li-${idx}`)}
						</span>
					</li>
				))},
			</ul>,
		);
		listItems = [];
	};

	lines.forEach((line, i) => {
		if (isListLine(line)) {
			if (listItems.length === 0) listStartKey = i;
			listItems.push(line);
			return;
		}
		flushList();
		const trimmed = line.trim();
		if (trimmed === "") {
			blocks.push(<div key={`sp-${i}`} className="h-2" />);
			return;
		}
		blocks.push(
			<p key={`p-${i}`} className="text-brand-black leading-relaxed">
				{renderInlineWithBold(line, `p-${i}`)}
			</p>,
		);
	});
	flushList();
	return blocks;
}

export default function MessageBubble({
	role,
	content,
	displayContent,
	timestamp,
	sources = [],
	onCopy,
	onRetry,
}: MessageBubbleProps) {
	const [copied, setCopied] = useState(false);
	const [vote, setVote] = useState<"up" | "down" | null>(null);
	const [feedback, setFeedback] = useState<string | null>(null);
	const isBot = role === "bot";
	const shown = displayContent ?? content;

	const timeText = useMemo(
		() =>
			new Date(timestamp).toLocaleTimeString([], {
				hour: "2-digit",
				minute: "2-digit",
			}),
		[timestamp],
	);

	const copy = async () => {
		await navigator.clipboard.writeText(content);
		setCopied(true);
		onCopy?.(content);
		setTimeout(() => setCopied(false), 2000);
	};

	const sendVote = (dir: "up" | "down") => {
		setVote(dir);
		setFeedback(
			dir === "up"
				? "Thanks — glad this helped."
				: "Thanks — we’ll use this to improve answers.",
		);
		window.setTimeout(() => setFeedback(null), 4000);
	};

	return (
		<div className={isBot ? "flex items-start gap-2" : "flex justify-end"}>
			{isBot && (
				<div className="w-8 h-8 shrink-0 rounded-full bg-white border border-brand-border overflow-hidden grid place-items-center mt-1 shadow-sm">
					<img
						src="/favicon.png"
						alt="Bridgestone"
						className="w-5 h-5 object-contain"
						draggable={false}
					/>
				</div>
			)}
			<div
				className={
					isBot
						? "max-w-[78%] min-w-0 sm:max-w-[78%] max-sm:max-w-[88%]"
						: "max-w-[72%] min-w-0 sm:max-w-[72%] max-sm:max-w-[88%]"
				}
			>
				<p
					className={`text-[11px] mb-1 ${
						isBot ? "text-left text-brand-gray-mid" : "text-right text-brand-gray-mid"
					}`}
				>
					{timeText}
				</p>
				<div
					className={`border p-4 text-[15px] leading-[1.65] ${
						isBot
							? "bg-white border-brand-border rounded-[16px_16px_16px_4px] shadow-[0_1px_3px_rgba(0,0,0,0.05)] text-brand-black"
							: "bg-brand-red-tint border-[#FADADD] rounded-[16px_16px_4px_16px] text-brand-black"
					}`}
				>
					<div className="space-y-1 text-brand-black [&_p]:text-brand-black [&_li]:text-brand-black">
						{formatMarkdown(shown)}
					</div>
					{isBot && sources.length > 0 && <SourcePanel sources={sources} />}
					{isBot && (
						<div className="mt-3 space-y-2">
							<div className="flex flex-wrap items-center gap-2">
								<button
									type="button"
									disabled={vote !== null}
									onClick={() => sendVote("up")}
									aria-pressed={vote === "up"}
									aria-label="Helpful response"
									className={`w-9 h-9 rounded-full text-base transition-all duration-150 ${
										vote === "up"
											? "bg-emerald-100 text-emerald-800 ring-2 ring-emerald-400"
											: vote !== null
												? "opacity-40 cursor-not-allowed text-zinc-400"
												: "text-brand-gray-mid hover:text-[#E31837] hover:bg-[#FFF0F2]"
									}`}
								>
									👍
								</button>
								<button
									type="button"
									disabled={vote !== null}
									onClick={() => sendVote("down")}
									aria-pressed={vote === "down"}
									aria-label="Not helpful"
									className={`w-9 h-9 rounded-full text-base transition-all duration-150 ${
										vote === "down"
											? "bg-amber-100 text-amber-900 ring-2 ring-amber-400"
											: vote !== null
												? "opacity-40 cursor-not-allowed text-zinc-400"
												: "text-brand-gray-mid hover:text-[#E31837] hover:bg-[#FFF0F2]"
									}`}
								>
									👎
								</button>
								<button
									type="button"
									onClick={copy}
									aria-label="Copy message"
									className={`w-9 h-9 rounded-full text-base transition-all duration-150 ${
										copied
											? "bg-emerald-50 text-emerald-700 ring-2 ring-emerald-300"
											: "text-brand-gray-mid hover:text-[#E31837] hover:bg-[#FFF0F2]"
									}`}
								>
									📋
								</button>
								{copied && (
									<span className="text-xs font-medium text-emerald-700" role="status">
										Copied to clipboard
									</span>
								)}
								{onRetry && (
									<button
										type="button"
										onClick={onRetry}
										className="h-8 px-3 rounded-md text-xs font-semibold bg-[#E31837] text-white hover:bg-[#B8122B] transition-colors"
									>
										Retry
									</button>
								)}
							</div>
							{feedback && (
								<p
									className="text-xs text-[#6B6B6B] font-medium animate-messageIn"
									role="status"
									aria-live="polite"
								>
									{feedback}
								</p>
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
