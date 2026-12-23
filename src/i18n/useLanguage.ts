import { useSyncExternalStore } from "react";
import { getLanguage, subscribeLanguage, type Language } from "./language";

/**
 * Re-render a component whenever the language changes.
 * Usage: `const lang = useLanguage();` then `t("key")` or localized content helpers.
 */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}
