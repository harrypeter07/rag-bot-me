// Bridgestone AI — SuggestedChips
"use client";

const SUGGESTIONS = [
	"What is Bridgestone's warranty policy?",
	"How do I raise a warranty claim?",
	"What is the roadside assistance policy?",
	"What are the eligibility rules for tyre replacement?",
	"Which documents are required for a claim?",
	"How does tyre care and maintenance guidance work?",
];

interface SuggestedChipsProps {
	onSelect: (value: string) => void;
	variant?: "welcome" | "inline";
}

export default function SuggestedChips({
	onSelect,
	variant = "inline",
}: SuggestedChipsProps) {
	if (variant === "welcome") {
		return (
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				{SUGGESTIONS.map((item) => (
					<button
						type="button"
						key={item}
						onClick={() => onSelect(item)}
						className="text-left bg-brand-white border border-brand-border rounded-card p-4 hover:border-brand-red hover:shadow-brand-hover hover:-translate-y-[2px] transition-all duration-150"
					>
						<p className="text-sm text-brand-black font-medium">{item}</p>
					</button>
				))}
			</div>
		);
	}

	return (
		<div className="flex gap-2 overflow-x-auto hide-scrollbar py-1">
			{SUGGESTIONS.slice(0, 4).map((item) => (
				<button
					type="button"
					key={item}
					onClick={() => onSelect(item)}
					className="whitespace-nowrap rounded-chip border border-brand-border bg-brand-bg-light px-3 py-1.5 text-xs font-medium text-brand-gray-mid hover:bg-brand-red-tint hover:text-brand-red hover:border-brand-red transition-all duration-100"
				>
					{item}
				</button>
			))}
		</div>
	);
}
