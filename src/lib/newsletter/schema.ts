import { z } from "zod";

export const CITY_SLUGS = ["kanpur", "lucknow", "agra", "prayagraj", "varanasi", "ayodhya"] as const;
export const SUBSCRIBE_SOURCES = ["home_popup", "home_band", "blog", "footer", "contact"] as const;
export type SubscribeSource = (typeof SUBSCRIBE_SOURCES)[number];

export const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  cities: z.array(z.enum(CITY_SLUGS)).max(6).default([]),
  source: z.enum(SUBSCRIBE_SOURCES),
  consent: z.literal(true),
  /** Honeypot: real people never see or fill this field. */
  website: z.string().max(0).optional().default(""),
});

export type SubscribeInput = z.input<typeof subscribeSchema>;
export type SubscribeResult = { status: "subscribed" | "exists" } | { status: "error"; message: string };

/** Indian mobile: optional +91 / 0 prefix, then 10 digits starting 6–9 (spaces and dashes allowed). */
export const INDIAN_MOBILE = /^(?:\+?91|0)?[6-9]\d{9}$/;
export const CONTACT_KINDS = ["feedback", "query", "appreciation", "suggestion"] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80, "Please keep your name under 80 characters."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid email address.")),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default("")
    .refine((v) => !v || INDIAN_MOBILE.test(v.replace(/[\s-]/g, "")), "Please enter a valid Indian mobile number (10 digits, e.g. 98765 43210)."),
  kind: z.enum(CONTACT_KINDS, "Please choose a type."),
  message: z.string().trim().min(5, "Please write a message (at least 5 characters).").max(2000, "Please keep your message under 2,000 characters."),
  page: z.string().max(200).optional(),
  /** Honeypot */
  website: z.string().max(0).optional().default(""),
});
export type ContactInput = z.input<typeof contactSchema>;
export type ContactResult = { status: "sent" } | { status: "error"; message: string; fields?: Record<string, string> };
