// POST /api/share  { clientId, name, data }  → create idea + private share link
// GET  /api/share?token=...                   → resolve a shared idea
import { z } from "zod";
import {
  Env, Sql, json, getJsonBody, requireUser, newToken, firstIssue, projectTypeSchema,
} from "./lib";

const createShareSchema = z.object({
  clientId: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  data: z.record(z.string(), z.unknown()),
});

export async function handleShare(req: Request, env: Env, db: Sql): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const token = url.searchParams.get("token");
    if (!token) return json(req, env, { error: "missing token" }, 400);
    const rows = await db`
      select i.name, i.data, u.username as owner_name
      from share_links s
      join ideas i on i.id = s.idea_id
      join users u on u.id = s.owner_id
      where s.token = ${token}
      limit 1`;
    if (!rows.length) return json(req, env, { error: "not found" }, 404);
    const r = rows[0];
    return json(req, env, { item: { name: r.name, data: r.data, ownerName: r.owner_name } });
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 1_000_000);
  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) return json(req, env, { error: firstIssue(parsed.error) }, 400);
  const { clientId, name, data } = parsed.data;

  const vision = (data as any)?.vision ?? {};
  const projectName = typeof vision.projectName === "string" && vision.projectName ? vision.projectName : name;
  const oneLiner = typeof vision.oneLiner === "string" ? vision.oneLiner : "";
  const projectType = projectTypeSchema.safeParse(vision.projectType).success ? vision.projectType : "webapp";

  // Upsert the owner's idea by client id (an existing public flag is preserved).
  const idea = await db`
    insert into ideas (user_id, client_id, name, data, project_name, one_liner, project_type, is_public)
    values (${user.id}, ${clientId}, ${name}, ${JSON.stringify(data)}::jsonb, ${projectName}, ${oneLiner}, ${projectType}, false)
    on conflict (user_id, client_id) do update
      set name = excluded.name, data = excluded.data,
          project_name = excluded.project_name, one_liner = excluded.one_liner,
          project_type = excluded.project_type, updated_at = now()
    returning id`;
  const ideaId = idea[0].id;

  const token = newToken();
  await db`insert into share_links (token, idea_id, owner_id) values (${token}, ${ideaId}, ${user.id})`;
  return json(req, env, { token });
}
