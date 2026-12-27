// GET  /api/explore?kind=templates|ideas[&limit&offset]  → public listings
// GET  /api/explore?kind=idea&id=<uuid>                   → one full public idea
// POST /api/explore { action: publishTemplate|unpublishTemplate|publishIdea|
//                     unpublishIdea|like|useTemplate, ... }
import {
  Env, Sql, json, getJsonBody, getUserFromToken, requireUser,
  parsePagination, callerId, toEpoch, UUID_RE, isProjectType, isRecord,
  reqString, reqRecord, strList, HttpError,
  cacheGet, cacheSet, cacheInvalidatePrefix, logInvalidId,
} from "./lib";

function parsePublishTemplate(body: Record<string, any>) {
  const clientId = reqString(body, "clientId", { max: 100, label: "clientId" });
  const name = reqString(body, "name", { max: 200, label: "name" });
  const contentRaw = body.content;
  if (typeof contentRaw !== "string") throw new HttpError(400, "content is required");
  if (contentRaw.length > 100_000) throw new HttpError(400, "content is too long");
  if (!isProjectType(body.projectType)) throw new HttpError(400, "projectType is invalid");
  return { clientId, name, content: contentRaw, projectType: body.projectType };
}

function parsePublishIdea(body: Record<string, any>) {
  const clientId = reqString(body, "clientId", { max: 100, label: "clientId" });
  const name = reqString(body, "name", { max: 200, label: "name" });
  const tags = body.tags === undefined
    ? []
    : strList(body.tags, { maxItems: 10, maxLen: 40, label: "tags" });
  const data = reqRecord(body, "data", "data");
  return { clientId, name, tags, data };
}

function parseClientId(body: Record<string, any>) {
  return { clientId: reqString(body, "clientId", { max: 100, label: "clientId" }) };
}

function parseLike(body: Record<string, any>) {
  const kind = body.kind;
  if (kind !== "template" && kind !== "idea") throw new HttpError(400, "kind is invalid");
  const id = body.id;
  if (typeof id !== "string" || !UUID_RE.test(id)) { logInvalidId("explore.like", id); throw new HttpError(400, "invalid id"); }
  return { kind, id };
}

/** Derive the denormalized Explore columns from an idea snapshot. */
function ideaDenorm(data: any, fallbackName: string) {
  const vision = (data && typeof data === "object" ? data.vision : null) ?? {};
  return {
    projectName: typeof vision.projectName === "string" && vision.projectName ? vision.projectName : fallbackName,
    oneLiner: typeof vision.oneLiner === "string" ? vision.oneLiner : "",
    projectType: isProjectType(vision.projectType) ? vision.projectType : "webapp",
  };
}

function mapTemplateListRow(r: any) {
  return {
    id: r.id,
    templateId: r.client_id ?? r.id,
    name: r.name,
    content: r.content,
    projectType: r.project_type,
    authorId: r.author_id,
    authorName: r.author_name,
    publishedAt: toEpoch(r.updated_at),
    likes: Number(r.likes ?? 0) || 0,
    uses: Number(r.uses ?? 0) || 0,
    likedByMe: Boolean(r.liked),
  };
}

function mapIdeaListRow(r: any) {
  const vision = (r.data as any)?.vision ?? {};
  return {
    id: r.id,
    sessionId: r.client_id ?? r.id,
    name: r.name,
    projectName: r.project_name || vision.projectName || r.name,
    oneLiner: r.one_liner ?? vision.oneLiner ?? "",
    projectType: r.project_type || vision.projectType || "webapp",
    tags: Array.isArray(r.tags) ? r.tags : [],
    ...(r.data !== undefined ? { data: r.data } : {}),
    authorId: r.author_id,
    authorName: r.author_name,
    publishedAt: toEpoch(r.updated_at),
    likes: Number(r.likes ?? 0) || 0,
    likedByMe: Boolean(r.liked),
  };
}

