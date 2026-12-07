"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { useSubscribe } from "@/lib/newsletter/use-subscribe";
import { cn } from "@/lib/utils";

/** Email-only newsletter box (footer and Contact page) — same list as every other signup. */
export function NewsletterMini({ tone = "dark", source = "footer" as const }: { tone?: "dark" | "light"; source?: "footer" | "contact" }) {
  const { t } = useI18n();
  const id = useId();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const { state, subscribe } = useSubscribe(source);
  const dark = tone === "dark";
  const done = state === "subscribed" || state === "exists";
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await subscribe({ email, website })) setEmail("");
      }}
      noValidate
      data-newsletter-mini={source}
    >
      <label htmlFor={id} className={cn("mb-2 block text-sm font-semibold", dark ? "text-cream" : "text-ink")}>
        {t("subscribe.boxTitle")}
      </label>
      <div className="flex gap-2">
        <input id={id} type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={cn("h-11 min-w-0 flex-1 rounded-full border px-4 text-[15px] focus:outline-none focus:ring-2 focus:ring-accent", dark ? "border-cream/25 bg-white/5 text-cream placeholder:text-cream/50" : "border-border bg-white text-ink")} />
        <button type="submit" disabled={state === "loading"} className="h-11 shrink-0 rounded-full bg-accent px-5 text-sm font-semibold text-dark hover:bg-[#d9a24a] disabled:opacity-60">
          {state === "loading" ? "…" : t("subscribe.button")}
        </button>
      </div>
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <p role="status" className={cn("mt-2 min-h-5 text-[13px]", dark ? "text-cream/75" : "text-muted", state === "error" && (dark ? "text-[#ffd9d2]" : "text-primary"))} data-newsletter-status>
        {state === "subscribed" ? t("subscribe.checkInbox") : state === "exists" ? t("subscribe.already") : state === "error" ? t("subscribe.error") : done ? "" : t("subscribe.small")}
      </p>
    </form>
  );
}
