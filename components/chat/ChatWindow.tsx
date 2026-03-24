// Bridgestone AI — ChatWindow
"use client";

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
}

interface ChatWindowProps {
	messages: ChatMessage[];
	loading: boolean;
	onSuggestionSelect: (value: string) => void;
	onCopy?: (text: string) => void;
}

export default function ChatWindow({
	messages,
	loading,
	onSuggestionSelect,
	onCopy,
}: ChatWindowProps) {
	const empty = messages.length === 0;

	return (
		<div className="h-full overflow-y-auto chat-scrollbar px-3 md:px-6 pb-32">
			<div className="max-w-[780px] mx-auto pt-8 md:pt-10">
				{empty ? (
					<div className="min-h-[60vh] grid place-items-center text-center">
						<div>
							<div className="text-brand-red text-5xl font-extrabold mb-4">B</div>
							<h2 className="text-[22px] font-bold text-brand-black">
								How can I assist you today?
							</h2>
							<p className="mt-2 text-sm text-brand-gray-mid max-w-[420px] mx-auto">
								Ask me anything about Bridgestone tyres, products, dealers, or tyre
								care.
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
									timestamp={m.timestamp}
									sources={m.sources ?? []}
									onCopy={onCopy}
								/>
								{m.role === "bot" && idx === messages.length - 1 && (
									<div className="mt-2 ml-10">
										<SuggestedChips variant="inline" onSelect={onSuggestionSelect} />
									</div>
								)}
							</div>
						))}
						{loading && <TypingIndicator />}
					</div>
				)}
			</div>
		</div>
	);
}
