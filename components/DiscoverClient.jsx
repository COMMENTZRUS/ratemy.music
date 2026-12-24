"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PanoramaCreatorVideo from "@/components/PanoramaCreatorVideo";
import { VideoCommentPool } from "@/components/VideoCommentPool";
import { SiteHeader } from "@/components/SiteHeader";
import { pickPanoramaPlaybackId } from "@/lib/panoramaMarket";
import { videoThreadTarget } from "@/lib/commentProtocol/target";

export function DiscoverClient() {
  const [videos, setVideos] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [playingId, setPlayingId] = useState("");
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const [vRes, rRes] = await Promise.all([
          fetch("/api/discover/videos", { signal: ac.signal }),
          fetch("/api/discover/reviewers", { signal: ac.signal }),
        ]);
        if (ac.signal.aborted) return;
        const vj = await vRes.json().catch(() => ({}));
        const rj = await rRes.json().catch(() => ({}));
        const errors = [];
        if (!vRes.ok) errors.push(vj.error || "Could not load public tracks");
        if (!rRes.ok) errors.push(rj.error || "Could not load listener leaderboard");
        if (errors.length) setErr(errors.join(" · "));
        setVideos(vj.videos || []);
        setReviewers(rj.reviewers || []);
      } catch (e) {
        if (!ac.signal.aborted) setErr(e?.message || "Load failed");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, []);

  return (
    <main className="site">
      <SiteHeader />
      <h1>Discover</h1>
      <p className="muted">
        Public demos and mixes shared by artists, plus top community listeners ranked by completed critiques.
      </p>
      {err ? (
        <p className="msg error" role="alert">
          {err}
        </p>
      ) : null}

      <section className="panel" style={{ marginTop: "1rem" }}>
        <h2>Public tracks</h2>
        {loading ? (
          <p className="muted">Loading public tracks…</p>
        ) : videos.length === 0 ? (
          <p className="muted">No public tracks yet — artists can publish demos from the My Tracks tab.</p>
        ) : (
          videos.map((v) => {
            const panoramaId = pickPanoramaPlaybackId(v);
            const blobUrl = v.blob_url || "";
            const isPlaying = playingId === v.id;
            const shareUrl = videoThreadTarget(v.id).id;
            const trackHref = `/tracks/${encodeURIComponent(v.id)}`;
            return (
              <div key={v.id} className="item-card">
                <div className="item-card__head">
                  <div>
                    <Link href={trackHref} style={{ textDecoration: "none", color: "inherit" }}>
                      <strong>{v.title}</strong>
                    </Link>
                    {v.creator_handle ? (
                      <span className="muted" style={{ marginLeft: 8 }}>
                        by {v.creator_handle}
                      </span>
                    ) : null}
                    {v.description ? (
                      <p className="muted" style={{ margin: "0.25rem 0 0" }}>
                        {v.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="cta-row">
                    <Link href={trackHref} className="btn btn-sm btn-primary">
                      Open Prize Pool &amp; Comment →
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => setPlayingId(isPlaying ? "" : v.id)}
                    >
                      {isPlaying ? "Hide preview" : "Quick listen"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={async () => {
                        if (typeof navigator === "undefined" || !navigator.clipboard) return;
                        try {
                          await navigator.clipboard.writeText(shareUrl);
                          setCopiedId(v.id);
                          window.setTimeout(() => {
                            setCopiedId((curr) => (curr === v.id ? "" : curr));
                          }, 1800);
                        } catch {
                          // ignore clipboard errors
                        }
                      }}
                    >
                      {copiedId === v.id ? "Link copied ✓" : "Copy link"}
                    </button>
                  </div>
                </div>
                {isPlaying ? (
                  <>
                    <PanoramaCreatorVideo
                      compact
                      panoramaVideoId={panoramaId}
                      rmvVideoId={v.id}
                      fallbackBlobUrl={blobUrl}
                      title={v.title}
                    />
                    <div className="cta-row" style={{ margin: "0.75rem 0" }}>
                      <Link href={trackHref} className="btn btn-sm btn-primary">
                        Open Prize Pool &amp; Comment →
                      </Link>
                    </div>
                    <div style={{ marginTop: "0.75rem" }}>
                      <VideoCommentPool
                        key={v.id}
                        videoId={v.id}
                        videoTitle={v.title}
                        shareUrl={shareUrl}
                      />
                    </div>
                  </>
                ) : null}
              </div>
            );
          })
        )}
      </section>

      <section className="panel" style={{ marginTop: "1rem" }}>
        <h2>Listener leaderboard</h2>
        {loading ? (
          <p className="muted">Loading leaderboard…</p>
        ) : reviewers.length === 0 ? (
          <p className="muted">No listener stats yet.</p>
        ) : (
          <ol>
            {reviewers.map((r, i) => (
              <li key={`${r.handle || "rev"}-${i}`} style={{ marginBottom: "0.4rem" }}>
                <strong>{r.handle || "listener"}</strong> — {r.reviews_completed ?? 0} reviews · credibility{" "}
                {Number(r.credibility_score ?? 0).toFixed(1)}
                {r.specialties ? <span className="muted"> · {r.specialties}</span> : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
