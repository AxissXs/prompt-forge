// GET  /api/profile?username=...  → view a user's public profile (no email)
// POST /api/profile               → partial update of own profile (auth required,
//                                   omitted fields are left unchanged, "" clears)
import {
  Env, Sql, json, getJsonBody, requireUser, toPublicUser,
  HttpError, isRecord, httpUrlString, validateSocialLink,
} from "./lib";

interface ProfilePatch {
  displayName?: string;
  avatarUrl?: string;
  websiteUrl?: string;
  socialLinks?: { platform: string; url: string }[];
  dataOptOut?: boolean;
}

/** Validate a profile patch payload by hand (replaces the old Zod schema). */
function parseProfilePatch(body: Record<string, any>): ProfilePatch {
  const out: ProfilePatch = {};
  if (body.displayName !== undefined) {
    if (typeof body.displayName !== "string") throw new HttpError(400, "displayName must be a string");
    const v = body.displayName.trim();
    if (v.length > 80) throw new HttpError(400, "displayName is too long");
    out.displayName = v;
  }
  for (const key of ["avatarUrl", "websiteUrl"] as const) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== "string") throw new HttpError(400, `${key} must be a string`);
      const v = body[key].trim();
      out[key] = v === "" ? "" : httpUrlString(v, key);
    }
  }
  if (body.socialLinks !== undefined) {
    if (!Array.isArray(body.socialLinks)) throw new HttpError(400, "socialLinks must be an array");
    if (body.socialLinks.length > 10) throw new HttpError(400, "socialLinks has too many items");
    // Platform must be a known platform and the URL host must belong to it
    // (validateSocialLink throws a user-facing 400 otherwise).
    out.socialLinks = body.socialLinks.map((item: any) => {
      if (!isRecord(item)) throw new HttpError(400, "socialLinks items must be objects");
      return validateSocialLink(item.platform, item.url);
    });
  }
  if (body.dataOptOut !== undefined) {
    if (typeof body.dataOptOut !== "boolean") throw new HttpError(400, "dataOptOut must be a boolean");
    out.dataOptOut = body.dataOptOut;
  }
  return out;
}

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
      select id, email, username, display_name, avatar_url, website_url, social_links, data_opt_out, created_at
      from users where lower(username) = ${username.trim().toLowerCase()} limit 1`;
    if (!rows.length) return json(req, env, { error: "user not found" }, 404);
    return json(req, env, publicProfile(rows[0]));
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);

  const user = await requireUser(db, req);
  const body = await getJsonBody(req, 64 * 1024);
  const v = parseProfilePatch(body);
  const has = (k: "displayName" | "avatarUrl" | "websiteUrl" | "socialLinks" | "dataOptOut") =>
    Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;
  const clearable = (s: string | undefined) => (s ? s : null);

  const rows = await db`
    update users set
      display_name = case when ${has("displayName")} then ${clearable(v.displayName)} else display_name end,
      avatar_url = case when ${has("avatarUrl")} then ${clearable(v.avatarUrl)} else avatar_url end,
      website_url = case when ${has("websiteUrl")} then ${clearable(v.websiteUrl)} else website_url end,
      social_links = case when ${has("socialLinks")} then ${JSON.stringify(v.socialLinks ?? [])}::jsonb else social_links end,
      data_opt_out = case when ${has("dataOptOut")} then ${v.dataOptOut ?? false} else data_opt_out end
    where id = ${user.id}
    returning id, email, username, display_name, avatar_url, website_url, social_links, data_opt_out, created_at`;
  return json(req, env, { user: toPublicUser(rows[0]) });
}
