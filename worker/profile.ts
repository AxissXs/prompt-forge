// GET  /api/profile?username=...  → view a user's public profile (no email)
// POST /api/profile               → partial update of own profile (auth required,
//                                   omitted fields are left unchanged, "" clears)
import { z } from "zod";
import {
  Env, Sql, json, getJsonBody, requireUser, toPublicUser, firstIssue, httpUrlSchema,
} from "./lib";

const updateSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  avatarUrl: z.union([z.literal(""), httpUrlSchema]).optional(),
  websiteUrl: z.union([z.literal(""), httpUrlSchema]).optional(),
  socialLinks: z
    .array(z.object({
      platform: z.string().trim().min(1).max(40),
      url: httpUrlSchema,
    }))
    .max(10)
    .optional(),
});

function publicProfile(row: any) {
  const u = toPublicUser(row);
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    websiteUrl: u.websiteUrl,
    socialLinks: u.socialLinks,
    createdAt: u.createdAt,
  };
}

export async function handleProfile(req: Request, env: Env, db: Sql): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const username = url.searchParams.get("username");
    if (!username) return json(req, env, { error: "missing username" }, 400);
    const rows = await db`
      select id, email, username, display_name, avatar_url, website_url, social_links, created_at
      from users where lower(username) = ${username.trim().toLowerCase()} limit 1`;
    if (!rows.length) return json(req, env, { error: "user not found" }, 404);
    return json(req, env, publicProfile(rows[0]));
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 64 * 1024);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return json(req, env, { error: firstIssue(parsed.error) }, 400);
  const v = parsed.data;
  const has = (k: "displayName" | "avatarUrl" | "websiteUrl" | "socialLinks") =>
    Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;
  const clearable = (s: string | undefined) => (s ? s : null);

  const rows = await db`
    update users set
      display_name = case when ${has("displayName")} then ${clearable(v.displayName)} else display_name end,
      avatar_url = case when ${has("avatarUrl")} then ${clearable(v.avatarUrl)} else avatar_url end,
      website_url = case when ${has("websiteUrl")} then ${clearable(v.websiteUrl)} else website_url end,
      social_links = case when ${has("socialLinks")} then ${JSON.stringify(v.socialLinks ?? [])}::jsonb else social_links end
    where id = ${user.id}
    returning id, email, username, display_name, avatar_url, website_url, social_links, created_at`;
  return json(req, env, { user: toPublicUser(rows[0]) });
}
