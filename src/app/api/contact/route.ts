import { NextResponse } from "next/server";
import { contactSchema, type ContactResult } from "@/lib/newsletter/schema";
import { addSubscriber } from "@/lib/newsletter/subscribers";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/admin";
import { contactInbox, sendMail } from "@/lib/email/brevo";
import { esc, layout, p } from "@/lib/email/templates";

const json = (body: ContactResult, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const KIND_LABEL = { feedback: "Feedback", query: "Query", appreciation: "Appreciation", suggestion: "Suggestion" } as const;

/**
 * POST /api/contact — Contact & Feedback form.
 * Saves the message (Supabase contact_messages), emails it to the team inbox (Brevo), and adds the
 * sender to the newsletter list with a double opt-in email. Honeypot + rate limit against spam.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ status: "error", message: "Invalid request." }, 400);
  }
  // Honeypot first: bots get a quiet "sent" and don't use up real visitors' rate limit.
  if (typeof body === "object" && body && "website" in body && (body as { website?: unknown }).website) return json({ status: "sent" });

  const limit = rateLimit(`contact:${clientIp(req.headers)}`, 5, 10 * 60 * 1000);
  if (!limit.ok) return json({ status: "error", message: "Too many messages — please try again in a few minutes." }, 429);

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return json({ status: "error", message: "Please check the highlighted fields.", fields }, 400);
  }
  const m = parsed.data;
  const db = createServiceClient();
  if (!db) return json({ status: "error", message: "The form isn't open yet — please email or WhatsApp us instead." }, 503);

  const { data: row, error } = await db
    .from("contact_messages")
    .insert({ name: m.name, email: m.email, phone: m.phone || null, kind: m.kind, message: m.message, page: m.page ?? null })
    .select("id")
    .single();
  // Before migration 0012 runs the table doesn't exist: the message can still go out by email.
  const noTable = error && (error.code === "42P01" || error.code === "PGRST205");
  if (error && !noTable) return json({ status: "error", message: "Something went wrong. Please try again." }, 500);

  const sent = await sendMail({
    to: [{ email: contactInbox(), name: "Kanpur Ki Kahaani" }],
    replyTo: { email: m.email, name: m.name },
    subject: `[${KIND_LABEL[m.kind]}] ${m.name} via the website`,
    html: layout({
      campaign: "contact",
      preheader: m.message.slice(0, 90),
      heading: `New ${KIND_LABEL[m.kind].toLowerCase()} from ${m.name}`,
      body:
        p(`<strong>Name:</strong> ${esc(m.name)}<br><strong>Email:</strong> <a href="mailto:${esc(m.email)}">${esc(m.email)}</a><br><strong>Mobile:</strong> ${m.phone ? esc(m.phone) : "—"}<br><strong>Type:</strong> ${KIND_LABEL[m.kind]}${m.page ? `<br><strong>Sent from:</strong> ${esc(m.page)}` : ""}`) +
        `<div style="margin:0 0 14px;padding:14px 16px;background:#fcf8f4;border-radius:12px;white-space:pre-wrap">${esc(m.message)}</div>` +
        p("Reply to this email to answer them directly. It's also saved in Supabase → contact_messages."),
    }),
    text: `${KIND_LABEL[m.kind]} from ${m.name} <${m.email}> ${m.phone ?? ""}\n\n${m.message}`,
    tags: ["contact"],
  });
  if (noTable && !sent.ok) return json({ status: "error", message: "The form isn't open yet — please email or WhatsApp us instead." }, 503);
  if (sent.ok && row) await db.from("contact_messages").update({ emailed_at: new Date().toISOString() }).eq("id", row.id);

  // Everyone who writes to us joins the newsletter list (double opt-in; no duplicates).
  try {
    await addSubscriber(db, m.email, "contact");
  } catch {
    // The message is saved; a subscriber hiccup shouldn't fail the form.
  }
  return json({ status: "sent" });
}
