import { Mail } from "lucide-react";
import { contact } from "@/data/site";
import { cn } from "@/lib/utils";

/** Email (footer and Contact page). No phone number or WhatsApp is published. */
export function ContactDetails({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  const row = cn("flex items-center gap-2.5 text-sm transition-colors", dark ? "text-cream/85 hover:text-accent" : "text-ink hover:text-primary");
  return (
    <ul className={cn("space-y-2.5", className)} data-contact-details>
      <li>
        <a href={contact.emailHref} className={row} data-contact="email">
          <Mail size={17} className={dark ? "text-accent" : "text-primary"} aria-hidden />
          <span dir="ltr">{contact.email}</span>
        </a>
      </li>
    </ul>
  );
}
