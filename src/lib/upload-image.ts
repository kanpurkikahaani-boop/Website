"use client";

import imageCompression from "browser-image-compression";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

interface Options {
  /** The uncropped original kept only for re-cropping later (never shown): bigger, original format. */
  original?: boolean;
  /** Longest side in px for what readers see (default 1600: full-width covers; 400 for avatars). */
  maxSize?: number;
}

/**
 * Prepare in the browser (plain resize + re-encode, no AI processing), then send to
 * /admin/api/upload, which checks the admin session and uploads with it. Returns the public URL.
 * Images readers see are resized to ≤ 1600 px and saved as WebP at quality 80 (metadata such as
 * EXIF/GPS is dropped by the re-encode); browsers that can't encode WebP get a quality-80 JPEG.
 * On the site they are served through the image optimiser as AVIF/WebP in several sizes.
 */
export async function uploadBlogImage(file: File, bucket: "blog-images" | "event-images" = "blog-images", postId?: string, opts: Options = {}): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Please choose a JPG, PNG or WebP image.");
  let compressed: File | Blob;
  if (opts.original) {
    compressed = await imageCompression(file, { maxSizeMB: 2, maxWidthOrHeight: 2400, useWebWorker: true, initialQuality: 0.85, fileType: file.type });
  } else {
    const base = { maxSizeMB: 1, maxWidthOrHeight: opts.maxSize ?? 1600, useWebWorker: true, initialQuality: 0.8 };
    compressed = await imageCompression(file, { ...base, fileType: "image/webp" });
    if (compressed.type !== "image/webp") compressed = await imageCompression(file, { ...base, fileType: "image/jpeg" });
  }
  const name = opts.original ? file.name : file.name.replace(/\.[^.]+$/, "") + (compressed.type === "image/webp" ? ".webp" : ".jpg");
  const named = new File([compressed], name, { type: compressed.type || file.type });
  if (named.size > 5 * 1024 * 1024) throw new Error("Image is larger than 5 MB even after compression.");
  const body = new FormData();
  body.set("file", named);
  body.set("bucket", bucket);
  if (postId) body.set("postId", postId);
  const res = await fetch("/admin/api/upload", { method: "POST", body, credentials: "same-origin" });
  const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "Upload failed. Please sign in again and retry.");
  return json.url;
}
