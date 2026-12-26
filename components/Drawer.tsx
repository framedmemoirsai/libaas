"use client";
import { createPortal } from "react-dom";
import { Icon } from "./icons";
import { useEffect } from "react";

/** A sheet that slides up from the bottom. */
/** `textured` paints the sheet as the same white wall the figure stands in front of.
 *  `centred` leaves the heading to the content, with only the close button above it. */
export function Drawer({ open, onClose, title, textured = false, centred = false, children }: { open: boolean; onClose: () => void; title: string; textured?: boolean; centred?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  // on the body, so the sheet sits above the navbar and the floating stylist
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/30" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className={`reveal pb-safe mx-auto max-h-[88dvh] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] ${textured ? "studio-wall" : "bg-snow"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`sticky top-0 z-10 flex items-center justify-between px-5 pt-3.5 ${centred ? "pointer-events-none -mb-6 justify-end" : "pb-1.5"} ${textured ? "" : "bg-snow"}`}>
          {!centred && <h2 className="voice-sm text-[21px]">{title}</h2>}
          <button onClick={onClose} aria-label="Close" className="pointer-events-auto rounded-full border border-line bg-white/70 p-2 text-ink-soft">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
