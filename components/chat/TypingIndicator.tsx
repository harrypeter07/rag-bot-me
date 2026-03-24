// Bridgestone AI — TypingIndicator
export default function TypingIndicator() {
	return (
		<div className="flex items-start gap-2 animate-messageIn">
			<div className="w-8 h-8 rounded-full bg-brand-red text-white text-[13px] font-extrabold grid place-items-center mt-1">
				B
			</div>
			<div className="max-w-[78%] bg-white border border-brand-border rounded-[16px_16px_16px_4px] shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-4">
				<div className="flex items-center gap-2">
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce" />
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce [animation-delay:200ms]" />
					<span className="w-2 h-2 rounded-full bg-brand-red animate-typingBounce [animation-delay:400ms]" />
				</div>
			</div>
		</div>
	);
}
