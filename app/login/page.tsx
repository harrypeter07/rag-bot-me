import type { Metadata } from "next";
import LoginForm from "@/app/components/LoginForm";

export const metadata: Metadata = {
	title: "Sign in — Bridgestone AI",
	description: "Sign in to Bridgestone AI Assistant",
};

export default function LoginPage() {
	return (
		<div className="min-h-screen bg-[#F4F4F4] flex items-center justify-center px-4 py-10">
			<div className="w-full max-w-[440px] rounded-2xl border border-[#E8E8E8] bg-white shadow-[0_8px_40px_rgba(0,0,0,0.08)] overflow-hidden">
				<div className="h-1.5 w-full bg-[#E31837]" aria-hidden />
				<div className="p-8 md:p-10">
					<div className="flex flex-col items-center text-center mb-8">
						<div className="w-14 h-14 rounded-2xl bg-[#E31837] text-white grid place-items-center shadow-md mb-4">
							<svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
								<path
									d="M8 6h9.5c4.2 0 6.5 2 6.5 5 0 2.4-1.5 3.9-3.6 4.5 2.7.5 4.6 2.2 4.6 5.2 0 3.5-2.8 5.8-7.5 5.8H8V6z"
									fill="currentColor"
								/>
								<path
									d="M13 11h4.2c1.7 0 2.6.7 2.6 2s-.9 2-2.6 2H13v-4zm0 9h4.8c1.9 0 2.9.8 2.9 2.2 0 1.5-1 2.3-2.9 2.3H13V20z"
									fill="white"
								/>
							</svg>
						</div>
						<h1 className="text-[22px] font-extrabold tracking-[0.2em] text-[#1A1A1A]">
							BRIDGESTONE
						</h1>
						<p className="text-sm font-medium text-[#6B6B6B] mt-2">AI Assistant</p>
						<p className="text-[13px] text-[#6B6B6B] mt-4 max-w-sm">
							Sign in to continue to your workspace.
						</p>
					</div>
					<LoginForm />
				</div>
			</div>
		</div>
	);
}
