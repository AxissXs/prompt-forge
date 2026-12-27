// POST /api/share  { clientId, name, data }  → create idea + private share link
// GET  /api/share?token=...                   → resolve a shared idea
import {
  Env, Sql, json, getJsonBody, requireUser, newToken,
  isProjectType, reqString, reqRecord, strList,
} from "./lib";

export async function handleShare(req: Request, env: Env, db: Sql): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const token = url.searchParams.get("token");
    if (!token) return json(req, env, { error: "missing token" }, 400);
    const rows = await db`
      select i.name, i.data, i.tags, u.username as owner_name
      from share_links s
      join ideas i on i.id = s.idea_id
      join users u on u.id = s.owner_id
      where s.token = ${token}
      limit 1`;
    if (!rows.length) return json(req, env, { error: "not found" }, 404);
    const r = rows[0];
    return json(req, env, { item: { name: r.name, data: r.data, tags: Array.isArray(r.tags) ? r.tags : [], ownerName: r.owner_name } });
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 1_000_000);
  const clientId = reqString(body, "clientId", { max: 100, label: "clientId" });
  const name = reqString(body, "name", { max: 200, label: "name" });
  const data = reqRecord(body, "data", "data");
  // Optional tags: when provided they replace the idea's tags; when omitted
  // the existing tags are preserved (creating a share link must not wipe them).
  const tagsProvided = body.tags !== undefined;
  const tags = tagsProvided ? strList(body.tags, { maxItems: 10, maxLen: 40, label: "tags" }) : [];

  const vision = (data as any)?.vision ?? {};
  const projectName = typeof vision.projectName === "string" && vision.projectName ? vision.projectName : name;
  const oneLiner = typeof vision.oneLiner === "string" ? vision.oneLiner : "";
  const projectType = isProjectType(vision.projectType) ? vision.projectType : "webapp";

  // Upsert the owner's idea by client id (an existing public flag is preserved).
  const idea = await db`
    insert into ideas (user_id, client_id, name, data, project_name, one_liner, project_type, tags, is_public)
    values (${user.id}, ${clientId}, ${name}, ${JSON.stringify(data)}::jsonb, ${projectName}, ${oneLiner}, ${projectType}, ${JSON.stringify(tags)}::jsonb, false)
    on conflict (user_id, client_id) do update
      set name = excluded.name, data = excluded.data,
          project_name = excluded.project_name, one_liner = excluded.one_liner,
          project_type = excluded.project_type,
          tags = case when ${tagsProvided} then excluded.tags else ideas.tags end,
          updated_at = now()
    returning id`;
  const ideaId = idea[0].id;

  const token = newToken();
  await db`insert into share_links (token, idea_id, owner_id) values (${token}, ${ideaId}, ${user.id})`;
  return json(req, env, { token });
}
