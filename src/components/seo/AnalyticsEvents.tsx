"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/**
 * Outbound clicks (v10): any link to another website sends `outbound_click` with the link's
 * address, domain and text. WhatsApp chat, phone and email links also send `contact_link_click`
 * (method only). Sent with the beacon transport so they survive the page change.
 * Mounted by GoogleAnalytics, i.e. only where GA4 loads.
 */
export function AnalyticsEvents() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      let url: URL;
      try {
        url = new URL(a.href, location.href);
      } catch {
        return;
      }
      // WhatsApp chat (wa.me/<number>, api.whatsapp.com/send?phone=), phone and email links.
      // The number or address itself is not sent; WhatsApp *share* links (no number) are share_click.
      const method =
        url.protocol === "tel:" ? "phone"
        : url.protocol === "mailto:" ? "email"
        : (url.hostname === "wa.me" && /^\/\d{6,}/.test(url.pathname)) || (/(^|\.)whatsapp\.com$/.test(url.hostname) && url.searchParams.has("phone")) ? "whatsapp"
        : null;
      if (method) {
        track("contact_link_click", { method, page_path: location.pathname, transport_type: "beacon" });
        if (method !== "whatsapp") return;
      }
      if (!/^https?:$/.test(url.protocol) || url.host === location.host) return;
      track("outbound_click", {
        link_url: url.href.slice(0, 300),
        link_domain: url.hostname,
        link_text: (a.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 100),
        page_path: location.pathname,
        transport_type: "beacon",
      });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
