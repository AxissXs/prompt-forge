// POST /api/auth — { action: 'register' | 'login' | 'logout' }
// GET  /api/auth — resolve the current user from a bearer token
import {
  Env, Sql, json, getJsonBody, clientIp,
  hashPassword, verifyPassword, newToken, tokenHash,
  verifyBotProtection, getUserFromToken, toPublicUser, USERNAME_RE, EMAIL_RE, getAppSettings,
} from "./lib";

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
    const user = await getUserFromToken(db, req.headers.get("authorization"), env);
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
    const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
    if (emailRaw.length < 3 || emailRaw.length > 255 || !EMAIL_RE.test(emailRaw))
      return json(req, env, { error: "Invalid email address" }, 400);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    if (!USERNAME_RE.test(username))
      return json(req, env, { error: "Username can only contain letters, numbers, and underscores" }, 400);
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 8) return json(req, env, { error: "Password must be at least 8 characters" }, 400);
    if (password.length > 128) return json(req, env, { error: "Password too long" }, 400);
    if (!/[A-Za-z]/.test(password)) return json(req, env, { error: "Password must contain at least one letter" }, 400);
    if (!/[0-9]/.test(password)) return json(req, env, { error: "Password must contain at least one number" }, 400);
    const email = emailRaw.toLowerCase();
    const settings = await getAppSettings(db);
    if (settings.registration_enabled === "false")
      return json(req, env, { error: "Registration is currently closed" }, 403);
    if (!(await verifyBotProtection(env, body.recaptchaToken, "register", clientIp(req), settings.bot_protection_mode)))
      return json(req, env, { error: "Bot protection failed" }, 400);
    const existing = await db`
      select 1 from users
      where lower(email) = ${email} or lower(username) = ${username.toLowerCase()}
      limit 1`;
    if (existing.length) return json(req, env, { error: "Email or username already taken" }, 409);
    const rows = await db`
      insert into users (email, username, password_hash)
      values (${email}, ${username}, ${await hashPassword(password)})
      returning id, email, username, display_name, avatar_url, website_url, social_links, data_opt_out, role, created_at`;
    const user = toPublicUser(rows[0], env);
    const token = await createSession(db, user.id);
    return json(req, env, { token, user });
  }

  if (action === "login") {
    const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (emailRaw.length < 3 || emailRaw.length > 255)
      return json(req, env, { error: "Email is required" }, 400);
    if (!password || password.length > 128)
      return json(req, env, { error: password ? "Password too long" : "Password is required" }, 400);
    const email = emailRaw.toLowerCase();
    const ip = clientIp(req);
    const settings = await getAppSettings(db);
    if (!(await verifyBotProtection(env, body.recaptchaToken, "login", ip, settings.bot_protection_mode)))
      return json(req, env, { error: "Bot protection failed" }, 400);
    if ((await recentFailureCount(db, email, ip)) >= MAX_FAILURES)
      return json(req, env, { error: "Too many failed attempts — try again in a few minutes" }, 429);
    const rows = await db`
      select id, email, username, password_hash, display_name, avatar_url, website_url, social_links, data_opt_out, role, banned_at, created_at
      from users where lower(email) = ${email} limit 1`;
    const u = rows[0];
    if (!u || !(await verifyPassword(password, u.password_hash))) {
      await recordFailure(db, email, ip);
      return json(req, env, { error: "Invalid email or password" }, 401);
    }
    if (u.banned_at) {
      return json(req, env, { error: "This account has been suspended" }, 403);
    }
    await clearFailures(db, email, ip);
    const token = await createSession(db, u.id);
    return json(req, env, { token, user: toPublicUser(u, env) });
  }

  return json(req, env, { error: "unknown action" }, 400);
}

