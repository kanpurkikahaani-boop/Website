import { NextResponse } from "next/server";
import { subscribeSchema, type SubscribeResult } from "@/lib/newsletter/schema";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/admin";
import { addSubscriber } from "@/lib/newsletter/subscribers";

const json = (body: SubscribeResult, status = 200, headers?: HeadersInit) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** POST /api/subscribe — the single endpoint for the popup, home band and blog signups. */
export async function POST(req: Request) {
  const limit = rateLimit(`subscribe:${clientIp(req.headers)}`, 5, 10 * 60 * 1000);
  if (!limit.ok) {
    return json({ status: "error", message: "Too many attempts — please try again in a few minutes." }, 429, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ status: "error", message: "Invalid request." }, 400);
  }

  // Honeypot filled → pretend success so bots learn nothing, but store nothing.
  if (typeof body === "object" && body && "website" in body && (body as { website?: unknown }).website) {
    return json({ status: "subscribed" });
  }

  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    const emailIssue = parsed.error.issues.some((i) => i.path[0] === "email");
    return json({ status: "error", message: emailIssue ? "Please enter a valid email address." : "Please tick the consent box." }, 400);
  }
  const { email, cities, source } = parsed.data;

  const db = createServiceClient();
  if (!db) return json({ status: "error", message: "Signups are not open yet — please try again later." }, 503);

  try {
    const r = await addSubscriber(db, email, source, cities);
    return json({ status: r === "confirmed" || r === "pending" ? "exists" : "subscribed" });
  } catch {
    return json({ status: "error", message: "Something went wrong. Please try again." }, 500);
  }
}
