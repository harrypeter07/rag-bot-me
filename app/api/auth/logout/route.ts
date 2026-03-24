export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import {
	AUTH_TOKEN_NAME,
	USER_PROFILE_COOKIE,
} from "@/app/lib/auth-constants";

const clearOpts = {
	secure: process.env.NODE_ENV === "production",
	sameSite: "lax" as const,
	maxAge: 0,
	path: "/",
};

export async function POST(_request: NextRequest): Promise<NextResponse> {
	const response = NextResponse.json(
		{ success: true, message: "Logged out successfully" },
		{ status: 200 },
	);

	response.cookies.set(AUTH_TOKEN_NAME, "", { ...clearOpts, httpOnly: true });
	response.cookies.set(USER_PROFILE_COOKIE, "", { ...clearOpts, httpOnly: false });

	return response;
}
