// Bridgestone AI — SourcePanel
"use client";

import { useState } from "react";

export interface SourcePanelItem {
	title: string;
	excerpt: string;
	relevance: number;
}

interface SourcePanelProps {
	sources: SourcePanelItem[];
}

export default function SourcePanel({ sources }: SourcePanelProps) {
	const [openIndex, setOpenIndex] = useState<number | null>(null);

	return (
		<div className="mt-3 pt-3 border-t border-[#F0F0F0]">
			<p className="text-[10px] tracking-[1.2px] uppercase font-semibold text-zinc-400 mb-2">
				Sources
			</p>
			<div className="flex flex-wrap gap-2">
				{sources.map((s, idx) => (
					<div key={`${s.title}-${idx}`} className="relative">
						<button
							onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
							className="rounded-md border border-brand-border bg-brand-bg-light px-2.5 py-1 text-[11px] text-brand-gray-mid hover:bg-brand-red-tint hover:text-brand-red hover:border-[#FADADD] transition-all duration-150"
						>
							📄 {s.title.slice(0, 30)}
						</button>
						{openIndex === idx && (
							<div className="absolute z-20 mt-2 w-[280px] rounded-[10px] border border-brand-border bg-white p-3 shadow-[0_8px_32px_rgba(0,0,0,0.12)]">
								<p className="text-[13px] font-semibold text-brand-black">{s.title}</p>
								<p className="mt-1 text-[12px] text-brand-gray-mid line-clamp-3">
									{s.excerpt}
								</p>
								<div className="mt-2 h-1 w-full bg-brand-bg-light rounded-full overflow-hidden">
									<div
										className="h-full bg-brand-red"
										style={{
											width: `${Math.max(
												0,
												Math.min(100, Math.round(s.relevance * 100)),
											)}%`,
										}}
									/>
								</div>
							</div>
						)}
					</div>
				))}
			</div>
		</div>
	);
}
