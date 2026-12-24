const SCORE_DIMS = ["hook", "mix", "melody", "vibe", "replay"];

function formatSeconds(totalSec) {
  const sec = Math.max(1, Math.round(Number(totalSec) || 10));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function buildEditSuggestions(reviews, hookSeconds = 10) {
  const dims = {};
  for (const d of SCORE_DIMS) dims[d] = { sum: 0, n: 0 };
  for (const r of reviews || []) {
    const sc = r.scores && typeof r.scores === "object" ? r.scores : {};
    for (const d of SCORE_DIMS) {
      const v = Number(sc[d]);
      if (Number.isFinite(v) && v > 0) {
        dims[d].sum += v;
        dims[d].n += 1;
      }
    }
  }
  const averages = Object.fromEntries(
    SCORE_DIMS.map((d) => [d, dims[d].n ? Math.round((dims[d].sum / dims[d].n) * 100) / 100 : null]),
  );

  const scoredDims = SCORE_DIMS.filter((d) => averages[d] !== null);
  if (!scoredDims.length) {
    return {
      averages,
      suggestions: ["Collect at least one scored review to generate mix & arrangement suggestions."],
      hookWindowSeconds: hookSeconds,
    };
  }

  const weakest = [...scoredDims].sort((a, b) => averages[a] - averages[b])[0];
  const s = [];
  if (averages.hook !== null && averages.hook < 3.5) {
    s.push(
      `Tighten 0:00–${formatSeconds(hookSeconds)}: listeners scored the intro hook low — trim dead air or bring the main motif in sooner.`,
    );
  }
  if (averages.mix !== null && averages.mix < 3.5) {
    s.push("Rebalance low-end mud and vocal/lead presence; mix & production scored below target.");
  }
  if (averages.melody !== null && averages.melody < 3.5) {
    s.push("Sharpen the vocal top-line or lead melody contrast between verse and chorus.");
  }
  if (averages.vibe !== null && averages.vibe < 3.5) {
    s.push("Add dynamic lift (riser, silence drop, or harmony layer) to elevate mood and emotion.");
  }
  if (averages.replay !== null && averages.replay < 3.5) {
    s.push("Give the chorus a more memorable payoff or tighter outro so listeners want to hit replay.");
  }
  if (!s.length) {
    s.push(`Lowest relative dimension: ${weakest} (${averages[weakest]}/5). Polish that axis first based on listener notes.`);
  }
  return { averages, suggestions: s.slice(0, 8), hookWindowSeconds: hookSeconds };
}
