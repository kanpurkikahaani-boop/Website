import { readFileSync } from "node:fs";
import { FaqSection } from "@/components/faq/FaqSection";
import { faqPageInfo, faqs } from "@/data/faqs";
import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { EventsBrowser } from "@/components/events/EventsBrowser";
import { BmsCityStrip } from "@/components/events/BmsCityStrip";
import { Section } from "@/components/ui/Section";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { T } from "@/i18n/T";
import { absoluteUrl } from "@/data/site";
import { getUpcomingEvents } from "@/lib/events";
import { fromAdminEvent, loadEventsFile, parseEventsFile, sortEvents, startOf, todayIST, type EventItem } from "@/lib/events-data";
import { CITY_LABELS, type NewsCity } from "@/lib/news/taxonomy";
import { buildMetadata } from "@/lib/seo";

// Re-rendered at most every 5 minutes (past events drop off), and instantly when the admin publishes.
export const revalidate = 300;

export const metadata: Metadata = buildMetadata({
  title: "Events in Kanpur, Lucknow & Varanasi – Concerts, Comedy & Workshops | Kanpur Ki Kahaani",
  description:
    "What's on in Kanpur, Lucknow, Agra, Prayagraj, Varanasi and Ayodhya: concerts, comedy, workshops and festivals, filtered by city, genre and date, with BookMyShow and District booking links.",
  path: "/events",
  ogImage: "/og/events",
});

/** events.json, or a test fixture when KKK_EVENTS_FIXTURE points at one (e2e only). */
function fileEvents() {
  const fixture = process.env.KKK_EVENTS_FIXTURE;
  return fixture ? parseEventsFile(JSON.parse(readFileSync(fixture, "utf8"))) : loadEventsFile();
}

export default async function EventsPage() {
  const { genres, events: fromFile } = fileEvents();
  const admin = (await getUpcomingEvents()).map(fromAdminEvent).filter((e): e is EventItem => e !== null);
  const today = todayIST();
  const events = [...fromFile, ...admin].filter((e) => (e.endDate ?? e.date) >= today).sort(sortEvents);

  const eventLd = events.map((e) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    startDate: e.time ? startOf(e).toISOString() : e.date,
    endDate: e.endDate ?? e.date,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(e.posterImage ? { image: e.posterImage } : {}),
    ...(e.shortDescription ? { description: e.shortDescription } : {}),
    location: {
      "@type": "Place",
      name: e.venue || CITY_LABELS[e.city as NewsCity]?.en,
      address: { "@type": "PostalAddress", addressLocality: CITY_LABELS[e.city as NewsCity]?.en, addressRegion: "Uttar Pradesh", addressCountry: "IN" },
    },
    url: absoluteUrl("/events"),
    offers: {
      "@type": "Offer",
      url: e.districtUrl,
      ...(e.priceFrom != null ? { price: e.priceFrom, priceCurrency: "INR" } : {}),
      availability: "https://schema.org/InStock",
    },
  }));

  return (
    <>
      <PageHero
        tKey="pages.events"
        eyebrow="Live"
        title="Upcoming Events"
        subtitle="Concerts, comedy, workshops and festivals in Kanpur and its neighbours. Filter by city, genre and date, then book in a tap."
        crumbs={[{ name: "Live", href: "/events", tKey: "nav.live" }, { name: "Upcoming Events", tKey: "nav.events" }]}
      />
      <Section labelledBy="events-title">
        <SectionHeader tKey="events.section" id="events-title" eyebrow="What's on" title="Find an Event" intro="Every listing links to its booking page. Prices and times are from the ticketing sites; always confirm before you go." />
        <EventsBrowser events={events} genres={genres} />
        <p className="mt-8 text-xs text-muted">
          <T k="events.disclaimer" fallback="Listings from BookMyShow and District by Zomato. Kanpur Ki Kahaani isn't affiliated with either and earns nothing from bookings." />
        </p>
      </Section>
      <Section tone="alt" labelledBy="bms-title">
        <SectionHeader tKey="events.bmsSection" id="bms-title" eyebrow="More on BookMyShow" title="Browse by City" intro="BookMyShow keeps these city pages current: tap a city to see everything on today." />
        <BmsCityStrip />
      </Section>
      {eventLd.length > 0 && <JsonLd data={eventLd} />}
      <FaqSection title={faqPageInfo.events.title} items={faqs.events} />
    </>
  );
}
