import type {
  AuthSession, User, FormData, PromptTemplate, Session, SocialLink,
  PublicTemplate, PublicIdea, PublicProfile, SharedIdea, MyLibrary,
  PublicSettings, MyContent, AdminOverview, AdminUserRow, AdminContentRow, AdminSettingsView,
  MarketplaceListing, MarketplaceInquiry,
} from "../types";
import { uid } from "../utils/uid";
import { normalizeFormData } from "../utils/normalize";
import { validateSocialLink } from "../utils/socialLinks";

/**
 * Backend abstraction — one interface, two implementations:
 * - REMOTE: talks to the Cloudflare Worker API (`/api/*`, same origin in
 *   production, or VITE_API_BASE when set to an absolute URL).
 * - LOCAL: localStorage adapter so the app is fully functional as a static
 *   site with no server (single-browser demo "DB").
 *
 * Set VITE_API_BASE=/api for a full-stack deployment, leave it unset
 * (or set it to "local") for the offline demo mode.
 */
const RAW_API_BASE = (import.meta.env.VITE_API_BASE ?? "").trim().replace(/\/+$/, "");
export const IS_LOCAL_BACKEND = !RAW_API_BASE || RAW_API_BASE === "local";
const API_BASE = IS_LOCAL_BACKEND ? "" : RAW_API_BASE;

export type ProfilePatch = {
  displayName?: string;
  avatarUrl?: string;
  websiteUrl?: string;
  socialLinks?: SocialLink[];
  dataOptOut?: boolean;
};

export type MarketplaceListingInput = {
  title: string; bio: string; skills: string[];
  rate?: string; availability: string; websiteUrl?: string;
};

type LikeResult = { likes: number; liked: boolean };

export interface BackendApi {
  me(token: string): Promise<User | null>;
  register(email: string, username: string, password: string, recaptchaToken: string): Promise<AuthSession>;
  login(email: string, password: string, recaptchaToken: string): Promise<AuthSession>;
  logout(token: string): Promise<void>;
  listPublicTemplates(token?: string | null, limit?: number, offset?: number): Promise<PublicTemplate[]>;
  listPublicIdeas(token?: string | null, limit?: number, offset?: number): Promise<PublicIdea[]>;
  getPublicIdea(id: string): Promise<PublicIdea | null>;
  publishTemplate(token: string, template: PromptTemplate): Promise<void>;
  unpublishTemplate(token: string, clientId: string): Promise<void>;
  publishIdea(token: string, session: Session, tags: string[]): Promise<void>;
  unpublishIdea(token: string, clientId: string): Promise<void>;
  getMyLibrary(token: string): Promise<MyLibrary>;
  like(token: string, kind: "template" | "idea", id: string): Promise<LikeResult>;
  useTemplate(token: string | null, id: string): Promise<void>;
  createShareLink(token: string, session: Session, tags?: string[]): Promise<string>;
  listMarketplace(token?: string | null): Promise<MarketplaceListing[]>;
  createMarketplaceListing(token: string, input: MarketplaceListingInput): Promise<void>;
  sendMarketplaceInquiry(token: string, listingId: string, message: string, contact?: string): Promise<void>;
  getMyMarketplaceInquiries(token: string): Promise<MarketplaceInquiry[]>;
  resolveShare(token: string): Promise<SharedIdea | null>;
  getUserProfile(username: string): Promise<PublicProfile | null>;
  updateProfile(token: string, patch: ProfilePatch): Promise<User>;
  sync(token: string, sessions: Session[], templates: PromptTemplate[]): Promise<void>;
  getPublicSettings(): Promise<PublicSettings>;
  getMyContent(token: string): Promise<MyContent>;
  deleteMyTemplate(token: string, clientId: string): Promise<void>;
  deleteMyIdea(token: string, clientId: string): Promise<void>;
  changePassword(token: string, currentPassword: string, newPassword: string): Promise<void>;
  deleteAccount(token: string, password: string): Promise<void>;
  getAdminOverview(token: string): Promise<AdminOverview>;
  listAdminUsers(token: string, q: string, limit: number, offset: number): Promise<AdminUserRow[]>;
  listAdminContent(token: string, kind: "templates" | "ideas", q: string, scope: "public" | "all", limit: number, offset: number): Promise<AdminContentRow[]>;
  adminAction(token: string, body: Record<string, unknown>): Promise<void>;
  getAdminSettings(token: string): Promise<AdminSettingsView>;
}

/* ============================ shared normalization ============================ */

