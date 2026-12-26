"use client";
// "Aadaab": the hello waiting behind the wardrobe doors, once a day. One button starts the
// three questions; the other just lets you in.

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Weather } from "@/lib/types";
import { LogoMark } from "./LogoMark";

export function Greeting({ photo, onDress, onSkip }: { photo?: string; onDress: () => void; onSkip: () => void }) {
  const [day, setDay] = useState("");
  const [weather, setWeather] = useState<Weather | null>(null);

  useEffect(() => {
    setDay(new Date().toLocaleDateString("en-IN", { weekday: "long" }));
    api<{ weather: Weather | null }>("/api/weather").then((r) => setWeather(r.weather)).catch(() => {});
  }, []);

  return (
    <div role="dialog" aria-label="Aadaab. What shall we wear today?" className="studio-wall absolute inset-0 z-[58] flex flex-col items-center justify-center px-8 pb-[max(24px,env(safe-area-inset-bottom))] text-center">
      <span className="greet-line flex h-[104px] w-[104px] items-center justify-center overflow-hidden rounded-full bg-[#fbf8f1] text-[#5e1f2c] shadow-[0_0_0_2px_#c9a45c,0_0_0_7px_#fff,0_0_0_8px_#c9a45c,0_18px_30px_-14px_rgba(60,30,20,.55)]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover object-top" />
        ) : (
          <LogoMark size={78} />
        )}
      </span>

      <h1 className="greet-line mt-8 text-[56px] font-medium leading-none" style={{ animationDelay: ".95s" }}>
        Aadaab<span className="text-[#e8494a]">.</span>
      </h1>
      <p className="greet-line said mx-auto mt-3 max-w-[260px] text-[25px] leading-8" style={{ animationDelay: "1.1s" }}>
        What shall we wear today?
      </p>
      <div aria-hidden className="greet-line mt-5 flex w-full max-w-[220px] items-center gap-2" style={{ animationDelay: "1.2s" }}>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#c9a45c]" />
        <span className="h-2 w-2 rotate-45 bg-[#c9a45c]" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#c9a45c]" />
      </div>
      <p className="greet-line mt-4 min-h-5 text-[14px] text-ink-soft" style={{ animationDelay: "1.3s" }}>
        {day}
        {weather ? ` · ${weather.temp_c}° in ${weather.city}, ${weather.summary.toLowerCase()}` : ""}
      </p>

      <button onClick={onDress} className="greet-line mt-9 h-14 w-full max-w-[280px] rounded-full bg-[radial-gradient(circle_at_30%_0%,#8a3345,#5e1f2c_60%,#43141f)] text-[18px] text-[#f7f4ef] shadow-[0_0_0_3px_#fff,0_0_0_4px_#c9a45c,0_18px_26px_-14px_rgba(94,31,44,.85)]" style={{ animationDelay: "1.4s" }}>
        Explore
      </button>
      <button onClick={onSkip} className="greet-line said mt-5 text-[15px] text-ink-soft underline underline-offset-4" style={{ animationDelay: "1.5s" }}>
        Just look around
      </button>
    </div>
  );
}
