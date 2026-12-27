/**
 * Auth form validation (hand-rolled — keeps Zod's ~70 KB gzip out of the
 * frontend bundle; the rules/messages mirror the Worker-side checks).
 * Each function returns the first error message, or null when valid.
 */

export type RegisterInput = { email: string; username: string; password: string };
export type LoginInput = { email: string; password: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_]+$/;

function emailError(email: string): string | null {
  if (!email) return "Email is required";
  if (email.length > 255) return "Email too long";
  if (!EMAIL_RE.test(email)) return "Invalid email address";
  return null;
}

export function validateRegister({ email, username, password }: RegisterInput): string | null {
  const e = emailError(email);
  if (e) return e;
  if (!username) return "Username is required";
  if (username.length < 2) return "Username must be at least 2 characters";
  if (username.length > 30) return "Username too long";
  if (!USERNAME_RE.test(username)) return "Username can only contain letters, numbers, and underscores";
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 128) return "Password too long";
  if (!/[A-Za-z]/.test(password)) return "Password must contain at least one letter";
  if (!/[0-9]/.test(password)) return "Password must contain at least one number";
  return null;
}

export function validateLogin({ email, password }: LoginInput): string | null {
  const e = emailError(email);
  if (e) return e;
  if (!password) return "Password is required";
  return null;
}