function toEpoch(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

/** Coerce snake_case or camelCase API rows into the frontend User shape. */
function normalizeUser(raw: any): User {
  return {
    id: String(raw?.id ?? ""),
    email: String(raw?.email ?? ""),
    username: String(raw?.username ?? ""),
    role: raw?.role === "admin" ? "admin" : "user",
    displayName: raw?.displayName ?? raw?.display_name ?? undefined,
    avatarUrl: raw?.avatarUrl ?? raw?.avatar_url ?? undefined,
    websiteUrl: raw?.websiteUrl ?? raw?.website_url ?? undefined,
    socialLinks: Array.isArray(raw?.socialLinks ?? raw?.social_links)
      ? (raw?.socialLinks ?? raw?.social_links)
      : undefined,
    dataOptOut: raw?.dataOptOut === true || raw?.data_opt_out === true,
    createdAt: toEpoch(raw?.createdAt ?? raw?.created_at),
  };
}

function normalizePublicTemplate(raw: any): PublicTemplate {
  return {
    id: String(raw?.id ?? ""),
    templateId: String(raw?.templateId ?? raw?.template_id ?? raw?.id ?? ""),
    name: String(raw?.name ?? "Untitled template"),
    content: String(raw?.content ?? ""),
    projectType: raw?.projectType ?? raw?.project_type ?? "webapp",
    authorId: String(raw?.authorId ?? raw?.author_id ?? ""),
    authorName: String(raw?.authorName ?? raw?.author_name ?? "unknown"),
    publishedAt: toEpoch(raw?.publishedAt ?? raw?.published_at),
    likes: Number(raw?.likes ?? 0) || 0,
    uses: Number(raw?.uses ?? 0) || 0,
    likedByMe: Boolean(raw?.likedByMe ?? raw?.liked),
  };
}

function normalizePublicIdea(raw: any): PublicIdea {
  const data = raw?.data ? normalizeFormData(raw.data) : undefined;
  return {
    id: String(raw?.id ?? ""),
    sessionId: String(raw?.sessionId ?? raw?.session_id ?? raw?.client_id ?? raw?.id ?? ""),
    name: String(raw?.name ?? "Untitled"),
    projectName: String(raw?.projectName ?? raw?.project_name ?? data?.vision.projectName ?? raw?.name ?? "Untitled idea"),
    oneLiner: String(raw?.oneLiner ?? raw?.one_liner ?? data?.vision.oneLiner ?? ""),
    projectType: raw?.projectType ?? raw?.project_type ?? data?.vision.projectType ?? "webapp",
    tags: Array.isArray(raw?.tags) ? raw.tags.filter((t: unknown) => typeof t === "string") : [],
    data,
    authorId: String(raw?.authorId ?? raw?.author_id ?? ""),
    authorName: String(raw?.authorName ?? raw?.author_name ?? "unknown"),
    publishedAt: toEpoch(raw?.publishedAt ?? raw?.published_at),
    likes: Number(raw?.likes ?? 0) || 0,
    likedByMe: Boolean(raw?.likedByMe ?? raw?.liked),
  };
}

/* ============================ REMOTE ADAPTER ============================ */

function authHeaders(token?: string | null): Record<string, string> {
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new Error("Network error — please check your connection and try again");
  }
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await apiFetch(path, init);
  const data = (await r.json().catch(() => ({}))) as any;
  if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
  return data as T;
}

function postJson(token: string | null | undefined, body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json", ...authHeaders(token) },
    body: JSON.stringify(body),
  };
}

