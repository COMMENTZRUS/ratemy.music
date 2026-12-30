"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  emitPanoramaVideoMilestone,
  fetchVideoPlayback,
  fetchVideoPlaybackByRmvId,
  getPanoramaPlacementId,
  getPanoramaPublisherId,
  resolvePanoramaAssetUrl,
} from "@/lib/panoramaMarket";
import { hookClipUrl } from "@/lib/rmv/hookClip";
import {
  canonicalYouTubeWatchUrl,
  extractYouTubeVideoId,
  youtubeEmbedUrl,
} from "@/lib/videoSource";

const MILESTONES = [
  { m: "q25", at: 0.25 },
  { m: "q50", at: 0.5 },
  { m: "q75", at: 0.75 },
  { m: "complete", at: 0.995 },
];

const WAVE_BARS = [24, 46, 72, 38, 86, 60, 92, 44, 68, 82, 50, 94, 58, 76, 36, 64, 84, 42, 70, 32, 56, 78, 48, 28];

function isSafeHttp(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("\\\\")) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return /^\/api\/videos\/[^/?#\\]+\/media(?:[?#]|$)/i.test(trimmed);
}

function guessAudioMime(url) {
  const clean = String(url || "").split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".wav")) return "audio/wav";
  if (clean.endsWith(".flac")) return "audio/flac";
  if (clean.endsWith(".m4a")) return "audio/mp4";
  if (clean.endsWith(".ogg")) return "audio/ogg";
  return "audio/mpeg";
}

function audioFormatLabel(url) {
  const clean = String(url || "").split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".wav")) return "WAV";
  if (clean.endsWith(".flac")) return "FLAC";
  if (clean.endsWith(".m4a")) return "M4A";
  if (clean.endsWith(".ogg")) return "OGG";
  if (clean.endsWith(".mp3")) return "MP3";
  return "AUDIO";
}

function buildFallbackManifest({ fallbackBlobUrl, title, reviewMode, hookSeconds }) {
  if (!isSafeHttp(fallbackBlobUrl)) return null;
  const src =
    reviewMode === "hook" ? hookClipUrl(fallbackBlobUrl, hookSeconds) || fallbackBlobUrl : fallbackBlobUrl;
  return {
    videoId: "direct-audio-blob",
    title: title || "Track",
    sources: [{ src, type: guessAudioMime(fallbackBlobUrl) }],
    adSlots: [],
    isDirectFallback: true,
  };
}

function parseSeekRequest(seekToSeconds) {
  if (seekToSeconds == null) return null;
  if (typeof seekToSeconds === "object") {
    const sec = Number(seekToSeconds.seconds);
    if (!Number.isFinite(sec) || sec < 0) return null;
    const nonce = seekToSeconds.nonce ?? "";
    return { seconds: sec, key: `${sec}:${nonce}` };
  }
  const sec = Number(seekToSeconds);
  if (!Number.isFinite(sec) || sec < 0) return null;
  return { seconds: sec, key: `${sec}` };
}

function YouTubePlayerFrame({
  videoId,
  title = "",
  reviewMode = "full",
  hookSeconds = 10,
  compact = false,
  seekToSeconds = null,
}) {
  const isHookMode = reviewMode === "hook";
  const hookLimit = Math.min(120, Math.max(3, Number(hookSeconds) || 10));
  const parsedSeek = parseSeekRequest(seekToSeconds);
  const embedSrc = youtubeEmbedUrl(videoId, {
    reviewMode,
    hookSeconds: hookLimit,
    startSeconds: parsedSeek ? parsedSeek.seconds : null,
  });
  const watchHref = canonicalYouTubeWatchUrl(videoId);

  return (
    <div
      style={{
        margin: compact ? "0.5rem 0" : "0.75rem 0 1rem",
        maxWidth: compact ? 520 : 720,
        border: "1px solid rgba(217, 70, 100, 0.32)",
        borderRadius: 16,
        overflow: "hidden",
        background: "#1c0e18",
        boxShadow: "0 16px 36px rgba(105, 28, 56, 0.2)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          padding: "0.48rem 0.85rem",
          fontSize: "0.79rem",
          color: "#ffeae0",
          background: "linear-gradient(90deg, #2c1525 0%, #4e1f38 100%)",
        }}
      >
        <span style={{ fontWeight: 600 }}>
          ♪ YouTube Music / Video · {title || "Track"}
          {isHookMode ? ` · Intro hook (0:00–0:${String(hookLimit).padStart(2, "0")})` : ""}
        </span>
        <a
          href={watchHref}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#ffb088", fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}
        >
          YouTube ↗
        </a>
      </div>
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#140a11" }}>
        <iframe
          key={`${videoId}-${parsedSeek ? parsedSeek.key : "init"}-${reviewMode}-${hookLimit}`}
          src={embedSrc}
          title={title || "YouTube Music track"}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    </div>
  );
}

