import Link from "next/link";
import { navGroups } from "@/data/nav";
import { site } from "@/data/site";
import { Logo } from "./Logo";
import { SocialLinks } from "./SocialLinks";
import { SpotifyIcon } from "@/components/ui/BrandIcons";
import { T } from "@/i18n/T";
import { ContactDetails } from "@/components/contact/ContactDetails";
import { NewsletterMini } from "@/components/contact/NewsletterMini";

export function Footer() {
  return (
    <footer className="bg-dark text-cream/75">
      <div className="container-site grid grid-cols-[minmax(0,1fr)] gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.5fr_repeat(5,1fr)] lg:gap-8">
        <div className="md:col-span-2 lg:col-span-1">
          <Logo tone="dark" size={44} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
            <T k="footer.description" fallback={site.description} />
          </p>
        </div>
        <FooterCol title="Home" titleKey="nav.home" links={[{ label: "Home", key: "nav.home", href: "/" }, { label: "How to Reach", key: "footer.reach", href: "/#reach" }, { label: "Blogs", key: "nav.blogs", href: "/blogs" }, { label: "Travel Experiences", key: "nav.travelExperiences", href: "/blogs/travel-experiences" }, { label: "Meet the Team", key: "footer.team", href: "/team" }, { label: "Contact & Feedback", key: "nav.contactFull", href: "/contact" }, { label: "City Playlist", key: "nav.playlist", href: "/playlist", spotify: true }, { label: "Newsletter", key: "footer.newsletter", href: "/#newsletter" }]} />
        {navGroups.map((g) => (
          <FooterCol key={g.id} title={g.label} titleKey={g.key} links={g.items} />
        ))}
      </div>
      {/* Contact & Feedback block (every page) */}
      <div className="border-t border-cream/10" id="contact-footer">
        <div className="container-site grid grid-cols-[minmax(0,1fr)] gap-8 py-10 md:grid-cols-3">
          <div>
            <h2 className="font-sans text-[11.5px] font-bold uppercase tracking-[0.2em] text-accent">
              <T k="nav.contactFull" fallback="Contact & Feedback" />
            </h2>
            <ContactDetails tone="dark" className="mt-4" />
          </div>
          <div>
            <h2 className="font-sans text-[11.5px] font-bold uppercase tracking-[0.2em] text-accent">
              <T k="footer.feedbackTitle" fallback="Tell us what you think" />
            </h2>
            <p className="mt-4 text-sm text-cream/75">
              <T k="footer.feedbackBody" fallback="Feedback, a query or a suggestion? We read every message." />
            </p>
            <Link href="/contact" className="mt-4 inline-flex min-h-11 items-center rounded-full border border-accent px-5 text-sm font-semibold text-accent hover:bg-accent hover:text-dark" data-footer-contact>
              <T k="footer.feedbackButton" fallback="Send feedback" />
            </Link>
            <SocialLinks variant="footer" className="mt-5" />
          </div>
          <div>
            <NewsletterMini tone="dark" source="footer" />
          </div>
        </div>
      </div>
      <div className="border-t border-cream/10">
        <div className="container-site flex flex-col gap-2 py-5 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {site.year} {site.name} · <T k="footer.academic" fallback="Created for an academic digital marketing project" />
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/press" className="hover:text-accent">
              <T k="footer.press" fallback="Press & link to us" />
            </Link>
            <Link href="/faq" className="hover:text-accent">
              <T k="footer.faqs" fallback="FAQs" />
            </Link>
            <Link href="/credits" className="hover:text-accent">
              <T k="footer.credits" fallback="Photo credits" />
            </Link>
            <Link href="/privacy" className="hover:text-accent">
              <T k="footer.privacy" fallback="Privacy" />
            </Link>
            <Link href="/admin/login" rel="nofollow" className="text-cream/65 hover:text-accent">
              <T k="footer.login" fallback="Team login" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, titleKey, links }: { title: string; titleKey: string; links: { label: string; key: string; href: string; spotify?: boolean }[] }) {
  return (
    <div>
      <h2 className="font-sans text-[11.5px] font-bold uppercase tracking-[0.2em] text-accent">
        <T k={titleKey} fallback={title} />
      </h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-flex items-center gap-1.5 text-sm text-cream/75 transition-colors hover:text-accent">
              {l.spotify && <SpotifyIcon size={15} className="text-[#1DB954]" />}
              <T k={l.key} fallback={l.label} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
