import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { del } from "@vercel/blob";

function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key, data) {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3KeyPath(key) {
  return String(key || "")
    .split("/")
    .map((seg) => encodeRfc3986(seg))
    .join("/");
}

function formatAmzDate(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

/** Cloudflare R2 configuration ($0 egress object storage for audio masters + compressed AAC/Opus streams). */
export function getR2Config() {
  const accountId = String(process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = String(process.env.R2_BUCKET || "").trim();
  const publicBaseUrl = String(process.env.R2_PUBLIC_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicBaseUrl,
    endpointHost: `${accountId}.r2.cloudflarestorage.com`,
  };
}

/** Signs an AWS SigV4 presigned URL for Cloudflare R2 (PUT, GET, or DELETE). */
export function signR2PresignedUrl({
  method = "PUT",
  storageKey,
  expiresInSeconds = 900,
  config = getR2Config(),
  now = new Date(),
}) {
  if (!config) return "";
  const cleanMethod = String(method || "GET").toUpperCase();
  const expires = Math.max(60, Math.min(604_800, Math.floor(Number(expiresInSeconds) || 900)));
  const { amzDate, dateStamp } = formatAmzDate(now);
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodeS3KeyPath(storageKey)}`;

  const queryParams = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${config.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ].sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");
  const canonicalHeaders = `host:${config.endpointHost}\n`;
  const canonicalRequest = [
    cleanMethod,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, "auto");
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  return `https://${config.endpointHost}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** True when an uploaded audio filename is a heavy uncompressed/lossless format (.wav or .flac). */
export function isLosslessAudioFilename(filename) {
  return /\.(wav|flac)$/i.test(String(filename || "").trim());
}

function getMediaSigningSecret() {
  return String(process.env.SESSION_SECRET || process.env.MEDIA_SIGNING_SECRET || "rmm-dev-media-sign").trim();
}

/** Generates a short-lived HMAC-signed token for private audio access via `/api/videos/[id]/media`. */
export function signPrivateMediaToken({ videoId, expiresInSeconds = 1800, nowSec = Math.floor(Date.now() / 1000) }) {
  const exp = nowSec + Math.max(60, Math.min(86_400, Math.floor(Number(expiresInSeconds) || 1800)));
  const payload = `${String(videoId || "").trim()}:${exp}`;
  const sig = createHmac("sha256", getMediaSigningSecret()).update(payload, "utf8").digest("base64url");
  return `${exp}.${sig}`;
}

export function verifyPrivateMediaToken(token, videoId, nowSec = Math.floor(Date.now() / 1000)) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || exp < nowSec) return false;
  const expected = createHmac("sha256", getMediaSigningSecret())
    .update(`${String(videoId || "").trim()}:${exp}`, "utf8")
    .digest("base64url");
  const a = Buffer.from(parts[1], "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Resolves the safe playback URL for a track record, preferring any compressed AAC/Opus `stream_url`
 * over a raw lossless master, and signing private tracks with short-lived URLs.
 */
export function resolvePlaybackMediaUrl(video, { isPrivate = false, expiresInSeconds = 1800 } = {}) {
  const streamUrl = String(video?.stream_url || video?.streamUrl || "").trim();
  const blobUrl = String(video?.blob_url || video?.blobUrl || "").trim();
  const rawUrl = streamUrl || blobUrl;
  if (!rawUrl) return "";
  if (!isPrivate) return rawUrl;

  const storageKey = String(video?.storage_key || video?.storageKey || "").trim();
  const r2 = getR2Config();
  if (r2 && storageKey && !storageKey.includes("/youtube/") && rawUrl.includes(r2.publicBaseUrl || r2.endpointHost)) {
    const keyToSign = streamUrl && r2.publicBaseUrl && streamUrl.startsWith(r2.publicBaseUrl)
      ? streamUrl.slice(r2.publicBaseUrl.length).replace(/^\/+/, "")
      : storageKey;
    return signR2PresignedUrl({ method: "GET", storageKey: keyToSign, expiresInSeconds, config: r2 });
  }
  if (video?.id && !/youtube\.com|youtu\.be/i.test(rawUrl)) {
    const token = signPrivateMediaToken({ videoId: video.id, expiresInSeconds });
    return `/api/videos/${encodeURIComponent(video.id)}/media?token=${encodeURIComponent(token)}`;
  }
  return rawUrl;
}

/**
 * Deletes underlying audio objects (Cloudflare R2 or Vercel Blob, including any compressed streaming copy)
 * when an artist deletes a track. Never throws so DB deletion remains authoritative.
 */
export async function deleteMediaObject(
  { storageKey = "", blobUrl = "", streamUrl = "" } = {},
  { fetchImpl = globalThis.fetch, blobDel = del } = {},
) {
  const key = String(storageKey || "").trim();
  const urls = [String(blobUrl || "").trim(), String(streamUrl || "").trim()].filter(Boolean);
  if (!key && urls.length === 0) return { ok: true, skipped: true };
  if (key.includes("/youtube/") || urls.some((u) => /youtube\.com|youtu\.be/i.test(u))) {
    return { ok: true, skipped: true, reason: "youtube" };
  }

  const deleted = [];
  try {
    const r2 = getR2Config();
    if (
      r2 &&
      key &&
      urls.some((u) => (r2.publicBaseUrl && u.startsWith(r2.publicBaseUrl)) || u.includes(r2.endpointHost))
    ) {
      const keysToDelete = new Set([key]);
      if (streamUrl && r2.publicBaseUrl && streamUrl.startsWith(r2.publicBaseUrl)) {
        const streamKey = streamUrl.slice(r2.publicBaseUrl.length).replace(/^\/+/, "");
        if (streamKey) keysToDelete.add(streamKey);
      }
      for (const k of keysToDelete) {
        const deleteUrl = signR2PresignedUrl({ method: "DELETE", storageKey: k, expiresInSeconds: 300, config: r2 });
        const res = await fetchImpl(deleteUrl, {
          method: "DELETE",
          signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8_000) : undefined,
        });
        if (res.ok || res.status === 404) deleted.push(`r2:${k}`);
      }
      return { ok: true, deleted };
    }

    const blobUrls = urls.filter((u) => /\.public\.blob\.vercel-storage\.com|\.blob\.vercel-storage\.com/i.test(u));
    if (blobUrls.length > 0 && process.env.BLOB_READ_WRITE_TOKEN && typeof blobDel === "function") {
      await blobDel(blobUrls, { token: process.env.BLOB_READ_WRITE_TOKEN });
      deleted.push(...blobUrls);
      return { ok: true, deleted };
    }

    return { ok: true, skipped: true };
  } catch (err) {
    console.warn("[media/storage] deleteMediaObject warning:", err?.message || err);
    return { ok: false, error: err?.message || "Media delete failed" };
  }
}
