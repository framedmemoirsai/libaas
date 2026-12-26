// Which saved outfit is planned for which day, and the note scribbled on each one. Kept on this device.
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

const PLAN = "cs_plan";
const NOTES = "cs_notes";

function read(key: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}
function write(key: string, value: Record<string, string>) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: it lasts until the page closes */
  }
}

export const plannedFor = (day: string): string | undefined => read(PLAN)[day];
export const daysPlanned = (outfitId: string) => Object.entries(read(PLAN)).filter(([, id]) => id === outfitId).map(([d]) => d);
export function planDay(day: string, outfitId: string | null) {
  const all = read(PLAN);
  if (outfitId) all[day] = outfitId;
  else delete all[day];
  write(PLAN, all);
}

export const noteFor = (outfitId: string) => read(NOTES)[outfitId] ?? "";
export function saveNote(outfitId: string, text: string) {
  write(NOTES, { ...read(NOTES), [outfitId]: text });
}
