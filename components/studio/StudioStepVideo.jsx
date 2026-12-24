"use client";

import { useEffect, useRef, useState } from "react";
import {
  canonicalYouTubeWatchUrl,
  extractYouTubeVideoId,
  youtubeEmbedUrl,
} from "@/lib/videoSource";
import { formatSize } from "@/components/studio/studioConstants";
import styles from "@/app/v2/v2.module.css";

export function StudioStepVideo({
  fileInputRef,
  sourceMode,
  setSourceMode,
  file,
  setFile,
  youtubeInput,
  setYoutubeInput,
  parsedYoutubeId,
  selectedExistingVideo,
  setSelectedExistingVideo,
  title,
  setTitle,
  prompt,
  setPrompt,
  reviewMode,
  setReviewMode,
  myVideos,
  hasVideoReady,
  acceptFile,
  pickExistingVideo,
  onVideoSourceReset = null,
  onContinue,
}) {
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [youtubeAuthor, setYoutubeAuthor] = useState("");
  const [fetchingYtMeta, setFetchingYtMeta] = useState(false);
  const [dragging, setDragging] = useState(false);
  const lastFetchedYtRef = useRef("");

  useEffect(() => {
    if (!file) {
      setLocalPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setLocalPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!parsedYoutubeId) {
      setYoutubeAuthor("");
      setFetchingYtMeta(false);
      lastFetchedYtRef.current = "";
      return undefined;
    }
    if (lastFetchedYtRef.current === parsedYoutubeId) return undefined;
    lastFetchedYtRef.current = parsedYoutubeId;

    const ac = new AbortController();
    setFetchingYtMeta(true);
    void (async () => {
      try {
        const res = await fetch(
          `/api/videos/youtube-meta?url=${encodeURIComponent(canonicalYouTubeWatchUrl(parsedYoutubeId))}`,
          { signal: ac.signal },
        );
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (ac.signal.aborted || !json?.ok) return;
        if (json.authorName) setYoutubeAuthor(json.authorName);
        if (json.title) setTitle((curr) => (curr.trim() ? curr : json.title));
      } catch {
        // ignore network aborts
      } finally {
        if (!ac.signal.aborted) setFetchingYtMeta(false);
      }
    })();

    return () => ac.abort();
  }, [parsedYoutubeId, setTitle]);

  return (
    <form onSubmit={onContinue}>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/flac,audio/x-flac,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.wav,.flac,.m4a,.ogg"
        style={{ display: "none" }}
        onChange={(e) => acceptFile(e.target.files?.[0] || null)}
      />

      <div className={styles.sourceTabs} role="tablist" aria-label="Track source">
        <button
          type="button"
          role="tab"
          aria-selected={sourceMode === "file"}
          className={`${styles.sourceTab} ${sourceMode === "file" ? styles.sourceTabActive : ""}`}
          onClick={() => {
            setSourceMode("file");
            setSelectedExistingVideo(null);
            onVideoSourceReset?.();
          }}
        >
          Upload Audio File
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sourceMode === "youtube"}
          className={`${styles.sourceTab} ${sourceMode === "youtube" ? styles.sourceTabActive : ""}`}
          onClick={() => {
            setSourceMode("youtube");
            setSelectedExistingVideo(null);
            setFile(null);
            onVideoSourceReset?.();
          }}
        >
          YouTube / YT Music Link
        </button>
      </div>

      {sourceMode === "youtube" ? (
        <div>
          <div className={styles.ytInputBox}>
            <label className={styles.fieldLabel} htmlFor="v2-youtube-url">
              Paste a YouTube or YouTube Music URL
            </label>
            <input
              id="v2-youtube-url"
              className={styles.input}
              type="url"
              inputMode="url"
              placeholder="https://music.youtube.com/watch?v=... or https://youtu.be/..."
              value={youtubeInput}
              onChange={(e) => {
                setSelectedExistingVideo(null);
                onVideoSourceReset?.();
                setYoutubeInput(e.target.value);
              }}
            />
            {youtubeInput.trim() && !parsedYoutubeId ? (
              <p style={{ margin: "0.45rem 0 0", fontSize: "0.8rem", color: "#a11938", fontWeight: 600 }}>
                Paste a valid youtube.com/watch, music.youtube.com/watch, or youtu.be link.
              </p>
            ) : fetchingYtMeta ? (
              <p style={{ margin: "0.45rem 0 0", fontSize: "0.8rem", color: "#783f4d", fontWeight: 600 }}>
                Fetching track title…
              </p>
            ) : parsedYoutubeId ? (
              <p style={{ margin: "0.45rem 0 0", fontSize: "0.8rem", color: "#0b6b49", fontWeight: 600 }}>
                ✓ YouTube track detected{youtubeAuthor ? ` · ${youtubeAuthor}` : ""}
              </p>
            ) : (
              <p style={{ margin: "0.45rem 0 0", fontSize: "0.8rem", color: "#6e4652" }}>
                No file upload needed — embeds your YouTube or YouTube Music track with comments &amp; USDC bounties right
                below it.
              </p>
            )}
          </div>

          {parsedYoutubeId ? (
            <div className={styles.previewBox} style={{ marginTop: "0.85rem", marginBottom: 0 }}>
              <div className={styles.ytIframeWrap}>
                <iframe
                  className={styles.ytIframe}
                  src={youtubeEmbedUrl(parsedYoutubeId, { reviewMode, hookSeconds: 10 })}
                  title={title || "YouTube Music preview"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <div className={styles.previewBar}>
                <span className={styles.previewName}>
                  YouTube · {youtubeAuthor || parsedYoutubeId}
                </span>
                <button
                  type="button"
                  className={styles.linkBtn}
                  onClick={() => {
                    setYoutubeInput("");
                    setYoutubeAuthor("");
                    onVideoSourceReset?.();
                  }}
                >
                  Clear link
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : localPreviewUrl || selectedExistingVideo?.blob_url ? (
        <div className={styles.previewBox}>
          {extractYouTubeVideoId(selectedExistingVideo?.blob_url) ? (
            <div className={styles.ytIframeWrap}>
              <iframe
                className={styles.ytIframe}
                src={youtubeEmbedUrl(extractYouTubeVideoId(selectedExistingVideo?.blob_url), {
                  reviewMode,
                  hookSeconds: 10,
                })}
                title={selectedExistingVideo?.title || "YouTube Music preview"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          ) : (
            <div className={styles.audioPreviewStage}>
              <div className={styles.audioPreviewMeta}>
                <div className={styles.vinylDisc} aria-hidden="true" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: "0.98rem", color: "#fffaf6" }}>
                    {title.trim() || file?.name || selectedExistingVideo?.title || "Audio preview"}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#ffd9c2", fontWeight: 600 }}>
                    Ready to preview · {file ? formatSize(file.size) || "Audio file" : "Uploaded track"}
                  </div>
                </div>
              </div>
              <audio
                className={styles.audioElement}
                src={localPreviewUrl || selectedExistingVideo?.blob_url}
                controls
                preload="metadata"
              />
            </div>
          )}
          <div className={styles.previewBar}>
            <span className={styles.previewName}>
              {file
                ? `${file.name} (${formatSize(file.size)})`
                : selectedExistingVideo?.title || "Selected track"}
            </span>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => {
                setFile(null);
                setSelectedExistingVideo(null);
                onVideoSourceReset?.();
                if (fileInputRef.current) fileInputRef.current.value = "";
                fileInputRef.current?.click();
              }}
            >
              Change audio
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ""}`}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            acceptFile(e.dataTransfer?.files?.[0] || null);
          }}
        >
          <div className={styles.dropIcon}>♪</div>
          <p className={styles.dropTitle}>Drop your track here, or click to browse</p>
          <p className={styles.dropHint}>MP3, WAV, FLAC, M4A, or OGG · Instant preview before you publish</p>
        </div>
      )}

      <div className={styles.fieldGrid}>
        <div>
          <label className={styles.fieldLabel} htmlFor="v2-title">
            Track title
          </label>
          <input
            id="v2-title"
            className={styles.input}
            type="text"
            placeholder="e.g. Midnight Drive (Mix v3)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
          />
        </div>

        <div>
          <label className={styles.fieldLabel} htmlFor="v2-prompt">
            What should listeners give feedback on? <span style={{ fontWeight: 500, opacity: 0.7 }}>(optional)</span>
          </label>
          <input
            id="v2-prompt"
            className={styles.input}
            type="text"
            placeholder="e.g. Does the chorus drop hit hard enough?"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={300}
          />
        </div>

        <div>
          <span className={styles.fieldLabel}>Review focus</span>
          <div className={styles.pillRow}>
            <button
              type="button"
              className={`${styles.pill} ${reviewMode === "full" ? styles.pillSelected : ""}`}
              onClick={() => setReviewMode("full")}
            >
              Full track
            </button>
            <button
              type="button"
              className={`${styles.pill} ${reviewMode === "hook" ? styles.pillSelected : ""}`}
              onClick={() => setReviewMode("hook")}
            >
              First 10s intro
            </button>
          </div>
        </div>
      </div>

      {myVideos.length > 0 && !file ? (
        <div className={styles.reuseStrip}>
          <p className={styles.reuseLabel}>Or reuse an uploaded track</p>
          <div className={styles.pillRow}>
            {myVideos.slice(0, 4).map((vid) => (
              <button
                key={vid.id}
                type="button"
                className={`${styles.pill} ${selectedExistingVideo?.id === vid.id ? styles.pillSelected : ""}`}
                onClick={() => pickExistingVideo(vid)}
              >
                {vid.title}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.actions}>
        <span className={styles.actionHint}>
          No account needed to preview — sign in only when you publish.
        </span>
        <button type="submit" className={styles.btnPrimary} disabled={!hasVideoReady || !title.trim()}>
          Next: Set Bounty →
        </button>
      </div>
    </form>
  );
}
