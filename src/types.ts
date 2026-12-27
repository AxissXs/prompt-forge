export type ProjectType = "webapp" | "saas" | "mobile" | "api" | "extension" | "ai-agent";
export type InputMode = "simple" | "lean" | "bmc" | "jtbd" | "vp";
export type AgentTarget = "generic" | "cursor" | "copilot" | "cline" | "bolt" | "lovable";

export type Persona = { id: string; name: string; role: string; pain: string; goal: string };
export type FeatureItem = { id: string; title: string; description: string; priority: "P0" | "P1" | "P2" };

export type FormData = {
  vision: {
    projectName: string;
    oneLiner: string;
    appCategory: string;
    platformTarget: string[];
    projectType: ProjectType;
    elevatorPitch: string;
    tagline: string;
  };
  strategy: {
    inputMode: InputMode;
    problem: string;
    solution: string;
    goal: string;
    successMetrics: string;
    lean_problem: string;
    lean_solution: string;
    lean_uvp: string;
    lean_unfair: string;
    lean_channels: string;
    lean_metrics: string;
    lean_cost: string;
    lean_revenue: string;
    bmc_partners: string;
    bmc_activities: string;
    bmc_resources: string;
    bmc_value: string;
    bmc_relationships: string;
    bmc_channels: string;
    bmc_segments: string;
    bmc_cost: string;
    bmc_revenue: string;
    jtbd_situation: string;
    jtbd_motivation: string;
    jtbd_outcome: string;
    jtbd_anxieties: string;
    jtbd_habits: string;
    vp_pains: string;
    vp_gains: string;
    vp_jobs: string;
  };
  audience: {
    primaryAudience: string;
    secondaryAudience: string;
    personas: Persona[];
    geo: string;
    ageRange: string;
    techSavviness: string;
    accessibilityNeeds: string[];
    languages: string[];
  };
  brand: {
    brandTone: string[];
    visualStyle: string;
    colorPrimary: string;
    colorAccent: string;
    colorNeutral: string;
    typographyVibe: string;
    inspirationUrls: string;
    logoDirection: string;
    themeMode: "dark" | "light" | "auto" | "both";
    motionPersonality: string;
  };
  features: {
    coreFeatures: FeatureItem[];
    userFlows: string;
    mustHaves: string[];
    niceToHaves: string[];
    outOfScope: string;
    adminFeatures: string[];
    permissions: string;
  };
  tech: {
    frontend: string[];
    styling: string[];
    animation: string[];
    icons: string[];
    state: string[];
    backend: string[];
    database: string[];
    auth: string[];
    realtime: string[];
    payments: string[];
    ai: string[];
    storage: string[];
    cache: string[];
    analytics: string[];
    testing: string[];
    deployTarget: string;
    hostingNotes: string;
    apiStyle: string;
    monorepo: boolean;
    packageManager: string;
    tsStrict: boolean;
  };
  data: {
    dataModels: string;
    thirdPartyApis: string[];
    compliance: string[];
    localization: string[];
    offlineSupport: boolean;
    cachingStrategy: string;
    rateLimits: string;
  };
  business: {
    monetization: string[];
    pricingTiers: string;
    gtmChannels: string[];
    competitors: string;
    differentiator: string;
    kpis: string[];
    businessModel: string;
    tractionHypothesis: string;
  };
  delivery: {
    docs: string[];
    repoStructure: string;
    qualityBars: string[];
    testingStrategy: string;
    accessibilityLevel: string;
    performanceBudget: string;
    seoNeeds: boolean;
    i18n: boolean;
    pwa: boolean;
    observability: string[];
  };
  meta: {
    codingAgent: AgentTarget;
    codeStyle: string[];
    fileOrganization: string;
    extraInstructions: string;
    promptTone: string;
  };
};

export type Session = { id: string; name: string; updatedAt: number; data: FormData };

export type SavedPrompt = {
  id: string;
  name: string;
  sessionId: string;
  sessionName: string;
  projectType: ProjectType;
  agentTarget: AgentTarget;
  templateContent: string;
  renderedContent: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
};

export type PromptTemplate = {
  id: string;
  name: string;
  content: string;
  projectType: ProjectType;
  createdAt: number;
  updatedAt: number;
  isPublic?: boolean;
};

export type SocialLink = {
  platform: string;
  url: string;
};

/* ─── Auth & social ─── */
export type User = {
  id: string;
  email: string;
  username: string;
  role: "user" | "admin";
  displayName?: string;
  avatarUrl?: string;
  websiteUrl?: string;
  socialLinks?: SocialLink[];
  /** Opt-out from data use for analytics/tuning (data still saved for the user). */
  dataOptOut?: boolean;
  createdAt: number;
};

