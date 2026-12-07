"use client";

import { useState, useTransition } from "react";
import { saveTranslation, searchTranslations, translateBlogs, translateMissing } from "./actions";

type Lang = "hi" | "bho" | "ur";
const LANGS: { code: Lang; label: string }[] = [
  { code: "hi", label: "हिन्दी" },
  { code: "bho", label: "भोजपुरी" },
  { code: "ur", label: "اردو" },
];

export function TranslateAllButton() {
  const [log, setLog] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setLog("Translating site text…");
    for (let i = 0; i < 40; i++) {
      const r = await translateMissing();
      if (!r.ok) {
        setLog(`Error: ${r.error}`);
        break;
      }
      const left = Object.values(r.remaining).reduce((a, b) => a + b, 0);
      setLog(`Translated ${r.translated} more. Left: ${LANGS.map((l) => `${l.label} ${r.remaining[l.code]}`).join(" · ")}`);
      if (!left) {
        setLog((s) => `${s}. Site text done; now blogs…`);
        for (let j = 0; j < 40; j++) {
          const b = await translateBlogs();
          if (!b.ok) {
            setLog(`Blog error: ${b.error}`);
            break;
          }
          if (!b.remaining) {
            setLog("All done ✓ Site text and every blog are translated.");
            break;
          }
          setLog(`Blogs translated: ${b.done.join(", ") || "—"}; ${b.remaining} to go…`);
        }
        break;
      }
    }
    setBusy(false);
  };
  return (
    <div>
      <button type="button" onClick={run} disabled={busy} className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60" data-translate-all>
        {busy ? "Working…" : "Translate everything that's missing"}
      </button>
      {log && (
        <p role="status" className="mt-3 text-sm" data-translate-log>
          {log}
        </p>
      )}
    </div>
  );
}

export function TranslationEditor() {
  const [q, setQ] = useState("");
  const [lang, setLang] = useState<Lang>("hi");
  const [rows, setRows] = useState<{ source: string; text: string; edited: boolean }[]>([]);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);
  return (
    <div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => setRows(await searchTranslations(q, lang)));
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find English text, e.g. Moti Jheel" className="h-11 min-w-0 flex-1 rounded-full border border-border bg-white px-4 text-sm" data-tr-search />
        <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-11 rounded-full border border-border bg-white px-3 text-sm">
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        <button className="rounded-full border border-border bg-white px-5 text-sm font-semibold">{pending ? "…" : "Search"}</button>
      </form>
      <ul className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <li key={r.source} className="rounded-xl border border-border bg-white p-3" data-tr-row>
            <p className="text-sm text-ink">{r.source}</p>
            <textarea
              lang={lang}
              dir={lang === "ur" ? "rtl" : "ltr"}
              defaultValue={r.text}
              rows={2}
              className="mt-2 w-full rounded-lg border border-border p-2 text-sm"
              onBlur={async (e) => {
                if (e.target.value.trim() === r.text) return;
                const res = await saveTranslation(lang, r.source, e.target.value);
                setSaved(res.ok ? `Saved #${i + 1}` : `Error: ${res.error}`);
              }}
            />
            {r.edited && <p className="text-xs text-[#1f6b3a]">Corrected by hand</p>}
          </li>
        ))}
      </ul>
      {saved && <p role="status" className="mt-2 text-sm">{saved}</p>}
    </div>
  );
}
