import type { Metadata } from "next";
import Link from "next/link";
import { BedDouble, GraduationCap, TrainFront, ArrowRight } from "lucide-react";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { T } from "@/i18n/T";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Discover & Stay in Kanpur – Stays, Campus Life & Metro | Kanpur Ki Kahaani",
  description: "Where to stay in Kanpur, student and campus life, and a traveller's guide to the Kanpur Metro lines, all in one place.",
  path: "/discover-stay",
  ogImage: "/og/discover-stay",
});

const CARDS = [
  { href: "/discover-stay/accommodation", icon: BedDouble, key: "accommodation", title: "Accommodation", body: "Sample stays by budget across Kanpur and the nearby cities, with booking-site searches." },
  { href: "/discover-stay/campus", icon: GraduationCap, key: "campus", title: "Campus Life", body: "IIT Kanpur, CSJMU, HBTU and more, plus practical tips for students new to the city." },
  { href: "/discover-stay/metro-lines", icon: TrainFront, key: "metro", title: "Metro Lines", body: "A downloadable map, timings, tickets and what to see near every Kanpur Metro station." },
];

export default function DiscoverStayPage() {
  return (
    <>
      <PageHero
        tKey="pages.discover"
        eyebrow="Discover & Stay"
        title="Discover & Stay"
        subtitle="Find a place to stay, settle in as a student and get around by metro: the practical side of Kanpur."
        crumbs={[{ name: "Discover & Stay", tKey: "nav.discover" }]}
      />
      <Section labelledBy="ds-title">
        <SectionHeader tKey="discover.section" id="ds-title" eyebrow="Start here" title="Plan Your Stay" />
        <ul className="grid gap-6 md:grid-cols-3">
          {CARDS.map((c) => (
            <li key={c.href} className="group relative flex flex-col rounded-2xl border border-border bg-surface p-6 transition hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-18px_rgba(60,30,20,0.35)]">
              <c.icon size={28} className="text-accent" aria-hidden />
              <h3 className="mt-3 text-xl font-semibold text-ink">
                <Link href={c.href} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-coral">
                  <T k={`nav.${c.key}`} fallback={c.title} />
                </Link>
              </h3>
              <p className="mt-2 text-sm leading-relaxed">
                <T k={`discover.cards.${c.key}`} fallback={c.body} />
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary" aria-hidden>
                <T k="common.open" fallback="Open" /> <ArrowRight size={15} />
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
