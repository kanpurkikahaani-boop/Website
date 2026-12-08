"use client";

import { useEffect, useState } from "react";
import { EMPTY_STATS, statsKey, type ReviewStats, type ReviewType } from "@/lib/reviews/basics";

/** All stats are fetched once per page load (one small request), then shared by every card. */
let pending: Promise<Record<string, ReviewStats>> | null = null;
let loaded: Record<string, ReviewStats> | null = null;
function load() {
  pending ??= fetch("/api/reviews/stats")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((d: Record<string, ReviewStats>) => (loaded = d));
  return pending;
}

export function useReviewStats(type: ReviewType, id: string): ReviewStats | null {
  const [stats, setStats] = useState<ReviewStats | null>(() => (loaded ? (loaded[statsKey(type, id)] ?? EMPTY_STATS) : null));
  useEffect(() => {
    let live = true;
    load().then((all) => live && setStats(all[statsKey(type, id)] ?? EMPTY_STATS));
    return () => {
      live = false;
    };
  }, [type, id]);
  return stats;
}
