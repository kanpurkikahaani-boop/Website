import type { ImagePath } from "./types";

/**
 * Images used outside the place/food/shop data (hero slides, section images).
 * Every image path used on the site lives in a typed data file; see IMAGE_CREDITS.md
 * for the full list of files to add under /public/images.
 */
export interface Slide {
  image: ImagePath;
  alt: string;
  label: string;
  caption: string;
}

export const heroSlides: Slide[] = [
  { image: "/images/kanpur/hero-bithoor-ghats.jpg", alt: "Dawn over the Ganga from the ghats of Bithoor, Kanpur", label: "Bithoor Ghats", caption: "Ganga ghats at Bithoor" },
  { image: "/images/kanpur/hero-jk-temple.jpg", alt: "JK Temple's white marble spires lit at dusk", label: "JK Temple", caption: "JK Temple, Sarvodaya Nagar" },
  { image: "/images/kanpur/hero-memorial-church.jpg", alt: "Red-brick Gothic facade of Kanpur Memorial Church", label: "Kanpur Memorial Church", caption: "Kanpur Memorial Church, 1875" },
  { image: "/images/kanpur/hero-phool-bagh.jpg", alt: "Phool Bagh gardens and memorial on Mall Road, Kanpur", label: "Phool Bagh", caption: "Phool Bagh, Mall Road" },
  { image: "/images/varanasi/hero-beyond-kanpur.jpg", alt: "Evening aarti lamps on the Varanasi ghats — a trip beyond Kanpur", label: "Beyond Kanpur", caption: "Beyond Kanpur — Varanasi, Lucknow, Agra and more" },
];

export const sectionImages = {
  aboutKanpur: { image: "/images/kanpur/about-kanpur.jpg" as ImagePath, alt: "Hand block-printed cotton fabrics — a nod to Kanpur's textile past", label: "The Manchester of the East" },
  exploreTourism: { image: "/images/kanpur/explore-tourism.jpg" as ImagePath, alt: "Ram ki Paidi ghats on the Saryu in Ayodhya, lit up in the evening", label: "Tourism & Itinerary Planner" },
  exploreCulture: { image: "/images/kanpur/explore-culture.jpg" as ImagePath, alt: "An old map and a brass compass — Culture & History", label: "Culture & History" },
  exploreCelebrations: { image: "/images/kanpur/explore-celebrations.jpg" as ImagePath, alt: "Paper sky lanterns rising into the night sky during a festival", label: "Celebrations" },
  exploreFood: { image: "/images/kanpur/explore-food.jpg" as ImagePath, alt: "A softly lit restaurant dining room set for dinner", label: "Food & Night Life" },
  exploreShopping: { image: "/images/kanpur/explore-shopping.jpg" as ImagePath, alt: "Rows of jhumka earrings hanging at a market stall", label: "Shopping Streets" },
  exploreOutdoor: { image: "/images/kanpur/explore-outdoor.jpg" as ImagePath, alt: "Children playing cricket in a street", label: "Outdoor & Sports" },
};

import photoData from "./photos.json";

/**
 * Photo manifest — the single source of truth for every photo on the site (v5).
 *
 * Keyed by the image path the data files and pages already point at (e.g.
 * "/images/kanpur/jk-temple.jpg"), so a slot's data never changes when its photo does.
 * Entries are written by `scripts/images/process.ts` after a human has looked at the photo,
 * and checked by `npm run images:verify` (runs before every build).
 *
 * A path with no entry renders the gradient fallback tile — a wrong photo is worse than none.
 */
/** "team-supplied": photos the team handed us (update v9) — not claimed as the team's own work. */
export type ImageSource = "own" | "team-supplied" | "wikimedia" | "unsplash" | "pexels" | "flickr";

export const TEAM_SUPPLIED = "Supplied by the Kanpur Ki Kahaani team";

export interface PhotoAlternate {
  sourcePageUrl: string;
  thumbUrl?: string;
  author?: string;
  license?: string;
  scores?: { relevance: number; quality: number; fit: number };
  note?: string;
}

