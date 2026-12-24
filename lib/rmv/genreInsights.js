/** Static + heuristic music genre intelligence until aggregate SQL is large enough. */
const GENRE = {
  pop: {
    topFailure: "delayed chorus or cluttered vocal pocket",
    topStrength: "instant melodic hook",
    tip: "Hit your signature melodic phrase or vocal hook inside the first 10 seconds.",
  },
  hiphop: {
    topFailure: "muddy sub/kick separation or flat drum bounce",
    topStrength: "cadence & low-end pocket",
    tip: "Check 808 vs kick alignment on phone speakers before finalizing the master.",
  },
  indie: {
    topFailure: "slow intro dynamics or buried lead vocals",
    topStrength: "authentic vibe & emotional arc",
    tip: "Strip one rhythm layer in the verse so the chorus bloom feels bigger.",
  },
  electronic: {
    topFailure: "build-up fatigue or low-impact drop transition",
    topStrength: "sound design & groove energy",
    tip: "Carve a brief 1–2 beat silence or high-pass sweep right before the drop.",
  },
  rnb: {
    topFailure: "over-compressed harmonies masking the lead vocal",
    topStrength: "warmth, pocket & replay value",
    tip: "Leave breathing room in the midrange so intimate vocal ad-libs shine.",
  },
};

export function getGenreInsight(category) {
  const key = String(category || "pop").toLowerCase();
  return GENRE[key] || GENRE.pop;
}
