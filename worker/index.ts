// ===========================================================================
// PromptForge — Cloudflare Worker entrypoint.
// Serves the API under /api/* (see wrangler.toml: run_worker_first) and
// everything else from Static Assets (the Vite build in ./dist).
// ===========================================================================
import {
  Env, Sql, HttpError, createDb, json, preflight, cleanupExpiredData,
} from "./lib";
import { handleAuth } from "./auth";
import { handleExplore } from "./explore";
import { handleShare } from "./share";
import { handleProfile } from "./profile";
import { handleSync, handleLibrary } from "./sync";
import { handleMe } from "./me";
import { handleAdmin, handlePublicSettings } from "./admin";
import { handleMarketplace } from "./marketplace";

type Handler = (req: Request, env: Env, db: Sql) => Promise<Response>;

const routes: Record<string, Handler> = {
  "/api/auth": handleAuth,
  "/api/explore": handleExplore,
  "/api/share": handleShare,
  "/api/profile": handleProfile,
  "/api/sync": handleSync,
  "/api/library": handleLibrary,
  "/api/me": handleMe,
  "/api/admin": handleAdmin,
  "/api/settings": handlePublicSettings,
  "/api/marketplace": handleMarketplace,
};

async function handleHealth(req: Request, env: Env): Promise<Response> {
  let dbOk = false;
  try {
    const db = createDb(env);
    await db`select 1 as ok`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  const bot = env.TURNSTILE_SECRET_KEY?.trim()
    ? "turnstile"
    : env.RECAPTCHA_SECRET_KEY?.trim()
      ? "recaptcha"
      : "disabled";
  return json(req, env, {
    ok: dbOk,
    db: dbOk,
    botProtection: bot,
    cache: env.UPSTASH_REDIS_REST_URL?.trim() && env.UPSTASH_REDIS_REST_TOKEN?.trim() ? "upstash" : "memory",
    version: "2.2.0",
  }, dbOk ? 200 : 503);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/api/") && req.method === "OPTIONS") {
        return preflight(req, env);
      }
      if (url.pathname === "/api/health") {
        return await handleHealth(req, env);
      }
      const handler = routes[url.pathname];
      if (handler) {
        return await handler(req, env, createDb(env));
      }
      if (url.pathname.startsWith("/api/")) {
        return json(req, env, { error: "not found" }, 404);
      }
      // Non-API paths normally never reach the Worker (assets are served
      // directly); fall back to assets if run_worker_first is widened.
      if (env.ASSETS) return env.ASSETS.fetch(req);
      return new Response("Not found", { status: 404 });
    } catch (err) {
      if (err instanceof HttpError) {
        return json(req, env, { error: err.message }, err.status);
      }
      console.error("Unhandled API error:", err);
      return json(req, env, { error: "Internal server error" }, 500);
    }
  },

  // Hourly cron (see [triggers] in wrangler.toml): prune expired sessions
  // and stale login attempts so those tables don't grow unbounded.
  async scheduled(_event: ScheduledEvent, env: Env, _ctx: ExecutionContext): Promise<void> {
    try {
      const { sessions, attempts } = await cleanupExpiredData(createDb(env));
      console.log(`cleanup: removed ${sessions} expired sessions, ${attempts} stale login attempts`);
    } catch (err) {
      console.error("scheduled cleanup failed:", err);
    }
  },
};