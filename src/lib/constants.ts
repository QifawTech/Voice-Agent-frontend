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
 * were stored as the two-letter code "en" — so the dashboard must show them as
 * English rather than as a blank select or a code nobody recognises.
 *
 * The two-letter codes are resolved properly rather than dropped on the
 * fallback, because the backend now does the same. Showing a "ta" person as
 * English here while the call goes out in Tamil would be a worse lie than the
 * blank select this fallback was written to avoid.
 */
const ISO_TO_LANGUAGE: Record<string, LanguageCode> = {
  en: "english",
  ta: "tamil",
  te: "telugu",
  kn: "kannada",
  ml: "malayalam",
};

export function spokenLanguage(value: string | null | undefined): LanguageCode {
  const raw = (value ?? "").trim().toLowerCase();
  const lang = ISO_TO_LANGUAGE[raw] ?? raw;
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
