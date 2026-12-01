/**
 * Schematic Kanpur Metro map as an SVG string, drawn from src/data/metro.json. The page shows it
 * inline and the download buttons save exactly the same drawing (SVG, or PNG rendered from it),
 * so the map and the guide can never disagree.
 */
import { lineOf, lineStations, metro, type Station } from "./metro";

export interface MapLabels {
  title: string;
  subtitle: string;
  operational: string;
  comingSoon: string;
  underConstruction: string;
  interchange: string;
  orangeLine: string;
  blueLine: string;
  moreStations: string;
  note: string;
  rtl?: boolean;
}

export const MAP_W = 1000;
export const MAP_H = 1560;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function metroMapSvg(l: MapLabels) {
  const orange = lineOf("orange");
  const blue = lineOf("blue");
  const os = lineStations("orange");
  const bs = lineStations("blue");
  const X = 470; // orange line x
  const Y0 = 190;
  const STEP = 58;
  const oy = (i: number) => Y0 + i * STEP;
  const lastOpen = os.reduce((acc, s, i) => (s.status === "operational" ? i : acc), -1);
  const font = `font-family="'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Noto Nastaliq Urdu', Arial, sans-serif"`;
  const anchorStart = l.rtl ? "end" : "start";
  const dir = l.rtl ? ` direction="rtl"` : "";

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" role="img" aria-labelledby="metro-map-title metro-map-desc" ${font}>`);
  parts.push(`<title id="metro-map-title">${esc(l.title)}</title><desc id="metro-map-desc">${esc(l.subtitle)}</desc>`);
  parts.push(`<rect width="${MAP_W}" height="${MAP_H}" fill="#fcf8f4"/>`);
  // header
  parts.push(`<text x="40" y="64" font-size="34" font-weight="700" fill="#8e2b1e"${dir}>${esc(l.title)}</text>`);
  parts.push(`<text x="40" y="100" font-size="17" fill="#6f5f57"${dir}>${esc(l.subtitle)}</text>`);

  // Orange line: solid where open, dashed where coming soon
  parts.push(`<line x1="${X}" y1="${oy(0)}" x2="${X}" y2="${oy(lastOpen)}" stroke="${orange.color}" stroke-width="12" stroke-linecap="round"/>`);
  if (lastOpen < os.length - 1) {
    parts.push(`<line x1="${X}" y1="${oy(lastOpen)}" x2="${X}" y2="${oy(os.length - 1)}" stroke="${orange.color}" stroke-opacity="0.55" stroke-width="12" stroke-dasharray="4 14" stroke-linecap="round"/>`);
  }

  // Blue line (under construction): CSA → Rawatpur (interchange) → down the west side to Barra-8
  const ri = os.findIndex((s) => s.id === "rawatpur");
  const BX = 250;
  const blueY: Record<string, [number, number]> = {};
  bs.forEach((s, i) => {
    if (s.id === "rawatpur-blue") blueY[s.id] = [X, oy(ri)];
    else if (i === 0) blueY[s.id] = [BX + 60, oy(ri) - 110];
    else blueY[s.id] = [BX, oy(ri) + 90 + (i - 2) * 105 + (s.id === bs[bs.length - 1].id ? 120 : 0)];
  });
  const pts = bs.map((s) => blueY[s.id]);
  const path = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  parts.push(`<path d="${path}" fill="none" stroke="${blue.color}" stroke-width="10" stroke-dasharray="16 12" stroke-linecap="round" stroke-linejoin="round"/>`);
  // "+2 stations" note between the last two named Blue Line stations
  const [, yA] = pts[pts.length - 2];
  const [, yB] = pts[pts.length - 1];
  parts.push(`<text x="${BX - 22}" y="${(yA + yB) / 2 + 5}" font-size="14" font-style="italic" fill="${blue.color}" text-anchor="end"${dir}>${esc(l.moreStations)}</text>`);

  const dot = (x: number, y: number, s: Station, color: string) => {
    const open = s.status === "operational";
    return `<circle cx="${x}" cy="${y}" r="${s.interchange ? 13 : 9}" fill="${open ? "#ffffff" : "#fcf8f4"}" stroke="${s.interchange ? "#2a1e1a" : color}" stroke-width="${s.interchange ? 5 : 4}"${open ? "" : ` stroke-dasharray="3 3"`}/>`;
  };

  os.forEach((s, i) => {
    const y = oy(i);
    parts.push(dot(X, y, s, orange.color));
    const color = s.status === "operational" ? "#2a1e1a" : "#6f5f57";
    parts.push(`<text x="${X + 28}" y="${y + 6}" font-size="19" font-weight="${s.status === "operational" ? 600 : 500}" fill="${color}">${esc(s.name)}</text>`);
    parts.push(`<text x="${X + 28}" y="${y + 24}" font-size="12" fill="#6f5f57">${esc(s.hindi)}${s.status === "coming-soon" ? ` · ${esc(l.comingSoon)}` : ""}</text>`);
  });
  bs.forEach((s) => {
    if (s.id === "rawatpur-blue") return;
    const [x, y] = blueY[s.id];
    parts.push(dot(x, y, s, blue.color));
    parts.push(`<text x="${x - 22}" y="${y + 6}" font-size="17" font-weight="600" fill="#1f3f66" text-anchor="end">${esc(s.name)}</text>`);
    parts.push(`<text x="${x - 22}" y="${y + 23}" font-size="12" fill="#6f5f57" text-anchor="end">${esc(s.hindi)}</text>`);
  });

  // line name badges
  parts.push(`<rect x="${X - 70}" y="${oy(0) - 62}" width="140" height="32" rx="16" fill="${orange.color}"/><text x="${X}" y="${oy(0) - 40}" font-size="15" font-weight="700" fill="#fff" text-anchor="middle"${dir}>${esc(l.orangeLine)}</text>`);
  parts.push(`<rect x="${BX - 140}" y="${oy(ri) - 215}" width="150" height="32" rx="16" fill="${blue.color}"/><text x="${BX - 65}" y="${oy(ri) - 193}" font-size="15" font-weight="700" fill="#fff" text-anchor="middle"${dir}>${esc(l.blueLine)}</text>`);

  // legend
  const LY = MAP_H - 150;
  const lx = 40;
  const legend: [string, string][] = [
    [`<line x1="${lx}" y1="${LY}" x2="${lx + 50}" y2="${LY}" stroke="${orange.color}" stroke-width="10" stroke-linecap="round"/>`, l.operational],
    [`<line x1="${lx}" y1="${LY + 34}" x2="${lx + 50}" y2="${LY + 34}" stroke="${orange.color}" stroke-opacity="0.55" stroke-width="10" stroke-dasharray="4 12" stroke-linecap="round"/>`, l.comingSoon],
    [`<line x1="${lx}" y1="${LY + 68}" x2="${lx + 50}" y2="${LY + 68}" stroke="${blue.color}" stroke-width="8" stroke-dasharray="14 10" stroke-linecap="round"/>`, l.underConstruction],
    [`<circle cx="${lx + 25}" cy="${LY + 102}" r="11" fill="#fff" stroke="#2a1e1a" stroke-width="5"/>`, l.interchange],
  ];
  legend.forEach(([shape, text], i) => {
    parts.push(shape);
    parts.push(`<text x="${lx + (l.rtl ? 330 : 68)}" y="${LY + i * 34 + 6}" font-size="16" fill="#2a1e1a" text-anchor="${anchorStart}"${dir}>${esc(text)}</text>`);
  });
  parts.push(`<text x="${MAP_W - 40}" y="${MAP_H - 30}" font-size="13" fill="#6f5f57" text-anchor="end"${dir}>${esc(l.note)}</text>`);
  parts.push(`<text x="${MAP_W - 40}" y="${MAP_H - 52}" font-size="13" font-weight="700" fill="#8e2b1e" text-anchor="end">kanpurkikahaani.site · ${esc(metro.lastChecked)}</text>`);
  parts.push(`</svg>`);
  return parts.join("");
}