const remote: BackendApi = {
  async me(token) {
    const r = await apiFetch("/auth", { headers: authHeaders(token) });
    if (r.status === 401) return null;
    const data = (await r.json().catch(() => ({}))) as any;
    if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
    return data.user ? normalizeUser(data.user) : null;
  },
  async register(email, username, password, recaptchaToken) {
    const data = await apiJson<any>("/auth", postJson(null, { action: "register", email, username, password, recaptchaToken }));
    return { token: data.token, user: normalizeUser(data.user) };
  },
  async login(email, password, recaptchaToken) {
    const data = await apiJson<any>("/auth", postJson(null, { action: "login", email, password, recaptchaToken }));
    return { token: data.token, user: normalizeUser(data.user) };
  },
  async logout(token) {
    try {
      await apiFetch("/auth", postJson(token, { action: "logout" }));
    } catch {
      /* best-effort: the client discards the token either way */
    }
  },
  async listPublicTemplates(token, limit, offset) {
    const qs = limit !== undefined ? `&limit=${limit}&offset=${offset ?? 0}` : "";
    const data = await apiJson<any>(`/explore?kind=templates${qs}`, { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map(normalizePublicTemplate);
  },
  async listPublicIdeas(token, limit, offset) {
    const qs = limit !== undefined ? `&limit=${limit}&offset=${offset ?? 0}` : "";
    const data = await apiJson<any>(`/explore?kind=ideas${qs}`, { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map(normalizePublicIdea);
  },
  async getPublicIdea(id) {
    const r = await apiFetch(`/explore?kind=idea&id=${encodeURIComponent(id)}`);
    if (r.status === 404) return null;
    const data = (await r.json().catch(() => ({}))) as any;
    if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
    return data.item ? normalizePublicIdea(data.item) : null;
  },
  async publishTemplate(token, t) {
    await apiJson("/explore", postJson(token, {
      action: "publishTemplate", clientId: t.id, name: t.name, content: t.content, projectType: t.projectType,
    }));
  },
  async unpublishTemplate(token, clientId) {
    await apiJson("/explore", postJson(token, { action: "unpublishTemplate", clientId }));
  },
  async publishIdea(token, s, tags) {
    await apiJson("/explore", postJson(token, {
      action: "publishIdea", clientId: s.id, name: s.name, tags, data: s.data,
    }));
  },
  async unpublishIdea(token, clientId) {
    await apiJson("/explore", postJson(token, { action: "unpublishIdea", clientId }));
  },
  async getMyLibrary(token) {
    const data = await apiJson<any>("/library", { headers: authHeaders(token) });
    return {
      templateClientIds: Array.isArray(data.templateClientIds) ? data.templateClientIds : [],
      ideaClientIds: Array.isArray(data.ideaClientIds) ? data.ideaClientIds : [],
    };
  },
  async like(token, kind, id) {
    const data = await apiJson<any>("/explore", postJson(token, { action: "like", kind, id }));
    return { likes: Number(data.likes ?? 0) || 0, liked: Boolean(data.liked) };
  },
  async useTemplate(token, id) {
    try {
      await apiJson("/explore", postJson(token, { action: "useTemplate", id }));
    } catch {
      /* usage counters are best-effort telemetry */
    }
  },
  async createShareLink(token, s, tags) {
    const payload: Record<string, unknown> = { clientId: s.id, name: s.name, data: s.data };
    if (tags !== undefined) payload.tags = tags;
    const data = await apiJson<any>("/share", postJson(token, payload));
    if (!data?.token) throw new Error("Failed to create share link");
    return data.token as string;
  },
  async listMarketplace(token) {
    const data = await apiJson<any>("/marketplace", { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map((r: any) => ({
      id: String(r.id), userId: String(r.userId), username: String(r.username ?? "unknown"),
      displayName: r.displayName ?? undefined, title: String(r.title ?? ""), bio: String(r.bio ?? ""),
      skills: Array.isArray(r.skills) ? r.skills.filter((x: unknown) => typeof x === "string") : [],
      rate: r.rate ?? undefined, availability: String(r.availability ?? "Open to projects"),
      websiteUrl: r.websiteUrl ?? undefined, createdAt: toEpoch(r.createdAt),
    }));
  },
  async createMarketplaceListing(token, input) {
    await apiJson("/marketplace", postJson(token, { action: "create", ...input }));
  },
  async sendMarketplaceInquiry(token, listingId, message, contact) {
    await apiJson("/marketplace", postJson(token, { action: "inquire", listingId, message, contact }));
  },
  async getMyMarketplaceInquiries(token) {
    const data = await apiJson<any>("/marketplace?view=inbox", { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map((r: any) => ({
      id: String(r.id), listingId: String(r.listingId), listingTitle: r.listingTitle ?? undefined,
      fromUsername: String(r.fromUsername ?? ""), message: String(r.message ?? ""),
      contact: r.contact ?? undefined, createdAt: toEpoch(r.createdAt),
    }));
  },
  async resolveShare(token) {
    const r = await apiFetch(`/share?token=${encodeURIComponent(token)}`);
    if (r.status === 404) return null;
    const data = (await r.json().catch(() => ({}))) as any;
    if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
    if (!data?.item) return null;
    return {
      name: String(data.item.name ?? "Untitled"),
      data: normalizeFormData(data.item.data),
      ownerName: String(data.item.ownerName ?? data.item.owner_name ?? "someone"),
      tags: Array.isArray(data.item.tags) ? data.item.tags.filter((t: unknown) => typeof t === "string") : [],
    };
  },
  async getUserProfile(username) {
    const r = await apiFetch(`/profile?username=${encodeURIComponent(username)}`);
    if (r.status === 404) return null;
    const data = (await r.json().catch(() => ({}))) as any;
    if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
    const u = normalizeUser(data);
    return {
      id: u.id, username: u.username, displayName: u.displayName,
      avatarUrl: u.avatarUrl, websiteUrl: u.websiteUrl,
      socialLinks: u.socialLinks ?? [], createdAt: u.createdAt,
    };
  },
  async updateProfile(token, patch) {
    const data = await apiJson<any>("/profile", postJson(token, patch));
    return normalizeUser(data.user);
  },
  async sync(token, sessions, templates) {
    await apiJson("/sync", postJson(token, {
      sessions: sessions.map((s) => ({ id: s.id, name: s.name, data: s.data })),
      // No isPublic here: syncing must preserve the server-side public flag.
      templates: templates.map((t) => ({ id: t.id, name: t.name, content: t.content, projectType: t.projectType })),
    }));
  },
  async getPublicSettings() {
    const data = await apiJson<any>("/settings");
    return normalizePublicSettings(data);
  },
  async getMyContent(token) {
    const data = await apiJson<any>("/me", { headers: authHeaders(token) });
    return {
      stats: {
        templates: Number(data.stats?.templates ?? 0),
        publicTemplates: Number(data.stats?.publicTemplates ?? 0),
        ideas: Number(data.stats?.ideas ?? 0),
        publicIdeas: Number(data.stats?.publicIdeas ?? 0),
        likesReceived: Number(data.stats?.likesReceived ?? 0),
        usesReceived: Number(data.stats?.usesReceived ?? 0),
      },
      templates: (Array.isArray(data.templates) ? data.templates : []).map((r: any) => ({
        id: String(r.id), clientId: String(r.clientId), name: String(r.name ?? "Untitled"),
        projectType: r.projectType, isPublic: Boolean(r.isPublic),
        likes: Number(r.likes ?? 0) || 0, uses: Number(r.uses ?? 0) || 0,
        updatedAt: Number(r.updatedAt ?? 0) || 0,
        content: typeof r.content === "string" ? r.content : "",
      })),
      ideas: (Array.isArray(data.ideas) ? data.ideas : []).map((r: any) => ({
        id: String(r.id), clientId: String(r.clientId), name: String(r.name ?? "Untitled"),
        projectName: String(r.projectName ?? r.name ?? "Untitled"),
        projectType: r.projectType, isPublic: Boolean(r.isPublic),
        likes: Number(r.likes ?? 0) || 0, updatedAt: Number(r.updatedAt ?? 0) || 0,
        tags: Array.isArray(r.tags) ? r.tags.filter((t: unknown) => typeof t === "string") : [],
      })),
    };
  },
  async deleteMyTemplate(token, clientId) {
    await apiJson("/me", postJson(token, { action: "deleteTemplate", clientId }));
  },
  async deleteMyIdea(token, clientId) {
    await apiJson("/me", postJson(token, { action: "deleteIdea", clientId }));
  },
  async changePassword(token, currentPassword, newPassword) {
    await apiJson("/me", postJson(token, { action: "changePassword", currentPassword, newPassword }));
  },
  async deleteAccount(token, password) {
    await apiJson("/me", postJson(token, { action: "deleteAccount", password }));
  },
  async getAdminOverview(token) {
    return apiJson<AdminOverview>("/admin?view=overview", { headers: authHeaders(token) });
  },
  async listAdminUsers(token, q, limit, offset) {
    const data = await apiJson<any>(`/admin?view=users&q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`, { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map((r: any) => ({
      id: String(r.id), email: String(r.email ?? ""), username: String(r.username ?? ""),
      role: r.role === "admin" ? "admin" as const : "user" as const,
      banned: Boolean(r.banned), createdAt: Number(r.createdAt ?? 0) || 0,
      templatesCount: Number(r.templatesCount ?? 0), ideasCount: Number(r.ideasCount ?? 0),
      likesReceived: Number(r.likesReceived ?? 0),
    }));
  },
  async listAdminContent(token, kind, q, scope, limit, offset) {
    const data = await apiJson<any>(`/admin?view=content&kind=${kind}&scope=${scope}&q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`, { headers: authHeaders(token) });
    return (Array.isArray(data.items) ? data.items : []).map((r: any) => ({
      id: String(r.id), name: String(r.name ?? "Untitled"), projectType: r.projectType,
      isPublic: Boolean(r.isPublic), likes: Number(r.likes ?? 0) || 0, uses: Number(r.uses ?? 0) || 0,
      author: String(r.author ?? ""), updatedAt: Number(r.updatedAt ?? 0) || 0,
    }));
  },
  async adminAction(token, body) {
    await apiJson("/admin", postJson(token, body));
  },
  async getAdminSettings(token) {
    const data = await apiJson<any>("/admin?view=settings", { headers: authHeaders(token) });
    return {
      settings: normalizePublicSettings(data.settings),
      env: {
        turnstileSecretConfigured: Boolean(data.env?.turnstileSecretConfigured),
        recaptchaSecretConfigured: Boolean(data.env?.recaptchaSecretConfigured),
        adminEmailsConfigured: Boolean(data.env?.adminEmailsConfigured),
        allowedOrigin: String(data.env?.allowedOrigin ?? "*"),
      },
    };
  },
};

function normalizePublicSettings(raw: any): PublicSettings {
  const mode = raw?.botProtectionMode;
  return {
    registrationEnabled: raw?.registrationEnabled !== false,
    botProtectionMode: mode === "turnstile" || mode === "recaptcha" || mode === "disabled" ? mode : "auto",
    turnstileSiteKey: String(raw?.turnstileSiteKey ?? ""),
  };
}

/* ============================ LOCAL ADAPTER ============================
 * Single-browser demo DB backed by localStorage. Passwords are hashed
 * with a toy hash here ONLY because there is no server — never reuse
 * this adapter for a real deployment. The Worker API hashes properly
 * with PBKDF2 (WebCrypto) server-side.
 */
const LS = {
  users: "pf_users", pubT: "pf_public_templates", pubI: "pf_public_ideas",
  shares: "pf_shares", likes: "pf_likes_v1",
  sessions: "promptforge_sessions_v3", customTemplates: "promptforge_custom_templates_v1",
  listings: "pf_marketplace_listings_v1", inquiries: "pf_marketplace_inquiries_v1",
};
type StoredUser = User & { passwordHash: string };
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } };
const demoHash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; } return String(h); };
const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

function stripUser(u: StoredUser): User {
  const { passwordHash: _ignored, ...user } = u;
  return { ...user, role: user.role === "admin" ? "admin" : "user" };
}

/** Local tokens look like `local-<userId>`. */
function userIdFromToken(token?: string | null): string | null {
  if (!token || !token.startsWith("local-")) return null;
  return token.slice("local-".length);
}

function findLocalUser(id: string | null): StoredUser | null {
  if (!id) return null;
  return read<StoredUser[]>(LS.users, []).find((u) => u.id === id) ?? null;
}

function likedIdsFor(userId: string | null): Set<string> {
  if (!userId) return new Set();
  const all = read<Record<string, string[]>>(LS.likes, {});
  return new Set(all[userId] ?? []);
}

function recordLike(userId: string, entryId: string) {
  const all = read<Record<string, string[]>>(LS.likes, {});
  const set = new Set(all[userId] ?? []);
  set.add(entryId);
  all[userId] = [...set];
  write(LS.likes, all);
}

function publishTemplateLocal(t: PromptTemplate, author: User) {
  const list = read<PublicTemplate[]>(LS.pubT, []);
  const existing = list.findIndex((x) => x.templateId === t.id);
  const entry: PublicTemplate = {
    id: existing >= 0 ? list[existing].id : uid(),
    templateId: t.id, name: t.name, content: t.content, projectType: t.projectType,
    authorId: author.id, authorName: author.username, publishedAt: Date.now(),
    likes: existing >= 0 ? list[existing].likes : 0, uses: existing >= 0 ? list[existing].uses : 0,
    likedByMe: existing >= 0 ? list[existing].likedByMe : false,
  };
  if (existing >= 0) list[existing] = entry; else list.unshift(entry);
  write(LS.pubT, list);
}

function publishIdeaLocal(s: Session, author: User, tags: string[]) {
  const data = normalizeFormData(s.data);
  const list = read<PublicIdea[]>(LS.pubI, []);
  const existing = list.findIndex((x) => x.sessionId === s.id);
  const entry: PublicIdea = {
    id: existing >= 0 ? list[existing].id : uid(),
    sessionId: s.id, name: s.name, projectName: data.vision.projectName,
    oneLiner: data.vision.oneLiner, projectType: data.vision.projectType, tags,
    data, authorId: author.id, authorName: author.username,
    publishedAt: Date.now(), likes: existing >= 0 ? list[existing].likes : 0,
    likedByMe: existing >= 0 ? list[existing].likedByMe : false,
  };
  if (existing >= 0) list[existing] = entry; else list.unshift(entry);
  write(LS.pubI, list);
}

const local: BackendApi = {
  async me(token) {
    await delay(80);
    const u = findLocalUser(userIdFromToken(token));
    return u ? stripUser(u) : null;
  },
  async register(email, username, password, recaptchaToken) {
    await delay();
    if (!recaptchaToken) throw new Error("Please complete the reCAPTCHA");
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();
    const users = read<StoredUser[]>(LS.users, []);
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) throw new Error("Email already registered");
    if (users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) throw new Error("Username already taken");
    const user: User = { id: uid(), email: cleanEmail, username: cleanUsername, role: "user", createdAt: Date.now() };
    users.push({ ...user, passwordHash: demoHash(password) });
    write(LS.users, users);
    return { token: `local-${user.id}`, user };
  },
  async login(email, password, recaptchaToken) {
    await delay();
    if (!recaptchaToken) throw new Error("Please complete the reCAPTCHA");
    const cleanEmail = email.trim().toLowerCase();
    const users = read<StoredUser[]>(LS.users, []);
    const u = users.find((x) => x.email.toLowerCase() === cleanEmail);
    if (!u || u.passwordHash !== demoHash(password)) throw new Error("Invalid email or password");
    return { token: `local-${u.id}`, user: stripUser(u) };
  },
  async logout() { /* no-op locally */ },
  async listPublicTemplates(token, limit, offset) {
    await delay(120);
    const liked = likedIdsFor(userIdFromToken(token));
    const all = read<PublicTemplate[]>(LS.pubT, [])
      .sort((a, b) => b.likes - a.likes || b.publishedAt - a.publishedAt)
      .map((t) => ({ ...t, likedByMe: liked.has(t.id) }));
    return limit !== undefined ? all.slice(offset ?? 0, (offset ?? 0) + limit) : all;
  },
  async listPublicIdeas(token, limit, offset) {
    await delay(120);
    const liked = likedIdsFor(userIdFromToken(token));
    const all = read<PublicIdea[]>(LS.pubI, [])
      .sort((a, b) => b.likes - a.likes || b.publishedAt - a.publishedAt)
      .map((i) => ({ ...i, likedByMe: liked.has(i.id), data: i.data ? normalizeFormData(i.data) : i.data }));
    return limit !== undefined ? all.slice(offset ?? 0, (offset ?? 0) + limit) : all;
  },
  async getPublicIdea(id) {
    await delay(80);
    const found = read<PublicIdea[]>(LS.pubI, []).find((x) => x.id === id);
    return found ? { ...found, data: found.data ? normalizeFormData(found.data) : undefined } : null;
  },
  async publishTemplate(token, t) {
    const author = findLocalUser(userIdFromToken(token));
    if (!author) throw new Error("You need to sign in first");
    publishTemplateLocal(t, stripUser(author));
  },
  async unpublishTemplate(_token, clientId) {
    write(LS.pubT, read<PublicTemplate[]>(LS.pubT, []).filter((x) => x.templateId !== clientId));
  },
  async publishIdea(token, s, tags) {
    const author = findLocalUser(userIdFromToken(token));
    if (!author) throw new Error("You need to sign in first");
    publishIdeaLocal(s, stripUser(author), tags);
  },
  async unpublishIdea(_token, clientId) {
    write(LS.pubI, read<PublicIdea[]>(LS.pubI, []).filter((x) => x.sessionId !== clientId));
  },
  async getMyLibrary(token) {
    const userId = userIdFromToken(token);
    if (!userId) return { templateClientIds: [], ideaClientIds: [] };
    return {
      templateClientIds: read<PublicTemplate[]>(LS.pubT, []).filter((x) => x.authorId === userId).map((x) => x.templateId),
      ideaClientIds: read<PublicIdea[]>(LS.pubI, []).filter((x) => x.authorId === userId).map((x) => x.sessionId),
    };
  },
  async like(token, kind, id) {
    const userId = userIdFromToken(token);
    if (!userId) throw new Error("You need to sign in first");
    const key = kind === "template" ? LS.pubT : LS.pubI;
    const list = read<any[]>(key, []);
    const idx = list.findIndex((x) => x.id === id);
    if (idx < 0) return { likes: 0, liked: false };
    if (likedIdsFor(userId).has(id)) return { likes: list[idx].likes ?? 0, liked: true };
    list[idx].likes = (list[idx].likes ?? 0) + 1;
    write(key, list);
    recordLike(userId, id);
    return { likes: list[idx].likes, liked: true };
  },
  async useTemplate(_token, id) {
    const list = read<PublicTemplate[]>(LS.pubT, []);
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], uses: (list[idx].uses ?? 0) + 1 };
      write(LS.pubT, list);
    }
  },
  async createShareLink(token, s, tags) {
    const author = findLocalUser(userIdFromToken(token));
    const shareToken = uid();
    const shares = read<Record<string, any>>(LS.shares, {});
    shares[shareToken] = {
      name: s.name,
      data: normalizeFormData(s.data),
      ownerName: author?.username ?? "someone",
      sessionId: s.id,
      tags: tags ?? [],
    };
    write(LS.shares, shares);
    return shareToken;
  },
  async listMarketplace(_token) {
    await delay(120);
    const users = read<StoredUser[]>(LS.users, []);
    return read<MarketplaceListing[]>(LS.listings, [])
      .map((l) => {
        const u = users.find((x) => x.id === l.userId);
        return { ...l, username: l.username || u?.username || "unknown", displayName: l.displayName ?? u?.displayName };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  },
  async createMarketplaceListing(token, input) {
    await delay(120);
    const author = findLocalUser(userIdFromToken(token));
    if (!author) throw new Error("Please sign in again");
    const listings = read<MarketplaceListing[]>(LS.listings, []);
    const existing = listings.findIndex((x) => x.userId === author.id);
    const entry: MarketplaceListing = {
      id: existing >= 0 ? listings[existing].id : uid(),
      userId: author.id, username: author.username, displayName: author.displayName,
      title: input.title, bio: input.bio, skills: input.skills,
      rate: input.rate || undefined, availability: input.availability || "Open to projects",
      websiteUrl: input.websiteUrl || undefined,
      createdAt: existing >= 0 ? listings[existing].createdAt : Date.now(),
    };
    if (existing >= 0) listings[existing] = entry; else listings.unshift(entry);
    write(LS.listings, listings);
  },
  async sendMarketplaceInquiry(token, listingId, message, contact) {
    await delay(120);
    const author = findLocalUser(userIdFromToken(token));
    if (!author) throw new Error("Please sign in again");
    const listings = read<MarketplaceListing[]>(LS.listings, []);
    const listing = listings.find((x) => x.id === listingId);
    if (!listing) throw new Error("listing not found");
    if (listing.userId === author.id) throw new Error("This is your own listing");
    const inquiries = read<MarketplaceInquiry[]>(LS.inquiries, []);
    inquiries.unshift({
      id: uid(), listingId, listingTitle: listing.title,
      fromUsername: author.username, message, contact: contact || undefined, createdAt: Date.now(),
    });
    write(LS.inquiries, inquiries);
  },
  async getMyMarketplaceInquiries(token) {
    await delay(120);
    const me = findLocalUser(userIdFromToken(token));
    if (!me) return [];
    const myListingIds = new Set(read<MarketplaceListing[]>(LS.listings, []).filter((x) => x.userId === me.id).map((x) => x.id));
    return read<MarketplaceInquiry[]>(LS.inquiries, []).filter((x) => myListingIds.has(x.listingId));
  },
  async resolveShare(token) {
    await delay(120);
    const shares = read<Record<string, any>>(LS.shares, {});
    const item = shares[token];
    if (!item) return null;
    return {
      name: String(item.name ?? "Untitled"),
      data: normalizeFormData(item.data),
      ownerName: String(item.ownerName ?? item.owner_name ?? "someone"),
      tags: Array.isArray(item.tags) ? item.tags.filter((t: unknown) => typeof t === "string") : [],
    };
  },
  async getUserProfile(username) {
    await delay(120);
    const users = read<StoredUser[]>(LS.users, []);
    const u = users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
    if (!u) return null;
    const user = stripUser(u);
    return { ...user, socialLinks: user.socialLinks ?? [] };
  },
  async updateProfile(token, patch) {
    await delay(150);
    const userId = userIdFromToken(token);
    const users = read<StoredUser[]>(LS.users, []);
    const idx = users.findIndex((u) => u.id === userId);
    if (idx < 0) throw new Error("User not found — please sign in again");
    // undefined = leave unchanged; "" = clear the field.
    if (patch.displayName !== undefined) users[idx].displayName = patch.displayName.trim() || undefined;
    if (patch.avatarUrl !== undefined) users[idx].avatarUrl = patch.avatarUrl.trim() || undefined;
    if (patch.websiteUrl !== undefined) users[idx].websiteUrl = patch.websiteUrl.trim() || undefined;
    if (patch.socialLinks !== undefined) {
      users[idx].socialLinks = patch.socialLinks
        .filter((s) => s.platform.trim() && s.url.trim())
        .map((s) => {
          const err = validateSocialLink(s.platform, s.url);
          if (err) throw new Error(err);
          return s;
        });
    }
    if (patch.dataOptOut !== undefined) users[idx].dataOptOut = patch.dataOptOut;
    write(LS.users, users);
    return stripUser(users[idx]);
  },
  async sync(_token, _sessions, _templates) {
    await delay(250); // demo mode: local data already lives in this browser
  },
  async getPublicSettings() {
    return { registrationEnabled: true, botProtectionMode: "auto", turnstileSiteKey: "" };
  },
  async getMyContent(token) {
    await delay(100);
    const userId = userIdFromToken(token);
    const sessions = read<Session[]>(LS.sessions, []);
    const templates = read<PromptTemplate[]>(LS.customTemplates, []);
    const pubT = read<PublicTemplate[]>(LS.pubT, []).filter((x) => x.authorId === userId);
    const pubI = read<PublicIdea[]>(LS.pubI, []).filter((x) => x.authorId === userId);
    const pubTByClient = new Map(pubT.map((x) => [x.templateId, x]));
    const pubIByClient = new Map(pubI.map((x) => [x.sessionId, x]));
    const templateRows = templates.map((t) => {
      const pub = pubTByClient.get(t.id);
      return {
        id: pub?.id ?? t.id, clientId: t.id, name: t.name, projectType: t.projectType,
        isPublic: Boolean(pub), likes: pub?.likes ?? 0, uses: pub?.uses ?? 0,
        updatedAt: t.updatedAt ?? t.createdAt ?? 0, content: t.content,
      };
    });
    const ideaRows = sessions.map((s) => {
      const data = normalizeFormData(s.data);
      const pub = pubIByClient.get(s.id);
      return {
        id: pub?.id ?? s.id, clientId: s.id, name: s.name,
        projectName: data.vision.projectName || s.name,
        projectType: data.vision.projectType, isPublic: Boolean(pub),
        likes: pub?.likes ?? 0, updatedAt: s.updatedAt ?? 0, tags: pub?.tags ?? [],
      };
    });
    return {
      stats: {
        templates: templateRows.length,
        publicTemplates: templateRows.filter((x) => x.isPublic).length,
        ideas: ideaRows.length,
        publicIdeas: ideaRows.filter((x) => x.isPublic).length,
        likesReceived: templateRows.reduce((a, x) => a + x.likes, 0) + ideaRows.reduce((a, x) => a + x.likes, 0),
        usesReceived: templateRows.reduce((a, x) => a + x.uses, 0),
      },
      templates: templateRows,
      ideas: ideaRows,
    };
  },
  async deleteMyTemplate(_token, clientId) {
    write(LS.customTemplates, read<PromptTemplate[]>(LS.customTemplates, []).filter((x) => x.id !== clientId));
    await local.unpublishTemplate(_token, clientId);
  },
  async deleteMyIdea(_token, clientId) {
    write(LS.sessions, read<Session[]>(LS.sessions, []).filter((x) => x.id !== clientId));
    await local.unpublishIdea(_token, clientId);
  },
  async changePassword(token, currentPassword, newPassword) {
    await delay(120);
    const userId = userIdFromToken(token);
    const users = read<StoredUser[]>(LS.users, []);
    const idx = users.findIndex((u) => u.id === userId);
    if (idx < 0) throw new Error("User not found — please sign in again");
    if (users[idx].passwordHash !== demoHash(currentPassword)) throw new Error("Current password is incorrect");
    users[idx].passwordHash = demoHash(newPassword);
    write(LS.users, users);
  },
  async deleteAccount(token, password) {
    await delay(120);
    const userId = userIdFromToken(token);
    const users = read<StoredUser[]>(LS.users, []);
    const me = users.find((u) => u.id === userId);
    if (!me) throw new Error("User not found — please sign in again");
    if (me.passwordHash !== demoHash(password)) throw new Error("Password is incorrect");
    write(LS.users, users.filter((u) => u.id !== userId));
    write(LS.pubT, read<PublicTemplate[]>(LS.pubT, []).filter((x) => x.authorId !== userId));
    write(LS.pubI, read<PublicIdea[]>(LS.pubI, []).filter((x) => x.authorId !== userId));
    const shares = read<Record<string, any>>(LS.shares, {});
    for (const k of Object.keys(shares)) {
      if (shares[k]?.ownerUserId === userId) delete shares[k];
    }
    write(LS.shares, shares);
  },
  async getAdminOverview() { throw new Error("Admin panel requires the server backend (VITE_API_BASE)"); },
  async listAdminUsers() { throw new Error("Admin panel requires the server backend (VITE_API_BASE)"); },
  async listAdminContent() { throw new Error("Admin panel requires the server backend (VITE_API_BASE)"); },
  async adminAction() { throw new Error("Admin panel requires the server backend (VITE_API_BASE)"); },
  async getAdminSettings() { throw new Error("Admin panel requires the server backend (VITE_API_BASE)"); },
};

export const backend: BackendApi = IS_LOCAL_BACKEND ? local : remote;

// Re-exported for convenience in components that only need the data type.
export type { FormData };
