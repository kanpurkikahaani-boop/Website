/** Normalised source text → stable short key for the content dictionaries (FNV-1a, 32-bit, base36). */
export function normaliseSource(s: string) {
  return s.replace(/\s+/g, " ").trim();
}
export function textKey(s: string) {
  const t = normaliseSource(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + t.length.toString(36);
}
