/**
 * Lightweight UI localization (en/de) for the app chrome: navigation,
 * header actions, and view titles. Form-field labels intentionally stay
 * in English for now — they map 1:1 to prompt placeholders, and the
 * generated prompt is an English engineering brief by design.
 *
 * The choice persists in localStorage (`pf_lang`). A full inlang setup
 * remains tracked in the backlog (S-016) once every string is extracted.
 */
export type Lang = "en" | "de";

const LS_KEY = "pf_lang";

export function loadLang(): Lang {
  try {
    return localStorage.getItem(LS_KEY) === "de" ? "de" : "en";
  } catch {
    return "en";
  }
}

export function saveLang(lang: Lang): void {
  try { localStorage.setItem(LS_KEY, lang); } catch { /* ignore */ }
}

const DICT: Record<Lang, Record<string, string>> = {
  en: {
    "nav.builder": "Builder",
    "nav.studio": "Prompt Studio",
    "nav.explore": "Explore",
    "nav.dashboard": "Dashboard",
    "nav.admin": "Admin",
    "nav.guide": "Guide",
    "nav.marketplace": "Marketplace",
    "nav.ai": "AI Studio",
    "header.signin": "Sign in",
    "header.signout": "Sign out",
    "header.profile": "Edit profile",
    "steps.vision": "Vision",
    "steps.strategy": "Strategy",
    "steps.audience": "Audience",
    "steps.brand": "Brand",
    "steps.features": "Features",
    "steps.tech": "Tech Forge",
    "steps.data": "Data",
    "steps.business": "Business",
    "steps.delivery": "Delivery",
    "steps.generate": "Generate",
    "readiness": "READINESS",
    "language": "Language",
  },
  de: {
    "nav.builder": "Builder",
    "nav.studio": "Prompt-Studio",
    "nav.explore": "Entdecken",
    "nav.dashboard": "Dashboard",
    "nav.admin": "Admin",
    "nav.guide": "Anleitung",
    "nav.marketplace": "Marktplatz",
    "nav.ai": "KI-Studio",
    "header.signin": "Anmelden",
    "header.signout": "Abmelden",
    "header.profile": "Profil bearbeiten",
    "steps.vision": "Vision",
    "steps.strategy": "Strategie",
    "steps.audience": "Zielgruppe",
    "steps.brand": "Marke",
    "steps.features": "Funktionen",
    "steps.tech": "Tech-Schmiede",
    "steps.data": "Daten",
    "steps.business": "Business",
    "steps.delivery": "Auslieferung",
    "steps.generate": "Generieren",
    "readiness": "BEREITSCHAFT",
    "language": "Sprache",
  },
};

export type Translator = (key: string) => string;

export function createTranslator(lang: Lang): Translator {
  return (key) => DICT[lang][key] ?? DICT.en[key] ?? key;
}
