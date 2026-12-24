import { z } from "zod";

const DIMS = ["hook", "mix", "melody", "vibe", "replay"];

const aiResponseSchema = z.object({
  topIssues: z.array(z.string()).max(5).default([]),
  topStrengths: z.array(z.string()).max(5).default([]),
  suggestedEdits: z.array(z.string()).max(5).default([]),
  clusters: z
    .array(
      z.object({
        label: z.string(),
        hint: z.string().optional(),
        reviewIndices: z.array(z.number().int()).optional(),
      }),
    )
    .max(8)
    .default([]),
});

function compositeScore(review) {
  const sc = review?.scores && typeof review.scores === "object" ? review.scores : {};
  let sum = 0;
  let n = 0;
  for (const d of DIMS) {
    const v = Number(sc[d]);
    if (Number.isFinite(v) && v > 0) {
      sum += v;
      n += 1;
    }
  }
  return n > 0 ? sum / n : null;
}

function avgScores(reviews) {
  const acc = Object.fromEntries(DIMS.map((d) => [d, { sum: 0, n: 0 }]));
  for (const r of reviews) {
    const sc = r.scores && typeof r.scores === "object" ? r.scores : {};
    for (const d of DIMS) {
      const v = Number(sc[d]);
      if (Number.isFinite(v) && v > 0) {
        acc[d].sum += v;
        acc[d].n += 1;
      }
    }
  }
  return Object.fromEntries(
    DIMS.map((d) => [d, acc[d].n ? Math.round((acc[d].sum / acc[d].n) * 10) / 10 : null]),
  );
}

function heuristicSummary(reviews) {
  const scored = reviews
    .map((r, idx) => ({ r, idx, score: compositeScore(r) }))
    .filter((x) => x.score !== null);

  // Partition strictly so the same review never appears in both topIssues and topStrengths
  const issuePool = scored
    .filter((x) => x.score < 3.5)
    .sort((a, b) => a.score - b.score)
    .slice(0, 5);
  const strengthPool = scored
    .filter((x) => x.score >= 3.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const excerpt = (body) => {
    const t = String(body || "").trim();
    return t.length > 220 ? `${t.slice(0, 220)}…` : t;
  };

  const topIssues = issuePool.map(
    (x) => `Score ${x.score.toFixed(1)}/5 — ${excerpt(x.r.body)}`,
  );
  const topStrengths = strengthPool.map(
    (x) => `Score ${x.score.toFixed(1)}/5 — ${excerpt(x.r.body)}`,
  );

  const avgs = avgScores(reviews);
  const suggested = [];
  if (avgs.hook !== null && avgs.hook < 3.5) {
    suggested.push("Tighten the intro seconds to land the main hook or groove faster.");
  }
  if (avgs.mix !== null && avgs.mix < 3.5) {
    suggested.push("Clean up low-end clarity and rebalance vocal/lead levels in the mix.");
  }
  if (avgs.melody !== null && avgs.melody < 3.5) {
    suggested.push("Make the vocal top-line or main melodic motif stand out earlier.");
  }
  if (avgs.vibe !== null && avgs.vibe < 3.5) {
    suggested.push("Introduce stronger emotional dynamics or harmony lift before the chorus.");
  }
  if (avgs.replay !== null && avgs.replay < 3.5) {
    suggested.push("Sharpen the chorus payoff or outro loop to boost replay value.");
  }
  if (!suggested.length) {
    suggested.push("Scores are strong across dimensions; test an alternate mix or intro in an A/B campaign.");
  }

  const clusters = [
    { label: "Hook / intro", hint: "Review `hook` ratings alongside `keep_watching` (keep listening) votes." },
    { label: "Mix & production", hint: "Look for timestamped notes on EQ, loudness, drums, or vocal balance." },
    { label: "Melody & replay value", hint: "Verify listeners remember the chorus and would add this track to a playlist." },
  ];

  return {
    source: "heuristic",
    topIssues,
    topStrengths,
    suggestedEdits: suggested.slice(0, 5),
    clusters,
    averages: avgs,
  };
}

async function openAiSummarize(reviews) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const compact = reviews
    .map(
      (r, i) =>
        `--- Review ${i + 1} ---\nScores: ${JSON.stringify(r.scores || {})}\nKeep listening: ${r.keep_watching || r.keepWatching || "n/a"}\n${String(r.body || "").slice(0, 1200)}`,
    )
    .join("\n\n")
    .slice(0, 24000);

  let res;
  try {
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model: process.env.OPENAI_SUMMARY_MODEL || "gpt-4o-mini",
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "You summarize music track peer reviews for artists and producers. Output strict JSON with keys: topIssues (string array max 5), topStrengths (string array max 5), suggestedEdits (string array max 5), clusters (array of {label, reviewIndices}).",
          },
          { role: "user", content: compact },
        ],
        response_format: { type: "json_object" },
      }),
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (!text) return null;
  try {
    const validated = aiResponseSchema.safeParse(JSON.parse(text));
    if (!validated.success) return null;
    return {
      source: "openai",
      ...validated.data,
      averages: avgScores(reviews),
    };
  } catch {
    return null;
  }
}

export async function summarizeReviewSet(reviews) {
  if (!reviews?.length) {
    return {
      source: "none",
      topIssues: [],
      topStrengths: [],
      suggestedEdits: [],
      clusters: [],
      averages: avgScores([]),
    };
  }
  const ai = await openAiSummarize(reviews);
  if (ai) return ai;
  return heuristicSummary(reviews);
}
