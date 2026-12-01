import { FaqSection } from "@/components/faq/FaqSection";
import { faqPageInfo, faqs } from "@/data/faqs";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/PageHero";
import { FilterableCards } from "@/components/sections/FilterableCards";
import { Section } from "@/components/ui/Section";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { InlineLink } from "@/components/ui/InlineLink";
import { festivals } from "@/data/festivals";
import { CiteThisPage } from "@/components/seo/CiteThisPage";
import { absoluteUrl } from "@/data/site";
import { buildMetadata } from "@/lib/seo";
import { festivalLinks } from "@/lib/googleQueries";

export const metadata: Metadata = buildMetadata({
  title: "Festivals in Kanpur – Ganga Mela, Holi & Dev Deepawali | Kanpur Ki Kahaani",
  description:
    "Kanpur's festival calendar: Holi and the city's unique Ganga Mela, Durga Puja, Diwali, Dev Deepawali at Bithoor and Chhath on the ghats — when to go and where.",
  path: "/celebrations",
  ogImage: "/og/celebrations",
});

const MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function CelebrationsPage() {
  const months = [...new Set(festivals.map((f) => f.monthIndex))].sort((a, b) => a - b);
  const options = [{ value: "all", label: "All months" }, ...months.map((m) => ({ value: MONTHS[m].toLowerCase(), label: MONTHS[m] }))];
  return (
    <>
      <PageHero
        tKey="pages.celebrations"
        eyebrow="Explore"
        title="Celebrations"
        subtitle="Kanpur celebrates loudly and lovingly — rivers of lamps, clouds of colour, and bazaars that stay awake all night."
        crumbs={[{ name: "Explore", href: "/tourism", tKey: "nav.explore" }, { name: "Celebrations", tKey: "nav.celebrations" }]}
      />
      <Section labelledBy="festivals-title">
        <SectionHeader
          id="festivals-title"
          eyebrow="Festivals"
          title="The City's Festival Calendar"
          intro="Dates follow the Hindu lunar calendar, so they shift a little each year."
        />
        <Link
          href="/blogs/navaratri-in-kanpur"
          className="group mb-8 flex flex-col gap-1 rounded-2xl border border-accent/40 bg-accent-soft/60 p-5 transition hover:border-primary sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-accent-ink">Navaratri &amp; Durga Puja · From our blog</span>
            <span className="mt-1 block font-display text-lg font-semibold text-ink">Nine nights of chunri wishes, falahari feasts, pandals and garba.</span>
          </span>
          <span className="shrink-0 font-semibold text-primary group-hover:underline">Read our Navaratri in Kanpur guide →</span>
        </Link>
        <FilterableCards
          param="month"
          label="Filter festivals by month"
          options={options}
          items={festivals.map((f) => ({
            key: f.slug,
            tags: [MONTHS[f.monthIndex].toLowerCase(), ...(f.month.includes("October") && f.monthIndex !== 10 ? ["oct"] : [])],
            card: { image: f.image, alt: f.alt, imageLabel: f.name, imageSublabel: f.month, eyebrow: f.month, title: f.name, description: f.description, chips: [f.where], google: festivalLinks(f) },
          }))}
        />
        <p className="mt-8 text-sm">
          Want exact dates? <InlineLink href="/events">See upcoming events</InlineLink>
        </p>
      </Section>
      <div className="container-site max-w-[900px] pb-4">
        <CiteThisPage url={absoluteUrl("/celebrations")} title="Festivals in Kanpur: A Month-by-Month Calendar" />
      </div>
      <FaqSection title={faqPageInfo.celebrations.title} items={faqs.celebrations} />
    </>
  );
}
