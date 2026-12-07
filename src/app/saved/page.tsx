import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { SavedList } from "@/components/saved/SavedList";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...buildMetadata({
    title: "My Saved | Kanpur Ki Kahaani",
    description: "Places, food, stays, events and blogs you saved on Kanpur Ki Kahaani — kept on this device.",
    path: "/saved",
  }),
  // a personal list (and shared lists in the URL): nothing for search engines here
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return (
    <>
      <PageHero tKey="pages.saved" eyebrow="Your list" title="My Saved" subtitle="Places, food, stays, events and blogs you've tapped ♡ on." crumbs={[{ name: "My Saved", tKey: "saved.title" }]} />
      <Section labelledBy="saved-title">
        <Suspense fallback={null}>
          <SavedList />
        </Suspense>
      </Section>
    </>
  );
}
