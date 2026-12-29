"use client";
// The tab bar in the logo's hand. A white highlight glides to the current tab, which widens to
// show its name in the logo's lettering with the red dot. The stylist's orb beside it listens.

import { BrandIcon, type BrandIconName } from "./BrandIcons";
import { LogoMark } from "./LogoMark";
import { firstName } from "@/lib/personas";

export type Tab = "today" | "closet" | "add" | "looks";

const GROW = 3.2; // how much wider the current tab is than the others
const SLOTS: Tab[] = ["today", "closet", "add", "looks"];
const GLIDE = "duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]";

export function NavBar({ tab, stylist, washing, onTab, onMic }: { tab: Tab; stylist: string; washing: number; onTab: (t: Tab) => void; onMic: () => void }) {
  const at = SLOTS.indexOf(tab);
  const total = SLOTS.length - 1 + GROW;

  const item = (icon: BrandIconName, label: string, on: boolean, press: () => void, name = label, dot = false) => (
    <button
      onClick={press}
      aria-label={dot ? `${name}, ${washing} in the wash` : name}
      aria-current={on ? "page" : undefined}
      style={{ flexGrow: on ? GROW : 1 }}
      className={`relative flex h-[52px] min-w-0 basis-0 items-center justify-center rounded-full transition-[flex-grow,transform] active:scale-95 ${GLIDE}`}
    >
      <span className="relative">
        <BrandIcon key={String(on)} name={icon} size={25} on={on} className={on ? "pop" : ""} />
        {dot && <span aria-hidden className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#d8695c]" />}
      </span>
      {/* the name opens out from nothing */}
      <span aria-hidden className={`grid transition-[grid-template-columns,opacity] ${GLIDE} ${on ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0"}`}>
        <span className="nav-label overflow-hidden">
          <span className="pl-2">
            {label}
            <span className="ml-[2px] inline-block h-[5px] w-[5px] rounded-full bg-[#e8494a]" />
          </span>
        </span>
      </span>
    </button>
  );

  return (
    <nav className="relative z-20 mx-3.5 mb-[max(12px,env(safe-area-inset-bottom))] mt-1.5 flex h-[64px] shrink-0 items-center gap-3 text-[#161314]" aria-label="Main">
      <div className="relative flex h-full min-w-0 flex-1 items-center rounded-full border border-[#e6dfd4] bg-[#f7f4ef] px-1.5 shadow-[0_10px_22px_-12px_rgba(40,20,20,.4)]">
        <span
          aria-hidden
          className={`absolute top-1/2 h-[52px] -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1px_#e6dfd4,0_6px_12px_-8px_rgba(60,30,20,.45)] transition-[left,width] ${GLIDE}`}
          style={{ left: `calc(6px + (100% - 12px) * ${at / total})`, width: `calc((100% - 12px) * ${GROW / total})` }}
        />
        {item("home", "Home", tab === "today", () => onTab("today"))}
        {item("wardrobe", "Wardrobe", tab === "closet", () => onTab("closet"), "Wardrobe", washing > 0)}
        {item("plus", "Add", tab === "add", () => onTab("add"), "Add clothes")}
        {item("saved", "Saved", tab === "looks", () => onTab("looks"))}
      </div>
      <button onClick={onMic} aria-label={`Talk to ${firstName(stylist)}`} className="flex h-[64px] w-[64px] shrink-0 items-center justify-center transition-transform active:scale-95">
        <LogoMark size={70} />
      </button>
    </nav>
  );
}
