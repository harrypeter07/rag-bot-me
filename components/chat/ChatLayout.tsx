// Bridgestone AI — ChatLayout
"use client";

import { useState } from "react";
import Header from "./Header";
import Sidebar from "./Sidebar";

interface ChatLayoutProps {
	children: React.ReactNode;
	onNewChat?: () => void;
	onTopicSelect?: (topic: string) => void;
	recentChats?: string[];
}

export default function ChatLayout({
	children,
	onNewChat,
	onTopicSelect,
	recentChats = [],
}: ChatLayoutProps) {
	const [mobileOpen, setMobileOpen] = useState(false);

	return (
		<div className="h-screen bg-brand-bg-light">
			<Header onMenuClick={() => setMobileOpen(true)} onNewChat={onNewChat} />
			<Sidebar
				mobileOpen={mobileOpen}
				onCloseMobile={() => setMobileOpen(false)}
				onNewChat={onNewChat}
				onTopicSelect={onTopicSelect}
				recentChats={recentChats}
			/>
			<main className="pt-14 md:pt-16 h-full lg:pl-[260px] md:pl-16">{children}</main>
		</div>
	);
}
