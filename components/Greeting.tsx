"use client";
// "Aadaab": the hello waiting behind the wardrobe doors, once a day. Its one button starts the
// "describe your look" sheet; closing it leaves you in the app.

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Weather } from "@/lib/types";
import { LogoMark } from "./LogoMark";

export function Greeting({ photo, onDress }: { photo?: string; onDress: () => void }) {
  const [day, setDay] = useState("");
  const [weather, setWeather] = useState<Weather | null>(null);

  useEffect(() => {
    setDay(new Date().toLocaleDateString("en-IN", { weekday: "long" }));
    api<{ weather: Weather | null }>("/api/weather").then((r) => setWeather(r.weather)).catch(() => {});
  }, []);

  return (
    <div role="dialog" aria-label="Aadaab. What shall we wear today?" className="greet-studio absolute inset-0 z-[58] isolate flex touch-none flex-col items-center overflow-clip px-8 pb-[max(6dvh,calc(env(safe-area-inset-bottom)+16px))] pt-[max(10dvh,calc(env(safe-area-inset-top)+32px))] text-center">
      <span className="greet-line glass flex shrink-0 rounded-full p-[7px]">
        <span className="flex h-[108px] w-[108px] items-center justify-center overflow-hidden rounded-full bg-[#fbf8f1] text-[#5e1f2c]">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full origin-[50%_35%] scale-[1.2] object-cover object-top" />
          ) : (
            <LogoMark size={80} />
          )}
        </span>
      </span>

      <h1 className="greet-line mt-[3dvh] text-[56px] font-medium leading-none" style={{ animationDelay: ".95s" }}>
        Aadaab<span className="text-[#e8494a]">.</span>
      </h1>
      <p className="greet-line said mx-auto mt-3 max-w-[260px] text-[25px] leading-8" style={{ animationDelay: "1.1s" }}>
        What shall we wear today?
      </p>
      <div aria-hidden className="greet-line mt-[2dvh] flex w-full max-w-[220px] items-center gap-2" style={{ animationDelay: "1.2s" }}>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#c9a45c]" />
        <span className="h-2 w-2 rotate-45 bg-[#c9a45c]" />
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#c9a45c]" />
      </div>
      <p className="greet-line mt-[1.5dvh] min-h-5 text-[14px] text-ink-soft" style={{ animationDelay: "1.3s" }}>
        {day}
        {weather ? ` · ${weather.temp_c}° in ${weather.city}, ${weather.summary.toLowerCase()}` : ""}
      </p>

      {/* the way in sits at the foot of the screen, under the thumb, with the atelier showing through it */}
      <button onClick={onDress} className="greet-line glass glass-smoke mt-auto h-[60px] w-full max-w-[290px] shrink-0 rounded-full text-[19px] tracking-wide text-white" style={{ animationDelay: "1.4s" }}>
        Explore
      </button>
    </div>
  );
}
