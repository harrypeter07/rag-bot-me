// Bridgestone AI — ChatInput
"use client";

import { useEffect, useRef } from "react";

interface ChatInputProps {
	value: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	disabled?: boolean;
	maxChars?: number;
}

export default function ChatInput({
	value,
	onChange,
	onSubmit,
	disabled = false,
	maxChars = 500,
}: ChatInputProps) {
	const ref = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		el.style.height = "52px";
		el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
	}, [value]);

	const canSend = value.trim().length > 0 && !disabled;
	const showCounter = value.length > 200;

	return (
		<div className="sticky bottom-0 z-20 px-3 md:px-6 pb-4 pt-3 bg-[linear-gradient(to_top,#F4F4F4_85%,transparent)]">
			<div className="max-w-[780px] mx-auto">
				<div className="bg-white border border-brand-border rounded-[14px] shadow-[0_2px_8px_rgba(0,0,0,0.06)] focus-within:border-[#E31837] focus-within:shadow-[0_0_0_3px_rgba(227,24,55,0.10)]">
					<div className="flex flex-row items-end gap-2 min-w-0 p-2 pl-3">
						<textarea
							ref={ref}
							value={value}
							onChange={(e) => onChange(e.target.value.slice(0, maxChars))}
							placeholder="Ask about Bridgestone policies: warranty, roadside assistance, claims, documents…"
							className="flex-1 min-w-0 min-h-[52px] max-h-40 resize-none bg-transparent outline-none border-none py-2.5 pr-1 text-[15px] leading-6 placeholder:text-zinc-400 text-[#1A1A1A]"
							onKeyDown={(e) => {
								if (e.key === "Enter" && !e.shiftKey) {
									e.preventDefault();
									onSubmit();
									requestAnimationFrame(() => ref.current?.focus());
								}
							}}
							disabled={disabled}
							rows={1}
						/>
						<div className="flex shrink-0 flex-col items-end justify-end gap-1 self-end pb-0.5">
							{showCounter && (
								<span className="text-[11px] text-zinc-500 whitespace-nowrap">
									{value.length} / {maxChars}
								</span>
							)}
							<button
								type="button"
								onClick={() => {
									onSubmit();
									requestAnimationFrame(() => ref.current?.focus());
								}}
								disabled={!canSend}
								title="Send message"
								className={`h-11 px-4 rounded-lg text-sm font-semibold shadow-sm border shrink-0 transition-all duration-150 ${
									canSend
										? "bg-[#E31837] hover:bg-[#B8122B] text-white border-[#C41230] hover:scale-[1.02] active:scale-[0.98]"
										: "bg-zinc-100 text-zinc-400 border-zinc-200 cursor-not-allowed"
								}`}
							>
								Send
							</button>
						</div>
					</div>
				</div>
				<p className="text-center text-[11px] text-zinc-500 pt-2">
					Bridgestone AI may make mistakes. Verify critical information with official
					sources.
				</p>
			</div>
		</div>
	);
}
