// Bridgestone AI — Header
"use client";

import type { User } from "@/app/types/auth";

interface HeaderProps {
	onNewChat?: () => void;
	onMenuClick?: () => void;
	user?: User | null;
}

function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length >= 2) {
		return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
	}
	return name.slice(0, 2).toUpperCase() || "U";
}

export default function Header({ onNewChat, onMenuClick, user }: HeaderProps) {
	return (
		<header className="fixed top-0 inset-x-0 z-50 h-14 md:h-16 bg-brand-white border-b border-brand-border shadow-[0_1px_0_#E8E8E8]">
			<div className="h-full px-3 md:px-6 flex items-center justify-between gap-2 min-w-0">
				<div className="flex items-center gap-3 min-w-0 flex-1">
					<button
						type="button"
						onClick={onMenuClick}
						className="md:hidden shrink-0 p-2 rounded-btn text-[#6B6B6B] hover:text-[#E31837] hover:bg-[#FFF0F2] transition-all duration-150"
						aria-label="Open menu"
					>
						☰
					</button>
					<div className="w-8 h-8 shrink-0 grid place-items-center">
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
					<span className="text-[15px] tracking-[2px] font-extrabold text-[#1A1A1A] hidden sm:block truncate">
						BRIDGESTONE
					</span>
					<span className="w-px h-5 bg-brand-border hidden sm:block shrink-0" />
					<span className="text-xs text-[#6B6B6B] font-medium hidden sm:block truncate">
						AI Assistant
					</span>
				</div>

				<div className="flex items-center gap-2 md:gap-3 shrink-0 min-w-0">
					<span className="hidden md:inline-flex items-center gap-2 rounded-chip border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] text-emerald-700">
						<span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulseDot" />
						Live
					</span>

					{user && (
						<div
							className="flex items-center gap-2 min-w-0 max-w-[min(40vw,220px)] md:max-w-[260px] rounded-lg border border-[#E8E8E8] bg-[#FAFAFA] pl-1 pr-2 py-1"
							title={`${user.name} · ${user.email}`}
						>
							<div
								className="h-11 w-11 shrink-0 rounded-lg bg-[#E31837] text-white text-xs font-bold grid place-items-center shadow-sm"
								aria-hidden
							>
								{initials(user.name)}
							</div>
							<div className="min-w-0 flex flex-col leading-tight">
								<span className="text-[13px] font-semibold text-[#1A1A1A] truncate">
									{user.name}
								</span>
								<span className="text-[11px] text-[#6B6B6B] truncate hidden sm:block">
									{user.email}
								</span>
							</div>
						</div>
					)}

					<button
						type="button"
						onClick={onNewChat}
						className="shrink-0 flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#E31837] bg-white text-[#E31837] shadow-sm hover:bg-[#FFF0F2] hover:text-[#B8122B] transition-colors duration-150"
						aria-label="New chat"
						title="New chat"
					>
						<svg
							width="20"
							height="20"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden
						>
							<path d="M21 12a9 9 0 1 1-3.22-6.88" />
							<path d="M21 3v6h-6" />
						</svg>
					</button>
				</div>
			</div>
		</header>
	);
}
