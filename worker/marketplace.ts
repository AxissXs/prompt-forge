// GET  /api/marketplace                  → public freelancer/team listings
// GET  /api/marketplace?view=inbox       → inquiries on MY listing (auth)
// POST /api/marketplace {action:"create", title, bio, skills, rate?, availability, websiteUrl?}
//                                        → upsert my listing (one per user, auth)
// POST /api/marketplace {action:"inquire", listingId, message, contact?}
//                                        → send an inquiry (auth, not your own listing)
import {
  Env, Sql, json, getJsonBody, getUserFromToken, requireUser,
  toEpoch, UUID_RE, HttpError, reqString, strList, httpUrlString, logInvalidId,
} from "./lib";

function mapListing(r: any) {
  return {
    id: r.id,
    userId: r.user_id,
    username: r.username,
    displayName: r.display_name ?? undefined,
    title: r.title,
    bio: r.bio,
    skills: Array.isArray(r.skills) ? r.skills : [],
    rate: r.rate ?? undefined,
    availability: r.availability,
    websiteUrl: r.website_url ?? undefined,
    createdAt: toEpoch(r.created_at),
  };
}

export async function handleMarketplace(req: Request, env: Env, db: Sql): Promise<Response> {
  const url = new URL(req.url);

  if (req.method === "GET") {
    if (url.searchParams.get("view") === "inbox") {
      const user = await requireUser(db, req, env);
      const rows = await db`
        select qi.id, qi.listing_id, qi.from_username, qi.message, qi.contact, qi.created_at, l.title as listing_title
        from marketplace_inquiries qi
        join marketplace_listings l on l.id = qi.listing_id
        where l.user_id = ${user.id}
        order by qi.created_at desc
        limit 100`;
      return json(req, env, {
        items: rows.map((r: any) => ({
          id: r.id,
          listingId: r.listing_id,
          listingTitle: r.listing_title,
          fromUsername: r.from_username,
          message: r.message,
          contact: r.contact ?? undefined,
          createdAt: toEpoch(r.created_at),
        })),
      });
    }
    const rows = await db`
      select l.id, l.user_id, l.title, l.bio, l.skills, l.rate, l.availability, l.website_url, l.created_at,
             u.username, u.display_name
      from marketplace_listings l
      join users u on u.id = l.user_id
      where u.banned_at is null
      order by l.created_at desc
      limit 100`;
    return json(req, env, { items: rows.map(mapListing) });
  }

  if (req.method !== "POST") return json(req, env, { error: "method not allowed" }, 405);
  const user = await requireUser(db, req, env);
  const body = await getJsonBody(req, 64 * 1024);
  const action = body.action;

  if (action === "create") {
    const title = reqString(body, "title", { max: 120, label: "title" });
    const bio = reqString(body, "bio", { max: 2000, label: "bio" });
    const skills = body.skills === undefined
      ? []
      : strList(body.skills, { maxItems: 20, maxLen: 40, label: "skills" });
    const rate = typeof body.rate === "string" && body.rate.trim() ? body.rate.trim().slice(0, 80) : null;
    const availability = typeof body.availability === "string" && body.availability.trim()
      ? body.availability.trim().slice(0, 80)
      : "Open to projects";
    const websiteUrl = typeof body.websiteUrl === "string" && body.websiteUrl.trim()
      ? httpUrlString(body.websiteUrl, "websiteUrl")
      : null;
    const rows = await db`
      insert into marketplace_listings (user_id, title, bio, skills, rate, availability, website_url)
      values (${user.id}, ${title}, ${bio}, ${JSON.stringify(skills)}::jsonb, ${rate}, ${availability}, ${websiteUrl})
      on conflict (user_id) do update
        set title = excluded.title, bio = excluded.bio, skills = excluded.skills,
            rate = excluded.rate, availability = excluded.availability,
            website_url = excluded.website_url, updated_at = now()
      returning id`;
    return json(req, env, { ok: true, id: rows[0]?.id });
  }

  if (action === "inquire") {
    const listingId = body.listingId;
    if (typeof listingId !== "string" || !UUID_RE.test(listingId)) {
      logInvalidId("marketplace.inquire", listingId);
      throw new HttpError(400, "invalid listingId");
    }
    const message = reqString(body, "message", { min: 10, max: 2000, label: "message" });
    const contact = typeof body.contact === "string" && body.contact.trim()
      ? body.contact.trim().slice(0, 200)
      : null;
    const found = await db`
      select user_id from marketplace_listings where id = ${listingId} limit 1`;
    if (!found.length) return json(req, env, { error: "listing not found" }, 404);
    if (found[0].user_id === user.id) {
      return json(req, env, { error: "This is your own listing" }, 400);
    }
    const rows = await db`
      insert into marketplace_inquiries (listing_id, from_user_id, from_username, message, contact)
      values (${listingId}, ${user.id}, ${user.username}, ${message}, ${contact})
      returning id`;
    return json(req, env, { ok: true, id: rows[0]?.id });
  }

  // Keep the token helper referenced for future per-caller listing flags.
  void getUserFromToken;
  return json(req, env, { error: "unknown action" }, 400);
}
