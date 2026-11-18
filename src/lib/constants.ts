export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "";

export const LANGUAGES = [
  { code: "english", name: "English" },
  { code: "tamil", name: "Tamil" },
  { code: "telugu", name: "Telugu" },
  { code: "kannada", name: "Kannada" },
  { code: "malayalam", name: "Malayalam" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

/**
 * Which of the five a stored language value actually resolves to.
 *
 * Mirrors `spoken_language()` in the backend's message_builder.py: anything
 * the voice pipeline has no wording for falls back to English, because a
 * reminder in the wrong language still reminds and silence does not.
 *
 * This is not hypothetical. People created before the language picker existed
 * were stored as the two-letter code "en", which is not in this list and lands
 * on the fallback — so the dashboard must show them as English rather than as
 * a blank select or a code nobody recognises.
 */
export function spokenLanguage(value: string | null | undefined): LanguageCode {
  const lang = (value ?? "").trim().toLowerCase();
  const hit = LANGUAGES.find((l) => l.code === lang);
  return hit ? hit.code : "english";
}

/** The display name for a stored language value, fallback included. */
export function languageName(value: string | null | undefined): string {
  const code = spokenLanguage(value);
  return LANGUAGES.find((l) => l.code === code)!.name;
}

// Languages an account can write a custom system prompt for (dashboard).
// Keep this a subset of LANGUAGES — only English and Tamil are enabled for now.
export const PROMPT_LANGUAGES = [
  { code: "english", name: "English" },
  { code: "tamil", name: "Tamil" },
] as const;

export const PLATFORMS = [
  { value: "standalone", label: "Standalone" },
  { value: "sopzy", label: "SOPZY" },
  { value: "custom", label: "Custom" },
] as const;
