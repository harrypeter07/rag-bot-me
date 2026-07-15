export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import {
	AUTH_TOKEN_NAME,
	AUTH_TOKEN_VALUE,
	USER_PROFILE_COOKIE,
	getDefaultAdminUser,
} from "@/app/lib/auth-constants";
import type { User } from "@/app/types/auth";

type SessionBody = { authenticated: true; user: User } | { authenticated: false };

export async function GET(request: NextRequest): Promise<NextResponse<SessionBody>> {
	const token = request.cookies.get(AUTH_TOKEN_NAME)?.value;
	if (token !== AUTH_TOKEN_VALUE) {
		return NextResponse.json({ authenticated: false }, { status: 401 });
	}

	const raw = request.cookies.get(USER_PROFILE_COOKIE)?.value;
	let user: User = getDefaultAdminUser();
	if (raw) {
		try {
			const decoded = raw.includes("%") ? decodeURIComponent(raw) : raw;
			const parsed = JSON.parse(decoded) as Partial<User>;
			if (
				typeof parsed.email === "string" &&
				typeof parsed.name === "string" &&
				(parsed.role === "admin" || parsed.role === "user")
			) {
				user = { email: parsed.email, name: parsed.name, role: parsed.role };
			}
		} catch {
			// keep default
		}
	}

	return NextResponse.json({ authenticated: true, user });
}
