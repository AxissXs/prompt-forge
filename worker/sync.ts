// POST /api/sync    — upsert this device's sessions/templates by client id
// GET  /api/library — which of my client ids are currently public?
import {
  Env, Sql, json, getJsonBody, requireUser,
  HttpError, isRecord, isProjectType, reqRecord,
} from "./lib";

interface SyncTemplate {
  clientId?: string;
  name: string;
  content: string;
  projectType: string;
  isPublic?: boolean;
}

interface SyncSession {
  clientId?: string;
  name: string;
  data: Record<string, unknown>;
}

function optClientId(item: Record<string, any>, label: string): string | undefined {
  const raw = item.clientId ?? item.id;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") throw new HttpError(400, `${label} id must be a string`);
  const v = raw.trim();
  if (v.length > 100) throw new HttpError(400, `${label} id is too long`);
  return v || undefined;
}

function parseSyncPayload(body: Record<string, any>): { sessions: SyncSession[]; templates: SyncTemplate[] } {
  const rawSessions = body.sessions === undefined ? [] : body.sessions;
  const rawTemplates = body.templates === undefined ? [] : body.templates;
  if (!Array.isArray(rawSessions)) throw new HttpError(400, "sessions must be an array");
  if (!Array.isArray(rawTemplates)) throw new HttpError(400, "templates must be an array");
  if (rawSessions.length > 200) throw new HttpError(400, "too many sessions");
  if (rawTemplates.length > 200) throw new HttpError(400, "too many templates");

  const sessions: SyncSession[] = rawSessions.map((item: any, idx: number) => {
    if (!isRecord(item)) throw new HttpError(400, `sessions[${idx}] must be an object`);
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name || name.length > 200) throw new HttpError(400, `sessions[${idx}].name is invalid`);
    return { clientId: optClientId(item, "session"), name, data: reqRecord(item, "data", `sessions[${idx}].data`) };
  });

  const templates: SyncTemplate[] = rawTemplates.map((item: any, idx: number) => {
    if (!isRecord(item)) throw new HttpError(400, `templates[${idx}] must be an object`);
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name || name.length > 200) throw new HttpError(400, `templates[${idx}].name is invalid`);
    if (typeof item.content !== "string" || item.content.length > 100_000) {
      throw new HttpError(400, `templates[${idx}].content is invalid`);
    }
    return {
      clientId: optClientId(item, "template"),
      name,
      content: item.content,
      projectType: isProjectType(item.projectType) ? item.projectType : "webapp",
      isPublic: typeof item.isPublic === "boolean" ? item.isPublic : undefined,
    };
  });

  return { sessions, templates };
}

export async function handleSync(req: Request, env: Env, db: Sql): Promise<Response> {
  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 4_000_000);
  const parsed = parseSyncPayload(body);

  let templatesDone = 0;
  for (const t of parsed.templates) {
    const clientId = t.clientId;
    if (!clientId) continue;
    // On conflict the existing is_public flag is preserved — syncing local
    // data must never silently unpublish (or publish) anything.
    await db`
      insert into templates (user_id, client_id, name, content, project_type, is_public)
      values (${user.id}, ${clientId}, ${t.name}, ${t.content}, ${t.projectType}, ${t.isPublic ?? false})
      on conflict (user_id, client_id) do update
        set name = excluded.name, content = excluded.content,
            project_type = excluded.project_type, updated_at = now()`;
    templatesDone++;
  }

  let ideasDone = 0;
  for (const s of parsed.sessions) {
    const clientId = s.clientId;
    if (!clientId) continue;
    const vision = (s.data as any)?.vision ?? {};
    const projectName = typeof vision.projectName === "string" && vision.projectName ? vision.projectName : s.name;
    const oneLiner = typeof vision.oneLiner === "string" ? vision.oneLiner : "";
    const projectType = isProjectType(vision.projectType) ? vision.projectType : "webapp";
    await db`
      insert into ideas (user_id, client_id, name, data, project_name, one_liner, project_type, is_public)
      values (${user.id}, ${clientId}, ${s.name}, ${JSON.stringify(s.data)}::jsonb, ${projectName}, ${oneLiner}, ${projectType}, false)
      on conflict (user_id, client_id) do update
        set name = excluded.name, data = excluded.data,
            project_name = excluded.project_name, one_liner = excluded.one_liner,
            project_type = excluded.project_type, updated_at = now()`;
    ideasDone++;
  }

  return json(req, env, { ok: true, templates: templatesDone, ideas: ideasDone });
}

export async function handleLibrary(req: Request, env: Env, db: Sql): Promise<Response> {
  if (req.method !== "GET") return json(req, env, { error: "method not allowed" }, 405);
  const user = await requireUser(db, req);
  const templates = await db`
    select client_id from templates
    where user_id = ${user.id} and is_public and client_id is not null`;
  const ideas = await db`
    select client_id from ideas
    where user_id = ${user.id} and is_public and client_id is not null`;
  return json(req, env, {
    templateClientIds: templates.map((r: any) => r.client_id),
    ideaClientIds: ideas.map((r: any) => r.client_id),
  });
}
