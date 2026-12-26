"use client";
import { Icon } from "./icons";
import { useRef, useState } from "react";
import { api, compressImage } from "@/lib/client";
import type { GarmentDraft } from "@/lib/types";
import { BrandIcon } from "./BrandIcons";
import { EMPTY_DRAFT, GarmentForm } from "./GarmentForm";
import { Rail } from "./Rail";

const TIPS = ["One piece", "Plain background", "Daylight"];

export function AddTab({ onChanged }: { onChanged: () => void }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [draft, setDraft] = useState<GarmentDraft>(EMPTY_DRAFT);
  const [status, setStatus] = useState<"" | "tagging" | "saving">("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }

  async function onFile(file?: File) {
    if (!file) return;
    setError("");
    setStatus("tagging");
    try {
      const data = await compressImage(file);
      setPhoto(data);
      const res = await api<{ draft: GarmentDraft }>("/api/closet/tag", { method: "POST", json: { image: data, hint: "" } });
      setDraft(res.draft);
    } catch (e) {
      setError(`${(e as Error).message} You can fill the details in yourself.`);
      setDraft({ ...EMPTY_DRAFT });
    } finally {
      setStatus("");
      if (camRef.current) camRef.current.value = "";
      if (galRef.current) galRef.current.value = "";
    }
  }

  async function saveOne() {
    if (!draft.name.trim()) return setError("Give it a name first");
    setStatus("saving");
    setError("");
    try {
      await api("/api/closet", { method: "POST", json: { garment: draft, photo } });
      flash(`Added ${draft.name}`);
      setPhoto(null);
      setDraft({ ...EMPTY_DRAFT });
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStatus("");
    }
  }

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-5 pb-24">
      {error && <p className="mt-4 text-[14px] text-danger">{error}</p>}

      <div className="mt-5">
          {!photo && status !== "tagging" && (
            <>
              <Rail />
              <p className="voice-sm mt-5 text-center text-[26px]">Hang something new</p>
              <p className="said mt-1 text-center text-[14px] text-ink-soft">Your stylist only dresses you in what hangs here.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button onClick={() => camRef.current?.click()} className="flex h-[112px] flex-col items-center justify-center gap-2 rounded-[26px] bg-[radial-gradient(circle_at_30%_20%,#8a3345,#5e1f2c_60%,#43141f)] text-[#f7f4ef] shadow-[0_16px_24px_-14px_rgba(94,31,44,.8),inset_0_1px_0_rgba(255,255,255,.22)]">
                  <Icon name="camera" size={30} />
                  <span className="text-[16px]">Snap a pic</span>
                </button>
                <button onClick={() => galRef.current?.click()} className="flex h-[112px] flex-col items-center justify-center gap-2 rounded-[26px] border border-line bg-snow shadow-[0_16px_24px_-18px_rgba(60,35,20,.6)]">
                  <Icon name="photo" size={30} />
                  <span className="text-[16px]">From gallery</span>
                </button>
              </div>
              <ul className="mt-4 flex justify-center gap-1.5">
                {TIPS.map((tip) => (
                  <li key={tip} className="flex items-center gap-1 rounded-full border border-line bg-snow/70 px-2.5 py-1 text-[12px] text-ink-soft">
                    <BrandIcon name="why" size={11} className="text-[#b08a4a]" />
                    {tip}
                  </li>
                ))}
              </ul>
            </>
          )}
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

          {(photo || status === "tagging") && (
            <div className="reveal">
              <div className="relative">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="New piece" className="aspect-[4/3] w-full rounded-3xl object-cover" />
                ) : (
                  <div className="shimmer aspect-[4/3] w-full rounded-3xl bg-frost" />
                )}
                {photo && status !== "tagging" && (
                  <button onClick={() => setPhoto(null)} aria-label="Discard photo" className="absolute right-3 top-3 rounded-full bg-snow/90 p-2">
                    <Icon name="close" size={18} />
                  </button>
                )}
              </div>
              {status === "tagging" ? (
                <p className="voice-sm mt-4 text-[20px]">Reading the fabric and colour.</p>
              ) : (
                <>
                  <p className="mb-3 mt-5 text-[14px] text-ink-soft">Check the tags, fix anything that’s off, then add it.</p>
                  <GarmentForm value={draft} onChange={setDraft} />
                  <button onClick={saveOne} disabled={status === "saving"} className="mt-6 h-12 w-full rounded-full bg-red text-[15px] font-semibold text-snow active:bg-claret disabled:opacity-50">
                    {status === "saving" ? "Adding" : "Add to wardrobe"}
                  </button>
                </>
              )}
            </div>
          )}
      </div>

      {toast && (
        <div className="reveal fixed inset-x-0 bottom-20 z-40 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-[14px] text-snow">{toast}</div>
      )}
    </div>
  );
}
