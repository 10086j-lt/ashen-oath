/**
 * Runtime language store shared by settings, content helpers and UI hooks.
 *
 * Kept free of React and settings imports so the engine/content layer can read
 * the current language without pulling in UI code (or creating a cycle with
 * settings.ts, which calls setLanguage while saving).
 */
export type Language = "zh" | "en";

export const DEFAULT_LANGUAGE: Language = "zh";

export function isLanguage(value: unknown): value is Language {
  return value === "zh" || value === "en";
}

let currentLanguage: Language = DEFAULT_LANGUAGE;
const listeners = new Set<() => void>();

function syncDocumentLanguage(): void {
  if (typeof document === "undefined" || !document.documentElement) return;
  document.documentElement.lang = currentLanguage === "en" ? "en" : "zh-CN";
  document.title = currentLanguage === "en" ? "Ashen Oath" : "灰烬誓约 · Ashen Oath";
}

/** Current language (synchronous; safe during render and in engine helpers). */
export function getLanguage(): Language {
  return currentLanguage;
}

/**
 * Switch the runtime language, update <html lang>, and notify every subscriber.
 * Passing an unsupported value (e.g. from a future save) is ignored.
 */
export function setLanguage(next: Language): void {
  if (!isLanguage(next)) return;
  const changed = currentLanguage !== next;
  currentLanguage = next;
  syncDocumentLanguage();
  if (!changed) return;
  for (const listener of [...listeners]) listener();
}

/** Subscribe to language changes. Returns an unsubscribe function. */
export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-apply the document language attribute after external DOM changes. */
export function syncLanguageDocument(): void {
  syncDocumentLanguage();
}
