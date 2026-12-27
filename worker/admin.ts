// GET  /api/settings            → public runtime settings (frontend boot config)
// GET  /api/admin?view=...      → overview | users | content | settings (admin only)
// POST /api/admin { action }    → setRole | banUser | unbanUser | deleteUser |
//                                  unpublishTemplate | deleteTemplate |
//                                  unpublishIdea | deleteIdea | setSetting
import {
  Env, Sql, json, getJsonBody, requireAdmin, toEpoch, UUID_RE, HttpError,
  getAppSettings, setAppSetting, validateSetting, normalizeBotMode, parsePagination,
  logInvalidId,
} from "./lib";

/** Public, unauthenticated settings the frontend needs at boot. */
export async function handlePublicSettings(req: Request, env: Env, db: Sql): Promise<Response> {
  if (req.method !== "GET") return json(req, env, { error: "method not allowed" }, 405);
  const s = await getAppSettings(db);
  return json(req, env, {
    registrationEnabled: s.registration_enabled !== "false",
    botProtectionMode: normalizeBotMode(s.bot_protection_mode),
    turnstileSiteKey: s.turnstile_site_key || "",
  });
}

function requireUuid(body: Record<string, any>, key: string): string {
  const v = body[key];
  if (typeof v !== "string" || !UUID_RE.test(v)) { logInvalidId("admin", `${key}=${v}`); throw new HttpError(400, `invalid ${key}`); }
  return v;
}

async function adminCount(db: Sql): Promise<number> {
  const rows = await db`select count(*)::int as n from users where role = 'admin'`;
  return Number(rows[0]?.n ?? 0) || 0;
}

async function handleOverview(req: Request, env: Env, db: Sql): Promise<Response> {
  const [users] = await db`
    select
      count(*)::int as total,
      count(*) filter (where role = 'admin')::int as admins,
      count(*) filter (where banned_at is not null)::int as banned,
      count(*) filter (where created_at > now() - interval '7 days')::int as new_7d,
      count(*) filter (where created_at > now() - interval '30 days')::int as new_30d
    from users`;
  const [templates] = await db`
    select count(*)::int as total,
           count(*) filter (where is_public)::int as public_count,
           coalesce(sum(likes), 0)::int as likes,
           coalesce(sum(uses), 0)::int as uses
    from templates`;
  const [ideas] = await db`
    select count(*)::int as total,
           count(*) filter (where is_public)::int as public_count,
           coalesce(sum(likes), 0)::int as likes
    from ideas`;
  const [shares] = await db`select count(*)::int as n from share_links`;
  const [sessions] = await db`
    select count(*)::int as n from auth_sessions where expires_at > now()`;
  const daily = await db`
    select to_char(d.day, 'YYYY-MM-DD') as date, count(u.id)::int as n
    from generate_series(current_date - interval '13 days', current_date, interval '1 day') d(day)
    left join users u on u.created_at::date = d.day
    group by d.day
    order by d.day`;
  const topTemplates = await db`
    select t.id, t.name, t.project_type, t.likes, t.uses, u.username as author
    from templates t join users u on u.id = t.user_id
    where t.is_public and u.data_opt_out is not true
    order by t.likes desc, t.uses desc
    limit 5`;
  const topIdeas = await db`
    select i.id, i.name, i.project_type, i.likes, u.username as author
    from ideas i join users u on u.id = i.user_id
    where i.is_public and u.data_opt_out is not true
    order by i.likes desc
    limit 5`;
  return json(req, env, {
    users: {
      total: Number(users?.total ?? 0),
      admins: Number(users?.admins ?? 0),
      banned: Number(users?.banned ?? 0),
      new7d: Number(users?.new_7d ?? 0),
      new30d: Number(users?.new_30d ?? 0),
    },
    templates: {
      total: Number(templates?.total ?? 0),
      public: Number(templates?.public_count ?? 0),
      likes: Number(templates?.likes ?? 0),
      uses: Number(templates?.uses ?? 0),
    },
    ideas: {
      total: Number(ideas?.total ?? 0),
      public: Number(ideas?.public_count ?? 0),
      likes: Number(ideas?.likes ?? 0),
    },
    shares: Number(shares?.n ?? 0),
    activeSessions: Number(sessions?.n ?? 0),
    dailySignups: daily.map((r: any) => ({ date: String(r.date), count: Number(r.n ?? 0) })),
    topTemplates: topTemplates.map((r: any) => ({
      id: r.id, name: r.name, projectType: r.project_type,
      likes: Number(r.likes ?? 0), uses: Number(r.uses ?? 0), author: r.author,
    })),
    topIdeas: topIdeas.map((r: any) => ({
      id: r.id, name: r.name, projectType: r.project_type,
      likes: Number(r.likes ?? 0), author: r.author,
    })),
  });
}

