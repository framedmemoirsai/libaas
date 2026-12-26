"use client";
import { CATEGORIES, CATEGORY_LABEL, FABRICS, SEASONS, type GarmentDraft } from "@/lib/types";

export const EMPTY_DRAFT: GarmentDraft = {
  name: "",
  category: "top",
  color_name: "",
  color_hex: "#E7E1D6",
  fabric_class: "cotton",
  pattern: "solid",
  formality: 3,
  season: "all",
  notes: "",
};

const FORMALITY = ["Lounge", "Casual", "Smart", "Formal", "Festive"];

export function GarmentForm({ value, onChange }: { value: GarmentDraft; onChange: (v: GarmentDraft) => void }) {
  const set = <K extends keyof GarmentDraft>(k: K, v: GarmentDraft[K]) => onChange({ ...value, [k]: v });
  const label = "mb-1 block text-[13px] text-ink-soft";
  const input = "h-11 w-full rounded-xl border border-line bg-snow px-3 text-[15px] outline-none focus:border-ink";
  const seg = (on: boolean) => `rounded-full px-3 py-1.5 text-[13px] ${on ? "bg-ink text-snow" : "bg-frost text-ink"}`;

  return (
    <div className="space-y-4">
      <div>
        <label className={label} htmlFor="g-name">Name</label>
        <input id="g-name" className={input} value={value.name} placeholder="e.g. olive linen shirt" onChange={(e) => set("name", e.target.value)} />
      </div>
      <div>
        <span className={label}>Category</span>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button type="button" key={c} onClick={() => set("category", c)} className={seg(value.category === c)}>
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <div className="flex-1">
          <label className={label} htmlFor="g-color">Colour</label>
          <input id="g-color" className={input} value={value.color_name} placeholder="ivory" onChange={(e) => set("color_name", e.target.value)} />
        </div>
        <div>
          <span className={label}>Swatch</span>
          <input
            type="color"
            aria-label="Swatch colour"
            value={value.color_hex}
            onChange={(e) => set("color_hex", e.target.value.toUpperCase())}
            className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-snow p-1"
          />
        </div>
      </div>
      <div className="flex gap-3">
        <div className="flex-1">
          <label className={label} htmlFor="g-fabric">Fabric</label>
          <select id="g-fabric" className={input} value={value.fabric_class} onChange={(e) => set("fabric_class", e.target.value as GarmentDraft["fabric_class"])}>
            {FABRICS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="flex-1">
          <label className={label} htmlFor="g-season">Season</label>
          <select id="g-season" className={input} value={value.season} onChange={(e) => set("season", e.target.value as GarmentDraft["season"])}>
            {SEASONS.map((s) => <option key={s} value={s}>{s === "all" ? "all-season" : s}</option>)}
          </select>
        </div>
      </div>
      <div>
        <span className={label}>Formality</span>
        <div className="flex gap-1.5">
          {FORMALITY.map((f, i) => (
            <button type="button" key={f} onClick={() => set("formality", i + 1)} className={`${seg(value.formality === i + 1)} flex-1`}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <div className="flex-1">
          <label className={label} htmlFor="g-pattern">Pattern</label>
          <input id="g-pattern" className={input} value={value.pattern} onChange={(e) => set("pattern", e.target.value)} />
        </div>
        <div className="flex-[1.4]">
          <label className={label} htmlFor="g-notes">Notes</label>
          <input id="g-notes" className={input} value={value.notes} placeholder="slim fit, mandarin collar" onChange={(e) => set("notes", e.target.value)} />
        </div>
      </div>
    </div>
  );
}
