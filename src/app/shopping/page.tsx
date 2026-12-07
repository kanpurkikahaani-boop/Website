import { FaqSection } from "@/components/faq/FaqSection";
import { faqPageInfo, faqs } from "@/data/faqs";
import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ImageCard } from "@/components/ui/ImageCard";
import { FadeUp } from "@/components/ui/FadeUp";
import { InlineLink } from "@/components/ui/InlineLink";
import { JsonLd } from "@/components/seo/JsonLd";
import { shoppingFor } from "@/data/shopping";
import { buildMetadata, touristAttractionsJsonLd } from "@/lib/seo";
import { shopLinks } from "@/lib/googleQueries";

export const metadata: Metadata = buildMetadata({
  title: "Shopping in Kanpur – Best Markets & Bazaars | Kanpur Ki Kahaani",
  description:
    "Where to shop in Kanpur: Naveen Market, Gumti No. 5 bangles, Jajmau leather outlets, Bada Chauraha, Sisamau Bazaar and Z Square Mall — with the best time to go.",
  path: "/shopping",
  ogImage: "/og/shopping",
});

export default function ShoppingPage() {
  const markets = shoppingFor("kanpur");
  return (
    <>
      <PageHero
        tKey="pages.shopping"
        eyebrow="Explore"
        title="Shopping Streets"
        subtitle="Kanpur shops like it lives — with gusto. Leather from Jajmau, bangles from Gumti, and bargains everywhere in between."
        crumbs={[{ name: "Explore", href: "/tourism", tKey: "nav.explore" }, { name: "Shopping Streets", tKey: "nav.shopping" }]}
      />
      <Section labelledBy="bazaars-title">
        <SectionHeader id="bazaars-title" eyebrow="Bazaars" title="Markets & High Streets" intro="Seven places to shop, haggle and people-watch — plus when to go." />
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {markets.map((m, i) => (
            <FadeUp as="li" key={m.slug} delay={(i % 3) * 0.06}>
              <ImageCard image={m.image} alt={m.alt} imageLabel={m.name} imageSublabel={m.area} eyebrow={m.area} title={m.name} description={m.knownFor} chips={[m.bestTime]} google={shopLinks(m)} anchorId={m.slug} metroRef={`shopping:${m.slug}`} save={{ type: "place", id: m.slug, title: m.name, city: "kanpur", href: `/shopping#${m.slug}`, image: m.image }} />
            </FadeUp>
          ))}
        </ul>
        <p className="mt-8 text-sm">
          Shopping makes you hungry — <InlineLink href="/food-nightlife">see where Kanpur eats</InlineLink>
        </p>
      </Section>
      <JsonLd
        data={touristAttractionsJsonLd(
          markets.map((m) => ({ name: m.name, description: m.knownFor, area: m.area, city: "Kanpur" })),
          "Markets in Kanpur",
        )}
      />
      <FaqSection title={faqPageInfo.shopping.title} items={faqs.shopping} />
    </>
  );
}
