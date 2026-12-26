"use client";
// The wardrobe as rails you swipe: one band for each kind of clothing, the middle piece in focus.

import { useEffect, useRef, useState } from "react";
import { api, photoUrl } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABEL, type Category, type Garment, type GarmentDraft } from "@/lib/types";
import { Drawer } from "./Drawer";
import { GarmentForm } from "./GarmentForm";
import { GarmentThumb } from "./GarmentThumb";
import { Icon } from "./icons";

// what a piece is, read from its name; the first match wins
const KINDS: Partial<Record<Category, [string, RegExp][]>> = {
  top: [["Gowns", /gown|dress|lehenga|saree|sari|anarkali/i], ["Kurtis", /kurta|kurti/i], ["Shirts", /shirt(?!.*tee)|blouse/i], ["Tees", /tee|t-shirt|tank/i], ["Knits", /sweater|knit|hoodie|sweatshirt/i]],
  bottom: [["Jeans", /jean|denim/i], ["Trousers", /trouser|chino|pant|cargo/i], ["Skirts", /skirt/i], ["Shorts", /short/i]],
  shoes: [["Heels", /heel|stiletto|pump/i], ["Sneakers", /sneaker|trainer/i], ["Sandals", /sandal|slide|kolhapuri/i], ["Loafers", /loafer|oxford|derby/i], ["Boots", /boot/i], ["Flats", /flat|jutti|mojari/i]],
};
const kindOf = (g: Garment) => KINDS[g.category]?.find(([, re]) => re.test(g.name))?.[0] ?? "Others";

/** A swipeable row. The piece in the middle is the one you can open. */
function Rail({ items, onOpen }: { items: Garment[]; onOpen: (g: Garment) => void }) {
  const ref = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const focus = Math.min(at, items.length - 1);

  function centre(i: number, smooth = true) {
    const el = ref.current?.children[i] as HTMLElement | undefined;
    if (el && ref.current) ref.current.scrollTo({ left: el.offsetLeft - (ref.current.clientWidth - el.clientWidth) / 2, behavior: smooth ? "smooth" : "auto" });
    setAt(i);
  }
  function onScroll() {
    const row = ref.current;
    if (!row) return;
    const mid = row.scrollLeft + row.clientWidth / 2;
    let best = 0;
    let gap = Infinity;
    Array.from(row.children).forEach((c, i) => {
      const el = c as HTMLElement;
      const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid);
      if (d < gap) [best, gap] = [i, d];
    });
    setAt(best);
  }
  const g = items[focus];
  return (
    <>
      <ul ref={ref} onScroll={onScroll} className="no-scrollbar relative flex snap-x snap-mandatory items-center overflow-x-auto bg-inherit px-[calc(50%-72px)]">
        {items.map((x, i) => (
          <li key={x.id} className="w-36 shrink-0 snap-center bg-inherit">
            <button onClick={() => (i === focus ? onOpen(x) : centre(i))} aria-label={x.name} className={`block h-40 w-full transition-all duration-200 ${x.has_photo ? "mix-blend-multiply" : ""} ${i === focus ? "scale-100" : "scale-[.74] opacity-80"} ${x.in_laundry ? "grayscale opacity-40" : ""}`}>
              {x.has_photo ? (
                // the white behind a cut-out disappears into the band
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl(x)} alt="" loading="lazy" className="h-full w-full object-contain" />
              ) : (
                <GarmentThumb g={x} className="mx-auto h-full w-24 rounded-2xl" />
              )}
            </button>
          </li>
        ))}
      </ul>
      {g && (
        <p className="mt-1 truncate px-6 text-center text-[13px] text-ink-soft">
          {g.name}
          {g.in_laundry ? " (in the wash)" : ""}
        </p>
      )}
    </>
  );
}

function Band({ cat, items, grey, onOpen }: { cat: Category; items: Garment[]; grey: boolean; onOpen: (g: Garment) => void }) {
  const kinds = [...new Set(items.map(kindOf))];
  const [kind, setKind] = useState("");
  const on = kinds.includes(kind) ? kind : kinds[0];
  const tabs = useRef<HTMLDivElement>(null);

  // keep the chosen word in the middle
  useEffect(() => {
    const row = tabs.current;
    if (!row) return;
    const centre = () => {
      const el = row.querySelector<HTMLElement>("[aria-pressed=true]");
      if (el && row.clientWidth) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
    };
    // also when the screen first shows: a hidden row has no width to measure
    const seen = new ResizeObserver(centre);
    seen.observe(row);
    centre();
    return () => seen.disconnect();
  }, [on]);

  return (
    <section aria-label={CATEGORY_LABEL[cat]} className={`pb-5 pt-4 ${grey ? "bg-linen" : "bg-white"}`}>
      <h2 className="text-center text-[11px] font-bold uppercase tracking-wide text-ink-soft">{CATEGORY_LABEL[cat]}</h2>
      <div ref={tabs} className="no-scrollbar relative flex gap-6 overflow-x-auto px-[50%] pb-2 pt-0.5 [mask-image:linear-gradient(90deg,transparent,#000_30%,#000_70%,transparent)]">
        {kinds.map((k) => (
          <button key={k} onClick={() => setKind(k)} aria-pressed={k === on} className={`shrink-0 text-[21px] ${k === on ? "font-medium text-ink" : "text-ink/25"}`}>
            {k}
          </button>
        ))}
      </div>
      <Rail key={on} items={items.filter((g) => kindOf(g) === on)} onOpen={onOpen} />
    </section>
  );
}

