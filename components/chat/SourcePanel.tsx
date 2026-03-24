// Bridgestone AI — SourcePanel
"use client";

import { useState } from "react";

export interface SourcePanelItem {
	/** Display name of the document */
	fileName: string;
	/** Optional path / source id when different from fileName */
	sourceDetail?: string;
	/** Full passage text used for grounding */
	excerpt: string;
	/** Normalized relevance 0–1 */
	relevance: number;
}

interface SourcePanelProps {
	sources: SourcePanelItem[];
}

export default function SourcePanel({ sources }: SourcePanelProps) {
	const [sectionOpen, setSectionOpen] = useState(false);
	const [expandedRow, setExpandedRow] = useState<number | null>(null);

	if (!sources.length) return null;

	return (
		<div className="mt-3 pt-3 border-t border-[#F0F0F0]">
			<button
				type="button"
				onClick={() => setSectionOpen(!sectionOpen)}
				className="w-full flex items-center justify-between text-left py-1 group"
			>
				<span className="text-[10px] tracking-[1.2px] uppercase font-semibold text-brand-gray-mid group-hover:text-brand-black transition-colors">
					Sources ({sources.length})
				</span>
				<span className="text-brand-gray-mid text-xs" aria-hidden>
					{sectionOpen ? "▴" : "▾"}
				</span>
			</button>

			{sectionOpen && (
				<ul className="mt-2 space-y-1">
					{sources.map((s, idx) => {
						const isRowOpen = expandedRow === idx;
						const preview = s.excerpt.replace(/\s+/g, " ").trim().slice(0, 72);
						const label =
							s.fileName.length > 40
								? `${s.fileName.slice(0, 37)}…`
								: s.fileName;

						const sourceLine = s.sourceDetail?.replace(/\s+/g, " ").trim();
						const sourceShort =
							sourceLine && sourceLine.length > 64
								? `${sourceLine.slice(0, 61)}…`
								: sourceLine;

						return (
							<li key={`${s.fileName}-${idx}`} className="rounded-lg border border-brand-border bg-brand-bg-light overflow-hidden">
								<button
									type="button"
									onClick={() => setExpandedRow(isRowOpen ? null : idx)}
									className="w-full text-left px-3 py-2 hover:bg-brand-red-tint/50 transition-colors"
								>
									<p className="text-[13px] font-semibold text-brand-black truncate">
										📄 {label}
									</p>
									{sourceShort ? (
										<p className="text-[10px] text-brand-gray-mid line-clamp-1 mt-0.5">
											<span className="font-medium text-brand-black/70">Source: </span>
											{sourceShort}
										</p>
									) : null}
									<p className="text-[11px] text-brand-gray-mid line-clamp-1 mt-0.5">
										{preview}
										{s.excerpt.length > 72 ? "…" : ""}
									</p>
								</button>
								{isRowOpen && (
									<div className="px-3 pb-3 pt-0 border-t border-brand-border/80 bg-white">
										{s.sourceDetail ? (
											<p className="text-[11px] text-brand-gray-mid mt-2 break-all">
												<span className="font-semibold text-brand-black">Source: </span>
												{s.sourceDetail}
											</p>
										) : null}
										<p className="text-[12px] text-brand-black leading-relaxed mt-2 whitespace-pre-wrap break-words max-h-40 overflow-y-auto chat-scrollbar">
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
										<p className="text-[10px] text-brand-gray-mid mt-1">
											Relevance match: {Math.round(s.relevance * 100)}%
										</p>
									</div>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
