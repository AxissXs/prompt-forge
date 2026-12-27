// GET  /api/me   → my content + stats (dashboard)
// POST /api/me   — { action: changePassword | deleteTemplate | deleteIdea | deleteAccount }
import {
  Env, Sql, json, getJsonBody, requireUser, verifyPassword, hashPassword,
  tokenHash, toEpoch, reqString, HttpError,
} from "./lib";

function validateNewPassword(password: unknown): string {
  const pw = typeof password === "string" ? password : "";
  if (pw.length < 8) throw new HttpError(400, "Password must be at least 8 characters");
  if (pw.length > 128) throw new HttpError(400, "Password too long");
  if (!/[A-Za-z]/.test(pw)) throw new HttpError(400, "Password must contain at least one letter");
  if (!/[0-9]/.test(pw)) throw new HttpError(400, "Password must contain at least one number");
  return pw;
}

export async function handleMe(req: Request, env: Env, db: Sql): Promise<Response> {
  const user = await requireUser(db, req, env);

  if (req.method === "GET") {
    const [counts] = await db`
      select
        (select count(*)::int from templates where user_id = ${user.id}) as templates,
        (select count(*)::int from templates where user_id = ${user.id} and is_public) as public_templates,
        (select count(*)::int from ideas where user_id = ${user.id}) as ideas,
        (select count(*)::int from ideas where user_id = ${user.id} and is_public) as public_ideas,
        (coalesce((select sum(likes) from templates where user_id = ${user.id}), 0)
         + coalesce((select sum(likes) from ideas where user_id = ${user.id}), 0))::int as likes_received,
        coalesce((select sum(uses) from templates where user_id = ${user.id}), 0)::int as uses_received`;
    const templateRows = await db`
      select id, client_id, name, content, project_type, is_public, likes, uses, updated_at
      from templates where user_id = ${user.id}
      order by updated_at desc limit 200`;
    const ideaRows = await db`
      select id, client_id, name, project_name, project_type, tags, is_public, likes, updated_at
      from ideas where user_id = ${user.id}
      order by updated_at desc limit 200`;
    return json(req, env, {
      user,
      stats: {
        templates: Number(counts?.templates ?? 0),
        publicTemplates: Number(counts?.public_templates ?? 0),
        ideas: Number(counts?.ideas ?? 0),
        publicIdeas: Number(counts?.public_ideas ?? 0),
        likesReceived: Number(counts?.likes_received ?? 0),
        usesReceived: Number(counts?.uses_received ?? 0),
      },
      templates: templateRows.map((r: any) => ({
        id: r.id,
        clientId: r.client_id,
        name: r.name,
        projectType: r.project_type,
        isPublic: Boolean(r.is_public),
        likes: Number(r.likes ?? 0) || 0,
        uses: Number(r.uses ?? 0) || 0,
        updatedAt: toEpoch(r.updated_at),
        // Full content so signed-in devices can hydrate cloud templates locally.
        content: typeof r.content === "string" ? r.content : "",
      })),
      ideas: ideaRows.map((r: any) => ({
        id: r.id,
        clientId: r.client_id,
        name: r.name,
        projectName: r.project_name || r.name,
        projectType: r.project_type,
        isPublic: Boolean(r.is_public),
        likes: Number(r.likes ?? 0) || 0,
        updatedAt: toEpoch(r.updated_at),
        tags: Array.isArray(r.tags) ? r.tags : [],
      })),
    });
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const body = await getJsonBody(req, 64 * 1024);
  const action = body.action;

  if (action === "changePassword") {
    const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const next = validateNewPassword(body.newPassword);
    const rows = await db`select password_hash from users where id = ${user.id} limit 1`;
    if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) {
      throw new HttpError(401, "Current password is incorrect");
    }
    await db`update users set password_hash = ${await hashPassword(next)} where id = ${user.id}`;
    // Invalidate every other session; keep the current one alive.
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const keep = token ? await tokenHash(token) : "";
    await db`delete from auth_sessions where user_id = ${user.id} and token_hash <> ${keep}`;
    return json(req, env, { ok: true });
  }

  if (action === "deleteTemplate") {
    const clientId = reqString(body, "clientId", { max: 100, label: "clientId" });
    await db`delete from templates where user_id = ${user.id} and client_id = ${clientId}`;
    return json(req, env, { ok: true });
  }

  if (action === "deleteIdea") {
    const clientId = reqString(body, "clientId", { max: 100, label: "clientId" });
    await db`delete from ideas where user_id = ${user.id} and client_id = ${clientId}`;
    return json(req, env, { ok: true });
  }

  if (action === "deleteAccount") {
    const password = typeof body.password === "string" ? body.password : "";
    const rows = await db`select password_hash from users where id = ${user.id} limit 1`;
    if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) {
      throw new HttpError(401, "Password is incorrect");
    }
    // Keep other people's like counters honest before the cascade removes
    // this user's like rows.
    await db`
      update templates set likes = greatest(likes - 1, 0)
      where id in (select item_id from likes where user_id = ${user.id} and item_kind = 'template')`;
    await db`
      update ideas set likes = greatest(likes - 1, 0)
      where id in (select item_id from likes where user_id = ${user.id} and item_kind = 'idea')`;
    // Cascades: sessions, templates, ideas, share links, likes.
    await db`delete from users where id = ${user.id}`;
    return json(req, env, { ok: true });
  }

  throw new HttpError(400, "unknown action");
}
