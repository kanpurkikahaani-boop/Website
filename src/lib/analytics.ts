/**
 * Minimal analytics helper. Sends events to GA4 (gtag) and Meta Pixel (fbq) when they are
 * loaded — GA4 only on the live site (src/lib/analytics-config.ts), the Pixel only when
 * NEXT_PUBLIC_META_PIXEL_ID is set. Nothing is sent from admin/sign-in/preview pages.
 * Safe to call anywhere on the client; it is a no-op on the server.
 */
import { gaPrivatePath } from "@/lib/analytics-config";

export type AnalyticsEvent =
  | "hero_cta_click"
  | "itinerary_generated"
  | "newsletter_signup"
  | "booking_partner_click"
  | "video_play"
  | "city_card_click"
  | "share_click"
  | "social_click"
  | "bms_city_click"
  | "bms_event_click"
  | "district_event_click"
  | "stay_search"
  | "chatbot_open"
  | "chatbot_question"
  | "chatbot_link_click"
  | "contact_form_submit"
  | "blog_audio_play"
  | "review_submit"
  | "save_item"
  | "contact_link_click"
  | "language_change"
  | "metro_map_download"
  | "blog_read"
  | "outbound_click"
  | "google_maps_click"
  | "google_images_click";

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const pixelMap: Partial<Record<AnalyticsEvent, string>> = {
  newsletter_signup: "Lead",
  booking_partner_click: "InitiateCheckout",
  itinerary_generated: "CustomizeProduct",
};

export function track(event: AnalyticsEvent, params: Params = {}) {
  if (typeof window === "undefined") return;
  if (gaPrivatePath(location.pathname, location.search)) return;
  try {
    window.gtag?.("event", event, params);
    const std = pixelMap[event];
    if (std) window.fbq?.("track", std, params);
    else window.fbq?.("trackCustom", event, params);
  } catch {
    // never let analytics break the UI
  }
  if (process.env.NODE_ENV === "development") {
    console.debug("[track]", event, params);
  }
}
