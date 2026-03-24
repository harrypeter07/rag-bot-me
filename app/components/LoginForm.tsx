"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { LoginRequest, LoginResponse } from "@/app/types/auth";

export default function LoginForm() {
	const router = useRouter();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);

	const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setError("");
		setLoading(true);

		try {
			const response = await fetch("/api/auth/login", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ email, password } as LoginRequest),
			});

			const data = (await response.json()) as LoginResponse;

			if (!response.ok) {
				setError(data.error || "Login failed");
				return;
			}

			router.push("/dashboard");
			router.refresh();
		} catch (err) {
			setError("An error occurred. Please try again.");
			console.error(err);
		} finally {
			setLoading(false);
		}
	};

	return (
		<form onSubmit={handleSubmit} className="space-y-5 w-full text-[#1A1A1A]">
			{error && (
				<div
					className="bg-[#FFF0F2] border border-[#E31837]/40 text-[#8B1538] px-4 py-3 rounded-xl text-sm font-medium"
					role="alert"
				>
					{error}
				</div>
			)}

			<div>
				<label htmlFor="email" className="block text-[13px] font-semibold text-[#1A1A1A] mb-2">
					Email
				</label>
				<input
					id="email"
					type="email"
					autoComplete="email"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder="admin@company.com"
					className="w-full px-4 py-3 rounded-xl border border-[#E8E8E8] bg-white text-[15px] text-[#1A1A1A] placeholder:text-zinc-400 outline-none transition-shadow focus:border-[#E31837] focus:ring-[3px] focus:ring-[rgba(227,24,55,0.12)]"
					required
					disabled={loading}
				/>
			</div>

			<div>
				<label htmlFor="password" className="block text-[13px] font-semibold text-[#1A1A1A] mb-2">
					Password
				</label>
				<div className="relative">
					<input
						id="password"
						type={showPassword ? "text" : "password"}
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						placeholder="Enter your password"
						className="w-full px-4 py-3 pr-12 rounded-xl border border-[#E8E8E8] bg-white text-[15px] text-[#1A1A1A] placeholder:text-zinc-400 outline-none transition-shadow focus:border-[#E31837] focus:ring-[3px] focus:ring-[rgba(227,24,55,0.12)]"
						required
						disabled={loading}
					/>
					<button
						type="button"
						onClick={() => setShowPassword((v) => !v)}
						className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[#6B6B6B] hover:text-[#E31837] hover:bg-[#FFF0F2] transition-colors"
						aria-label={showPassword ? "Hide password" : "Show password"}
						tabIndex={-1}
					>
						{showPassword ? (
							<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
								<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
								<line x1="1" y1="1" x2="23" y2="23" />
							</svg>
						) : (
							<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
								<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
								<circle cx="12" cy="12" r="3" />
							</svg>
						)}
					</button>
				</div>
			</div>

			<button
				type="submit"
				disabled={loading}
				className="w-full py-3.5 rounded-xl text-[15px] font-semibold text-white bg-[#E31837] hover:bg-[#B8122B] border border-[#C41230] shadow-[0_4px_14px_rgba(227,24,55,0.25)] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
			>
				{loading ? "Signing in…" : "Sign in"}
			</button>

			<div className="mt-4 p-4 rounded-xl border border-[#E8E8E8] bg-[#FAFAFA]">
				<p className="text-[12px] font-semibold text-[#1A1A1A] mb-2">Demo access</p>
				<p className="text-[12px] text-[#6B6B6B]">
					Email:{" "}
					<span className="font-mono text-[#1A1A1A]">admin@company.com</span>
				</p>
				<p className="text-[12px] text-[#6B6B6B] mt-1">
					Password: <span className="font-mono text-[#1A1A1A]">admin123</span>
				</p>
			</div>
		</form>
	);
}
