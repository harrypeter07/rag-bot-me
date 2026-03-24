# RAG Bot - Authentication System Documentation

## Overview

This is a professional authentication system built with Next.js 16.2.1, TypeScript, and Tailwind CSS. The system includes:

- **Login Page**: Modern, centered card UI at `/login`
- **Protected Dashboard**: Accessible only with valid auth token at `/dashboard`
- **API Routes**: Secure login/logout endpoints with HTTP-only cookies
- **Middleware**: Route protection and automatic redirects
- **TypeScript**: Full type safety throughout

## Project Structure

```
app/
├── api/
│   └── auth/
│       ├── login/
│       │   └── route.ts          # POST /api/auth/login
│       └── logout/
│           └── route.ts          # POST /api/auth/logout
├── components/
│   └── LoginForm.tsx             # Reusable login form component
├── dashboard/
│   └── page.tsx                  # Protected dashboard page
├── login/
│   └── page.tsx                  # Login page
├── types/
│   └── auth.ts                   # TypeScript type definitions
├── layout.tsx                    # Root layout with metadata
├── page.tsx                      # Home page (redirects to login/dashboard)
└── globals.css                   # Global Tailwind styles

middleware.ts                      # Route protection middleware
```

## Authentication Flow

### 1. Login Process

**User visits `/login` → Submits credentials → API validates → Cookie set → Redirect to `/dashboard`**

```typescript
// Client-side (LoginForm.tsx)
POST /api/auth/login
Body: { email, password }

Response:
- Success: { success: true, message: "Login successful" }
  - Sets HTTP-only cookie: auth-token
  - Browser redirects to /dashboard

- Failure: { success: false, error: "Invalid email or password" }
  - Status 401
  - Cookie not set
```

### 2. Protected Routes

Middleware (`middleware.ts`) automatically:

- Protects `/dashboard` route
- Redirects unauthenticated users to `/login`
- Redirects authenticated users away from `/login` to `/dashboard`

### 3. Logout Process

**User clicks Logout → POST /api/auth/logout → Cookie cleared → Redirect to `/login`**

```typescript
POST /api/auth/logout

Response: { success: true, message: "Logged out successfully" }
- Clears auth-token cookie
- Browser redirects to /login
```

## Credentials

**Demo Login Credentials:**

- **Email**: `admin@company.com`
- **Password**: `admin123`

These are hardcoded in `app/api/auth/login/route.ts`

## Key Features

### 1. HTTP-Only Cookies

- Auth token stored in HTTP-only, secure cookies
- Protected against XSS attacks
- Automatically sent with requests
- Not accessible via JavaScript

```typescript
response.cookies.set("auth-token", AUTH_TOKEN_VALUE, {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "lax",
	maxAge: 60 * 60 * 24 * 7, // 7 days
	path: "/",
});
```

### 2. Route Protection

Middleware intercepts all requests and:

- Blocks access to `/dashboard` without auth token
- Prevents authenticated users from revisiting `/login`
- Maintains home page redirects based on auth status

### 3. Modern UI

- Gradient backgrounds
- Rounded corners and shadows
- Responsive design (mobile-friendly)
- Smooth transitions
- Clear error messages
- Loading states

### 4. Type Safety

Complete TypeScript implementation:

```typescript
interface LoginRequest {
	email: string;
	password: string;
}

interface LoginResponse {
	success: boolean;
	message?: string;
	error?: string;
}
```

## API Routes

### POST /api/auth/login

**Request:**

```json
{
	"email": "admin@company.com",
	"password": "admin123"
}
```

**Success Response (200):**

```json
{
	"success": true,
	"message": "Login successful"
}
```

**Error Response (401):**

```json
{
	"success": false,
	"error": "Invalid email or password"
}
```

**Cookie Set:**

```
Set-Cookie: auth-token=secret-auth-token-12345; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800
```

### POST /api/auth/logout

**Success Response (200):**

```json
{
	"success": true,
	"message": "Logged out successfully"
}
```

**Cookie Cleared:**

```
Set-Cookie: auth-token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0
```

## File Descriptions

### `app/types/auth.ts`

Defines TypeScript interfaces for authentication:

- `LoginRequest`: Shape of login form data
- `LoginResponse`: Shape of API responses
- `User`: User object structure
- `AuthContext`: Context state shape

### `app/components/LoginForm.tsx`

Reusable login form component:

- Client component with form handling
- Validation and error display
- Loading state management
- Password input with masking
- Demo credentials display

### `app/login/page.tsx`

Login page layout:

- Centered card design
- Logo and branding
- Embeds LoginForm component
- Metadata for SEO

### `app/dashboard/page.tsx`

Protected dashboard:

- Welcome message
- Chat interface placeholder
- User profile card
- Statistics section
- Logout button with form

### `app/page.tsx`

Home page redirect:

- Checks for auth token
- Redirects to `/dashboard` if authenticated
- Redirects to `/login` if not authenticated

### `app/api/auth/login/route.ts`

Login API endpoint:

- Validates credentials
- Sets HTTP-only auth cookie
- Returns appropriate responses
- Error handling

### `app/api/auth/logout/route.ts`

Logout API endpoint:

- Clears auth token cookie
- Returns success response

### `middleware.ts`

Route protection middleware:

- Protects `/dashboard` route
- Redirects unauthenticated users
- Prevents authenticated users from accessing login
- Configured matcher for all routes except API and static assets

## Development

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

Server runs at `http://localhost:3000`

### Build for Production

```bash
npm run build
npm start
```

## Testing the Authentication

### Test Login Flow

1. Visit `http://localhost:3000`
2. Automatically redirects to `/login`
3. Enter credentials:
   - Email: `admin@company.com`
   - Password: `admin123`
4. Click "Sign In"
5. Redirects to `/dashboard`

### Test Logout Flow

1. On dashboard, click "Logout"
2. Auth cookie is cleared
3. Redirects to `/login`

### Test Route Protection

1. Try accessing `/dashboard` without logging in
2. Middleware automatically redirects to `/login`
3. Try accessing `/login` while logged in
4. Middleware automatically redirects to `/dashboard`

### Test Error Handling

1. On login page, try invalid credentials
2. Error message appears
3. Cookie is not set
4. Can retry login

## Security Considerations

✅ **Implemented:**

- HTTP-only cookies (XSS protection)
- CSRF protection via SameSite cookies
- Secure flag for production
- Server-side route protection
- No sensitive data in localStorage
- Proper error messages (no info leakage)
- Input validation

⚠️ **For Production:**

- Replace hardcoded credentials with database
- Add CSRF token validation
- Implement rate limiting on login endpoint
- Add email verification
- Implement password reset flow
- Use secure session storage
- Add logging and monitoring
- Implement 2FA if needed

## Technology Stack

- **Framework**: Next.js 16.2.1 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.0
- **State Management**: React Hooks (useState, useEffect)
- **Routing**: Next.js built-in routing
- **Security**: HTTP-only cookies, Middleware protection

## Future Enhancements

- [ ] Database integration (replace hardcoded credentials)
- [ ] Password hashing (bcrypt)
- [ ] Email verification
- [ ] Password reset flow
- [ ] Two-factor authentication
- [ ] Social login (Google, Microsoft, GitHub)
- [ ] User profile management
- [ ] Session management
- [ ] Rate limiting
- [ ] Audit logging