export async function handleExplore(req: Request, env: Env, db: Sql): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const kind = url.searchParams.get("kind") ?? "templates";
    const user = await getUserFromToken(db, req.headers.get("authorization")).catch(() => null);
    const uid = callerId(user);
    const { limit, offset } = parsePagination(url);

    if (kind === "idea") {
      const id = url.searchParams.get("id") ?? "";
      if (!UUID_RE.test(id)) { logInvalidId("explore.idea", id); return json(req, env, { error: "invalid id" }, 400); }
      const rows = await db`
        select i.id, i.client_id, i.name, i.data, i.project_name, i.one_liner, i.project_type, i.tags, i.likes,
               i.updated_at, u.id as author_id, u.username as author_name,
               (l.user_id is not null) as liked
        from ideas i
        join users u on u.id = i.user_id
        left join likes l on l.user_id = ${uid} and l.item_kind = 'idea' and l.item_id = i.id
        where i.id = ${id} and i.is_public
        limit 1`;
      if (!rows.length) return json(req, env, { error: "not found" }, 404);
      return json(req, env, { item: mapIdeaListRow(rows[0]) });
    }

    if (kind === "templates") {
      const cacheKey = `explore:templates:${limit}:${offset}:${uid}`;
      const cached = await cacheGet(env, cacheKey);
      if (cached) { try { return json(req, env, { items: JSON.parse(cached) }); } catch { /* fall through */ } }
      const rows = await db`
        select t.id, t.client_id, t.name, t.content, t.project_type, t.likes, t.uses, t.updated_at,
               u.id as author_id, u.username as author_name,
               (l.user_id is not null) as liked
        from templates t
        join users u on u.id = t.user_id
        left join likes l on l.user_id = ${uid} and l.item_kind = 'template' and l.item_id = t.id
        where t.is_public
        order by t.likes desc, t.updated_at desc
        limit ${limit} offset ${offset}`;
      const items = rows.map(mapTemplateListRow);
      await cacheSet(env, cacheKey, JSON.stringify(items), 60);
      return json(req, env, { items });
    }

    if (kind === "ideas") {
      const cacheKey = `explore:ideas:${limit}:${offset}:${uid}`;
      const cached = await cacheGet(env, cacheKey);
      if (cached) { try { return json(req, env, { items: JSON.parse(cached) }); } catch { /* fall through */ } }
      const rows = await db`
        select i.id, i.client_id, i.name, i.project_name, i.one_liner, i.project_type, i.tags, i.likes,
               i.updated_at, u.id as author_id, u.username as author_name,
               (l.user_id is not null) as liked
        from ideas i
        join users u on u.id = i.user_id
        left join likes l on l.user_id = ${uid} and l.item_kind = 'idea' and l.item_id = i.id
        where i.is_public
        order by i.likes desc, i.updated_at desc
        limit ${limit} offset ${offset}`;
      const items = rows.map(mapIdeaListRow);
      await cacheSet(env, cacheKey, JSON.stringify(items), 60);
      return json(req, env, { items });
    }

    return json(req, env, { error: "unknown kind" }, 400);
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const body = await getJsonBody(req, 1_000_000);
  const action = body.action;

  // Usage counting is allowed anonymously; everything else needs auth.
  if (action === "useTemplate") {
    const id = String(body.id ?? "");
    if (!UUID_RE.test(id)) { logInvalidId("explore.useTemplate", id); return json(req, env, { error: "invalid id" }, 400); }
    const rows = await db`
      update templates set uses = uses + 1
      where id = ${id} and is_public
      returning uses`;
    if (!rows.length) return json(req, env, { error: "not found" }, 404);
    await cacheInvalidatePrefix(env, "explore:");
    return json(req, env, { ok: true, uses: rows[0].uses });
  }

  const user = await requireUser(db, req);

  if (action === "publishTemplate") {
    const { clientId, name, content, projectType } = parsePublishTemplate(body);
    await db`
      insert into templates (user_id, client_id, name, content, project_type, is_public)
      values (${user.id}, ${clientId}, ${name}, ${content}, ${projectType}, true)
      on conflict (user_id, client_id) do update
        set name = excluded.name, content = excluded.content,
            project_type = excluded.project_type, is_public = true, updated_at = now()`;
    await cacheInvalidatePrefix(env, "explore:");
    return json(req, env, { ok: true });
  }

  if (action === "unpublishTemplate") {
    const { clientId } = parseClientId(body);
    await db`update templates set is_public = false where user_id = ${user.id} and client_id = ${clientId}`;
    await cacheInvalidatePrefix(env, "explore:");
    return json(req, env, { ok: true });
  }

  if (action === "publishIdea") {
    const { clientId, name, tags, data } = parsePublishIdea(body);
    const d = ideaDenorm(data, name);
    await db`
      insert into ideas (user_id, client_id, name, data, project_name, one_liner, project_type, tags, is_public)
      values (${user.id}, ${clientId}, ${name}, ${JSON.stringify(data)}::jsonb, ${d.projectName}, ${d.oneLiner}, ${d.projectType}, ${JSON.stringify(tags)}::jsonb, true)
      on conflict (user_id, client_id) do update
        set name = excluded.name, data = excluded.data,
            project_name = excluded.project_name, one_liner = excluded.one_liner,
            project_type = excluded.project_type, tags = excluded.tags,
            is_public = true, updated_at = now()`;
    await cacheInvalidatePrefix(env, "explore:");
    return json(req, env, { ok: true });
  }

  if (action === "unpublishIdea") {
    const { clientId } = parseClientId(body);
    await db`update ideas set is_public = false where user_id = ${user.id} and client_id = ${clientId}`;
    await cacheInvalidatePrefix(env, "explore:");
    return json(req, env, { ok: true });
  }

  if (action === "like") {
    const { kind, id } = parseLike(body);
    // (neon template tags parameterize values, never identifiers — branch literally)
    const found = kind === "template"
      ? await db`select likes from templates where id = ${id} and is_public limit 1`
      : await db`select likes from ideas where id = ${id} and is_public limit 1`;
    if (!found.length) return json(req, env, { error: "item not found" }, 404);
    const inserted = await db`
      insert into likes (user_id, item_kind, item_id)
      values (${user.id}, ${kind}, ${id})
      on conflict do nothing
      returning user_id`;
    if (inserted.length) {
      // Only the insert that actually added the like bumps the counter.
      const updated = kind === "template"
        ? await db`update templates set likes = likes + 1 where id = ${id} returning likes`
        : await db`update ideas set likes = likes + 1 where id = ${id} returning likes`;
      await cacheInvalidatePrefix(env, "explore:");
      return json(req, env, { likes: updated[0]?.likes ?? found[0].likes + 1, liked: true });
    }
    return json(req, env, { likes: found[0].likes, liked: true });
  }

  return json(req, env, { error: "unknown action" }, 400);
}
