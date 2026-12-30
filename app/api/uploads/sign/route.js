import { NextResponse } from "next/server";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { getSession } from "@/lib/auth/session";
import { checkRateLimitAsync } from "@/lib/security/rateLimit";
import { rateLimitKey } from "@/lib/api/helpers";
import {
  getR2Config,
  isLosslessAudioFilename,
  signR2PresignedUrl,
  signUploadReceipt,
} from "@/lib/media/storage.js";

const ALLOWED_EXT = /\.(mp3|wav|flac|m4a|ogg)$/i;
const ALLOWED_CONTENT_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/flac",
  "audio/x-flac",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "application/ogg",
];

function inferAudioContentType(filename) {
  const lower = String(filename || "").toLowerCase();
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".flac")) return "audio/flac";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  return "audio/mpeg";
}

function maxBytes() {
  const mb = Number(process.env.RMM_MAX_UPLOAD_MB || process.env.RMV_MAX_UPLOAD_MB || 250);
  if (!Number.isFinite(mb) || mb < 1) return 250 * 1024 * 1024;
  return Math.min(1024, mb) * 1024 * 1024;
}

export async function POST(req) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await checkRateLimitAsync(rateLimitKey(req, "rmm_upload_sign", session.userId), 30, 60_000))) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const rawName = String(body.filename || "track.mp3")
    .slice(0, 180)
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!ALLOWED_EXT.test(rawName)) {
    return NextResponse.json(
      { error: "Invalid file type. Allowed: .mp3, .wav, .flac, .m4a, .ogg" },
      { status: 400 },
    );
  }

  const limitBytes = maxBytes();
  const sizeBytes = Number(body.sizeBytes);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return NextResponse.json(
      { error: "A valid positive file size (sizeBytes) is required." },
      { status: 400 },
    );
  }
  if (sizeBytes > limitBytes) {
    return NextResponse.json(
      { error: `File exceeds maximum size of ${Math.round(limitBytes / (1024 * 1024))} MB.` },
      { status: 400 },
    );
  }
  const cleanSizeBytes = Math.floor(sizeBytes);

  const requestedType = String(body.contentType || "").split(";")[0].trim().toLowerCase();
  if (requestedType && !ALLOWED_CONTENT_TYPES.includes(requestedType)) {
    return NextResponse.json(
      { error: "Unsupported audio content type." },
      { status: 400 },
    );
  }
  const contentType = requestedType || inferAudioContentType(rawName);

  const visibility = body.visibility === "public" ? "public" : "private";
  const ts = Date.now();
  const storageKey = `rmm/${session.userId}/${ts}_${rawName}`;
  const lossless = isLosslessAudioFilename(rawName);

  // 1. Primary offload: Cloudflare R2 ($0 egress + SigV4 presigned PUT with bound content-length & content-type)
  const r2 = getR2Config();
  if (r2) {
    const uploadUrl = signR2PresignedUrl({
      method: "PUT",
      storageKey,
      expiresInSeconds: 900,
      contentType,
      contentLength: cleanSizeBytes,
      config: r2,
    });
    const publicUrl =
      visibility === "public" && r2.publicBaseUrl
        ? `${r2.publicBaseUrl}/${storageKey}`
        : `https://${r2.endpointHost}/${r2.bucket}/${storageKey}`;
    const uploadReceipt = signUploadReceipt({
      userId: session.userId,
      provider: "r2",
      storageKey,
      expiresInSeconds: 900,
    });

    return NextResponse.json({
      provider: "r2",
      storageKey,
      uploadUrl,
      publicUrl,
      contentType,
      uploadReceipt,
      lossless,
      visibility,
      expiresInSeconds: 900,
      maxBytes: limitBytes,
    });
  }

  // 2. Fallback: Vercel Blob with client multipart upload
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (token) {
    const clientToken = await generateClientTokenFromReadWriteToken({
      token,
      pathname: storageKey,
      validUntil: Date.now() + 15 * 60 * 1000,
      maximumSizeInBytes: limitBytes,
      allowedContentTypes: ALLOWED_CONTENT_TYPES,
      allowOverwrite: false,
    });
    const uploadReceipt = signUploadReceipt({
      userId: session.userId,
      provider: "vercel-blob",
      storageKey,
      expiresInSeconds: 900,
    });
    return NextResponse.json({
      provider: "vercel-blob",
      multipart: true,
      storageKey,
      clientToken,
      contentType,
      uploadReceipt,
      lossless,
      visibility,
      expiresInSeconds: 900,
      maxBytes: limitBytes,
    });
  }

  return NextResponse.json({
    provider: "mock",
    uploadUrl: `https://example-upload.invalid/${storageKey}`,
    storageKey,
    contentType,
    lossless,
    visibility,
    expiresInSeconds: 900,
    maxBytes: limitBytes,
    note: "Direct audio storage is not configured in this environment.",
  });
}