async function handleUsers(req: Request, env: Env, db: Sql, url: URL): Promise<Response> {
  const { limit, offset } = parsePagination(url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const like = `%${q}%`;
  const rows = q
    ? await db`
        select u.id, u.email, u.username, u.role, u.banned_at, u.data_opt_out, u.created_at,
          (select count(*)::int from templates t where t.user_id = u.id) as templates_count,
          (select count(*)::int from ideas i where i.user_id = u.id) as ideas_count,
          (coalesce((select sum(likes) from templates where user_id = u.id), 0)
           + coalesce((select sum(likes) from ideas where user_id = u.id), 0))::int as likes_received
        from users u
        where lower(u.email) like ${like} or lower(u.username) like ${like}
        order by u.created_at desc
        limit ${limit} offset ${offset}`
    : await db`
        select u.id, u.email, u.username, u.role, u.banned_at, u.data_opt_out, u.created_at,
          (select count(*)::int from templates t where t.user_id = u.id) as templates_count,
          (select count(*)::int from ideas i where i.user_id = u.id) as ideas_count,
          (coalesce((select sum(likes) from templates where user_id = u.id), 0)
           + coalesce((select sum(likes) from ideas where user_id = u.id), 0))::int as likes_received
        from users u
        order by u.created_at desc
        limit ${limit} offset ${offset}`;
  return json(req, env, {
    items: rows.map((r: any) => ({
      id: r.id,
      email: r.email,
      username: r.username,
      role: r.role === "admin" ? "admin" : "user",
      banned: Boolean(r.banned_at),
      dataOptOut: Boolean(r.data_opt_out),
      createdAt: toEpoch(r.created_at),
      templatesCount: Number(r.templates_count ?? 0),
      ideasCount: Number(r.ideas_count ?? 0),
      likesReceived: Number(r.likes_received ?? 0),
    })),
    limit, offset,
  });
}

async function handleContent(req: Request, env: Env, db: Sql, url: URL): Promise<Response> {
  const kind = url.searchParams.get("kind") === "ideas" ? "ideas" : "templates";
  const scope = url.searchParams.get("scope") === "all" ? "all" : "public";
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const { limit, offset } = parsePagination(url);
  const like = `%${q}%`;

  // Literal SQL per branch: the Neon driver binds values, never identifiers.
  let rows: any[];
  if (kind === "templates") {
    rows = scope === "all"
      ? await db`
          select t.id, t.name, t.project_type, t.is_public, t.likes, t.uses, t.updated_at, u.username as author
          from templates t join users u on u.id = t.user_id
          where (${q === ""} or lower(t.name) like ${like})
          order by t.updated_at desc limit ${limit} offset ${offset}`
      : await db`
          select t.id, t.name, t.project_type, t.is_public, t.likes, t.uses, t.updated_at, u.username as author
          from templates t join users u on u.id = t.user_id
          where t.is_public and (${q === ""} or lower(t.name) like ${like})
          order by t.updated_at desc limit ${limit} offset ${offset}`;
  } else {
    rows = scope === "all"
      ? await db`
          select i.id, i.name, i.project_type, i.is_public, i.likes, i.updated_at, u.username as author
          from ideas i join users u on u.id = i.user_id
          where (${q === ""} or lower(i.name) like ${like})
          order by i.updated_at desc limit ${limit} offset ${offset}`
      : await db`
          select i.id, i.name, i.project_type, i.is_public, i.likes, i.updated_at, u.username as author
          from ideas i join users u on u.id = i.user_id
          where i.is_public and (${q === ""} or lower(i.name) like ${like})
          order by i.updated_at desc limit ${limit} offset ${offset}`;
  }
  return json(req, env, {
    kind,
    items: rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      projectType: r.project_type,
      isPublic: Boolean(r.is_public),
      likes: Number(r.likes ?? 0) || 0,
      uses: Number(r.uses ?? 0) || 0,
      author: r.author,
      updatedAt: toEpoch(r.updated_at),
    })),
    limit, offset,
  });
}

