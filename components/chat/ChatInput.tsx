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
		<div className="sticky bottom-0 px-3 md:px-6 pb-4 pt-3 bg-[linear-gradient(to_top,#F4F4F4_80%,transparent)]">
			<div className="max-w-[780px] mx-auto">
				<div className="bg-white border border-brand-border rounded-[14px] shadow-[0_2px_8px_rgba(0,0,0,0.06)] focus-within:border-brand-red focus-within:shadow-[0_0_0_3px_rgba(227,24,55,0.10)]">
					<div className="flex items-end">
						<textarea
							ref={ref}
							value={value}
							onChange={(e) => onChange(e.target.value.slice(0, maxChars))}
							placeholder="Ask about Bridgestone tyres, products, or services..."
							className="w-full min-h-[52px] max-h-40 resize-none bg-transparent outline-none border-none px-4 py-3 text-[15px] leading-6 placeholder:text-zinc-400 text-brand-black"
							onKeyDown={(e) => {
								if (e.key === "Enter" && !e.shiftKey) {
									e.preventDefault();
									onSubmit();
								}
							}}
							disabled={disabled}
						/>
						<div className="pr-3 pb-2 flex items-center gap-2">
							{showCounter && (
								<span className="text-[11px] text-zinc-400">
									{value.length} / {maxChars}
								</span>
							)}
							<button
								onClick={onSubmit}
								disabled={!canSend}
								className={`w-10 h-10 rounded-full grid place-items-center transition-all duration-150 ${
									canSend
										? "bg-brand-red hover:bg-brand-red-dark text-white hover:scale-105 active:scale-95"
										: "bg-zinc-100 text-zinc-400 cursor-not-allowed"
								}`}
							>
								➤
							</button>
						</div>
					</div>
				</div>
				<p className="text-center text-[11px] text-zinc-400 pt-2">
					Bridgestone AI may make mistakes. Verify critical information with official
					sources.
				</p>
			</div>
		</div>
	);
}
