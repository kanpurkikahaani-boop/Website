import type { Lang } from "./config";

/** Add ?lang=xx to an internal link so it opens in the visitor's language (English needs no parameter). */
export function withLang(href: string, lang: Lang) {
  if (lang === "en" || !href.startsWith("/")) return href;
  const [pathQuery, hash = ""] = href.split("#");
  const [path, query = ""] = pathQuery.split("?");
  const p = new URLSearchParams(query);
  p.set("lang", lang);
  return `${path}?${p.toString()}${hash ? `#${hash}` : ""}`;
}
