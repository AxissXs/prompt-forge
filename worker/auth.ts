// POST /api/auth — { action: 'register' | 'login' | 'logout' }
// GET  /api/auth — resolve the current user from a bearer token
import { z } from "zod";
import {
  Env, Sql, json, getJsonBody, clientIp,
  hashPassword, verifyPassword, newToken, tokenHash,
  verifyRecaptcha, getUserFromToken, toPublicUser, firstIssue,
} from "./lib";

const registerSchema = z.object({
  email: z.string().trim().min(3, "Email is required").max(255).email("Invalid email address"),
  username: z
    .string()
    .trim()
    .min(2, "Username must be at least 2 characters")
    .max(30, "Username too long")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password too long")
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  recaptchaToken: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().min(3, "Email is required").max(255),
  password: z.string().min(1, "Password is required").max(128),
  recaptchaToken: z.string().optional(),
});

/* ── Login attempt throttling (DB-backed, works across isolates) ── */
const MAX_FAILURES = 10;

async function recentFailureCount(db: Sql, email: string, ip: string): Promise<number> {
  const rows = await db`
    select count(*)::int as n from login_attempts
    where email = ${email} and ip = ${ip} and created_at > now() - interval '15 minutes'`;
  return Number(rows[0]?.n ?? 0) || 0;
}

async function recordFailure(db: Sql, email: string, ip: string) {
  try {
    await db`insert into login_attempts (email, ip) values (${email}, ${ip})`;
    await db`delete from login_attempts where created_at < now() - interval '24 hours'`;
  } catch {
    /* throttling bookkeeping must never break the login flow itself */
  }
}

async function clearFailures(db: Sql, email: string, ip: string) {
  try {
    await db`delete from login_attempts where email = ${email} and ip = ${ip}`;
  } catch {
    /* ignore */
  }
}

async function createSession(db: Sql, userId: string): Promise<string> {
  const token = newToken();
  const hash = await tokenHash(token);
  await db`insert into auth_sessions (token_hash, user_id) values (${hash}, ${userId})`;
  return token;
}


export async function handleAuth(req: Request, env: Env, db: Sql): Promise<Response> {
  if (req.method === "GET") {
    const user = await getUserFromToken(db, req.headers.get("authorization"));
    if (!user) return json(req, env, { error: "unauthorized" }, 401);
    return json(req, env, { user });
  }
  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const body = await getJsonBody(req, 64 * 1024);
  const action = body.action;

  if (action === "logout") {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (token) await db`delete from auth_sessions where token_hash = ${await tokenHash(token)}`;
    return json(req, env, { ok: true });
  }

  if (action === "register") {
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return json(req, env, { error: firstIssue(parsed.error) }, 400);
    const email = parsed.data.email.toLowerCase();
    const { username, password } = parsed.data;
    if (!(await verifyRecaptcha(env, parsed.data.recaptchaToken, "register")))
      return json(req, env, { error: "reCAPTCHA failed" }, 400);
    const existing = await db`
      select 1 from users
      where lower(email) = ${email} or lower(username) = ${username.toLowerCase()}
      limit 1`;
    if (existing.length) return json(req, env, { error: "Email or username already taken" }, 409);
    const rows = await db`
      insert into users (email, username, password_hash)
      values (${email}, ${username}, ${await hashPassword(password)})
      returning id, email, username, display_name, avatar_url, website_url, social_links, created_at`;
    const user = toPublicUser(rows[0]);
    const token = await createSession(db, user.id);
    return json(req, env, { token, user });
  }

  if (action === "login") {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return json(req, env, { error: firstIssue(parsed.error) }, 400);
    const email = parsed.data.email.toLowerCase();
    const ip = clientIp(req);
    if (!(await verifyRecaptcha(env, parsed.data.recaptchaToken, "login")))
      return json(req, env, { error: "reCAPTCHA failed" }, 400);
    if ((await recentFailureCount(db, email, ip)) >= MAX_FAILURES)
      return json(req, env, { error: "Too many failed attempts — try again in a few minutes" }, 429);
    const rows = await db`
      select id, email, username, password_hash, display_name, avatar_url, website_url, social_links, created_at
      from users where lower(email) = ${email} limit 1`;
    const u = rows[0];
    if (!u || !(await verifyPassword(parsed.data.password, u.password_hash))) {
      await recordFailure(db, email, ip);
      return json(req, env, { error: "Invalid email or password" }, 401);
    }
    await clearFailures(db, email, ip);
    const token = await createSession(db, u.id);
    return json(req, env, { token, user: toPublicUser(u) });
  }

  return json(req, env, { error: "unknown action" }, 400);
}

