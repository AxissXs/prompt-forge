// POST /api/sync    — upsert this device's sessions/templates by client id
// GET  /api/library — which of my client ids are currently public?
import { z } from "zod";
import {
  Env, Sql, json, getJsonBody, requireUser, firstIssue, projectTypeSchema,
} from "./lib";

const templateItem = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  clientId: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(200),
  content: z.string().max(100_000),
  projectType: projectTypeSchema.default("webapp"),
  isPublic: z.boolean().optional(),
});

const sessionItem = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  clientId: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(200),
  data: z.record(z.string(), z.unknown()),
});

const syncSchema = z.object({
  sessions: z.array(sessionItem).max(200).default([]),
  templates: z.array(templateItem).max(200).default([]),
});

export async function handleSync(req: Request, env: Env, db: Sql): Promise<Response> {
  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 4_000_000);
  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) return json(req, env, { error: firstIssue(parsed.error) }, 400);

  let templatesDone = 0;
  for (const t of parsed.data.templates) {
    const clientId = t.clientId ?? t.id;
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
  for (const s of parsed.data.sessions) {
    const clientId = s.clientId ?? s.id;
    if (!clientId) continue;
    const vision = (s.data as any)?.vision ?? {};
    const projectName = typeof vision.projectName === "string" && vision.projectName ? vision.projectName : s.name;
    const oneLiner = typeof vision.oneLiner === "string" ? vision.oneLiner : "";
    const projectType = projectTypeSchema.safeParse(vision.projectType).success ? vision.projectType : "webapp";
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