export type AuthSession = {
  token: string;
  user: User;
};

/* ─── Runtime settings (public subset served by GET /api/settings) ─── */
export type BotProtectionMode = "auto" | "turnstile" | "recaptcha" | "disabled";
export type PublicSettings = {
  registrationEnabled: boolean;
  botProtectionMode: BotProtectionMode;
  turnstileSiteKey: string;
};

/* ─── Dashboard (GET /api/me) ─── */
export type MyTemplateRow = {
  id: string; clientId: string; name: string; projectType: ProjectType;
  isPublic: boolean; likes: number; uses: number; updatedAt: number;
  /** Full template content (for cloud→device hydration). */
  content?: string;
};
export type MyIdeaRow = {
  id: string; clientId: string; name: string; projectName: string;
  projectType: ProjectType; isPublic: boolean; likes: number; updatedAt: number;
  tags?: string[];
};
export type MyContent = {
  stats: {
    templates: number; publicTemplates: number; ideas: number; publicIdeas: number;
    likesReceived: number; usesReceived: number;
  };
  templates: MyTemplateRow[];
  ideas: MyIdeaRow[];
};

/* ─── Admin ─── */
export type AdminOverview = {
  users: { total: number; admins: number; banned: number; new7d: number; new30d: number };
  templates: { total: number; public: number; likes: number; uses: number };
  ideas: { total: number; public: number; likes: number };
  shares: number;
  activeSessions: number;
  dailySignups: { date: string; count: number }[];
  topTemplates: { id: string; name: string; projectType: ProjectType; likes: number; uses: number; author: string }[];
  topIdeas: { id: string; name: string; projectType: ProjectType; likes: number; author: string }[];
};
export type AdminUserRow = {
  id: string; email: string; username: string; role: "user" | "admin";
  banned: boolean; dataOptOut?: boolean; createdAt: number;
  templatesCount: number; ideasCount: number; likesReceived: number;
};
export type AdminContentRow = {
  id: string; name: string; projectType: ProjectType; isPublic: boolean;
  likes: number; uses: number; author: string; updatedAt: number;
};
export type AdminSettingsView = {
  settings: PublicSettings;
  env: {
    turnstileSecretConfigured: boolean;
    recaptchaSecretConfigured: boolean;
    adminEmailsConfigured: boolean;
    allowedOrigin: string;
  };
};

export type PublicTemplate = {
  id: string;            // public listing id (server uuid / local id)
  templateId: string;    // source template id (client id of the author)
  name: string;
  content: string;
  projectType: ProjectType;
  authorId: string;
  authorName: string;
  publishedAt: number;
  likes: number;
  uses: number;
  likedByMe?: boolean;
};

export type PublicIdea = {
  id: string;            // public listing id (server uuid / local id)
  sessionId: string;     // source session id (client id of the author)
  name: string;
  projectName: string;
  oneLiner: string;
  projectType: ProjectType;
  tags: string[];
  /** Full snapshot. Only present on single-item fetches (list payloads omit it). */
  data?: FormData;
  authorId: string;
  authorName: string;
  publishedAt: number;
  likes: number;
  likedByMe?: boolean;
};

export type ShareLink = {
  token: string;         // unguessable token used in the URL
  kind: "idea";
  sessionId: string;
  name: string;
  data: FormData;
  ownerId: string;
  ownerName: string;
  createdAt: number;
};

/** Resolved payload behind a private share link. */
export type SharedIdea = {
  name: string;
  data: FormData;
  ownerName: string;
  tags?: string[];
};

/** Public profile of any user, as returned by GET /api/profile. */
export type PublicProfile = {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  websiteUrl?: string;
  socialLinks?: SocialLink[];
  createdAt: number;
};

/** Which of the signed-in user's own items are currently public (client ids). */
export type MyLibrary = {
  templateClientIds: string[];
  ideaClientIds: string[];
};

/* ─── Marketplace ─── */
export type MarketplaceListing = {
  id: string;
  userId: string;
  username: string;
  displayName?: string;
  title: string;
  bio: string;
  skills: string[];
  rate?: string;
  availability: string;
  websiteUrl?: string;
  socialLinks?: SocialLink[];
  createdAt: number;
};

export type MarketplaceInquiry = {
  id: string;
  listingId: string;
  listingTitle?: string;
  fromUsername: string;
  message: string;
  contact?: string;
  createdAt: number;
};