export function ClosetTab({ garments, onChanged, onAdd }: { garments: Garment[]; onChanged: () => void; onAdd: () => void }) {
  const [editing, setEditing] = useState<Garment | null>(null);
  const [draft, setDraft] = useState<GarmentDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const wash = garments.filter((g) => g.in_laundry);

  async function toggleWash(g: Garment) {
    await api(`/api/closet/${g.id}`, { method: "PATCH", json: { in_laundry: !g.in_laundry } });
    setEditing(null);
    onChanged();
  }
  async function allClean() {
    await Promise.all(wash.map((g) => api(`/api/closet/${g.id}`, { method: "PATCH", json: { in_laundry: false } })));
    onChanged();
  }
  async function saveEdit() {
    if (!editing || !draft) return;
    setBusy(true);
    await api(`/api/closet/${editing.id}`, { method: "PATCH", json: draft });
    setBusy(false);
    setEditing(null);
    onChanged();
  }
  async function remove() {
    if (!editing || !confirm(`Remove the ${editing.name} from your wardrobe?`)) return;
    await api(`/api/closet/${editing.id}`, { method: "DELETE" });
    setEditing(null);
    onChanged();
  }
  function open(g: Garment) {
    setEditing(g);
    setDraft({ name: g.name, category: g.category, color_name: g.color_name, color_hex: g.color_hex, fabric_class: g.fabric_class, pattern: g.pattern, formality: g.formality, season: g.season, notes: g.notes });
  }

  if (!garments.length) {
    return (
      <div className="flex h-full flex-col justify-end px-5 pb-10">
        <p className="voice text-[40px]">Nothing hanging yet.</p>
        <p className="mt-3 max-w-[32ch] text-[15px] text-ink-soft">Snap your clothes or import them from your gallery, one at a time. Your stylist only dresses you in what hangs here.</p>
        <button onClick={onAdd} className="mt-6 h-12 w-full rounded-full bg-red text-[15px] font-semibold text-snow active:bg-claret">
          Add clothes
        </button>
      </div>
    );
  }

  const bands = CATEGORIES.map((cat) => ({ cat, items: garments.filter((g) => g.category === cat) })).filter((b) => b.items.length);
  return (
    <div className="relative h-full bg-white">
      <div className="no-scrollbar h-full overflow-y-auto pb-20">
        {bands.map((b, i) => (
          <Band key={b.cat} cat={b.cat} items={b.items} grey={i % 2 === 0} onOpen={open} />
        ))}
        <p className="px-8 pt-4 text-center text-[13px] text-ink-soft">
          {garments.length} pieces{wash.length ? `, ${wash.length} in the wash` : ", all clean"}. Tap the middle piece to edit it.
          {wash.length > 0 && (
            <button onClick={allClean} className="ml-1 underline">
              Everything’s clean
            </button>
          )}
        </p>
      </div>
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? "Edit piece"}>
        {editing && draft && (
          <>
            {editing.has_photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl(editing)} alt={editing.name} className="mb-3 aspect-[4/3] w-full object-contain" />
            )}
            <button onClick={() => toggleWash(editing)} className="mb-4 h-11 w-full rounded-full border border-line text-[14px]">
              {editing.in_laundry ? "It’s clean now" : "Put it in the wash"}
            </button>
            <GarmentForm value={draft} onChange={setDraft} />
            <div className="mt-6 flex gap-2">
              <button onClick={remove} aria-label="Remove piece" className="flex h-12 w-12 items-center justify-center rounded-full border border-line text-danger">
                <Icon name="trash" size={18} />
              </button>
              <button onClick={saveEdit} disabled={busy} className="h-12 flex-1 rounded-full bg-ink text-snow disabled:opacity-50">
                {busy ? "Saving" : "Save changes"}
              </button>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}
