/**
 * Single source of truth for the navbar and footer. Add or rename pages here.
 * Labels are English fallbacks; `key` points at the translation (src/i18n/*.json → nav.*).
 * "Discover & Stay" (formerly "Stay & Live", /accommodation and /campus → redirected) holds
 * Accommodation, Campus Life and the Metro Lines guide.
 */
export interface NavLink {
  label: string;
  /** Translation key */
  key: string;
  href: string;
  description?: string;
}

export interface NavGroup {
  label: string;
  /** Translation key */
  key: string;
  /** Stable id for menus (never translated) */
  id: string;
  /** Eyebrow shown on inner-page heroes and breadcrumbs */
  eyebrow: string;
  /** Pathname prefixes that make this group "current" */
  match: string[];
  items: NavLink[];
}

export const homeLink: NavLink = { label: "Home", key: "nav.home", href: "/" };
/** Top-level direct link shown after the dropdown groups. */
export const blogsLink: NavLink = { label: "Blogs", key: "nav.blogs", href: "/blogs" };
/** Top-level direct link between Blogs and the Spotify icon. */
export const teamLink: NavLink = { label: "Team", key: "nav.team", href: "/team" };
/** Icon-only Spotify link shown right after Blogs. */
/** Top-level Contact & Feedback tab. */
export const contactLink: NavLink = { label: "Contact", key: "nav.contact", href: "/contact" };
export const playlistLink: NavLink = { label: "City Playlist", key: "nav.playlist", href: "/playlist" };

export const navGroups: NavGroup[] = [
  {
    label: "Explore",
    key: "nav.explore",
    id: "explore",
    eyebrow: "Explore",
    match: ["/tourism", "/culture-history", "/celebrations", "/food-nightlife", "/shopping", "/outdoor-sports"],
    items: [
      { label: "Tourism & Itinerary Planner", href: "/tourism", key: "nav.tourism" },
      { label: "Culture & History", href: "/culture-history", key: "nav.culture" },
      { label: "Celebrations", href: "/celebrations", key: "nav.celebrations" },
      { label: "Food & Night Life", href: "/food-nightlife", key: "nav.food" },
      { label: "Shopping Streets", href: "/shopping", key: "nav.shopping" },
      { label: "Outdoor & Sports", href: "/outdoor-sports", key: "nav.outdoor" },
    ],
  },
  {
    label: "Nearby Cities",
    key: "nav.nearby",
    id: "nearby",
    eyebrow: "Nearby Cities",
    match: ["/nearby", "/cities"],
    items: [
      { label: "Overview", href: "/nearby", key: "nav.nearbyOverview" },
      { label: "Lucknow", href: "/cities/lucknow", key: "cities.lucknow" },
      { label: "Agra", href: "/cities/agra", key: "cities.agra" },
      { label: "Prayagraj", href: "/cities/prayagraj", key: "cities.prayagraj" },
      { label: "Varanasi", href: "/cities/varanasi", key: "cities.varanasi" },
      { label: "Ayodhya", href: "/cities/ayodhya", key: "cities.ayodhya" },
    ],
  },
  {
    label: "Live",
    key: "nav.live",
    id: "live",
    eyebrow: "Live",
    match: ["/events", "/weather", "/news", "/updates"],
    items: [
      { label: "Upcoming Events", href: "/events", key: "nav.events" },
      { label: "Weather", href: "/weather", key: "nav.weather" },
      { label: "News", href: "/news", key: "nav.news" },
      { label: "Daily Updates", href: "/updates", key: "nav.updates" },
    ],
  },
  {
    label: "Discover & Stay",
    key: "nav.discover",
    id: "discover",
    eyebrow: "Discover & Stay",
    match: ["/discover-stay"],
    items: [
      { label: "Overview", key: "nav.discoverOverview", href: "/discover-stay" },
      { label: "Accommodation", key: "nav.accommodation", href: "/discover-stay/accommodation" },
      { label: "Campus Life", key: "nav.campus", href: "/discover-stay/campus" },
      { label: "Metro Lines", key: "nav.metro", href: "/discover-stay/metro-lines" },
    ],
  },
];

export function groupFor(pathname: string): NavGroup | undefined {
  return navGroups.find((g) => g.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)));
}

/** Every routable page, used by the sitemap and footer. */
export const allNavHrefs: string[] = ["/", ...navGroups.flatMap((g) => g.items.map((i) => i.href)), blogsLink.href, teamLink.href, contactLink.href, playlistLink.href];
