// The stylist's mark: a glowing orb that breathes, with coloured light swirling inside (its
// motion is all in globals.css). `VoiceMark` is its listening face: threads that ripple as you speak.

export function LogoMark({ size }: { size: number }) {
  return (
    <span aria-hidden className="orb" style={{ "--orb": `${Math.round(size * 0.84)}px` } as React.CSSProperties}>
      <span className="orb-ball">
        <i />
        <i />
        <i />
        <i />
        <b />
      </span>
    </span>
  );
}

const THREADS = [
  ["M3 50C16 50 20 22 34 24C48 26 50 76 66 74C80 72 84 50 97 50", "#e8494a", 4],
  ["M3 50C16 50 22 74 36 70C50 66 50 30 64 28C78 26 84 50 97 50", "#c9962f", 3.4],
  ["M3 50C18 50 28 36 42 38C54 40 58 66 72 62C82 60 88 50 97 50", "#c0397a", 2.8],
  ["M3 50C20 50 24 62 40 58C54 54 56 40 70 42C82 44 88 50 97 50", "#5e1f2c", 2.2],
] as const;

export function VoiceMark({ width = 160 }: { width?: number }) {
  return (
    <svg width={width} height={width * 0.6} viewBox="0 20 100 60" overflow="visible" aria-hidden>
      {THREADS.map(([d, color, weight], i) => (
        <g key={color} className={`thread thread-${i}`} fill="none" stroke={color} strokeLinecap="round">
          <path d={d} strokeWidth={weight * 2} opacity=".28" />
          <path d={d} strokeWidth={weight * 0.75} />
        </g>
      ))}
    </svg>
  );
}