/**
 * Resilient sunset music player:
 * - Renders official privacy-enhanced YouTube embeds when fallbackBlobUrl is a YouTube / YT Music link
 * - Plays direct uploaded audio files (.mp3, .wav, .flac, .m4a, .ogg) immediately without stalling
 *   on Panorama's video API when no panoramaVideoId is present
 * - Optional Panorama playback & ad-slot fallback when panoramaVideoId is configured
 * - Enforces intro-hook window (`reviewMode === "hook"`, `hookSeconds`) and comment timestamp seeking
 */
export default function PanoramaCreatorVideo(props) {
  const youtubeId = extractYouTubeVideoId(props.fallbackBlobUrl);
  if (youtubeId) {
    return (
      <YouTubePlayerFrame
        videoId={youtubeId}
        title={props.title}
        reviewMode={props.reviewMode}
        hookSeconds={props.hookSeconds}
        compact={props.compact}
        seekToSeconds={props.seekToSeconds}
      />
    );
  }
  return <SunsetAudioPlayerInner {...props} />;
}

function SunsetAudioPlayerInner({
  panoramaVideoId = "",
  rmvVideoId = "",
  fallbackBlobUrl = "",
  title = "",
  reviewMode = "full",
  hookSeconds = 10,
  initialManifest = null,
  publisherId = getPanoramaPublisherId(),
  placementId = getPanoramaPlacementId(),
  compact = false,
  onTimeChange = null,
  seekToSeconds = null,
}) {
  const audioRef = useRef(null);
  const adElapsedRef = useRef(0);
  const lastAdTickRef = useRef(0);
  const fired = useRef(new Set());
  const playedSlotIds = useRef(new Set());
  const contentResumeAt = useRef(0);
  const lastSeekKeyRef = useRef(null);
  const correlationId = useMemo(
    () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `corr_${Date.now()}`),
    [],
  );

  const [manifest, setManifest] = useState(initialManifest);
  const [phase, setPhase] = useState(initialManifest ? "content" : "loading");
  const [error, setError] = useState(null);
  const [activeSlot, setActiveSlot] = useState(null);
  const [adElapsedSec, setAdElapsedSec] = useState(0);
  const [hookEnded, setHookEnded] = useState(false);

  const isHookMode = reviewMode === "hook";
  const hookLimit = Math.min(120, Math.max(3, Number(hookSeconds) || 10));

  const adPolicy = manifest?.adPolicy || {
    skipAfterSec: 5,
    maxAdDurationSec: 120,
    defaultMidrollAtPercent: 0.5,
  };

  const slotsByType = useMemo(() => {
    const slots = manifest?.adSlots || [];
    return {
      preroll: slots.filter((s) => s.slotType === "preroll"),
      midroll: slots.filter((s) => s.slotType === "midroll"),
      postroll: slots.filter((s) => s.slotType === "postroll"),
    };
  }, [manifest]);

  const startAd = useCallback((slot) => {
    fired.current.clear();
    adElapsedRef.current = 0;
    lastAdTickRef.current = 0;
    setAdElapsedSec(0);
    setActiveSlot(slot);
    setPhase("ad");
  }, []);

  const startContent = useCallback((resumeAt = 0) => {
    contentResumeAt.current = resumeAt;
    setActiveSlot(null);
    setHookEnded(false);
    setPhase("content");
    fired.current.clear();
  }, []);

  useEffect(() => {
    let cancelled = false;
    fired.current.clear();
    playedSlotIds.current.clear();
    contentResumeAt.current = 0;
    lastSeekKeyRef.current = null;
    setError(null);
    setActiveSlot(null);
    setHookEnded(false);

    if (initialManifest) {
      setManifest(initialManifest);
      const preroll = initialManifest.adSlots?.find((s) => s.slotType === "preroll");
      if (preroll) startAd(preroll);
      else startContent(0);
      return;
    }

    // Fast path for direct uploaded audio files: skip Panorama video API completely when unset
    if (!panoramaVideoId) {
      const fb = buildFallbackManifest({ fallbackBlobUrl, title, reviewMode, hookSeconds: hookLimit });
      if (fb) {
        setManifest(fb);
        startContent(0);
      } else {
        setError("Audio playback is currently unavailable.");
        setPhase("error");
      }
      return undefined;
    }

    setPhase("loading");
    setManifest(null);

    void (async () => {
      let data = await fetchVideoPlayback(panoramaVideoId);
      if (!data && rmvVideoId) {
        data = await fetchVideoPlaybackByRmvId(rmvVideoId);
      }
      if (cancelled) return;

      if (!data) {
        const fb = buildFallbackManifest({ fallbackBlobUrl, title, reviewMode, hookSeconds: hookLimit });
        if (fb) {
          setManifest(fb);
          startContent(0);
          return;
        }
        setError("Audio playback is currently unavailable.");
        setPhase("error");
        return;
      }

      setManifest(data);
      const preroll = data.adSlots?.find((s) => s.slotType === "preroll");
      if (preroll) startAd(preroll);
      else startContent(0);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    panoramaVideoId,
    rmvVideoId,
    fallbackBlobUrl,
    title,
    reviewMode,
    hookLimit,
    initialManifest,
    startAd,
    startContent,
  ]);

  const emitMilestone = useCallback(
    async (slot, milestone, ctx) => {
      if (!manifest || manifest.isDirectFallback) return;
      const key = `${slot.slotId}:${milestone}`;
      if (fired.current.has(key)) return;
      fired.current.add(key);
      const result = await emitPanoramaVideoMilestone({
        placementId: slot.placementId || placementId,
        publisherId: manifest.creatorId || publisherId,
        campaignId: slot.campaignId || "",
        creativeId: slot.creativeId,
        videoId: manifest.videoId,
        slotId: slot.slotId,
        slotType: slot.slotType,
        milestone,
        correlationId,
        context: ctx,
      });
      if (!result.ok) fired.current.delete(key);
    },
    [manifest, placementId, publisherId, correlationId],
  );

  const finishAd = useCallback(() => {
    if (!activeSlot) return;
    playedSlotIds.current.add(activeSlot.slotId);
    if (activeSlot.slotType === "preroll" || activeSlot.slotType === "midroll") {
      startContent(contentResumeAt.current);
    } else {
      setPhase("done");
      setActiveSlot(null);
    }
  }, [activeSlot, startContent]);

  const onAdTime = useCallback(() => {
    const a = audioRef.current;
    if (!a || !activeSlot || phase !== "ad" || a.paused) return;
    const now = Date.now();
    if (lastAdTickRef.current > 0) {
      adElapsedRef.current += Math.min(1, (now - lastAdTickRef.current) / 1000);
    }
    lastAdTickRef.current = now;
    setAdElapsedSec(adElapsedRef.current);
    if (adPolicy.maxAdDurationSec > 0 && adElapsedRef.current >= adPolicy.maxAdDurationSec) {
      finishAd();
      return;
    }
    if (!a.duration || !Number.isFinite(a.duration)) return;
    const p = a.currentTime / a.duration;
    for (const { m, at } of MILESTONES) {
      if (p >= at) {
        void emitMilestone(activeSlot, m, { currentTime: a.currentTime, duration: a.duration });
      }
    }
  }, [activeSlot, phase, adPolicy.maxAdDurationSec, emitMilestone, finishAd]);

  const onContentTime = useCallback(() => {
    const a = audioRef.current;
    if (!a || phase !== "content" || !manifest) return;
    if (typeof onTimeChange === "function") {
      onTimeChange(Math.floor(a.currentTime || 0));
    }

    if (isHookMode && a.currentTime >= hookLimit) {
      a.pause();
      a.currentTime = hookLimit;
      setHookEnded(true);
      setPhase("done");
      return;
    }

    if (!a.duration || !Number.isFinite(a.duration)) return;
    const progress = a.currentTime / a.duration;
    for (const slot of slotsByType.midroll) {
      if (playedSlotIds.current.has(slot.slotId)) continue;
      const at = slot.midrollAtPercent ?? adPolicy.defaultMidrollAtPercent ?? 0.5;
      if (progress >= at) {
        contentResumeAt.current = a.currentTime;
        a.pause();
        startAd(slot);
        break;
      }
    }
  }, [phase, manifest, onTimeChange, isHookMode, hookLimit, slotsByType.midroll, adPolicy.defaultMidrollAtPercent, startAd]);

  const parsedSeek = useMemo(() => parseSeekRequest(seekToSeconds), [seekToSeconds]);

  useEffect(() => {
    if (!parsedSeek || phase === "ad" || phase === "loading" || phase === "error") return;
    if (lastSeekKeyRef.current === parsedSeek.key) return;
    const a = audioRef.current;
    if (!a) return;
    lastSeekKeyRef.current = parsedSeek.key;
    const sec = Math.max(0, parsedSeek.seconds);
    if (phase === "done") {
      setHookEnded(false);
      setPhase("content");
    }
    a.currentTime = isHookMode ? Math.min(sec, hookLimit) : sec;
    void a.play().catch(() => undefined);
  }, [parsedSeek, phase, isHookMode, hookLimit]);

  const onEnded = useCallback(() => {
    if (phase === "ad") {
      finishAd();
      return;
    }
    if (phase === "content") {
      const postroll = slotsByType.postroll.find((s) => !playedSlotIds.current.has(s.slotId));
      if (postroll && !isHookMode) startAd(postroll);
      else setPhase("done");
    }
  }, [phase, finishAd, slotsByType.postroll, startAd, isHookMode]);

  const onError = useCallback(() => {
    if (phase === "ad") {
      finishAd();
      return;
    }
    if (manifest && !manifest.isDirectFallback && isSafeHttp(fallbackBlobUrl)) {
      const fb = buildFallbackManifest({ fallbackBlobUrl, title, reviewMode, hookSeconds: hookLimit });
      if (fb) {
        setManifest(fb);
        setPhase("content");
        return;
      }
    }
    setError("Could not load this audio file.");
    setPhase("error");
  }, [phase, finishAd, manifest, fallbackBlobUrl, title, reviewMode, hookLimit]);

  const handleLoadedMetadata = useCallback(() => {
    const a = audioRef.current;
    if (!a || phase !== "content") return;
    if (contentResumeAt.current > 0) {
      a.currentTime = contentResumeAt.current;
      contentResumeAt.current = 0;
    }
  }, [phase]);

  const replayContent = useCallback(() => {
    setHookEnded(false);
    setPhase("content");
    const a = audioRef.current;
    if (a) {
      a.currentTime = 0;
      void a.play().catch(() => undefined);
    }
  }, []);

  const isAd = phase === "ad" && Boolean(activeSlot);
  const resolvedSources = useMemo(() => {
    if (!manifest) return [];
    const rawSources =
      isAd && activeSlot?.creative?.sources?.length ? activeSlot.creative.sources : manifest.sources || [];
    return rawSources
      .map((s) => {
        const rawSrc = typeof s?.src === "string" ? s.src.trim() : "";
        if (!rawSrc || rawSrc.startsWith("//") || rawSrc.startsWith("\\\\")) {
          return { ...s, src: "" };
        }
        const skipPanoramaResolve = (!isAd && Boolean(manifest.isDirectFallback)) || rawSrc.startsWith("/api/");
        const resolved = skipPanoramaResolve
          ? isSafeHttp(rawSrc)
            ? rawSrc
            : ""
          : resolvePanoramaAssetUrl(rawSrc);
        return { ...s, src: resolved };
      })
      .filter((s) => Boolean(s.src));
  }, [manifest, isAd, activeSlot]);

  const primarySrc = resolvedSources[0]?.src || "";

  // Autoplay pre-roll/mid-roll/post-roll ads with wall-clock fallback so ads never deadlock playback
  useEffect(() => {
    if (phase !== "ad" || !activeSlot) return undefined;
    if (resolvedSources.length === 0) {
      finishAd();
      return undefined;
    }
    const a = audioRef.current;
    if (a) {
      const playPromise = a.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => finishAd());
      }
    }
    const startupTimer = setTimeout(() => {
      if (adElapsedRef.current < 0.25) {
        finishAd();
      }
    }, 6_000);
    const maxMs = Math.max(10, Math.min(Number(adPolicy.maxAdDurationSec) || 120, 120)) * 1_000;
    const hardCapTimer = setTimeout(() => {
      finishAd();
    }, maxMs + 2_000);
    return () => {
      clearTimeout(startupTimer);
      clearTimeout(hardCapTimer);
    };
  }, [phase, activeSlot, finishAd, adPolicy.maxAdDurationSec, resolvedSources.length]);

  if (phase === "loading") {
    return (
      <div className="muted" style={{ padding: compact ? "0.5rem 0" : "0.75rem 0" }}>
        Loading track…
      </div>
    );
  }

  if (phase === "error" || !manifest) {
    return (
      <div className="msg error" role="alert" style={{ marginTop: "0.5rem" }}>
        {error || "Audio playback unavailable"}
      </div>
    );
  }

  const canSkip = isAd && adElapsedSec >= adPolicy.skipAfterSec;
  const skipRemaining = Math.max(0, Math.ceil(adPolicy.skipAfterSec - adElapsedSec));
  const fmt = audioFormatLabel(fallbackBlobUrl);

  return (
    <div
      style={{
        margin: compact ? "0.5rem 0" : "0.75rem 0 1rem",
        maxWidth: compact ? 520 : 720,
        border: "1px solid rgba(217, 70, 100, 0.3)",
        borderRadius: 18,
        overflow: "hidden",
        background: "linear-gradient(135deg, #24111f 0%, #5c1b3e 56%, #a83c4c 100%)",
        boxShadow: "0 18px 38px rgba(105, 28, 56, 0.22)",
        color: "#fff8f3",
      }}
    >
      <div
        style={{
          position: "relative",
          padding: compact ? "0.95rem 1rem 0.85rem" : "1.25rem 1.35rem 1.05rem",
          background:
            "radial-gradient(circle at 86% 18%, rgba(245, 158, 11, 0.35) 0%, transparent 56%)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: "0.95rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div
              aria-hidden="true"
              style={{
                width: compact ? 44 : 56,
                height: compact ? 44 : 56,
                borderRadius: "999px",
                flexShrink: 0,
                background:
                  "radial-gradient(circle at center, #f59e0b 0 7px, #fff8f3 7px 9px, #230f1b 9px 19px, #4d2239 20px 21px, #190a13 21px 100%)",
                border: "2px solid rgba(255, 240, 224, 0.4)",
                boxShadow: "0 8px 20px rgba(0, 0, 0, 0.32)",
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: compact ? "0.96rem" : "1.08rem",
                  letterSpacing: "-0.02em",
                  color: "#fffaf6",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {isAd ? `Ad · ${activeSlot.creative?.title || activeSlot.slotType}` : manifest.title || title || "Track"}
              </div>
              <div style={{ fontSize: "0.76rem", color: "#ffd9c2", marginTop: 2, fontWeight: 600 }}>
                {isAd
                  ? "Sponsored audio"
                  : `${fmt} audio${isHookMode ? ` · Intro hook (0:00–0:${String(hookLimit).padStart(2, "0")})` : " · Full track"}`}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {isAd ? (
              canSkip ? (
                <button type="button" className="btn btn-sm btn-secondary" onClick={finishAd}>
                  Skip ad
                </button>
              ) : (
                <span style={{ fontSize: "0.78rem", color: "#ffd9c2" }}>Skip in {skipRemaining}s</span>
              )
            ) : null}
            {phase === "done" ? (
              <button type="button" className="btn btn-sm btn-primary" onClick={replayContent}>
                {hookEnded ? "Replay intro" : "Replay track"}
              </button>
            ) : null}
          </div>
        </div>

        {/* Decorative sunset equalizer wave */}
        <div
          aria-hidden="true"
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 4,
            height: compact ? 26 : 34,
            marginBottom: "0.85rem",
            opacity: 0.72,
          }}
        >
          {WAVE_BARS.map((h, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: `${h}%`,
                borderRadius: 999,
                background:
                  i % 3 === 0
                    ? "linear-gradient(180deg, #fde68a 0%, #f59e0b 100%)"
                    : "linear-gradient(180deg, #ffccb3 0%, #f26b5b 100%)",
              }}
            />
          ))}
        </div>

        <audio
          key={`${isAd ? `ad-${activeSlot?.slotId}` : `content-${manifest.videoId}`}-${primarySrc || "none"}`}
          ref={audioRef}
          controls={!isAd}
          preload="metadata"
          muted={isAd}
          style={{ width: "100%", height: 42, display: "block", borderRadius: 999 }}
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={() => {
            if (phase === "ad" && audioRef.current?.paused) {
              const p = audioRef.current.play();
              if (p && typeof p.catch === "function") p.catch(() => finishAd());
            }
          }}
          onPause={() => {
            lastAdTickRef.current = 0;
          }}
          onTimeUpdate={() => {
            if (phase === "ad") onAdTime();
            if (phase === "content") onContentTime();
          }}
          onEnded={onEnded}
          onError={onError}
        >
          {resolvedSources.map((s) => (
            <source key={s.src} src={s.src} type={s.type || guessAudioMime(s.src)} />
          ))}
        </audio>
      </div>
    </div>
  );
}
