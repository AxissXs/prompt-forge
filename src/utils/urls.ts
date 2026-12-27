/**
 * URL safety helpers.
 * User-supplied profile/avatar URLs are rendered as href/src attributes.
 * Only allow http(s) URLs (and data: images for avatars) so that schemes
 * like `javascript:` or `vbscript:` can never reach the DOM.
 */
export function safeHttpUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw.trim());
    if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
  } catch {
    /* not a URL */
  }
  return undefined;
}

export function safeAvatarUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith("data:image/")) return trimmed;
  return safeHttpUrl(trimmed);
}
