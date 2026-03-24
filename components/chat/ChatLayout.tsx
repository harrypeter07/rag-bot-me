// Bridgestone AI — ChatLayout
"use client";

import { useState } from "react";
import type { User } from "@/app/types/auth";
import Header from "./Header";
import Sidebar from "./Sidebar";

interface ChatLayoutProps {
	children: React.ReactNode;
	/** Optional right column (e.g. document upload & library). */
	rightPanel?: React.ReactNode;
	onNewChat?: () => void;
	onTopicSelect?: (topic: string) => void;
	recentChats?: string[];
	user?: User | null;
	onLogout?: () => void;
}

export default function ChatLayout({
	children,
	rightPanel,
	onNewChat,
	onTopicSelect,
	recentChats = [],
	user,
	onLogout,
}: ChatLayoutProps) {
	const [mobileOpen, setMobileOpen] = useState(false);
	const [libraryOpen, setLibraryOpen] = useState(false);

	return (
		<div className="h-screen bg-brand-bg-light">
			<Header
				user={user}
				onMenuClick={() => setMobileOpen(true)}
				onNewChat={onNewChat}
			/>
			<Sidebar
				mobileOpen={mobileOpen}
				onCloseMobile={() => setMobileOpen(false)}
				onNewChat={onNewChat}
				onTopicSelect={onTopicSelect}
				recentChats={recentChats}
				onLogout={onLogout}
			/>
			<main className="pt-14 md:pt-16 h-full lg:pl-[260px] md:pl-16 flex min-h-0">
				<div className="flex-1 min-w-0 min-h-0 flex flex-col">{children}</div>
				{rightPanel ? (
					<div className="hidden lg:flex h-[calc(100vh-3.5rem)] md:h-[calc(100vh-4rem)] shrink-0 items-stretch border-l border-brand-border bg-[#FAFAFA]">
						<button
							type="button"
							aria-expanded={libraryOpen}
							aria-controls="documents-library-panel"
							onClick={() => setLibraryOpen((o) => !o)}
							title={libraryOpen ? "Hide documents panel" : "Show documents & upload"}
							className="w-11 shrink-0 flex flex-col items-center justify-center gap-2 px-1 py-4 bg-[#F0F0F0] hover:bg-[#E8E8E8] text-[#1A1A1A] text-[11px] font-semibold tracking-wide border-r border-brand-border transition-colors"
						>
							<span className="text-lg leading-none" aria-hidden>
								📄
							</span>
							<span className="text-center leading-tight px-0.5">
								{libraryOpen ? "Hide" : "Docs"}
							</span>
						</button>
						<div
							id="documents-library-panel"
							className={`overflow-hidden transition-[width] duration-200 ease-out bg-brand-white ${
								libraryOpen ? "w-[300px]" : "w-0"
							}`}
						>
							<div className="flex h-full w-[300px] flex-col min-h-0 overflow-y-auto chat-scrollbar">
								{rightPanel}
							</div>
						</div>
					</div>
				) : null}
			</main>
		</div>
	);
}
