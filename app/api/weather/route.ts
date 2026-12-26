import { getWeather } from "@/lib/weather";

export async function GET() {
  return Response.json({ weather: await getWeather() });
}
