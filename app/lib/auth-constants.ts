/**
 * Server-side auth constants (import only from API routes / server).
 */

export const AUTH_TOKEN_NAME = "auth-token";
export const AUTH_TOKEN_VALUE = "secret-auth-token-12345";
export const USER_PROFILE_COOKIE = "user-profile";

export const ADMIN_CREDENTIALS = {
	email: "admin@company.com",
	password: "admin123",
	name: "Admin User",
} as const;

export const USER_CREDENTIALS = {
	email: "user@company.com",
	password: "user123",
	name: "Regular User",
} as const;

export type UserRole = "admin" | "user";

export function getUserForCredentials(email: string, password: string): {
	email: string;
	name: string;
	role: UserRole;
} | null {
	if (email === ADMIN_CREDENTIALS.email && password === ADMIN_CREDENTIALS.password) {
		return { email: ADMIN_CREDENTIALS.email, name: ADMIN_CREDENTIALS.name, role: "admin" };
	}
	if (email === USER_CREDENTIALS.email && password === USER_CREDENTIALS.password) {
		return { email: USER_CREDENTIALS.email, name: USER_CREDENTIALS.name, role: "user" };
	}
	return null;
}

export function getDefaultAdminUser() {
	return { email: ADMIN_CREDENTIALS.email, name: ADMIN_CREDENTIALS.name, role: "admin" } as const;
}
