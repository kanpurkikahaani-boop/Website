"use client";

import { useState, useTransition } from "react";
import { addUpdate, deleteUpdate, sendTest, type NewsletterResult } from "./actions";

export function AddUpdateForm() {
  const [res, setRes] = useState<NewsletterResult | null>(null);
  const [pending, start] = useTransition();
  const field = "w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none";
  return (
    <form
      action={(fd) =>
        start(async () => {
          const r = await addUpdate(fd);
          setRes(r);
          if (r.ok) (document.getElementById("update-form") as HTMLFormElement)?.reset();
        })
      }
      id="update-form"
      className="grid gap-3 sm:grid-cols-2"
      data-update-form
    >
      <label className="sm:col-span-2 text-sm font-semibold text-ink">
        Title
        <input name="title" required maxLength={140} className={field} />
      </label>
      <label className="sm:col-span-2 text-sm font-semibold text-ink">
        Summary (1–3 sentences)
        <textarea name="summary" required maxLength={600} rows={3} className={field} />
      </label>
      <label className="text-sm font-semibold text-ink">
        Category
        <select name="category" className={field} defaultValue="news">
          <option value="news">News</option>
          <option value="event">Event</option>
          <option value="festival">Festival</option>
          <option value="travel-alert">Travel alert</option>
        </select>
      </label>
      <label className="text-sm font-semibold text-ink">
        City
        <select name="city" className={field} defaultValue="">
          <option value="">All cities</option>
          {["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"].map((c) => (
            <option key={c} value={c}>
              {c[0].toUpperCase() + c.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-semibold text-ink">
        Link (optional) — a page on our site like <code>/events?city=lucknow</code>, or https://…
        <input name="link" className={field} placeholder="/events?city=lucknow" />
      </label>
      <label className="text-sm font-semibold text-ink">
        Publish at (empty = now)
        <input name="publishedAt" type="datetime-local" className={field} />
      </label>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button disabled={pending} className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60" data-update-submit>
          {pending ? "Saving…" : "Add update"}
        </button>
        {res && <p role="status" className={res.ok ? "text-sm text-[#1f6b3a]" : "text-sm text-primary"}>{res.ok ? res.message : res.error}</p>}
      </div>
    </form>
  );
}

export function DeleteUpdateButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => confirm("Delete this update?") && start(async () => void (await deleteUpdate(id)))} className="text-sm font-semibold text-primary hover:underline">
      Delete
    </button>
  );
}

export function TestSendButtons() {
  const [res, setRes] = useState<NewsletterResult | null>(null);
  const [pending, start] = useTransition();
  const btn = "rounded-full border border-primary/40 bg-white px-5 py-2.5 text-sm font-semibold text-primary hover:border-primary disabled:opacity-60";
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => start(async () => setRes(await sendTest("blog")))} className={btn} data-test-blog>
          Send test: latest blog email
        </button>
        <button type="button" disabled={pending} onClick={() => start(async () => setRes(await sendTest("digest")))} className={btn} data-test-digest>
          Send test: today&apos;s digest
        </button>
      </div>
      {res && (
        <p role="status" className={`mt-2 text-sm ${res.ok ? "text-[#1f6b3a]" : "text-primary"}`} data-test-result>
          {res.ok ? res.message : res.error}
        </p>
      )}
    </div>
  );
}
