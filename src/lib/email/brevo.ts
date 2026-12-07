import "server-only";

/**
 * Sends email through Brevo's transactional API (https://developers.brevo.com).
 * Needs BREVO_API_KEY (Vercel env, never in code). Without it, emails are skipped and logged,
 * so forms keep working before the account is set up.
 */
export interface Mail {
  to: { email: string; name?: string }[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: { email: string; name?: string };
  /** Shown as the List-Unsubscribe header (one-click unsubscribe in Gmail etc.). */
  unsubscribeUrl?: string;
  tags?: string[];
}

export const emailConfigured = () => !!process.env.BREVO_API_KEY;

/** "Name <email>" or just "email" → Brevo's sender object. */
function sender() {
  const raw = process.env.EMAIL_FROM || "Kanpur Ki Kahaani <news@kanpurkikahaani.site>";
  const m = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { name: m[1] || "Kanpur Ki Kahaani", email: m[2] } : { name: "Kanpur Ki Kahaani", email: raw.trim() };
}

export async function sendMail(mail: Mail): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const key = process.env.BREVO_API_KEY;
  if (!key) {
    console.warn(`[email] BREVO_API_KEY not set — skipped "${mail.subject}" to ${mail.to.map((t) => t.email).join(", ")}`);
    return { ok: false, skipped: true };
  }
  const base = process.env.BREVO_API_URL || "https://api.brevo.com";
  try {
    const res = await fetch(`${base}/v3/smtp/email`, {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: sender(),
        to: mail.to,
        subject: mail.subject,
        htmlContent: mail.html,
        ...(mail.text ? { textContent: mail.text } : {}),
        ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
        ...(mail.unsubscribeUrl ? { headers: { "List-Unsubscribe": `<${mail.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
        ...(mail.tags ? { tags: mail.tags } : {}),
      }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: `${res.status} ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

/** Where contact-form messages go. */
export const contactInbox = () => process.env.CONTACT_TO || "kanpurkikahaani@gmail.com";
