// Speech: tidies what the recogniser heard, and for read-aloud chooses the most natural voice
// the device has and paces the text like speech.

interface Voice {
  name: string;
  lang: string;
}

/** Smoothest first. Anything the device offers as Premium, Enhanced or Natural beats them all. */
const GOOD = ["veena", "isha", "samantha", "ava", "karen", "google uk english female", "google us english", "moira", "tessa", "rishi", "daniel"];
const RICH = /premium|enhanced|natural|neural|siri/i;

export function pickVoice<T extends Voice>(voices: T[]): T | undefined {
  const rank = (v: Voice) => {
    const known = GOOD.findIndex((n) => v.name.toLowerCase().startsWith(n));
    // among equals, an Indian English voice says the names and places best
    const local = v.lang.replace("_", "-") === "en-IN" ? -0.5 : 0;
    return (RICH.test(v.name) ? -100 : known >= 0 ? known : 100) + local;
  };
  return voices.filter((v) => v.lang.toLowerCase().startsWith("en")).sort((a, b) => rank(a) - rank(b))[0];
}

/** One sentence per breath, with symbols written the way they are said. */
export function sentences(parts: (string | null | undefined)[]): string[] {
  return parts
    .filter((p): p is string => !!p)
    .flatMap((p) => p.replace(/°/g, " degrees").replace(/\s*[·—–]\s*/g, ", ").split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Joins the pieces the recogniser heard. Some Android browsers send the whole sentence again
 *  with each new word, so a piece that starts with what came before replaces it. */
export function joinHeard(pieces: string[]): string {
  return pieces.reduce((all, piece) => {
    const next = piece.replace(/\s+/g, " ").trim();
    if (!next) return all;
    const before = all.toLowerCase(), after = next.toLowerCase();
    return !all || after === before || after.startsWith(`${before} `) ? next : `${all} ${next}`;
  }, "");
}
