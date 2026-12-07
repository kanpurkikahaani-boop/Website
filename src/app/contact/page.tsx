import type { Metadata } from "next";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/ui/Section";
import { ContactForm } from "@/components/contact/ContactForm";
import { ContactDetails } from "@/components/contact/ContactDetails";
import { NewsletterMini } from "@/components/contact/NewsletterMini";
import { SocialLinks } from "@/components/layout/SocialLinks";
import { T } from "@/i18n/T";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Contact & Feedback | Kanpur Ki Kahaani",
  description: "Call, WhatsApp or email Kanpur Ki Kahaani, or send us feedback, a query or a suggestion about Kanpur and nearby cities.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        tKey="pages.contact"
        eyebrow="Get in touch"
        title="Contact & Feedback"
        subtitle="Questions, ideas or kind words: we read every message and reply as soon as we can."
        crumbs={[{ name: "Contact & Feedback", tKey: "nav.contact" }]}
      />
      <Section labelledBy="form-title">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div id="feedback" className="scroll-mt-32 rounded-3xl border border-border bg-surface p-5 sm:p-8">
            <h2 id="form-title" className="mb-5 scroll-mt-32 text-2xl font-bold text-primary">
              <T k="contact.formTitle" fallback="Send us a message" />
            </h2>
            <ContactForm />
          </div>
          <aside className="space-y-6">
            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="mb-4 text-xl font-bold text-primary">
                <T k="contact.reachUs" fallback="Reach us directly" />
              </h2>
              <ContactDetails />
            </div>
            <div className="rounded-3xl bg-dark p-6">
              <p className="mb-3 text-[11.5px] font-bold uppercase tracking-[0.2em] text-accent">
                <T k="topbar.follow" fallback="Follow us" />
              </p>
              <SocialLinks variant="footer" />
            </div>
            <div id="newsletter" className="scroll-mt-32 rounded-3xl border border-border bg-surface p-6">
              <NewsletterMini tone="light" source="contact" />
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
