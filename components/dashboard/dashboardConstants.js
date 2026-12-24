export const SCORE_DIMS = [
  { key: "hook", label: "Hook / Intro" },
  { key: "mix", label: "Mix & Production" },
  { key: "melody", label: "Vocals / Melody" },
  { key: "vibe", label: "Vibe & Emotion" },
  { key: "replay", label: "Replay Value" },
];

export const DEFAULT_SCORES = { hook: 3, mix: 3, melody: 3, vibe: 3, replay: 3 };

export const TABS = [
  { id: "publish", label: "Publish Track Link" },
  { id: "videos", label: "My Tracks" },
  { id: "requests", label: "Requests & A/B" },
  { id: "queue", label: "Review Queue" },
  { id: "thumbnails", label: "Cover Art Tests" },
  { id: "payouts", label: "Payouts & Profile" },
];

export async function createServerSession(payload) {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Session creation failed");
  }
}
