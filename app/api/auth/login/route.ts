export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import type { LoginRequest, LoginResponse } from "@/app/types/auth";

import {
	AUTH_TOKEN_NAME,
	AUTH_TOKEN_VALUE,
	USER_PROFILE_COOKIE,
	VALID_CREDENTIALS,
	getDisplayUserForEmail,
} from "@/app/lib/auth-constants";

export async function POST(
	request: NextRequest,
): Promise<NextResponse<LoginResponse>> {
	try {
		const body = (await request.json()) as LoginRequest;
		const { email, password } = body;

		// Validate input
		if (!email || !password) {
			return NextResponse.json(
				{ success: false, error: "Email and password are required" },
				{ status: 400 },
			);
		}

		// Validate credentials
		if (
			email === VALID_CREDENTIALS.email &&
			password === VALID_CREDENTIALS.password
		) {
			const user = getDisplayUserForEmail(email);
			const response = NextResponse.json(
				{
					success: true,
					message: "Login successful",
					user,
				},
				{ status: 200 },
			);

			const cookieOpts = {
				secure: process.env.NODE_ENV === "production",
				sameSite: "lax" as const,
				maxAge: 60 * 60 * 24 * 7,
				path: "/",
			};

			response.cookies.set(AUTH_TOKEN_NAME, AUTH_TOKEN_VALUE, {
				...cookieOpts,
				httpOnly: true,
			});

			response.cookies.set(USER_PROFILE_COOKIE, JSON.stringify(user), {
				...cookieOpts,
				httpOnly: false,
			});

			return response;
		}

		// Invalid credentials
		return NextResponse.json(
			{ success: false, error: "Invalid email or password" },
			{ status: 401 },
		);
	} catch (error) {
		console.error("Login error:", error);
		return NextResponse.json(
			{ success: false, error: "Internal server error" },
			{ status: 500 },
		);
	}
}
