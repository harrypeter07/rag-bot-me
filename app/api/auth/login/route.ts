import { NextRequest, NextResponse } from "next/server";
import type { LoginRequest, LoginResponse } from "@/app/types/auth";

// Hardcoded credentials
const VALID_EMAIL = "admin@company.com";
const VALID_PASSWORD = "admin123";
const AUTH_TOKEN_NAME = "auth-token";
const AUTH_TOKEN_VALUE = "secret-auth-token-12345";

export async function POST(request: NextRequest): Promise<NextResponse<LoginResponse>> {
  try {
    const body = (await request.json()) as LoginRequest;
    const { email, password } = body;

    // Validate input
    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: "Email and password are required" },
        { status: 400 }
      );
    }

    // Validate credentials
    if (email === VALID_EMAIL && password === VALID_PASSWORD) {
      // Create response with auth token in HTTP-only cookie
      const response = NextResponse.json(
        {
          success: true,
          message: "Login successful",
        },
        { status: 200 }
      );

      // Set HTTP-only cookie
      response.cookies.set(AUTH_TOKEN_NAME, AUTH_TOKEN_VALUE, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7, // 7 days
        path: "/",
      });

      return response;
    }

    // Invalid credentials
    return NextResponse.json(
      { success: false, error: "Invalid email or password" },
      { status: 401 }
    );
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
