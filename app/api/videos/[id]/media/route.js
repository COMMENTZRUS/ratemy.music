import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { isRmvAdmin } from "@/lib/auth/rmvAdmin";
import { checkRateLimitAsync } from "@/lib/security/rateLimit";
import { rateLimitKey } from "@/lib/api/helpers";
import { checkVideoAccess, getVideoById } from "@/lib/db/repositories";
import { privateUnlockCookieName } from "@/lib/rmv/accessCodes.js";
import {
  extractR2KeyFromUrl,
  getR2Config,
  isAllowedMediaRedirectTarget,
  isOwnedStorageUrl,
  isVercelBlobUrl,
  signR2PresignedUrl,
  verifyPrivateMediaToken,
} from "@/lib/media/storage.js";

/**
 * GET /api/videos/[id]/media?token=...
 * Signed playback gate for private audio tracks. Validates either a short-lived HMAC token
 * minted after access verification or the caller's own session / unlock cookie, then
 * redirects to a short-lived signed R2 URL or owned Blob URL with private no-store headers.
 */
export async function GET(req, context) {
  if (!(await checkRateLimitAsync(rateLimitKey(req, "rmm_vid_media"), 120, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { id } = await context.params;
  const video = await getVideoById(id);
  if (!video) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  const token = req.nextUrl.searchParams.get("token") || "";
  let allowed = verifyPrivateMediaToken(token, video.id);

  if (!allowed) {
    const session = await getSession();
    const isAdmin = isRmvAdmin(session);
    const jar = await cookies();
    const unlockCookieValue = jar.get(privateUnlockCookieName(video.id))?.value || "";
    const access = await checkVideoAccess({
      video,
      userId: session?.userId || "",
      isAdmin,
      unlockCookieValue,
    });
    allowed = Boolean(access.allowed);
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const ownerUserId = String(video.user_id || video.userId || "").trim();
  const streamUrl = String(video.stream_url || video.streamUrl || "").trim();
  const rawUrl = streamUrl || String(video.blob_url || video.blobUrl || "").trim();
  if (!rawUrl) {
    return NextResponse.json(
      { error: "Media unavailable" },
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  let targetUrl = "";
  const r2 = getR2Config();
  if (r2) {
    const r2Key = extractR2KeyFromUrl(rawUrl, r2);
    if (r2Key) {
      if (!ownerUserId || r2Key.startsWith(`rmm/${ownerUserId}/`)) {
        targetUrl = signR2PresignedUrl({
          method: "GET",
          storageKey: r2Key,
          expiresInSeconds: 1800,
          config: r2,
        });
      }
    }
  }

  if (!targetUrl && isVercelBlobUrl(rawUrl)) {
    if (!ownerUserId || isOwnedStorageUrl(rawUrl, ownerUserId, { r2 })) {
      targetUrl = rawUrl;
    }
  }

  if (!targetUrl || !isAllowedMediaRedirectTarget(targetUrl, { r2 })) {
    return NextResponse.json(
      { error: "Invalid media redirect target" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return NextResponse.redirect(targetUrl, {
    status: 302,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
