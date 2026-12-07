"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { isLang } from "./config";
import { storeLang, useI18n } from "./LanguageProvider";

/**
 * Keeps ?lang=xx in the address bar in step with the chosen language, so a copied or shared link
 * opens in the same language, and applies ?lang=xx from a link (email, chatbot, shared URL).
 */
function Sync() {
  const { lang } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const fromUrl = params.get("lang");

  // A link with ?lang= wins once, on arrival.
  useEffect(() => {
    if (isLang(fromUrl) && fromUrl !== lang) storeLang(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const url = new URL(window.location.href);
    const want = lang === "en" ? null : lang;
    if (url.searchParams.get("lang") === want) return;
    if (want) url.searchParams.set("lang", want);
    else url.searchParams.delete("lang");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [lang, pathname, params]);
  return null;
}

export function LangUrlSync() {
  return (
    <Suspense fallback={null}>
      <Sync />
    </Suspense>
  );
}
