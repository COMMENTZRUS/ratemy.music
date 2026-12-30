import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { createVideo, listVideosForUser, updateVideoPanoramaId } from "@/lib/db/repositories";
import { uploadAndRegisterPanoramaVideo } from "@/lib/panorama/server";
import { checkRateLimitAsync } from "@/lib/security/rateLimit";
import { isSafeVideoBlobUrl, parseJsonBody, rateLimitKey } from "@/lib/api/helpers";
import { canonicalYouTubeWatchUrl, extractYouTubeVideoId } from "@/lib/videoSource";
import {
  getR2Config,
  isOwnedStorageUrl,
  resolvePlaybackMediaUrl,
  verifyUploadReceipt,
} from "@/lib/media/storage.js";

const postSchema = z.object({
  storageKey: z.string().trim().max(300).optional().default(""),
  blobUrl: z.string().trim().max(4000).optional().default(""),
  streamUrl: z.string().trim().max(4000).optional().default(""),
  thumbnailUrl: z.string().trim().max(4000).optional().default(""),
  uploadReceipt: z.string().trim().max(2000).optional().default(""),
  youtubeUrl: z.string().trim().max(500).optional().default(""),
  title: z.string().trim().min(1, "Track title is required").max(500),
  description: z.string().max(5000).optional().default(""),
  visibility: z.enum(["public", "private"]).optional().default("private"),
  requireAccessCode: z.boolean().optional().default(false),
  mimeType: z.string().max(120).optional().default("audio/mpeg"),
  filename: z.string().max(255).optional(),
  dataBase64: z.string().max(6_000_000).optional(),
});

export async function GET(req) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await checkRateLimitAsync(rateLimitKey(req, "rmm_videos_get", session.userId), 120, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const rows = await listVideosForUser(session.userId);
  const videos = rows.map((row) => {
    const isPublicVideo = Boolean(row.is_public || row.isPublic);
    const visibility = row.visibility || (isPublicVideo ? "public" : "private");
    const isPrivate = visibility === "private" || !isPublicVideo;
    const playbackUrl = resolvePlaybackMediaUrl(row, {
      isPrivate,
      ownerUserId: session.userId,
    });
    const resolvedBlobUrl = playbackUrl || row.blob_url || row.blobUrl || "";
    const resolvedStreamUrl = isPrivate
      ? playbackUrl
      : row.stream_url || row.streamUrl
        ? playbackUrl || row.stream_url || row.streamUrl
        : "";
    return {
      ...row,
      blob_url: resolvedBlobUrl,
      blobUrl: resolvedBlobUrl,
      stream_url: resolvedStreamUrl,
      streamUrl: resolvedStreamUrl,
    };
  });
  return NextResponse.json(
    { videos },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await checkRateLimitAsync(rateLimitKey(req, "rmm_videos_post", session.userId), 40, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const expectedPrefix = `rmm/${session.userId}/`;
  let finalStorageKey = body.storageKey;
  let finalBlobUrl = body.blobUrl;
  let finalStreamUrl = body.streamUrl || "";
  let finalThumbnailUrl = body.thumbnailUrl || "";
  let isYouTube = false;

  const visibility =
    body.visibility === "public" && !body.requireAccessCode ? "public" : "private";
  const requireAccessCode = visibility === "private" ? Boolean(body.requireAccessCode) : false;

  if (body.youtubeUrl) {
    const ytId = extractYouTubeVideoId(body.youtubeUrl);
    if (!ytId) {
      return NextResponse.json(
        { error: "Invalid link. Use a youtube.com/watch, music.youtube.com/watch, or youtu.be URL." },
        { status: 400 },
      );
    }
    isYouTube = true;
    finalStorageKey = `${expectedPrefix}youtube/${ytId}-${Date.now()}`;
    finalBlobUrl = canonicalYouTubeWatchUrl(ytId);
    finalStreamUrl = "";
    finalThumbnailUrl = "";
  } else {
    if (
      !finalStorageKey ||
      !finalStorageKey.startsWith(expectedPrefix) ||
      finalStorageKey.includes("..") ||
      finalStorageKey.includes("\\") ||
      finalStorageKey.includes("\0")
    ) {
      return NextResponse.json({ error: "Invalid storageKey for current user" }, { status: 400 });
    }

    const receipt = body.uploadReceipt
      ? verifyUploadReceipt(body.uploadReceipt, session.userId)
      : null;
    if (body.uploadReceipt && (!receipt || receipt.storageKey !== finalStorageKey)) {
      return NextResponse.json({ error: "Invalid or expired uploadReceipt" }, { status: 400 });
    }

    const r2 = getR2Config();
    if (!finalBlobUrl && receipt?.provider === "r2" && r2) {
      finalBlobUrl =
        visibility === "public" && r2.publicBaseUrl
          ? `${r2.publicBaseUrl}/${finalStorageKey}`
          : `https://${r2.endpointHost}/${r2.bucket}/${finalStorageKey}`;
    }

    if (finalBlobUrl) {
      if (!isSafeVideoBlobUrl(finalBlobUrl) || !isOwnedStorageUrl(finalBlobUrl, session.userId, { r2 })) {
        return NextResponse.json(
          { error: "blobUrl must belong to your configured audio storage path" },
          { status: 400 },
        );
      }
    }
    if (finalStreamUrl) {
      if (!isSafeVideoBlobUrl(finalStreamUrl) || !isOwnedStorageUrl(finalStreamUrl, session.userId, { r2 })) {
        return NextResponse.json(
          { error: "streamUrl must belong to your configured audio storage path" },
          { status: 400 },
        );
      }
    }
    if (finalThumbnailUrl) {
      if (
        !isSafeVideoBlobUrl(finalThumbnailUrl) ||
        !isOwnedStorageUrl(finalThumbnailUrl, session.userId, { r2 })
      ) {
        return NextResponse.json(
          { error: "thumbnailUrl must belong to your configured audio storage path" },
          { status: 400 },
        );
      }
    }
  }

  let video = await createVideo({
    userId: session.userId,
    storageKey: finalStorageKey,
    blobUrl: finalBlobUrl,
    streamUrl: finalStreamUrl,
    thumbnailUrl: finalThumbnailUrl,
    title: body.title,
    description: body.description,
    visibility,
    requireAccessCode,
  });

  // Never auto-publish private or code-gated tracks to Panorama's public playback API
  const allowPanorama = visibility === "public" && !requireAccessCode;
  const panorama = isYouTube
    ? { ok: false, skipped: true, reason: "youtube_embed" }
    : !allowPanorama
      ? { ok: false, skipped: true, reason: "private_track" }
      : await uploadAndRegisterPanoramaVideo({
          rmvVideoId: video.id,
          title: body.title,
          filename: body.filename || "track.mp3",
          mimeType: body.mimeType || "audio/mpeg",
          dataBase64: body.dataBase64,
          fallbackSourceUrl: finalBlobUrl || "",
        });

  if (panorama.ok && panorama.panoramaVideoId) {
    const updated = await updateVideoPanoramaId(video.id, session.userId, panorama.panoramaVideoId);
    if (updated) video = updated;
  }

  return NextResponse.json(
    {
      video,
      panorama: panorama.skipped
        ? { skipped: true, reason: panorama.reason }
        : panorama.ok
          ? { ok: true, panoramaVideoId: panorama.panoramaVideoId }
          : { ok: false, error: panorama.error },
    },
    { status: 201 },
  );
}
