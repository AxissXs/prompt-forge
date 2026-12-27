/**
 * Social-link platform allowlist.
 *
 * A social link is only valid when BOTH hold:
 *  - the platform is a known platform (no free-text platforms), and
 *  - the URL is http(s) and its host belongs to that platform.
 *
 * The same rules are enforced server-side in worker/lib.ts
 * (SOCIAL_PLATFORMS) — keep the two in sync.
 */
export type SocialPlatform = {
  /** canonical platform key stored on the profile */
  id: string;
  label: string;
  /** host suffixes accepted for this platform (host === suffix or *.suffix) */
  domains: string[];
};

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { id: "github", label: "GitHub", domains: ["github.com"] },
  { id: "gitlab", label: "GitLab", domains: ["gitlab.com"] },
  { id: "twitter", label: "Twitter / X", domains: ["twitter.com", "x.com"] },
  { id: "linkedin", label: "LinkedIn", domains: ["linkedin.com"] },
  { id: "youtube", label: "YouTube", domains: ["youtube.com", "youtu.be"] },
  { id: "twitch", label: "Twitch", domains: ["twitch.tv"] },
  { id: "mastodon", label: "Mastodon", domains: ["mastodon.social", "mastodon.online", "fosstodon.org"] },
  { id: "bluesky", label: "Bluesky", domains: ["bsky.app"] },
  { id: "threads", label: "Threads", domains: ["threads.net"] },
  { id: "instagram", label: "Instagram", domains: ["instagram.com"] },
  { id: "tiktok", label: "TikTok", domains: ["tiktok.com"] },
  { id: "dribbble", label: "Dribbble", domains: ["dribbble.com"] },
  { id: "behance", label: "Behance", domains: ["behance.net"] },
  { id: "medium", label: "Medium", domains: ["medium.com"] },
  { id: "devto", label: "dev.to", domains: ["dev.to"] },
  { id: "hashnode", label: "Hashnode", domains: ["hashnode.com", "hashnode.dev"] },
  { id: "substack", label: "Substack", domains: ["substack.com"] },
  { id: "codepen", label: "CodePen", domains: ["codepen.io"] },
  { id: "stackoverflow", label: "Stack Overflow", domains: ["stackoverflow.com"] },
];

const BY_ID = new Map(SOCIAL_PLATFORMS.map((p) => [p.id, p]));

/** Normalize user-typed platform input ("GitHub", "X", "dev.to") to a canonical id. */
export function normalizePlatform(raw: string): string {
  const v = raw.trim().toLowerCase();
  if (v === "x") return "twitter";
  if (v === "dev.to") return "devto";
  return v;
}

export function platformById(id: string): SocialPlatform | undefined {
  return BY_ID.get(normalizePlatform(id));
}

function hostMatches(host: string, domains: string[]): boolean {
  return domains.some((d) => host === d || host.endsWith("." + d));
}

/**
 * Validate one social link. Returns an error message, or null when valid.
 * Empty platform/url produce the "required" errors used for inline form hints.
 */
export function validateSocialLink(platform: string, url: string): string | null {
  const p = normalizePlatform(platform ?? "");
  if (!p) return "Choose a platform";
  const meta = BY_ID.get(p);
  if (!meta) return `Unknown platform — choose one of: ${SOCIAL_PLATFORMS.map((x) => x.label).join(", ")}`;
  const raw = (url ?? "").trim();
  if (!raw) return "Enter the profile URL";
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "Enter a valid URL, e.g. https://github.com/you";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "URL must start with http:// or https://";
  if (!hostMatches(u.hostname.toLowerCase(), meta.domains)) {
    return `That URL isn't a ${meta.label} link (expected ${meta.domains.join(" or ")})`;
  }
  return null;
}
