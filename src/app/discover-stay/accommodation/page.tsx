import { FaqSection } from "@/components/faq/FaqSection";
import { faqPageInfo, faqs } from "@/data/faqs";
import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { StaySearch } from "@/components/stays/StaySearch";
import { T } from "@/i18n/T";
import { Section } from "@/components/ui/Section";
import { InlineLink } from "@/components/ui/InlineLink";
import { stays } from "@/data/stays";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Where to Stay in Kanpur – Hotels, Homestays & Budget Stays | Kanpur Ki Kahaani",
  description:
    "Where to stay in Kanpur, Lucknow, Agra, Prayagraj, Varanasi and Ayodhya: search stays by dates, budget and type, with metro, airport and station distances and booking links.",
  path: "/discover-stay/accommodation",
  ogImage: "/og/accommodation",
});

export default function AccommodationPage() {
  return (
    <>
      <PageHero
        tKey="pages.accommodation"
        eyebrow="Discover & Stay"
        title="Accommodation"
        subtitle="Search stays across six cities by dates, budget and type, then compare prices on Booking.com, MakeMyTrip and Airbnb."
        crumbs={[{ name: "Discover & Stay", href: "/discover-stay", tKey: "nav.discover" }, { name: "Accommodation", tKey: "nav.accommodation" }]}
      />
      <Section labelledBy="stays-title" className="!pt-8">
        <h2 id="stays-title" className="sr-only">
          <T k="stays.heading" fallback="Find a stay" />
        </h2>
        <StaySearch stays={stays} />
        <p className="mt-6 text-sm">
          <T k="stays.planFirst" fallback="Not sure where to base yourself?" /> <InlineLink href="/tourism#planner"><T k="stays.planLink" fallback="Plan your days first" /></InlineLink>
        </p>
      </Section>
      <FaqSection title={faqPageInfo.accommodation.title} items={faqs.accommodation} />
    </>
  );
}
