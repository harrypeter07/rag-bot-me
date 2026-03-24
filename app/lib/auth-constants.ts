/**
 * Server-side auth constants (import only from API routes / server).
 */

export const AUTH_TOKEN_NAME = "auth-token";
export const AUTH_TOKEN_VALUE = "secret-auth-token-12345";
export const USER_PROFILE_COOKIE = "user-profile";

export const VALID_CREDENTIALS = {
	email: "admin@company.com",
	password: "admin123",
} as const;

export function getDisplayUserForEmail(email: string): { email: string; name: string } {
	if (email === VALID_CREDENTIALS.email) {
		return { email, name: "Admin User" };
	}
	return { email, name: "User" };
}
