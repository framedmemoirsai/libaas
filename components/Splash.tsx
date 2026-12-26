// Opening screen: two closed wardrobe doors. One line rises and curls into the hook of the
// "l", the other letters follow, the red dot drops onto the "i", and the doors slide apart.

import { useEffect, useState } from "react";
import { DoorArt } from "./DoorArt";
import { DOT, HOOK_L, LETTERS, VIEW_BOX } from "./Wordmark";

const MIN_MS = 2100; // the dot has landed
const OPEN_MS = 850; // the doors are out of the way

/** The path a pen would take to write the hooked "l": up the stem, round the hook, to the ball. */
const PEN = "M325 0V-1500C325 -1648 516 -1691 516 -1844C516 -2000 430 -2064 310 -2064C200 -2064 118 -1985 131 -1850";

/** What is painted across the doors. Each door draws all of it and shows its own half. */
function Face({ pen }: { pen: string }) {
  return (
    <div className="splash-face door-wood">
      <svg width="264" height="104" viewBox={VIEW_BOX} className="overflow-visible text-[#161314]">
        {/* the "l" is uncovered along the pen's path, starting from its foot */}
        <mask id={pen} maskUnits="userSpaceOnUse" x="0" y="-2200" width="750" height="2250">
          <rect className="splash-foot" x="40" y="-24" width="570" height="40" fill="#fff" />
          <path className="splash-pen" d={PEN} pathLength={1} fill="none" stroke="#fff" strokeWidth="250" strokeLinecap="round" />
        </mask>
        <path d={HOOK_L} fill="currentColor" stroke="currentColor" strokeWidth={12} mask={`url(#${pen})`} />
        {LETTERS.map((d, i) => (
          <path key={i} className="splash-letter" style={{ animationDelay: `${0.8 + i * 0.09}s` }} d={d} fill="currentColor" stroke="currentColor" strokeWidth={12} />
        ))}
        <path className="splash-dot" d={DOT} fill="#e8494a" />
      </svg>
      <p className="splash-caption mt-3 text-[14px] text-ink-soft">Opening your wardrobe</p>
      <span className="splash-caption splash-track mt-7">
        <span />
      </span>
    </div>
  );
}

export function Splash({ ready }: { ready: boolean }) {
  const [waited, setWaited] = useState(false);
  const [gone, setGone] = useState(false);
  const leaving = ready && waited;

  useEffect(() => {
    const t = setTimeout(() => setWaited(true), MIN_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setGone(true), OPEN_MS);
    return () => clearTimeout(t);
  }, [leaving]);

  if (gone) return null;
  return (
    <div role="status" aria-label="Libaas. Opening your wardrobe" className={`fixed inset-0 z-[60] overflow-hidden ${leaving ? "splash-open pointer-events-none" : ""}`}>
      {(["left", "right"] as const).map((side) => (
        <div key={side} aria-hidden className={`splash-door splash-door-${side}`}>
          <Face pen={`splash-pen-${side}`} />
          <div className="door-carving absolute inset-0">
            <div className={`absolute inset-0 ${side === "right" ? "-scale-x-100" : ""}`}>
              <DoorArt id={`splash-${side}`} />
            </div>
          </div>
          <span className="splash-handle" />
        </div>
      ))}
    </div>
  );
}
