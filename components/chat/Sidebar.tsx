// Bridgestone AI — Sidebar
"use client";

const TOPICS = [
	"Passenger Tyres",
	"Truck & Bus",
	"Tyre Care",
	"Find a Dealer",
	"Warranty",
	"Roadside Assistance",
];

interface SidebarProps {
	mobileOpen: boolean;
	onCloseMobile: () => void;
	onNewChat?: () => void;
	onTopicSelect?: (topic: string) => void;
	recentChats: string[];
}

export default function Sidebar({
	mobileOpen,
	onCloseMobile,
	onNewChat,
	onTopicSelect,
	recentChats,
}: SidebarProps) {
	return (
		<>
			{mobileOpen && (
				<button
					className="fixed inset-0 z-40 bg-black/50 lg:hidden"
					onClick={onCloseMobile}
					aria-label="Close sidebar"
				/>
			)}
			<aside
				className={`fixed left-0 top-14 md:top-16 h-[calc(100vh-56px)] md:h-[calc(100vh-64px)] z-50 bg-brand-black border-r border-brand-gray-dark transition-transform duration-200 flex flex-col
        w-[280px] md:w-16 lg:w-[260px]
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}
			>
				<div className="p-4 md:p-2 lg:p-4 shrink-0">
					<button
						type="button"
						onClick={onNewChat}
						className="w-full h-10 rounded-btn bg-brand-red hover:bg-brand-red-dark text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition-all duration-150 hover:-translate-y-[1px] hover:shadow-[0_4px_12px_rgba(227,24,55,0.3)]"
					>
						<span>＋</span>
						<span className="md:hidden lg:inline">New Conversation</span>
					</button>
				</div>

				<div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
				<p className="px-4 md:px-2 lg:px-4 mt-4 text-[11px] font-semibold tracking-[1.5px] text-brand-gray-mid uppercase shrink-0">
					<span className="md:hidden lg:inline">Recent Chats</span>
					<span className="hidden md:inline lg:hidden">Recent</span>
				</p>
				<ul className="mt-2 px-2 space-y-1">
					{recentChats.slice(0, 8).map((chat, idx) => (
						<li key={`${chat}-${idx}`}>
							<button
								type="button"
								title={chat}
								className={`w-full text-left px-3 py-2 rounded-btn text-[13px] truncate flex items-center gap-2 ${
									idx === 0
										? "bg-brand-gray-dark text-white border-l-2 border-brand-red"
										: "text-[#CCCCCC] hover:bg-[#252525] hover:text-white"
								}`}
							>
								<span className="text-xs shrink-0" aria-hidden>
									💬
								</span>
								<span className="md:hidden lg:inline truncate">{chat}</span>
								<span className="hidden md:inline lg:hidden truncate text-[11px] max-w-[2.5rem]">
									{chat.slice(0, 3)}
								</span>
							</button>
						</li>
					))}
				</ul>

				<p className="px-4 md:px-2 lg:px-4 mt-5 text-[11px] font-semibold tracking-[1.5px] text-brand-gray-mid uppercase shrink-0">
					Topics
				</p>
				<div className="mt-2 space-y-2 px-3 md:px-2 lg:px-3 pb-4">
					{TOPICS.map((topic) => (
						<button
							type="button"
							key={topic}
							title={topic}
							onClick={() => onTopicSelect?.(topic)}
							className="w-full rounded-chip bg-[#252525] hover:bg-brand-red text-[#CCCCCC] hover:text-white text-xs px-3 py-2 text-left transition-all duration-150 flex items-center gap-2"
						>
							<span className="w-1.5 h-1.5 rounded-full bg-brand-red shrink-0 lg:block md:block" />
							<span className="md:hidden lg:inline">{topic}</span>
							<span className="hidden md:inline lg:hidden font-semibold text-[10px]">
								{topic.split(" ")[0]?.slice(0, 4)}
							</span>
						</button>
					))}
				</div>
				</div>

				<div className="shrink-0 border-t border-brand-gray-dark p-4 bg-brand-black">
					<p className="text-[11px] text-[#AAAAAA]">Powered by Bridgestone AI</p>
					<p className="text-[10px] text-[#888888] mt-1">Data updated: 2025</p>
				</div>
			</aside>
		</>
	);
}
