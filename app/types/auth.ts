/**
 * Authentication Types
 */

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
	success: boolean;
	message?: string;
	error?: string;
	user?: User;
}

export interface User {
	email: string;
	name: string;
	role: "admin" | "user";
}

export interface AuthContext {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}
