import {
  computeTargetHashAsync,
  normalizeTargetId,
} from "@commentzrus/protocol-sdk/browser";

export { computeTargetHashAsync as computeTargetHash, normalizeTargetId };

export function normalizeUrlTarget(raw) {
  return normalizeTargetId("url", String(raw || ""));
}

export function getRmvPublicOrigin() {
  return String(
    process.env.NEXT_PUBLIC_RMM_PUBLIC_ORIGIN ||
      process.env.NEXT_PUBLIC_RMV_PUBLIC_ORIGIN ||
      "https://ratemy.music",
  )
    .trim()
    .replace(/\/$/, "");
}

/**
 * Always anchor thread targets to canonical public origin so threads never split
 * across www, preview deployments, or localhost.
 */
export function reviewRequestThreadTarget(requestId) {
  const origin = getRmvPublicOrigin();
  const encodedId = encodeURIComponent(String(requestId || "").trim());
  const id = normalizeUrlTarget(`${origin}/review-requests/${encodedId}`);
  return { type: "url", id };
}

/**
 * Canonical URL target for a standalone shareable track link page (`/tracks/[id]`).
 */
export function videoThreadTarget(trackId) {
  const origin = getRmvPublicOrigin();
  const encodedId = encodeURIComponent(String(trackId || "").trim());
  const id = normalizeUrlTarget(`${origin}/tracks/${encodedId}`);
  return { type: "url", id };
}

export const trackThreadTarget = videoThreadTarget;
