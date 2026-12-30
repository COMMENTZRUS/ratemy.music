"use client";

import { useState } from "react";
import Link from "next/link";
import { videoThreadTarget } from "@/lib/commentProtocol/target";
import { pickPanoramaPlaybackId } from "@/lib/panoramaMarket";
import { extractYouTubeVideoId, youtubeThumbnailUrl } from "@/lib/videoSource";
import { VideoCommentPool } from "@/components/VideoCommentPool";
import PanoramaCreatorVideo from "@/components/PanoramaCreatorVideo";
import styles from "@/app/v2/v2.module.css";

function trackFormatLabel(blobUrl) {
  const clean = String(blobUrl || "").split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".wav")) return "WAV";
  if (clean.endsWith(".flac")) return "FLAC";
  if (clean.endsWith(".m4a")) return "M4A";
  if (clean.endsWith(".ogg")) return "OGG";
  if (clean.endsWith(".mp3")) return "MP3";
  return "AUDIO";
}

function SunsetMusicCardTile({ blobUrl }) {
  const fmt = trackFormatLabel(blobUrl);
  return (
    <div className={styles.audioCoverTile}>
      <svg className={styles.audioCoverNotes} viewBox="0 0 320 180" fill="none" aria-hidden="true">
        <text x="26" y="54" fill="#fffaf6" fontSize="38">♪</text>
        <text x="256" y="64" fill="#fffaf6" fontSize="42">♫</text>
        <text x="64" y="148" fill="#fffaf6" fontSize="32">♩</text>
        <text x="220" y="152" fill="#fffaf6" fontSize="34">♪</text>
        <text x="150" y="42" fill="#fffaf6" fontSize="26">♫</text>
      </svg>
      <span className={styles.audioFormatBadge}>{fmt}</span>
    </div>
  );
}

