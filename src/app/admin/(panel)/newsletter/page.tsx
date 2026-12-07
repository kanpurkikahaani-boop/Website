import { createSessionClient } from "@/lib/supabase/server";
import { emailConfigured } from "@/lib/email/brevo";
import { testRecipients } from "@/lib/newsletter/campaigns";
import { AddUpdateForm, DeleteUpdateButton, TestSendButtons } from "./NewsletterTools";

export const metadata = { title: "Newsletter & Updates" };

export default async function NewsletterPage() {
  const db = (await createSessionClient())!;
  const [{ data: updates }, { data: sends }, { count: confirmed }, { count: pending }, { data: messages }] = await Promise.all([
    db.from("updates").select("id, title, category, city, published_at").order("published_at", { ascending: false }).limit(30),
    db.from("newsletter_sends").select("kind, ref, subject, recipients, failed, created_at").order("created_at", { ascending: false }).limit(15),
    db.from("subscribers").select("id", { count: "exact", head: true }).not("confirmed_at", "is", null).is("unsubscribed_at", null),
    db.from("subscribers").select("id", { count: "exact", head: true }).is("confirmed_at", null).is("unsubscribed_at", null),
    db.from("contact_messages").select("name, email, kind, message, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  const card = "rounded-2xl border border-border bg-surface p-5";
  return (
    <>
      <p className="eyebrow">Admin</p>
      <h1 className="mt-1 text-[32px] font-bold text-primary">Newsletter & Daily Updates</h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className={card}>
          <p className="text-sm text-muted">Email sending (Brevo)</p>
          <p className={`text-lg font-bold ${emailConfigured() ? "text-[#1f6b3a]" : "text-primary"}`} data-email-status>{emailConfigured() ? "Connected" : "Not set up — add BREVO_API_KEY"}</p>
        </div>
        <div className={card}>
          <p className="text-sm text-muted">Confirmed subscribers</p>
          <p className="text-lg font-bold text-ink">{confirmed ?? 0}</p>
        </div>
        <div className={card}>
          <p className="text-sm text-muted">Waiting to confirm</p>
          <p className="text-lg font-bold text-ink">{pending ?? 0}</p>
        </div>
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-xl font-bold text-primary">Test emails</h2>
        <p className="mb-3 mt-1 text-sm">Sent only to {testRecipients().join(", ") || "— set NEWSLETTER_TEST_EMAILS"}. Real sends are automatic: a blog emails everyone when it goes live; the digest goes at 8:00 AM IST when there are new updates.</p>
        <TestSendButtons />
      </section>

      <section className={`mt-6 ${card}`}>
        <h2 className="mb-3 text-xl font-bold text-primary">Add a Daily Update</h2>
        <AddUpdateForm />
      </section>

      <section className={`mt-6 ${card}`}>
        <h2 className="mb-3 text-xl font-bold text-primary">Recent updates</h2>
        <ul className="divide-y divide-border">
          {(updates ?? []).map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" data-admin-update>
              <span>
                <strong className="text-ink">{u.title}</strong> · {u.category}
                {u.city ? ` · ${u.city}` : ""} · {new Date(u.published_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
              </span>
              <DeleteUpdateButton id={u.id} />
            </li>
          ))}
          {!updates?.length && <li className="py-2 text-sm text-muted">No updates yet.</li>}
        </ul>
      </section>

      <section className={`mt-6 ${card}`}>
        <h2 className="mb-3 text-xl font-bold text-primary">Sent newsletters</h2>
        <ul className="divide-y divide-border text-sm">
          {(sends ?? []).map((s) => (
            <li key={`${s.kind}-${s.ref}`} className="py-2">
              <strong className="text-ink">{s.kind === "blog" ? "Blog" : "Digest"}</strong> · {s.subject} · {s.recipients} sent{s.failed ? `, ${s.failed} failed` : ""} · {new Date(s.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
            </li>
          ))}
          {!sends?.length && <li className="py-2 text-muted">Nothing sent yet.</li>}
        </ul>
      </section>

      <section className={`mt-6 ${card}`}>
        <h2 className="mb-3 text-xl font-bold text-primary">Latest contact messages</h2>
        <ul className="divide-y divide-border text-sm">
          {(messages ?? []).map((m) => (
            <li key={m.created_at + m.email} className="py-2.5">
              <strong className="text-ink">{m.name}</strong> &lt;{m.email}&gt; · {m.kind} · {new Date(m.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
              <p className="mt-1 whitespace-pre-wrap">{m.message}</p>
            </li>
          ))}
          {!messages?.length && <li className="py-2 text-muted">No messages yet.</li>}
        </ul>
      </section>
    </>
  );
}
