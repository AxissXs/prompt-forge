// ===========================================================================
// PromptForge — Cloudflare Worker entrypoint.
// Serves the API under /api/* (see wrangler.toml: run_worker_first) and
// everything else from Static Assets (the Vite build in ./dist).
// ===========================================================================
import {
  Env, Sql, HttpError, createDb, json, preflight,
} from "./lib";
import { handleAuth } from "./auth";
import { handleExplore } from "./explore";
import { handleShare } from "./share";
import { handleProfile } from "./profile";
import { handleSync, handleLibrary } from "./sync";

type Handler = (req: Request, env: Env, db: Sql) => Promise<Response>;

const routes: Record<string, Handler> = {
  "/api/auth": handleAuth,
  "/api/explore": handleExplore,
  "/api/share": handleShare,
  "/api/profile": handleProfile,
  "/api/sync": handleSync,
  "/api/library": handleLibrary,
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
  return json(req, env, {
    ok: dbOk,
    db: dbOk,
    recaptcha: env.RECAPTCHA_SECRET_KEY ? "configured" : "disabled",
    version: "2.0.0",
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
};
