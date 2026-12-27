/**
 * Minimal MD5 (RFC 1321) — only needed to build Gravatar URLs
 * (MD5 of the trimmed, lowercased email) without pulling in a dependency.
 * WebCrypto has no synchronous MD5, and hashing runs during render here.
 */

const K: number[] = [];
for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

function leftRotate(x: number, c: number): number {
  return ((x << c) | (x >>> (32 - c))) >>> 0;
}

function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function md5Hex(input: string): string {
  const bytes = Array.from(utf8Bytes(input));
  const bitLen = bytes.length * 8;

  // Padding: 0x80, zeros until length ≡ 56 (mod 64), then 64-bit little-endian bit length.
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const lenLow = bitLen >>> 0;
  const lenHigh = Math.floor(bitLen / 4294967296) >>> 0;
  for (let i = 0; i < 4; i++) bytes.push((lenLow >>> (8 * i)) & 0xff);
  for (let i = 0; i < 4; i++) bytes.push((lenHigh >>> (8 * i)) & 0xff);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;

  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    const M: number[] = new Array(16);
    for (let j = 0; j < 16; j++) {
      const o = chunk + j * 4;
      M[j] = (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
    }
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const sum = (A + F + K[i] + M[g]) >>> 0;
      const rotated = leftRotate(sum, S[i]);
      const tmp = D;
      D = C;
      C = B;
      B = (B + rotated) >>> 0;
      A = tmp;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const word = (n: number) =>
    [0, 8, 16, 24].map((s) => ((n >>> s) & 0xff).toString(16).padStart(2, "0")).join("");
  return word(a0) + word(b0) + word(c0) + word(d0);
}

/**
 * Gravatar URL for an email (trimmed + lowercased, MD5-hashed per Gravatar spec).
 * `d=identicon` renders a generated pattern when the email has no Gravatar.
 */
export function gravatarUrl(email: string | null | undefined, size = 80): string | undefined {
  const e = (email ?? "").trim().toLowerCase();
  if (!e || !e.includes("@")) return undefined;
  return `https://www.gravatar.com/avatar/${md5Hex(e)}?s=${size}&d=identicon`;
}
