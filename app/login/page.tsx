import type { Metadata } from "next";
import LoginForm from "@/app/components/LoginForm";

export const metadata: Metadata = {
	title: "Sign in — Bridgestone AI",
	description: "Sign in to Bridgestone AI Assistant",
};

export default function LoginPage() {
	return (
		<div
			className="min-h-screen flex items-center justify-center px-4 py-10 relative overflow-hidden"
			style={{ backgroundImage: "url('/bg-image.png')" }}
		>
			<div className="absolute inset-0 bg-[#F4F4F4]/85" aria-hidden />
			<div className="relative">
			<div className="w-full max-w-[440px] rounded-2xl border border-[#E8E8E8] bg-white shadow-[0_8px_40px_rgba(0,0,0,0.08)] overflow-hidden">
				<div className="h-1.5 w-full bg-[#E31837]" aria-hidden />
				<div className="p-8 md:p-10">
					<div className="flex flex-col items-center text-center mb-8">
						<img src="/logoimg.svg" alt="Bridgestone" className="h-8 w-auto mb-3" />
						<h1 className="text-[22px] font-extrabold tracking-[0.06em] text-[#1A1A1A]">
							AI Assistant
						</h1>
						<p className="text-[13px] text-[#6B6B6B] mt-4 max-w-sm">
							Sign in to continue to your workspace.
						</p>
					</div>
					<LoginForm />
				</div>
			</div>
			</div>
		</div>
	);
}
