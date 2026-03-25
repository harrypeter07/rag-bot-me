// Bridgestone AI — Header
"use client";

import type { User } from "@/app/types/auth";

interface HeaderProps {
	onNewChat?: () => void;
	user?: User | null;
}

function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length >= 2) {
		return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
	}
	return name.slice(0, 2).toUpperCase() || "U";
}

export default function Header({ onNewChat, user }: HeaderProps) {
	return (
		<header className="fixed top-0 inset-x-0 z-50 h-14 md:h-16 bg-[#E31837] border-b border-[#B8122B] shadow-[0_1px_0_rgba(0,0,0,0.05)]">
			<div className="h-full px-3 md:px-6 flex items-center justify-between gap-2 min-w-0">
				<div className="flex items-center gap-3 min-w-0 flex-1">
					<div className="bg-white rounded-md px-3 py-1 flex items-center shadow-sm">
						<img
							src="/logoimg.svg"
							alt="Bridgestone"
							className="h-6 w-auto"
							draggable={false}
						/>
					</div>
					<span className="text-xs text-white/90 font-medium hidden sm:block truncate">
						Policy Assistant
					</span>
				</div>

				<div className="flex items-center gap-2 md:gap-3 shrink-0 min-w-0">
					<span className="hidden md:inline-flex items-center gap-2 rounded-chip border border-emerald-100 bg-emerald-50 px-3 py-1 text-[11px] text-emerald-700">
						<span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulseDot" />
						Live
					</span>

					<div
						className="flex items-center gap-2 min-w-0 max-w-[min(40vw,220px)] md:max-w-[260px] rounded-lg border border-white/30 bg-white/95 pl-1 pr-2 py-1"
						title={user ? `${user.name} · ${user.email}` : "Account"}
					>
						<div
							className="h-11 w-11 shrink-0 rounded-lg bg-[#E31837] text-white text-xs font-bold grid place-items-center shadow-sm border border-white/10"
							aria-hidden
						>
							{initials(user?.name ?? "AI")}
						</div>
						<div className="min-w-0 flex flex-col leading-tight">
							<span className="text-[13px] font-semibold text-[#1A1A1A] truncate">
								{user?.name ?? "Account"}
							</span>
							<span className="text-[11px] text-[#6B6B6B] truncate hidden sm:block">
								{user?.email ?? ""}
							</span>
						</div>
					</div>

					<button
						type="button"
						onClick={onNewChat}
						className="shrink-0 flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white/50 bg-white text-[#B8122B] shadow-sm hover:bg-[#FFF0F2] hover:text-[#B8122B] transition-colors duration-150"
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