export interface Photo {
  /** Local path under /public, or an images.unsplash.com URL (Unsplash must be hotlinked). */
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  /** CSS object-position keeping the subject in frame at every aspect ratio. */
  objectPosition: string;
  /** Tiny plain-downscaled JPEG data URL (no AI), for placeholder="blur". */
  blurDataURL?: string;
  /** What the photo actually shows. */
  subject: string;
  /** True when it shows the dish / area / festival rather than the exact named place. */
  representative: boolean;
  source: ImageSource;
  sourcePageUrl?: string;
  author?: string;
  authorUrl?: string;
  license: string;
  licenseUrl?: string;
  /** Non-AI technical changes only, e.g. "Resized; format converted". */
  changes?: string;
  captureDate?: string;
  camera?: string;
  /** Evidence it is a real, unedited photograph (EXIF, photographer, date…). */
  aiCheck?: string;
  relevanceNote?: string;
  alternates?: PhotoAlternate[];
  /** Listed on /credits (team portraits: false). */
  credit?: boolean;
  /** Unsplash only: the download_location endpoint that was triggered on selection. */
  downloadLocation?: string;
}

const OWN = "© Kanpur Ki Kahaani team, used with permission";

/** The team's own portraits (/team). Original files, no AI processing — only next/image resizing + CSS cropping. */
const team = (file: string, width: number, height: number, name: string, role: string): [string, Photo] => [
  `/images/team/${file}.jpg`,
  {
    // Key stays .jpg (team.ts, author avatars); the file itself is AVIF since v19 (images:optimize).
    src: `/images/team/${file}.avif`,
    width,
    height,
    alt: `Portrait of ${name}, ${role} at Kanpur Ki Kahaani`,
    objectPosition: "50% 30%",
    subject: `${name}, ${role}`,
    representative: false,
    source: "own",
    license: OWN,
    changes: "Resized and converted to AVIF (v19); no cropping or edits; metadata removed",
    aiCheck: "Team's own photograph, supplied by the team",
    credit: false,
  },
];

export const teamPhotoEntries: [string, Photo][] = [
  team("monisha-ms", 413, 531, "Monisha MS", "Blog Editor"),
  team("chinmayi-srinivasan", 374, 560, "Chinmayi Srinivasan", "Web Designer"),
  team("piyusha-taunk", 560, 560, "Piyusha Taunk", "Content Strategist"),
  team("rakshaa-mukesh", 560, 373, "Rakshaa Mukesh", "Reddit & Medium Lead"),
  team("lakshmi-gayathri", 420, 560, "Lakshmi Gayathri", "Instagram & Facebook Lead"),
  team("aksheet-dhanvijay", 506, 560, "Aksheet Dhanvijay", "Outreach Lead"),
  team("kallu-hasika-reddy", 484, 560, "Kallu Hasika Reddy", "SEO & Promotions Lead"),
];

/** Every photo, keyed by image path. Site photos come from photos.json (generated); team photos above. */
export const photos: Record<string, Photo> = {
  ...(photoData as Record<string, Photo>),
  ...Object.fromEntries(teamPhotoEntries),
};

export const photoFor = (key: string): Photo | undefined => photos[key];

/** One-line credit, e.g. "Photo: Jane Doe, CC BY-SA 4.0, via Wikimedia Commons (resized)". */
export function creditLine(p: Photo): string {
  if (p.source === "own") return p.license;
  if (p.source === "team-supplied") return `Photo: ${TEAM_SUPPLIED}`;
  const via = { wikimedia: "via Wikimedia Commons", unsplash: "on Unsplash", pexels: "on Pexels", flickr: "via Flickr" }[p.source];
  const lic = p.source === "unsplash" || p.source === "pexels" ? "" : `, ${p.license}`;
  return `Photo: ${p.author ?? "unknown"}${lic} ${via}${p.changes && p.source !== "unsplash" ? " (resized)" : ""}`;
}