async function handleSettingsView(req: Request, env: Env, db: Sql): Promise<Response> {
  const s = await getAppSettings(db);
  return json(req, env, {
    settings: {
      registrationEnabled: s.registration_enabled !== "false",
      botProtectionMode: normalizeBotMode(s.bot_protection_mode),
      turnstileSiteKey: s.turnstile_site_key || "",
    },
    env: {
      turnstileSecretConfigured: Boolean(env.TURNSTILE_SECRET_KEY?.trim()),
      recaptchaSecretConfigured: Boolean(env.RECAPTCHA_SECRET_KEY?.trim()),
      adminEmailsConfigured: Boolean(env.ADMIN_EMAILS?.trim()),
      allowedOrigin: env.ALLOWED_ORIGIN?.trim() || "*",
    },
  });
}

export async function handleAdmin(req: Request, env: Env, db: Sql): Promise<Response> {
  const admin = await requireAdmin(db, req, env);
  const url = new URL(req.url);

  if (req.method === "GET") {
    const view = url.searchParams.get("view") ?? "overview";
    if (view === "overview") return handleOverview(req, env, db);
    if (view === "users") return handleUsers(req, env, db, url);
    if (view === "content") return handleContent(req, env, db, url);
    if (view === "settings") return handleSettingsView(req, env, db);
    return json(req, env, { error: "unknown view" }, 400);
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const body = await getJsonBody(req, 64 * 1024);
  const action = body.action;

  if (action === "setRole") {
    const userId = requireUuid(body, "userId");
    const role = body.role;
    if (role !== "user" && role !== "admin") throw new HttpError(400, "role must be user or admin");
    if (userId === admin.id) throw new HttpError(400, "You can't change your own role");
    if (role === "user" && (await adminCount(db)) <= 1) {
      throw new HttpError(400, "At least one admin must remain");
    }
    await db`update users set role = ${role} where id = ${userId}`;
    return json(req, env, { ok: true });
  }

  if (action === "banUser") {
    const userId = requireUuid(body, "userId");
    if (userId === admin.id) throw new HttpError(400, "You can't ban yourself");
    await db`update users set banned_at = now() where id = ${userId}`;
    await db`delete from auth_sessions where user_id = ${userId}`;
    return json(req, env, { ok: true });
  }

  if (action === "unbanUser") {
    const userId = requireUuid(body, "userId");
    await db`update users set banned_at = null where id = ${userId}`;
    return json(req, env, { ok: true });
  }

  if (action === "deleteUser") {
    const userId = requireUuid(body, "userId");
    if (userId === admin.id) throw new HttpError(400, "You can't delete yourself");
    const rows = await db`select role from users where id = ${userId} limit 1`;
    if (!rows.length) throw new HttpError(404, "user not found");
    if (rows[0].role === "admin" && (await adminCount(db)) <= 1) {
      throw new HttpError(400, "At least one admin must remain");
    }
    await db`
      update templates set likes = greatest(likes - 1, 0)
      where id in (select item_id from likes where user_id = ${userId} and item_kind = 'template')`;
    await db`
      update ideas set likes = greatest(likes - 1, 0)
      where id in (select item_id from likes where user_id = ${userId} and item_kind = 'idea')`;
    await db`delete from users where id = ${userId}`;
    return json(req, env, { ok: true });
  }

  if (action === "unpublishTemplate") {
    const id = requireUuid(body, "id");
    await db`update templates set is_public = false where id = ${id}`;
    return json(req, env, { ok: true });
  }
  if (action === "deleteTemplate") {
    const id = requireUuid(body, "id");
    await db`delete from templates where id = ${id}`;
    return json(req, env, { ok: true });
  }
  if (action === "unpublishIdea") {
    const id = requireUuid(body, "id");
    await db`update ideas set is_public = false where id = ${id}`;
    return json(req, env, { ok: true });
  }
  if (action === "deleteIdea") {
    const id = requireUuid(body, "id");
    await db`delete from ideas where id = ${id}`;
    return json(req, env, { ok: true });
  }

  if (action === "setSetting") {
    const { key, value } = validateSetting(String(body.key ?? ""), body.value);
    await setAppSetting(db, key, value);
    return json(req, env, { ok: true, key, value });
  }

  throw new HttpError(400, "unknown action");
}
