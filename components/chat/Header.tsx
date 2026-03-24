// Bridgestone AI — Header
"use client";

interface HeaderProps {
	onNewChat?: () => void;
	onMenuClick?: () => void;
}

export default function Header({ onNewChat, onMenuClick }: HeaderProps) {
	return (
		<header className="fixed top-0 inset-x-0 z-50 h-14 md:h-16 bg-brand-white border-b border-brand-border shadow-[0_1px_0_#E8E8E8]">
			<div className="h-full px-3 md:px-6 flex items-center justify-between">
				<div className="flex items-center gap-3">
					<button
						type="button"
						onClick={onMenuClick}
						className="md:hidden p-2 rounded-btn text-brand-gray-mid hover:text-brand-red hover:bg-brand-red-tint transition-all duration-150"
						aria-label="Open menu"
					>
						☰
					</button>
					<div className="w-8 h-8 grid place-items-center">
						<svg width="32" height="32" viewBox="0 0 32 32" fill="none">
							<path
								d="M8 6h9.5c4.2 0 6.5 2 6.5 5 0 2.4-1.5 3.9-3.6 4.5 2.7.5 4.6 2.2 4.6 5.2 0 3.5-2.8 5.8-7.5 5.8H8V6z"
								fill="#E31837"
							/>
							<path
								d="M13 11h4.2c1.7 0 2.6.7 2.6 2s-.9 2-2.6 2H13v-4zm0 9h4.8c1.9 0 2.9.8 2.9 2.2 0 1.5-1 2.3-2.9 2.3H13V20z"
								fill="white"
							/>
						</svg>
					</div>
					<span className="text-[15px] tracking-[2px] font-extrabold text-brand-black hidden sm:block">
						BRIDGESTONE
					</span>
					<span className="w-px h-5 bg-brand-border hidden sm:block" />
					<span className="text-xs text-brand-gray-mid font-medium hidden sm:block">
						AI Assistant
					</span>
				</div>

				<div className="hidden md:block">
					<span className="inline-flex items-center gap-2 rounded-chip border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] text-emerald-700">
						<span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulseDot" />
						Live
					</span>
				</div>

				<button
					type="button"
					onClick={onNewChat}
					className="p-2 rounded-btn text-brand-gray-mid hover:text-brand-red hover:bg-brand-red-tint transition-all duration-150"
					aria-label="New chat"
				>
					↻
				</button>
			</div>
		</header>
	);
}
