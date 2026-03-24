// Bridgestone AI — MessageBubble
"use client";

import { useMemo, useState } from "react";
import SourcePanel, { type SourcePanelItem } from "./SourcePanel";

interface MessageBubbleProps {
	role: "user" | "bot";
	content: string;
	/** When set, only this substring is rendered (typing effect). */
	displayContent?: string;
	timestamp: number;
	sources?: SourcePanelItem[];
	onCopy?: (text: string) => void;
}

function formatMarkdown(text: string) {
	return text.split("\n").map((line, i) => {
		if (line.trim().startsWith("* ")) {
			return (
				<li key={i} className="ml-4 list-disc marker:text-brand-red text-brand-black">
					{line.replace("* ", "")}
				</li>
			);
		}
		return (
			<p key={i} className="text-brand-black">
				{line}
			</p>
		);
	});
}

export default function MessageBubble({
	role,
	content,
	displayContent,
	timestamp,
	sources = [],
	onCopy,
}: MessageBubbleProps) {
	const [copied, setCopied] = useState(false);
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
		setTimeout(() => setCopied(false), 1500);
	};

	return (
		<div className={isBot ? "flex items-start gap-2" : "flex justify-end"}>
			{isBot && (
				<div className="w-8 h-8 shrink-0 rounded-full bg-brand-red text-white text-[13px] font-extrabold grid place-items-center mt-1 shadow-sm">
					B
				</div>
			)}
			<div
				className={
					isBot ? "max-w-[78%] min-w-0 sm:max-w-[78%] max-sm:max-w-[88%]" : "max-w-[72%] min-w-0 sm:max-w-[72%] max-sm:max-w-[88%]"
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
					<div className="space-y-2 text-brand-black [&_p]:text-brand-black [&_li]:text-brand-black">
						{formatMarkdown(shown)}
					</div>
					{isBot && sources.length > 0 && <SourcePanel sources={sources} />}
					{isBot && (
						<div className="mt-3 flex gap-2">
							<button
								type="button"
								className="w-7 h-7 rounded-full text-brand-gray-mid hover:text-brand-red hover:bg-brand-red-tint transition-all duration-100"
							>
								👍
							</button>
							<button
								type="button"
								className="w-7 h-7 rounded-full text-brand-gray-mid hover:text-brand-red hover:bg-brand-red-tint transition-all duration-100"
							>
								👎
							</button>
							<button
								type="button"
								onClick={copy}
								className={`w-7 h-7 rounded-full transition-all duration-100 ${
									copied
										? "text-emerald-600"
										: "text-brand-gray-mid hover:text-brand-red hover:bg-brand-red-tint"
								}`}
							>
								📋
							</button>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
