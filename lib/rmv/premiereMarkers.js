function escapeCsvCell(raw, maxLen = 400) {
  let text = String(raw || "")
    .replace(/\r?\n/g, " ")
    .trim()
    .slice(0, maxLen);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Convert floating seconds into SMPTE HH:MM:SS:00 timecode for NLE marker import. */
export function secondsToSmpte(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:00`;
}

/** Marker list for DAW CSV import (Ableton, Logic Pro, FL Studio, Reaper, Pro Tools). */
export function buildDawCsvMarkers({ trackTitle, videoTitle, reviews }) {
  const title = trackTitle ?? videoTitle ?? "Track";
  const lines = ["Marker Name,Comment,Start Time,Marker Type"];
  let i = 0;
  for (const r of reviews || []) {
    i += 1;
    const timestamps = Array.isArray(r.timestamps) ? r.timestamps : [];
    for (const ts of timestamps) {
      const timecode = secondsToSmpte(ts?.seconds);
      const note = ts?.note || r.body || "";
      lines.push(`${escapeCsvCell(`Review ${i} @ ${timecode}`, 60)},${escapeCsvCell(note, 400)},${timecode},Comment`);
    }
    lines.push(`${escapeCsvCell(`Review ${i}`, 60)},${escapeCsvCell(r.body, 400)},00:00:00:00,Comment`);
  }
  lines.push(`Track,${escapeCsvCell(title, 200)},00:00:00:00,Comment`);
  return lines.join("\n");
}

export const buildPremiereCsvMarkers = buildDawCsvMarkers;
