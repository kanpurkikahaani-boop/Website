import { Mail, MessageCircle, Phone } from "lucide-react";
import { contact } from "@/data/site";
import { T } from "@/i18n/T";
import { cn } from "@/lib/utils";

/** Phone, WhatsApp and email (footer and Contact page). */
export function ContactDetails({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  const row = cn("flex items-center gap-2.5 text-sm transition-colors", dark ? "text-cream/85 hover:text-accent" : "text-ink hover:text-primary");
  return (
    <ul className={cn("space-y-2.5", className)} data-contact-details>
      <li>
        <a href={contact.phoneHref} className={row} data-contact="phone">
          <Phone size={17} className={dark ? "text-accent" : "text-primary"} aria-hidden />
          <span>
            <T k="contact.callUs" fallback="Call us" />: <span dir="ltr">{contact.phone}</span>
          </span>
        </a>
      </li>
      <li>
        <a href={contact.whatsappHref} target="_blank" rel="noopener noreferrer" className={cn("inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1f8a4c] px-4 text-sm font-semibold text-white hover:bg-[#18703d]")} data-contact="whatsapp">
          <MessageCircle size={17} aria-hidden /> <T k="contact.whatsapp" fallback="Chat on WhatsApp" />
          <span className="sr-only">
            {" "}
            (<T k="common.newTab" fallback="opens in a new tab" />)
          </span>
        </a>
      </li>
      <li>
        <a href={contact.emailHref} className={row} data-contact="email">
          <Mail size={17} className={dark ? "text-accent" : "text-primary"} aria-hidden />
          <span dir="ltr">{contact.email}</span>
        </a>
      </li>
    </ul>
  );
}
