import "server-only";
import type { Weather } from "./types";

const CITY = { name: process.env.CITY_NAME || "Kolkata", lat: Number(process.env.CITY_LAT || 22.5726), lon: Number(process.env.CITY_LON || 88.3639) };

const CODES: [number[], string][] = [
  [[0], "Clear"],
  [[1, 2], "Partly cloudy"],
  [[3], "Overcast"],
  [[45, 48], "Hazy / fog"],
  [[51, 53, 55, 56, 57], "Drizzle"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "Rain"],
  [[95, 96, 99], "Thunderstorm"],
];

/** Open-Meteo: free, no API key. Cached for 20 minutes. Returns null if unreachable. */
export async function getWeather(): Promise<Weather | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${CITY.lat}&longitude=${CITY.lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=Asia%2FKolkata`;
  try {
    const res = await fetch(url, { next: { revalidate: 1200 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = await res.json();
    const c = j.current ?? {};
    const code = Number(c.weather_code ?? 0);
    const summary = CODES.find(([codes]) => codes.includes(code))?.[1] ?? "Mixed";
    return {
      city: CITY.name,
      temp_c: Math.round(Number(c.temperature_2m)),
      humidity: Math.round(Number(c.relative_humidity_2m)),
      precip_mm: Number(c.precipitation ?? 0),
      is_raining: Number(c.precipitation ?? 0) > 0 || summary === "Rain" || summary === "Thunderstorm",
      summary,
    };
  } catch {
    return null;
  }
}

export function kolkataNow() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}
