import { put } from "@vercel/blob/client";

function uploadViaXhrPut({ url, file, contentType, headers = {}, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    if (contentType) {
      xhr.setRequestHeader("Content-Type", contentType);
    }
    for (const [k, v] of Object.entries(headers || {})) {
      if (v != null && v !== "") xhr.setRequestHeader(k, String(v));
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0 && typeof onProgress === "function") {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ status: xhr.status });
      } else {
        reject(new Error(`Direct media upload failed (HTTP ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during direct media upload"));
    xhr.onabort = () => reject(new Error("Upload was canceled"));
    xhr.send(file);
  });
}

/**
 * Uploads a creator audio file using the server-selected provider:
 * - `r2`: direct SigV4 presigned PUT to Cloudflare R2 ($0 egress)
 * - `vercel-blob`: multipart client upload (`multipart: true`)
 */
export async function uploadSignedMediaFile({ signJson, file, onProgress }) {
  if (!signJson || !file) {
    throw new Error("Missing upload configuration or file.");
  }

  if (signJson.provider === "r2" && signJson.uploadUrl) {
    await uploadViaXhrPut({
      url: signJson.uploadUrl,
      file,
      contentType: signJson.contentType || file.type || "application/octet-stream",
      onProgress,
    });
    return {
      storageKey: signJson.storageKey,
      blobUrl: signJson.publicUrl || signJson.playbackUrl || "",
      streamUrl: "",
      thumbnailUrl: "",
      uploadReceipt: signJson.uploadReceipt || "",
    };
  }

  if (signJson.provider === "vercel-blob" && signJson.clientToken) {
    const uploaded = await put(signJson.storageKey, file, {
      access: "public",
      multipart: true,
      token: signJson.clientToken,
      onUploadProgress: (evt) => {
        if (evt?.percentage != null) {
          onProgress?.(Math.min(100, Math.round(evt.percentage)));
        }
      },
    });
    return {
      storageKey: signJson.storageKey,
      blobUrl: uploaded.url,
      streamUrl: "",
      thumbnailUrl: "",
      uploadReceipt: signJson.uploadReceipt || "",
    };
  }

  throw new Error(signJson.note || "Audio storage is not configured in this environment.");
}
