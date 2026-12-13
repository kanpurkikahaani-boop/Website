"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Languages, Star, ThumbsUp, X } from "lucide-react";
import { useI18n } from "@/i18n/LanguageProvider";
import { BODY_MAX, BODY_MIN, EMPTY_STATS, REVIEW_SORTS, reviewInputSchema, fieldErrors, type PublicReview, type ReviewSort, type ReviewStats, type ReviewSubmitResult, type ReviewType } from "@/lib/reviews/shared";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { Stars } from "./Stars";

const VOTED_KEY = "kkk-review-votes";
const readVoted = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(VOTED_KEY) ?? "[]");
  } catch {
    return [];
  }
};

interface Props {
  type: ReviewType;
  id: string;
  name: string;
  sample?: boolean;
  onClose: () => void;
}

/** Reviews for one place / food spot / stay: summary, 5→1 breakdown, sorted list (5 at a time), 👍, translate, and the form. */
export default function ReviewsDialog({ type, id, name, sample, onClose }: Props) {
  const { t, locale } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [stats, setStats] = useState<ReviewStats>(EMPTY_STATS);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [more, setMore] = useState(false);
  const [sort, setSort] = useState<ReviewSort>("newest");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const load = useCallback(
    async (offset: number, s: ReviewSort) => {
      setLoading(true);
      setFailed(false);
      try {
        const r = await fetch(`/api/reviews?${new URLSearchParams({ type, id, sort: s, offset: String(offset) })}`);
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { stats: ReviewStats; reviews: PublicReview[]; more: boolean };
        setStats(d.stats);
        setReviews((prev) => (offset ? [...prev, ...d.reviews] : d.reviews));
        setMore(d.more);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [type, id],
  );
  useEffect(() => {
    // fetch on open and whenever the sort changes (state is set once the response arrives)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(0, sort);
  }, [load, sort]);

  const avg = stats.count ? stats.average.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : "–";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto max-h-[min(92dvh,900px)] w-[min(calc(100vw-1rem),680px)] overflow-hidden rounded-3xl border border-border bg-bg p-0 text-ink shadow-2xl backdrop:bg-dark/60"
      data-reviews-dialog={`${type}:${id}`}
    >
      <div className="flex max-h-[min(92dvh,900px)] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow text-[11px]">{t("reviews.title")}</p>
            <h2 id={titleId} className="text-xl font-semibold leading-snug">{name}</h2>
          </div>
          <button type="button" onClick={() => ref.current?.close()} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-primary-soft" aria-label={t("common.close")}>
            <X size={20} aria-hidden />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          {sample && <p className="mb-4 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink" data-reviews-sample>{t("reviews.sampleClosed")}</p>}

          {/* Summary + 5→1 breakdown */}
          <div className="grid gap-5 sm:grid-cols-[150px_1fr]" data-review-breakdown>
            <div className="text-center sm:text-start">
              {stats.count > 0 && <p className="font-display text-5xl font-bold text-primary">{avg}</p>}
              <Stars value={stats.average} size={18} className="mt-1" />
              <p className="mt-1 text-sm text-muted">{t("reviews.count", { n: stats.count })}</p>
              <span className="sr-only">{t("reviews.outOf5", { avg })}</span>
            </div>
            <ul className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((n, i) => {
                const c = stats.breakdown[i];
                const pct = stats.count ? Math.round((c / stats.count) * 100) : 0;
                return (
                  <li key={n} className="flex items-center gap-2 text-[13px]" data-breakdown-row={n}>
                    <span className="inline-flex w-9 shrink-0 items-center gap-0.5 font-semibold">
                      {n} <Star size={12} className="text-accent" fill="currentColor" aria-hidden />
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-8 shrink-0 text-end text-muted">{c}</span>
                    <span className="sr-only">{t("reviews.breakdownRow", { stars: n, n: c })}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {!sample && !writing && (
            <button type="button" onClick={() => setWriting(true)} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover" data-review-write>
              {t("reviews.write")}
            </button>
          )}
          {!sample && writing && <ReviewForm type={type} id={id} name={name} onCancel={() => setWriting(false)} />}

          {/* List */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <h3 className="text-lg font-semibold">{t("reviews.listTitle")}</h3>
            {stats.count > 1 && (
              <label className="flex items-center gap-2 text-sm">
                {t("reviews.sortBy")}
                <select value={sort} onChange={(e) => setSort(e.target.value as ReviewSort)} className="h-10 rounded-full border border-border bg-surface px-3 text-sm" data-review-sort>
                  {REVIEW_SORTS.map((s) => (
                    <option key={s} value={s}>
                      {t(`reviews.sort.${s}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {failed && <p role="alert" className="mt-4 text-sm text-primary">{t("reviews.loadFailed")}</p>}
          {!loading && !failed && reviews.length === 0 && <p className="mt-4 text-sm text-muted" data-reviews-empty>{sample ? t("reviews.noneSample") : t("reviews.none")}</p>}
          <ul className="mt-2 divide-y divide-border">
            {reviews.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
          </ul>
          {more && (
            <button type="button" disabled={loading} onClick={() => load(reviews.length, sort)} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-primary/40 px-5 text-sm font-semibold text-primary hover:bg-primary-soft disabled:opacity-60" data-review-more>
              {t("reviews.loadMore")}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

function ReviewItem({ review: r }: { review: PublicReview }) {
  const { t, lang, locale } = useI18n();
  const [helpful, setHelpful] = useState(r.helpful);
  const [voted, setVoted] = useState(() => (typeof window === "undefined" ? false : readVoted().includes(r.id)));
  const [tr, setTr] = useState<{ title: string | null; body: string } | null>(null);
  const [showTr, setShowTr] = useState(false);
  const [trState, setTrState] = useState<"idle" | "loading" | "failed">("idle");
  const month = r.visited_month ? new Date(`${r.visited_month}-01T00:00:00`).toLocaleDateString(locale, { month: "long", year: "numeric" }) : null;
  const posted = new Date(r.created_at).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  async function vote() {
    if (voted) return;
    setVoted(true);
    setHelpful((h) => h + 1);
    try {
      localStorage.setItem(VOTED_KEY, JSON.stringify([...readVoted(), r.id].slice(-500)));
    } catch {}
    const res = await fetch("/api/reviews/helpful", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id }) }).catch(() => null);
    const d = res?.ok ? ((await res.json()) as { helpful: number | null }) : null;
    if (d?.helpful != null) setHelpful(d.helpful);
  }
  async function translate() {
    if (tr) return setShowTr((s) => !s);
    setTrState("loading");
    const res = await fetch("/api/reviews/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id, target: lang }) }).catch(() => null);
    if (!res?.ok) return setTrState("failed");
    setTr(await res.json());
    setShowTr(true);
    setTrState("idle");
  }
  const title = showTr && tr ? tr.title : r.title;
  const body = showTr && tr ? tr.body : r.body;
  return (
    <li className="py-4" data-review={r.id}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Stars value={r.rating} size={14} />
        <span className="sr-only">{t("reviews.ratedN", { n: r.rating })}</span>
        <span className="font-semibold" data-no-translate>{r.name}</span>
        <span className="text-[12.5px] text-muted">· {posted}</span>
      </div>
      {/* Shown exactly as written, in the reviewer's language (dir="auto" for Urdu/English mixes) */}
      <div lang={showTr ? lang : r.lang} dir="auto" data-no-translate>
        {title && <p className="mt-1.5 font-semibold">{title}</p>}
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed" data-review-body>{body}</p>
      </div>
      {month && <p className="mt-1.5 text-[12.5px] text-muted">{t("reviews.visited", { month })}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
        <button type="button" onClick={vote} aria-pressed={voted} disabled={voted} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 font-semibold", voted ? "border-primary/30 bg-primary-soft text-primary" : "border-border hover:border-primary")} data-review-helpful>
          <ThumbsUp size={14} aria-hidden /> {t("reviews.helpful")} · {helpful}
        </button>
        {r.lang !== lang && (
          <button type="button" onClick={translate} disabled={trState === "loading"} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 font-semibold text-primary hover:underline" data-review-translate>
            <Languages size={14} aria-hidden /> {showTr ? t("reviews.showOriginal") : t("reviews.translate")}
          </button>
        )}
        {showTr && <span className="text-[12px] text-muted">{t("reviews.machineTranslated")}</span>}
        {trState === "failed" && <span role="alert" className="text-[12px] text-primary">{t("reviews.translateFailed")}</span>}
      </div>
    </li>
  );
}

function ReviewForm({ type, id, name, onCancel }: { type: ReviewType; id: string; name: string; onCancel: () => void }) {
  const { t, lang } = useI18n();
  const uid = useId();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "duplicate">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const now = new Date();
  const maxMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const input = {
      type,
      id,
      name: String(f.get("name") ?? ""),
      email: String(f.get("email") ?? ""),
      rating,
      title: String(f.get("title") ?? ""),
      body,
      visited: String(f.get("visited") ?? ""),
      lang,
      newsletter: f.get("newsletter") === "on",
      website: String(f.get("website") ?? ""),
    };
    const check = reviewInputSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrors(check.error.issues));
      setMessage(t("reviews.errors.check"));
      return;
    }
    setErrors({});
    setMessage(null);
    setState("sending");
    const res = await fetch("/api/reviews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }).catch(() => null);
    const d = (await res?.json().catch(() => null)) as ReviewSubmitResult | null;
    if (d?.status === "pending") {
      track("review_submit", { item_type: type, item_id: id, rating });
      return setState("done");
    }
    if (d?.status === "duplicate") return setState("duplicate");
    setState("idle");
    if (d?.status === "error" && d.fields) setErrors(d.fields);
    setMessage(t(`reviews.errors.${d?.status === "error" && ["tooMany", "notOpen", "sample"].includes(d.message) ? d.message : d?.status === "error" && d.fields ? "check" : "failed"}`));
  }

  if (state === "done" || state === "duplicate") {
    return (
      <div role="status" className="mt-5 flex gap-3 rounded-2xl bg-surface p-4 ring-1 ring-border" data-review-thanks>
        <CheckCircle2 size={22} className="shrink-0 text-[#1f7a4d]" aria-hidden />
        <div>
          <p className="font-semibold">{state === "done" ? t("reviews.thanksTitle") : t("reviews.duplicateTitle")}</p>
          <p className="mt-1 text-sm">{state === "done" ? t("reviews.thanksBody", { name }) : t("reviews.duplicateBody")}</p>
        </div>
      </div>
    );
  }

  const err = (k: string) => errors[k] && <p id={`${uid}-${k}-err`} className="mt-1 text-[12.5px] font-medium text-primary">{t(`reviews.errors.${errors[k]}`, { min: BODY_MIN, max: BODY_MAX })}</p>;
  const input = "mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none";
  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-4 rounded-2xl bg-surface p-4 ring-1 ring-border sm:p-5" data-review-form>
      <h3 className="text-lg font-semibold">{t("reviews.formTitle", { name })}</h3>
      <fieldset>
        <legend className="text-sm font-semibold">{t("reviews.rating")} <span className="text-primary">*</span></legend>
        <div className="mt-1 flex gap-1" role="radiogroup" aria-describedby={errors.rating ? `${uid}-rating-err` : undefined}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="peer sr-only" />
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-coral" data-rating-star={n}>
                <Star size={26} fill={n <= rating ? "currentColor" : "none"} aria-hidden />
              </span>
              <span className="sr-only">{t("reviews.ratedN", { n })}</span>
            </label>
          ))}
        </div>
        {err("rating")}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${uid}-name`} className="text-sm font-semibold">{t("reviews.name")} <span className="text-primary">*</span></label>
          <input id={`${uid}-name`} name="name" autoComplete="name" required maxLength={60} className={input} aria-invalid={!!errors.name} aria-describedby={errors.name ? `${uid}-name-err` : undefined} />
          {err("name")}
        </div>
        <div>
          <label htmlFor={`${uid}-email`} className="text-sm font-semibold">{t("reviews.email")} <span className="text-primary">*</span></label>
          <input id={`${uid}-email`} name="email" type="email" autoComplete="email" required maxLength={254} className={input} aria-invalid={!!errors.email} aria-describedby={`${uid}-email-note${errors.email ? ` ${uid}-email-err` : ""}`} />
          <p id={`${uid}-email-note`} className="mt-1 text-[12px] text-muted">{t("reviews.emailNote")}</p>
          {err("email")}
        </div>
      </div>
      <div>
        <label htmlFor={`${uid}-title`} className="text-sm font-semibold">{t("reviews.titleField")} <span className="font-normal text-muted">({t("reviews.optional")})</span></label>
        <input id={`${uid}-title`} name="title" maxLength={100} className={input} aria-invalid={!!errors.title} />
        {err("title")}
      </div>
      <div>
        <label htmlFor={`${uid}-body`} className="text-sm font-semibold">{t("reviews.body")} <span className="text-primary">*</span></label>
        <textarea id={`${uid}-body`} name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={BODY_MAX} dir="auto" className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none" aria-invalid={!!errors.body} aria-describedby={`${uid}-body-count${errors.body ? ` ${uid}-body-err` : ""}`} />
        <p id={`${uid}-body-count`} className={cn("mt-1 text-[12px]", body.trim().length && body.trim().length < BODY_MIN ? "text-primary" : "text-muted")} data-body-count>
          {t("reviews.bodyCount", { n: body.trim().length, min: BODY_MIN, max: BODY_MAX })}
        </p>
        {err("body")}
      </div>
      <div>
        <label htmlFor={`${uid}-visited`} className="text-sm font-semibold">{t("reviews.visitedField")} <span className="font-normal text-muted">({t("reviews.optional")})</span></label>
        <input id={`${uid}-visited`} name="visited" type="month" max={maxMonth} className={cn(input, "sm:max-w-[240px]")} aria-invalid={!!errors.visited} />
        {err("visited")}
      </div>
      {/* Honeypot: hidden from people and screen readers */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="newsletter" className="mt-0.5 h-5 w-5 accent-[var(--color-primary)]" data-review-newsletter />
        <span>{t("reviews.newsletter")}</span>
      </label>
      <p className="text-[12.5px] text-muted">{t("reviews.moderationNote")}</p>
      {message && <p role="alert" className="text-sm font-medium text-primary">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={state === "sending"} className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60" data-review-submit>
          {state === "sending" ? t("reviews.sending") : t("reviews.submit")}
        </button>
        <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-ink hover:bg-primary-soft">
          {t("reviews.cancel")}
        </button>
      </div>
    </form>
  );
}