export function LatestCutsShowcase({
  discoverLoading,
  discoverVideos,
  copiedKey,
  copyText,
  openWatchVideo,
  onSeeAll,
}) {
  return (
    <section aria-label="Recent tracks looking for feedback">
      <div className={styles.sectionBar}>
        <div>
          <h2 className={styles.sectionTitle}>Latest tracks looking for feedback</h2>
          <p className={styles.sectionHint}>Listen, drop honest critiques, and earn USDC bounties.</p>
        </div>
        {discoverVideos.length > 0 ? (
          <button
            type="button"
            className={`${styles.btnSecondary} ${styles.btnSm}`}
            onClick={onSeeAll}
          >
            See all ({discoverVideos.length}) →
          </button>
        ) : null}
      </div>

      {discoverLoading ? (
        <div className={styles.emptyState}>Loading recent tracks…</div>
      ) : discoverVideos.length === 0 ? (
        <div className={styles.emptyState}>
          <strong>No public tracks yet.</strong> Drop your first demo above to kick things off!
        </div>
      ) : (
        <div className={styles.videoGrid}>
          {discoverVideos.slice(0, 4).map((v) => {
            const shareUrl = videoThreadTarget(v.id).id;
            const ytId = extractYouTubeVideoId(v.blob_url);
            return (
              <article key={v.id} className={styles.videoCard}>
                <button
                  type="button"
                  className={styles.thumbWrap}
                  style={{ width: "100%", padding: 0, border: 0, display: "block", textAlign: "left" }}
                  aria-label={`Listen to ${v.title || "track"}`}
                  onClick={() => openWatchVideo(v)}
                >
                  {ytId ? (
                    <img className={styles.thumbVideo} src={youtubeThumbnailUrl(ytId)} alt={v.title} />
                  ) : (
                    <SunsetMusicCardTile blobUrl={v.blob_url} />
                  )}
                  {ytId ? <span className={styles.ytBadge}>YouTube</span> : null}
                  <span className={styles.thumbPlay}>
                    <span className={styles.playCircle} aria-hidden="true">
                      ▶
                    </span>
                  </span>
                </button>
                <div className={styles.cardBody}>
                  <h3 className={styles.cardTitle}>{v.title}</h3>
                  {v.creator_handle ? <div className={styles.cardMeta}>by {v.creator_handle}</div> : null}
                  {v.description ? <p className={styles.cardDesc}>{v.description}</p> : null}
                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={`${styles.btnPrimary} ${styles.btnSm}`}
                      onClick={() => openWatchVideo(v)}
                    >
                      Listen &amp; comment
                    </button>
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.btnSm}`}
                      onClick={() => copyText(`card-${v.id}`, shareUrl, "Track link")}
                    >
                      {copiedKey === `card-${v.id}` ? "Copied ✓" : "Copy link"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function StudioWatchView({
  activeWatchVideo,
  setActiveWatchVideo,
  discoverLoading,
  discoverVideos,
  myVideoIdSet,
  confirmDeleteVideoId,
  setConfirmDeleteVideoId,
  deletingVideoId,
  handleDeleteVideo,
  copiedKey,
  copyText,
  openWatchVideo,
  onPostNew,
}) {
  const [seekReq, setSeekReq] = useState(null);
  return (
    <section>
      {activeWatchVideo ? (
        <div className={styles.theater}>
          <div className={styles.theaterHead}>
            <div>
              <h2 className={styles.theaterTitle}>{activeWatchVideo.title}</h2>
              <div className={styles.cardMeta}>
                {activeWatchVideo.creator_handle ? `by ${activeWatchVideo.creator_handle}` : "Artist demo"}
              </div>
              {activeWatchVideo.description ? (
                <p style={{ margin: "0.45rem 0 0", fontSize: "0.92rem", color: "#5e3341" }}>
                  {activeWatchVideo.description}
                </p>
              ) : null}
            </div>
            <div className={styles.pillRow}>
              <button
                type="button"
                className={`${styles.btnSecondary} ${styles.btnSm}`}
                onClick={() =>
                  copyText(
                    `theater-${activeWatchVideo.id}`,
                    videoThreadTarget(activeWatchVideo.id).id,
                    "Track link",
                  )
                }
              >
                {copiedKey === `theater-${activeWatchVideo.id}` ? "Copied ✓" : "Copy link"}
              </button>
              <Link
                href={`/tracks/${encodeURIComponent(activeWatchVideo.id)}`}
                className={`${styles.btnPrimary} ${styles.btnSm}`}
              >
                Open Prize Pool &amp; Comment →
              </Link>
              {myVideoIdSet.has(activeWatchVideo.id) ? (
                confirmDeleteVideoId === activeWatchVideo.id ? (
                  <>
                    <button
                      type="button"
                      className={`${styles.btnDanger} ${styles.btnSm}`}
                      disabled={deletingVideoId === activeWatchVideo.id}
                      onClick={() => handleDeleteVideo(activeWatchVideo)}
                    >
                      {deletingVideoId === activeWatchVideo.id ? "Deleting…" : "Confirm delete"}
                    </button>
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.btnSm}`}
                      disabled={deletingVideoId === activeWatchVideo.id}
                      onClick={() => setConfirmDeleteVideoId("")}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={`${styles.btnDanger} ${styles.btnSm}`}
                    onClick={() => setConfirmDeleteVideoId(activeWatchVideo.id)}
                  >
                    Delete track
                  </button>
                )
              ) : null}
              <button
                type="button"
                className={`${styles.btnSecondary} ${styles.btnSm}`}
                onClick={() => setActiveWatchVideo(null)}
              >
                Close
              </button>
            </div>
          </div>

          <PanoramaCreatorVideo
            key={activeWatchVideo.id}
            compact
            panoramaVideoId={pickPanoramaPlaybackId(activeWatchVideo)}
            rmvVideoId={activeWatchVideo.id}
            fallbackBlobUrl={activeWatchVideo.blob_url || ""}
            title={activeWatchVideo.title}
            seekToSeconds={seekReq}
          />

          <div style={{ marginTop: "1rem" }}>
            <VideoCommentPool
              key={activeWatchVideo.id}
              videoId={activeWatchVideo.id}
              videoTitle={activeWatchVideo.title}
              shareUrl={videoThreadTarget(activeWatchVideo.id).id}
              isOwner={myVideoIdSet.has(activeWatchVideo.id)}
              onSeekSeconds={(sec) => setSeekReq({ seconds: sec, nonce: Date.now() })}
            />
          </div>
        </div>
      ) : null}

      <div className={styles.sectionBar}>
        <div>
          <h1 className={styles.sectionTitle} style={{ fontSize: "1.65rem" }}>
            Listen &amp; Comment
          </h1>
          <p className={styles.sectionHint}>Pick any track to listen and leave feedback right underneath.</p>
        </div>
        <button
          type="button"
          className={`${styles.btnPrimary} ${styles.btnSm}`}
          onClick={onPostNew}
        >
          + Post a track
        </button>
      </div>

      {discoverLoading ? (
        <div className={styles.emptyState}>Loading public tracks…</div>
      ) : discoverVideos.length === 0 ? (
        <div className={styles.emptyState}>
          <p style={{ margin: "0 0 0.9rem" }}>No public tracks have been shared yet.</p>
          <button type="button" className={styles.btnPrimary} onClick={onPostNew}>
            Upload the first track
          </button>
        </div>
      ) : (
        <div className={styles.videoGrid}>
          {discoverVideos.map((v) => {
            const shareUrl = videoThreadTarget(v.id).id;
            const isSelected = activeWatchVideo?.id === v.id;
            const ytId = extractYouTubeVideoId(v.blob_url);
            return (
              <article key={v.id} className={styles.videoCard}>
                <button
                  type="button"
                  className={styles.thumbWrap}
                  style={{ width: "100%", padding: 0, border: 0, display: "block", textAlign: "left" }}
                  aria-label={`Listen to ${v.title || "track"}`}
                  onClick={() => openWatchVideo(v)}
                >
                  {ytId ? (
                    <img className={styles.thumbVideo} src={youtubeThumbnailUrl(ytId)} alt={v.title} />
                  ) : (
                    <SunsetMusicCardTile blobUrl={v.blob_url} />
                  )}
                  {ytId ? <span className={styles.ytBadge}>YouTube</span> : null}
                  <span className={styles.thumbPlay}>
                    <span className={styles.playCircle} aria-hidden="true">
                      ▶
                    </span>
                  </span>
                </button>
                <div className={styles.cardBody}>
                  <h3 className={styles.cardTitle}>{v.title}</h3>
                  {v.creator_handle ? <div className={styles.cardMeta}>by {v.creator_handle}</div> : null}
                  {v.description ? <p className={styles.cardDesc}>{v.description}</p> : null}
                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={`${styles.btnPrimary} ${styles.btnSm}`}
                      onClick={() => openWatchVideo(v)}
                    >
                      {isSelected ? "Listening now" : "Listen & comment"}
                    </button>
                    <button
                      type="button"
                      className={`${styles.btnSecondary} ${styles.btnSm}`}
                      onClick={() => copyText(`watch-${v.id}`, shareUrl, "Track link")}
                    >
                      {copiedKey === `watch-${v.id}` ? "Copied ✓" : "Copy link"}
                    </button>
                    {myVideoIdSet.has(v.id) ? (
                      confirmDeleteVideoId === v.id ? (
                        <>
                          <button
                            type="button"
                            className={`${styles.btnDanger} ${styles.btnSm}`}
                            disabled={deletingVideoId === v.id}
                            onClick={() => handleDeleteVideo(v)}
                          >
                            {deletingVideoId === v.id ? "Deleting…" : "Confirm"}
                          </button>
                          <button
                            type="button"
                            className={`${styles.btnSecondary} ${styles.btnSm}`}
                            disabled={deletingVideoId === v.id}
                            onClick={() => setConfirmDeleteVideoId("")}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={`${styles.btnDanger} ${styles.btnSm}`}
                          onClick={() => setConfirmDeleteVideoId(v.id)}
                        >
                          Delete
                        </button>
                      )
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
