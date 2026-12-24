"use client";

import { useCallback, useEffect, useState } from "react";

function isSafeImg(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

export function ThumbnailTestsPanel({ flash }) {
  const [myTests, setMyTests] = useState([]);
  const [openTests, setOpenTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  // Creator form state
  const [title, setTitle] = useState("");
  const [goals, setGoals] = useState("");
  const [target, setTarget] = useState(10);
  const [urlA, setUrlA] = useState("");
  const [headA, setHeadA] = useState("");
  const [urlB, setUrlB] = useState("");
  const [headB, setHeadB] = useState("");

  // Reviewer response drafts keyed by testId
  const [picks, setPicks] = useState({});
  const [reasons, setReasons] = useState({});

  const loadTests = useCallback(async (signal) => {
    setLoading(true);
    try {
      const [mRes, oRes] = await Promise.all([
        fetch("/api/thumbnail-tests", { credentials: "include", signal }),
        fetch("/api/thumbnail-tests/open", { credentials: "include", signal }),
      ]);
      if (signal?.aborted) return;
      if (mRes.ok) {
        const mj = await mRes.json();
        setMyTests(mj.tests || []);
      }
      if (oRes.ok) {
        const oj = await oRes.json();
        setOpenTests(oj.tests || []);
      }
    } catch {
      // ignore abort
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void loadTests(ac.signal);
    return () => ac.abort();
  }, [loadTests]);

  async function createTest(e) {
    e.preventDefault();
    if (!title.trim() || !urlA.trim() || !headA.trim() || !urlB.trim() || !headB.trim()) {
      flash("error", "Fill out the test name, both cover art URLs, and both titles.");
      return;
    }
    setBusy("create");
    try {
      const res = await fetch("/api/thumbnail-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          goals: goals.trim(),
          reviewerTarget: Number(target) || 10,
          variants: [
            { label: "A", thumbnailUrl: urlA.trim(), headline: headA.trim() },
            { label: "B", thumbnailUrl: urlB.trim(), headline: headB.trim() },
          ],
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash("error", j.error || "Could not create cover art test.");
      } else {
        setTitle("");
        setGoals("");
        setUrlA("");
        setHeadA("");
        setUrlB("");
        setHeadB("");
        flash("ok", "Cover art + title test published.");
        await loadTests();
      }
    } catch (err) {
      flash("error", err?.message || "Could not create cover art test.");
    } finally {
      setBusy("");
    }
  }

  async function submitVote(testId) {
    const pickedVariantId = picks[testId];
    const body = String(reasons[testId] || "").trim();
    if (!pickedVariantId) {
      flash("error", "Select which cover art + title you would stream.");
      return;
    }
    if (body.length < 5) {
      flash("error", "Add a short explanation (at least 5 characters).");
      return;
    }
    setBusy(`vote:${testId}`);
    try {
      const res = await fetch(`/api/thumbnail-tests/${encodeURIComponent(testId)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pickedVariantId, body }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash("error", j.error || "Could not submit vote.");
      } else {
        setPicks((p) => ({ ...p, [testId]: "" }));
        setReasons((r) => ({ ...r, [testId]: "" }));
        flash("ok", "Vote recorded — thank you!");
        await loadTests();
      }
    } catch (err) {
      flash("error", err?.message || "Could not submit vote.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <section className="panel" style={{ marginBottom: 0 }}>
        <h2>Open cover art + title tests to vote on</h2>
        {loading ? (
          <p className="muted">Loading open tests…</p>
        ) : openTests.length === 0 ? (
          <p className="muted">No open cover art tests from other artists right now.</p>
        ) : (
          openTests.map((t) => {
            const selected = picks[t.id] || "";
            const alreadyVoted = Boolean(t.already_responded);
            return (
              <div key={t.id} className="item-card">
                <div className="item-card__head">
                  <div>
                    <strong>{t.title}</strong>
                    {t.goals ? <p className="muted" style={{ margin: "0.2rem 0 0" }}>{t.goals}</p> : null}
                  </div>
                  <span className={alreadyVoted ? "badge badge--ok" : "badge"}>
                    {alreadyVoted ? "Voted" : `${t.response_count ?? 0} / ${t.reviewer_target ?? 10} votes`}
                  </span>
                </div>

                <div className="thumb-grid">
                  {(t.variants || []).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      disabled={alreadyVoted}
                      onClick={() => setPicks((p) => ({ ...p, [t.id]: v.id }))}
                      className={`thumb-option${selected === v.id ? " thumb-option--selected" : ""}`}
                    >
                      {isSafeImg(v.thumbnail_url) ? (
                        <img src={v.thumbnail_url} alt={`Variant ${v.label}`} />
                      ) : null}
                      <div>
                        <span className="badge" style={{ marginRight: 6 }}>
                          {v.label}
                        </span>
                        <strong>{v.headline}</strong>
                      </div>
                    </button>
                  ))}
                </div>

                {!alreadyVoted ? (
                  <div style={{ marginTop: "0.65rem" }}>
                    <div className="field">
                      <label htmlFor={`tt-why-${t.id}`}>Which cover feels more streamable — and why?</label>
                      <textarea
                        id={`tt-why-${t.id}`}
                        rows={2}
                        value={reasons[t.id] || ""}
                        onChange={(e) => setReasons((r) => ({ ...r, [t.id]: e.target.value }))}
                        placeholder="Mood match, typography, colors, playlist appeal…"
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy === `vote:${t.id}`}
                      onClick={() => submitVote(t.id)}
                    >
                      {busy === `vote:${t.id}` ? "Submitting…" : "Submit vote"}
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </section>

      <section className="panel" style={{ marginBottom: 0 }}>
        <h2>Create cover art + title A/B test</h2>
        <form onSubmit={createTest}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="tt-title">Test name</label>
              <input
                id="tt-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Debut single artwork test"
              />
            </div>
            <div className="field">
              <label htmlFor="tt-target">Target votes</label>
              <input
                id="tt-target"
                type="number"
                min={1}
                max={500}
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="tt-goals">Context / genre (optional)</label>
            <input
              id="tt-goals"
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="e.g. Spotify & Apple Music release for late-night indie pop"
            />
          </div>
          <div className="grid-2">
            <div>
              <div className="field">
                <label htmlFor="tt-url-a">Variant A — Cover art image URL</label>
                <input
                  id="tt-url-a"
                  type="url"
                  value={urlA}
                  onChange={(e) => setUrlA(e.target.value)}
                  placeholder="https://example.com/cover-a.jpg"
                />
              </div>
              <div className="field">
                <label htmlFor="tt-head-a">Variant A — Track title / tagline</label>
                <input
                  id="tt-head-a"
                  value={headA}
                  onChange={(e) => setHeadA(e.target.value)}
                  placeholder="Title / tagline option A"
                />
              </div>
            </div>
            <div>
              <div className="field">
                <label htmlFor="tt-url-b">Variant B — Cover art image URL</label>
                <input
                  id="tt-url-b"
                  type="url"
                  value={urlB}
                  onChange={(e) => setUrlB(e.target.value)}
                  placeholder="https://example.com/cover-b.jpg"
                />
              </div>
              <div className="field">
                <label htmlFor="tt-head-b">Variant B — Track title / tagline</label>
                <input
                  id="tt-head-b"
                  value={headB}
                  onChange={(e) => setHeadB(e.target.value)}
                  placeholder="Title / tagline option B"
                />
              </div>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy === "create"}>
            {busy === "create" ? "Publishing…" : "Publish cover art test"}
          </button>
        </form>
      </section>

      <section className="panel" style={{ marginBottom: 0 }}>
        <h2>My cover art tests</h2>
        {myTests.length === 0 ? (
          <p className="muted">You haven&apos;t created a cover art test yet.</p>
        ) : (
          myTests.map((t) => {
            const total = Number(t.response_count || 0);
            return (
              <div key={t.id} className="item-card">
                <div className="item-card__head">
                  <strong>{t.title}</strong>
                  <span className="badge">
                    {t.status} · {total} / {t.reviewer_target ?? 10} votes
                  </span>
                </div>
                <div className="thumb-grid">
                  {(t.variants || []).map((v) => {
                    const votes = Number(v.vote_count || 0);
                    const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
                    return (
                      <div key={v.id} className="summary-box">
                        {isSafeImg(v.thumbnail_url) ? (
                          <img
                            src={v.thumbnail_url}
                            alt={`Variant ${v.label}`}
                            style={{
                              width: "100%",
                              aspectRatio: "1/1",
                              objectFit: "cover",
                              borderRadius: 6,
                              marginBottom: 6,
                            }}
                          />
                        ) : null}
                        <div>
                          <span className="badge" style={{ marginRight: 6 }}>
                            {v.label}
                          </span>
                          <strong>{v.headline}</strong>
                        </div>
                        <p className="muted" style={{ margin: "0.35rem 0 0" }}>
                          {votes} votes ({pct}%)
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
