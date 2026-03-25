// Bridgestone AI — LogoutDock
"use client";

import { useState } from "react";

interface LogoutDockProps {
	onLogout?: () => Promise<void> | void;
}

export default function LogoutDock({ onLogout }: LogoutDockProps) {
	const [loading, setLoading] = useState(false);

	const handleClick = async () => {
		if (!onLogout || loading) return;
		try {
			setLoading(true);
			await onLogout();
		} finally {
			setLoading(false);
		}
	};

	return (
		<button
			type="button"
			onClick={handleClick}
			disabled={loading}
			className="fixed bottom-4 left-4 z-[60] h-10 px-4 rounded-btn border border-[#555] bg-[#1A1A1A] text-[#E8E8E8] text-[13px] font-semibold shadow-sm hover:bg-[#252525] transition-colors disabled:opacity-60 disabled:cursor-not-allowed lg:left-4"
		>
			{loading ? "Signing out…" : "Log out"}
		</button>
	);
}

