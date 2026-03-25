// Bridgestone AI — TypingIndicator
export default function TypingIndicator() {
	return (
		<div className="flex items-start gap-2 animate-messageIn">
			<div className="w-8 h-8 rounded-full bg-white border border-brand-border overflow-hidden grid place-items-center mt-1">
				<img
					src="/favicon.png"
					alt="Bridgestone"
					className="w-5 h-5 object-contain"
					draggable={false}
				/>
			</div>
			<div className="max-w-[78%] bg-white border border-brand-border rounded-[16px_16px_16px_4px] shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-4">
				<div className="flex items-center gap-2">
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce" />
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce [animation-delay:200ms]" />
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce [animation-delay:400ms]" />
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce [animation-delay:600ms]" />
				</div>
			</div>
		</div>
	);
}
