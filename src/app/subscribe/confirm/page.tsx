import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Section } from "@/components/ui/Section";
import { T } from "@/i18n/T";
import { verifyConfirm } from "@/lib/newsletter/unsubscribe";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Confirm your subscription", robots: { index: false } };

/** Double opt-in landing page: the link in the confirmation email. */
export default async function ConfirmPage({ searchParams }: PageProps<"/subscribe/confirm">) {
  const sp = await searchParams;
  const email = String(sp.email ?? "").trim().toLowerCase();
  const token = String(sp.token ?? "");
  let ok = false;
  if (email && token && verifyConfirm(email, token)) {
    const db = createServiceClient();
    if (db) {
      const { data } = await db.from("subscribers").update({ confirmed_at: new Date().toISOString(), unsubscribed_at: null }).eq("email", email).select("id");
      ok = !!data?.length;
    }
  }
  return (
    <Section labelledBy="confirm-title">
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-surface p-8 text-center" data-confirm={ok ? "ok" : "fail"}>
        {ok ? <CheckCircle2 size={44} className="mx-auto text-accent" aria-hidden /> : <XCircle size={44} className="mx-auto text-primary" aria-hidden />}
        <h1 id="confirm-title" className="mt-3 text-3xl font-bold text-primary">
          {ok ? <T k="subscribe.confirmedTitle" fallback="You're subscribed!" /> : <T k="subscribe.failedTitle" fallback="That link didn't work" />}
        </h1>
        <p className="mt-3">
          {ok ? (
            <T k="subscribe.confirmedBody" fallback="Thanks for confirming. New blog posts and our daily updates will reach your inbox." />
          ) : (
            <T k="subscribe.failedBody" fallback="The link may be incomplete or expired. Try subscribing again from the footer." />
          )}
        </p>
        <Link href="/blogs" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover">
          <T k="subscribe.readBlogs" fallback="Read our latest stories" />
        </Link>
      </div>
    </Section>
  );
}
