"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, Heart, Link2, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/LanguageProvider";
import { tx, useContentVersion } from "@/i18n/content";
import { withLang } from "@/i18n/url";
import { addSaved, clearSaved, decodeList, encodeList, removeSaved, SAVED_TYPES, useSaved, type SavedItem } from "@/lib/saved";
import { CITY_NAMES } from "@/lib/stays-search";

const CITY_ORDER = ["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"];
const cityRank = (c: string) => (CITY_ORDER.includes(c) ? CITY_ORDER.indexOf(c) : 99);

/** Groups: type → city → items (types in a fixed order, Kanpur first, "no city" last). */
function group(items: SavedItem[]) {
  return SAVED_TYPES.map((type) => {
    const ofType = items.filter((x) => x.type === type);
    const cities = [...new Set(ofType.map((x) => x.city))].sort((a, b) => cityRank(a) - cityRank(b));
    return { type, count: ofType.length, cities: cities.map((city) => ({ city, items: ofType.filter((x) => x.city === city) })) };
  }).filter((g) => g.count > 0);
}

/** "My Saved": this device's list, or a read-only shared list (?list=…). */
export function SavedList() {
  const { t, lang } = useI18n();
  useContentVersion();
  const mine = useSaved();
  const params = useSearchParams();
  const isShared = params.has("list");
  const listParam = params.get("list");
  const shared = useMemo(() => decodeList(listParam), [listParam]);
  const groups = useMemo(() => group(isShared ? (shared ?? []) : mine), [isShared, shared, mine]);
  const [note, setNote] = useState<{ text: string; link?: string } | null>(null);

  async function share() {
    const url = `${location.origin}/saved?list=${encodeList(mine)}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: t("saved.title"), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote({ text: t("saved.copied"), link: url });
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      setNote({ text: t("saved.copyFailed"), link: url });
    }
  }

  const cityName = (c: string) => (c ? t(`cities.${c}`, undefined, CITY_NAMES[c as keyof typeof CITY_NAMES] ?? c) : t("saved.otherCity"));

  return (
    <div data-saved-page={isShared ? "shared" : "mine"}>
      <h2 id="saved-title" className="sr-only">
        {isShared ? t("saved.sharedTitle") : t("saved.title")}
      </h2>
      {isShared ? (
        <div className="mb-8 rounded-2xl bg-accent-soft p-5 text-accent-ink">
          <p className="font-display text-xl font-bold">{t("saved.sharedTitle")}</p>
          <p className="mt-1 text-sm">{shared?.length ? t("saved.sharedIntro") : t("saved.sharedInvalid")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!!shared?.length && (
              <button
                type="button"
                onClick={() => {
                  addSaved(shared);
                  setNote({ text: t("saved.added") });
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
                data-saved-addall
              >
                <Heart size={16} aria-hidden /> {t("saved.addAll")}
              </button>
            )}
            <Link href={withLang("/saved", lang)} className="inline-flex min-h-11 items-center rounded-full border border-primary/40 bg-surface px-5 text-sm font-semibold text-primary hover:bg-primary-soft">
              {t("saved.yourList")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-sm text-muted" data-saved-device-note>
            <Heart size={16} className="shrink-0 text-primary" aria-hidden /> {t("saved.deviceNote")}
          </p>
          {mine.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover" data-saved-share>
                <Link2 size={16} aria-hidden /> {t("saved.share")}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm(t("saved.clearConfirm", { n: mine.length }))) clearSaved();
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-semibold text-ink hover:border-primary"
                data-saved-clear
              >
                <Trash2 size={16} aria-hidden /> {t("saved.clear")}
              </button>
            </div>
          )}
        </div>
      )}
      {note && (
        <div role="status" className="mb-6 flex items-start gap-2 rounded-xl bg-surface p-4 text-sm ring-1 ring-border" data-saved-note>
          <Check size={18} className="mt-0.5 shrink-0 text-[#1f7a4d]" aria-hidden />
          <div className="min-w-0 flex-1">
            <p>{note.text}</p>
            {note.link && <input readOnly dir="ltr" value={note.link} onFocus={(e) => e.currentTarget.select()} className="mt-2 w-full rounded-lg border border-border bg-bg px-2 py-1.5 text-xs" aria-label={t("saved.share")} data-saved-share-url />}
          </div>
        </div>
      )}

      {!isShared && mine.length === 0 && (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-8 text-center" data-saved-empty>
          <Heart size={32} className="mx-auto text-primary" aria-hidden />
          <p className="mx-auto mt-3 max-w-md">{t("saved.empty")}</p>
          <Link href={withLang("/tourism", lang)} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover">
            {t("saved.startExploring")}
          </Link>
        </div>
      )}

      <div className="space-y-10">
        {groups.map((g) => (
          <section key={g.type} aria-labelledby={`saved-${g.type}`} data-saved-group={g.type}>
            <h3 id={`saved-${g.type}`} className="flex items-baseline gap-2 text-2xl font-bold text-primary">
              {t(`saved.types.${g.type}`)} <span className="text-base font-medium text-muted">({g.count})</span>
            </h3>
            {g.cities.map((c) => (
              <div key={c.city || "none"} className="mt-4" data-saved-city={c.city || "none"}>
                <h4 className="eyebrow text-[12px]">{cityName(c.city)}</h4>
                <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {c.items.map((it) => (
                    <li key={`${it.type}:${it.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 ps-4" data-saved-item={`${it.type}:${it.id}`}>
                      <Link href={withLang(it.href, lang)} className="min-w-0 flex-1 font-semibold text-ink hover:text-primary hover:underline">
                        {tx(lang, it.title)}
                      </Link>
                      {!isShared && (
                        <button type="button" onClick={() => removeSaved(it)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-primary-soft hover:text-primary" aria-label={`${t("saved.remove")}: ${it.title}`} data-saved-remove>
                          <X size={17} aria-hidden />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
