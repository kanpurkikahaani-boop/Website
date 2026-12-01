"use client";

import { useI18n, type Vars } from "./LanguageProvider";

/**
 * Translated text that can be dropped into server components: `<T k="nav.home" />`.
 * Renders English on the server and switches with the visitor's language after hydration.
 * `fallback` is used only when the key is missing from every translation file.
 */
export function T({ k, vars, fallback }: { k: string; vars?: Vars; fallback?: string }) {
  const { t } = useI18n();
  return <>{t(k, vars, fallback)}</>;
}
