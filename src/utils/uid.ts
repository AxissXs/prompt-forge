/**
 * Cryptographically-random unique id.
 * Falls back to Math.random only in environments without WebCrypto
 * (very old browsers / non-secure contexts where randomUUID is unavailable).
 */
export function uid(): string {
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}
