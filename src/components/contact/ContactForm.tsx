"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useId, useState } from "react";
import { useI18n } from "@/i18n/LanguageProvider";
import { track } from "@/lib/analytics";
import { CONTACT_KINDS, INDIAN_MOBILE, type ContactResult } from "@/lib/newsletter/schema";
import { cn } from "@/lib/utils";

type Field = "name" | "email" | "phone" | "kind" | "message";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Contact & Feedback form: validates in the browser, then posts to /api/contact. */
export function ContactForm() {
  const { t } = useI18n();
  const id = useId();
  const [values, setValues] = useState({ name: "", email: "", phone: "", kind: "feedback", message: "", website: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState<string | null>(null);

  const validate = () => {
    const e: Partial<Record<Field, string>> = {};
    if (values.name.trim().length < 2) e.name = t("contact.errors.name");
    if (!EMAIL.test(values.email.trim())) e.email = t("contact.errors.email");
    if (values.phone.trim() && !INDIAN_MOBILE.test(values.phone.replace(/[\s-]/g, ""))) e.phone = t("contact.errors.phone");
    if (values.message.trim().length < 5) e.message = t("contact.errors.message");
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setState("sending");
    setServerError(null);
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, page: location.pathname }) });
      const data = (await res.json()) as ContactResult;
      if (data.status === "sent") {
        setState("sent");
        setValues({ name: "", email: "", phone: "", kind: "feedback", message: "", website: "" });
        track("contact_form_submit", { kind: values.kind });
        return;
      }
      setState("error");
      setServerError(data.message);
      if (data.fields) setErrors(Object.fromEntries(Object.entries(data.fields).map(([k]) => [k, t(`contact.errors.${k}`, undefined, data.fields![k])])));
    } catch {
      setState("error");
      setServerError(t("contact.errors.network"));
    }
  };

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (state === "sent") setState("idle");
  };
  const input = "w-full rounded-xl border bg-white px-4 text-[15px] text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-coral";
  const err = (f: Field) =>
    errors[f] ? (
      <p id={`${id}-${f}-err`} className="mt-1 text-[13px] font-medium text-primary" data-error={f}>
        {errors[f]}
      </p>
    ) : null;
  const aria = (f: Field) => ({ id: `${id}-${f}`, "aria-invalid": !!errors[f] || undefined, "aria-describedby": errors[f] ? `${id}-${f}-err` : undefined });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4" data-contact-form>
      {state === "sent" && (
        <div role="status" className="flex gap-3 rounded-2xl border border-[#1f7a4d]/30 bg-[#eef7f1] p-4 text-ink" data-contact-success>
          <CheckCircle2 size={24} className="shrink-0 text-[#1f7a4d]" aria-hidden />
          <div>
            <p className="font-semibold">{t("contact.thanksTitle")}</p>
            <p className="text-sm">{t("contact.thanksBody")}</p>
          </div>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="mb-1 block text-sm font-semibold text-ink">
            {t("contact.name")} <span className="text-primary">*</span>
          </label>
          <input {...aria("name")} name="name" autoComplete="name" value={values.name} onChange={set("name")} className={cn(input, "h-12", errors.name ? "border-primary" : "border-border")} required />
          {err("name")}
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="mb-1 block text-sm font-semibold text-ink">
            {t("contact.email")} <span className="text-primary">*</span>
          </label>
          <input {...aria("email")} name="email" type="email" inputMode="email" autoComplete="email" value={values.email} onChange={set("email")} placeholder="you@example.com" className={cn(input, "h-12", errors.email ? "border-primary" : "border-border")} required />
          {err("email")}
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="mb-1 block text-sm font-semibold text-ink">
            {t("contact.phone")} <span className="font-normal text-muted">({t("contact.optional")})</span>
          </label>
          <input {...aria("phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={set("phone")} placeholder="98765 43210" className={cn(input, "h-12", errors.phone ? "border-primary" : "border-border")} />
          {err("phone")}
        </div>
        <div>
          <label htmlFor={`${id}-kind`} className="mb-1 block text-sm font-semibold text-ink">
            {t("contact.type")}
          </label>
          <select {...aria("kind")} name="kind" value={values.kind} onChange={set("kind")} className={cn(input, "h-12 border-border")}>
            {CONTACT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`contact.kinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-message`} className="mb-1 block text-sm font-semibold text-ink">
          {t("contact.message")} <span className="text-primary">*</span>
        </label>
        <textarea {...aria("message")} name="message" rows={5} maxLength={2000} value={values.message} onChange={set("message")} className={cn(input, "py-3", errors.message ? "border-primary" : "border-border")} required />
        {err("message")}
      </div>
      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label>
          Website <input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={set("website")} />
        </label>
      </div>
      {serverError && state === "error" && (
        <p role="alert" className="text-sm font-semibold text-primary">
          {serverError}
        </p>
      )}
      <button type="submit" disabled={state === "sending"} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-7 text-[15px] font-semibold text-white hover:bg-primary-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2" data-contact-submit>
        <Send size={17} aria-hidden /> {state === "sending" ? t("contact.sending") : t("contact.submit")}
      </button>
      <p className="text-[13px] text-muted">{t("contact.autoSubscribe")}</p>
    </form>
  );
}
