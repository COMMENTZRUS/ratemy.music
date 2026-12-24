const MARGIN_NOTES = [
  { id: "n1", side: "left", x: "5.5%", top: "74%", dur: "24s", delay: "0s", size: 22, kind: "beamed" },
  { id: "n2", side: "left", x: "11.5%", top: "82%", dur: "29s", delay: "-9s", size: 17, kind: "quarter" },
  { id: "n3", side: "left", x: "15.5%", top: "68%", dur: "21s", delay: "-14s", size: 14, kind: "spark" },
  { id: "n4", side: "left", x: "7.8%", top: "58%", dur: "26s", delay: "-5s", size: 19, kind: "eighth" },
  { id: "n5", side: "right", x: "6.2%", top: "76%", dur: "23s", delay: "-3s", size: 23, kind: "beamed" },
  { id: "n6", side: "right", x: "12.2%", top: "84%", dur: "28s", delay: "-12s", size: 18, kind: "eighth" },
  { id: "n7", side: "right", x: "16%", top: "66%", dur: "20s", delay: "-7s", size: 14, kind: "spark" },
  { id: "n8", side: "right", x: "8.8%", top: "56%", dur: "27s", delay: "-18s", size: 18, kind: "quarter" },
];

function NoteGlyph({ kind }) {
  if (kind === "beamed") {
    return (
      <svg viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
        <path d="M10.5 6.2c-.3.1-.5.4-.5.7v12.1a3.4 3.4 0 1 0 1.8 3V11.2l10-2.5v8.2a3.4 3.4 0 1 0 1.8 3V4.5c0-.6-.5-1-1.1-.8l-12 2.5Z" />
      </svg>
    );
  }
  if (kind === "eighth") {
    return (
      <svg viewBox="0 0 24 26" fill="currentColor" aria-hidden="true">
        <path d="M13 3.2v13.2a3.6 3.6 0 1 0 1.9 3.2V8.8c2.6.9 4.5 2.7 4.2 5.4-.1.5.5.8.9.4 1.8-2.3 1.2-6.5-2.6-8.4-1.3-.7-2.2-1.7-2.6-3-.2-.7-1.8-.8-1.8 0Z" />
      </svg>
    );
  }
  if (kind === "spark") {
    return (
      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M10 1.5c.7 4.6 3.9 7.8 8.5 8.5-4.6.7-7.8 3.9-8.5 8.5-.7-4.6-3.9-7.8-8.5-8.5 4.6-.7 7.8-3.9 8.5-8.5Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 22 26" fill="currentColor" aria-hidden="true">
      <path d="M13 3v14.1a3.6 3.6 0 1 0 1.8 3.1V3H13Z" />
    </svg>
  );
}

export function SunsetSoundscapeBg() {
  return (
    <div className="rmm-ambient" aria-hidden="true">
      {/* Subtle rotating vinyl groove halo perched behind the setting vinyl sun */}
      <div className="rmm-vinyl-halo">
        <svg className="rmm-vinyl-svg" viewBox="0 0 600 600" fill="none">
          <defs>
            <radialGradient id="rmmSunHaloGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff4d6" stopOpacity="0.34" />
              <stop offset="52%" stopColor="#ffd18a" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#ff9b7a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="300" cy="300" r="285" fill="url(#rmmSunHaloGrad)" />
          <circle cx="300" cy="300" r="272" stroke="rgba(255, 245, 224, 0.28)" strokeWidth="1" strokeDasharray="36 18 110 22" />
          <circle cx="300" cy="300" r="246" stroke="rgba(255, 234, 194, 0.34)" strokeWidth="1.2" strokeDasharray="120 28 48 18" />
          <circle cx="300" cy="300" r="218" stroke="rgba(255, 248, 232, 0.24)" strokeWidth="0.9" strokeDasharray="64 16 140 24" />
          <circle cx="300" cy="300" r="190" stroke="rgba(255, 224, 174, 0.32)" strokeWidth="1.1" strokeDasharray="90 22 30 14" />
          <circle cx="300" cy="300" r="162" stroke="rgba(255, 246, 228, 0.26)" strokeWidth="0.9" strokeDasharray="150 30" />
          <circle cx="300" cy="300" r="134" stroke="rgba(255, 232, 186, 0.3)" strokeWidth="1.2" strokeDasharray="48 16 80 18" />
        </svg>
      </div>

      {/* Left outer harmonic staff ribbon */}
      <svg className="rmm-wave-ribbon rmm-wave-left" viewBox="0 0 360 520" fill="none" preserveAspectRatio="none">
        <path d="M-20 40 C 80 110, 42 220, 162 280 S 250 405, 340 430" stroke="rgba(255, 248, 236, 0.42)" strokeWidth="1.15" />
        <path d="M-20 58 C 76 128, 48 236, 168 294 S 252 418, 346 442" stroke="rgba(255, 238, 206, 0.34)" strokeWidth="1" />
        <path d="M-20 76 C 72 146, 54 252, 174 308 S 254 431, 352 454" stroke="rgba(255, 248, 236, 0.28)" strokeWidth="0.95" />
        <path d="M-20 94 C 68 164, 60 268, 180 322 S 256 444, 356 466" stroke="rgba(255, 224, 182, 0.24)" strokeWidth="0.9" />
        <path d="M-20 112 C 64 182, 66 284, 186 336 S 258 457, 360 478" stroke="rgba(255, 248, 236, 0.18)" strokeWidth="0.85" />
      </svg>

      {/* Right outer harmonic staff ribbon */}
      <svg className="rmm-wave-ribbon rmm-wave-right" viewBox="0 0 360 520" fill="none" preserveAspectRatio="none">
        <path d="M380 40 C 280 110, 318 220, 198 280 S 110 405, 20 430" stroke="rgba(255, 248, 236, 0.42)" strokeWidth="1.15" />
        <path d="M380 58 C 284 128, 312 236, 192 294 S 108 418, 14 442" stroke="rgba(255, 238, 206, 0.34)" strokeWidth="1" />
        <path d="M380 76 C 288 146, 306 252, 186 308 S 106 431, 8 454" stroke="rgba(255, 248, 236, 0.28)" strokeWidth="0.95" />
        <path d="M380 94 C 292 164, 300 268, 180 322 S 104 444, 4 466" stroke="rgba(255, 224, 182, 0.24)" strokeWidth="0.9" />
        <path d="M380 112 C 296 182, 294 284, 174 336 S 102 457, 0 478" stroke="rgba(255, 248, 236, 0.18)" strokeWidth="0.85" />
      </svg>

      {/* Outer-margin luminous floating music notes & golden motes */}
      <div className="rmm-notes-layer">
        {MARGIN_NOTES.map((note) => (
          <span
            key={note.id}
            className={`rmm-note rmm-note-${note.side}`}
            style={{
              [note.side]: note.x,
              top: note.top,
              width: `${note.size}px`,
              height: `${note.size}px`,
              animationDuration: note.dur,
              animationDelay: note.delay,
            }}
          >
            <NoteGlyph kind={note.kind} />
          </span>
        ))}
      </div>
    </div>
  );
}
