"use client";

import { Download, FileImage, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { MAP_H, MAP_W, metroMapSvg } from "@/lib/metro-map";

/** The schematic map (inline SVG) plus PNG / SVG / print-to-PDF downloads of the same drawing. */
export function MetroMap() {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const svg = useMemo(
    () =>
      metroMapSvg({
        title: t("metro.map.title"),
        subtitle: t("metro.map.subtitle"),
        operational: t("metro.map.legendOperational"),
        comingSoon: t("metro.status.coming-soon"),
        underConstruction: t("metro.map.legendBlue"),
        interchange: t("metro.map.legendInterchange"),
        orangeLine: t("metro.lines.orange"),
        blueLine: t("metro.lines.blue"),
        moreStations: t("metro.map.moreStations"),
        note: t("metro.map.note"),
        rtl: lang === "ur",
      }),
    [t, lang],
  );

  const save = (blob: Blob, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const downloadSvg = () => {
    track("metro_map_download", { format: "svg", lang });
    save(new Blob([svg], { type: "image/svg+xml" }), "kanpur-metro-map.svg");
  };

  const downloadPng = async () => {
    setBusy(true);
    track("metro_map_download", { format: "png", lang });
    try {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode();
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = MAP_W * scale;
      canvas.height = MAP_H * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, MAP_W, MAP_H);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (blob) save(blob, "kanpur-metro-map.png");
    } finally {
      setBusy(false);
    }
  };

  /** Opens the map alone in a print window: "Save as PDF" in the print dialog gives a PDF. */
  const printPdf = () => {
    track("metro_map_download", { format: "pdf", lang });
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<!doctype html><html lang="${document.documentElement.lang}" dir="${document.documentElement.dir}"><head><meta charset="utf-8"><title>${t("metro.map.title")}</title><style>@page{size:A4 portrait;margin:10mm}html,body{margin:0}svg{width:100%;height:auto;display:block}</style></head><body>${svg}<script>window.onload=function(){window.print()}</script></body></html>`,
    );
    w.document.close();
  };

  const btn =
    "inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/40 bg-surface px-4 text-sm font-semibold text-primary transition hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 disabled:opacity-60";

  return (
    <div>
      <div className="overflow-hidden rounded-3xl border border-border bg-[#fcf8f4] p-2 sm:p-4" data-metro-map dir="ltr">
        <div className="mx-auto max-w-[640px] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="me-1 inline-flex items-center gap-2 text-sm font-bold text-ink">
          <Download size={16} aria-hidden /> {t("metro.map.download")}
        </span>
        <button type="button" onClick={downloadPng} disabled={busy} className={btn} data-download="png">
          <FileImage size={16} aria-hidden /> PNG
        </button>
        <button type="button" onClick={downloadSvg} className={btn} data-download="svg">
          <FileImage size={16} aria-hidden /> SVG
        </button>
        <button type="button" onClick={printPdf} className={btn} data-download="pdf">
          <Printer size={16} aria-hidden /> {t("metro.map.pdf")}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">{t("metro.map.note")}</p>
    </div>
  );
}
