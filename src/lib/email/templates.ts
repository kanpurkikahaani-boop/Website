import "server-only";
import { absoluteUrl, contact, site, socials } from "@/data/site";

/**
 * The one branded email template (logo, site colours, social links, contact footer, unsubscribe).
 * Inline styles and tables only: that's what email apps render reliably.
 */
const C = { primary: "#8e2b1e", accent: "#c8902e", bg: "#fcf8f4", ink: "#2a1e1a", muted: "#6f5f57", dark: "#1c1412", border: "#efe4da" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Absolute link back to the site with UTM tags (utm_source=newsletter&utm_medium=email&utm_campaign=…). */
export function utm(href: string, campaign: string, content?: string) {
  const u = new URL(href.startsWith("http") ? href : absoluteUrl(href));
  if (u.hostname.endsWith("kanpurkikahaani.site") || u.hostname === new URL(site.url).hostname) {
    u.searchParams.set("utm_source", "newsletter");
    u.searchParams.set("utm_medium", "email");
    u.searchParams.set("utm_campaign", campaign);
    if (content) u.searchParams.set("utm_content", content);
  }
  return u.toString();
}

export function button(label: string, href: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0"><tr><td style="border-radius:999px;background:${C.primary}"><a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)}</a></td></tr></table>`;
}

export function layout({ preheader, heading, body, unsubscribeUrl, campaign, note }: { preheader: string; heading: string; body: string; unsubscribeUrl?: string; campaign: string; note?: string }) {
  const home = utm("/", campaign, "logo");
  const social = socials.map((s) => `<a href="${esc(s.url)}" style="color:${C.accent};text-decoration:none;font-weight:bold">${esc(s.label)}</a>`).join(" &nbsp;·&nbsp; ");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid ${C.border};border-radius:18px;overflow:hidden">
<tr><td style="background:${C.dark};padding:18px 24px"><a href="${esc(home)}" style="text-decoration:none"><img src="${absoluteUrl("/brand/logo.png")}" width="44" height="44" alt="" style="vertical-align:middle;border-radius:50%;border:0"> <span style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:bold;color:#ffffff;vertical-align:middle">&nbsp;Kanpur <span style="color:${C.accent}">Ki</span> Kahaani</span></a></td></tr>
<tr><td style="padding:28px 26px 8px;font-family:Arial,Helvetica,sans-serif;color:${C.ink};font-size:15px;line-height:1.6">
<h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:${C.primary}">${esc(heading)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 26px 24px;border-top:1px solid ${C.border};font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.7;color:${C.muted}">
<p style="margin:0 0 8px">${social}</p>
<p style="margin:0 0 8px">📞 <a href="${contact.phoneHref}" style="color:${C.muted}">${contact.phone}</a> &nbsp;·&nbsp; 💬 <a href="${esc(contact.whatsappHref)}" style="color:${C.muted}">WhatsApp</a> &nbsp;·&nbsp; ✉️ <a href="${contact.emailHref}" style="color:${C.muted}">${contact.email}</a></p>
${note ? `<p style="margin:0 0 8px">${note}</p>` : ""}
<p style="margin:0">${esc(site.name)} · Kanpur, Uttar Pradesh, India${unsubscribeUrl ? ` &nbsp;·&nbsp; <a href="${esc(unsubscribeUrl)}" style="color:${C.primary};font-weight:bold">Unsubscribe</a>` : ""}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export const p = (html: string) => `<p style="margin:0 0 14px">${html}</p>`;
export { esc };
