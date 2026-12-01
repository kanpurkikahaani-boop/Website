import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { MetroGuide } from "@/components/metro/MetroGuide";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/data/site";
import { buildMetadata } from "@/lib/seo";
import { lineStations, METRO_PATH, metro } from "@/lib/metro";

export const metadata: Metadata = buildMetadata({
  title: "Kanpur Metro Lines – Map, Stations, Timings & Fares | Kanpur Ki Kahaani",
  description:
    "Kanpur Metro traveller guide: a downloadable map of the Orange and Blue Lines, timings, fares, tickets and every station with the places to visit nearby.",
  path: METRO_PATH,
  ogImage: "/og/metro-lines",
});

export default function MetroLinesPage() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Kanpur Metro Orange Line stations",
    url: absoluteUrl(METRO_PATH),
    itemListElement: lineStations("orange").map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "TrainStation", name: `${s.name} metro station`, address: { "@type": "PostalAddress", addressLocality: "Kanpur", addressRegion: "Uttar Pradesh", addressCountry: "IN" } },
    })),
  };
  return (
    <>
      <PageHero
        tKey="pages.metro"
        eyebrow="Discover & Stay"
        title="Kanpur Metro Lines"
        subtitle="A traveller's guide to the Kanpur Metro: the map, timings, tickets and what to see near every station."
        crumbs={[{ name: "Discover & Stay", href: "/discover-stay", tKey: "nav.discover" }, { name: "Metro Lines", tKey: "nav.metro" }]}
      />
      <MetroGuide />
      <JsonLd data={ld} />
      <span hidden data-metro-checked={metro.lastChecked} />
    </>
  );
}
