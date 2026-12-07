"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteReview, moderateReview } from "@/app/admin/(panel)/reviews/actions";

export function ReviewRowActions({ id, name, status }: { id: string; name: string; status: "pending" | "approved" | "rejected" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Failed");
      else router.refresh();
    });
  const btn = "rounded-full border border-border px-3 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-review-actions={id}>
      {status !== "approved" && (
        <button type="button" disabled={pending} className="rounded-full bg-[#1f7a4d] px-3 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50" onClick={() => run(() => moderateReview(id, "approved"))} data-approve>
          Approve
        </button>
      )}
      {status !== "rejected" && (
        <button type="button" disabled={pending} className={btn} onClick={() => run(() => moderateReview(id, "rejected"))} data-reject>
          Reject
        </button>
      )}
      <button type="button" disabled={pending} className={`${btn} hover:bg-primary hover:text-white`} onClick={() => dialog.current?.showModal()} data-delete>
        Delete
      </button>
      {error && <span role="alert" className="w-full text-xs text-primary">{error}</span>}
      <dialog ref={dialog} aria-labelledby={`del-rv-${id}`} className="m-auto max-w-sm rounded-2xl border border-border bg-surface p-6 text-left backdrop:bg-dark/50">
        <h2 id={`del-rv-${id}`} className="text-xl font-bold text-primary">Delete this review?</h2>
        <p className="mt-2 text-sm">The review by {name} will be removed permanently. This can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btn} onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            type="button"
            className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
            onClick={() => {
              dialog.current?.close();
              run(() => deleteReview(id));
            }}
            data-confirm-delete
          >
            Delete permanently
          </button>
        </div>
      </dialog>
    </div>
  );
}
