# Libaas

A phone-first PWA that styles you every morning using **only clothes you own**. Built from the "static 3D closet stylist" blueprint, Phases 0 to 2 (plus mirror check). A stylist persona dresses a 3D mannequin from your wardrobe and says why the look works; the 2D flat-lay is the fallback. Home is a turntable: spin the figure, zoom, and pick between looks in the carousel.

## Run it locally (5 minutes)

```bash
npm install
cp .env.example .env.local      # add your GROQ_API_KEY or ANTHROPIC_API_KEY
npm run dev                     # http://localhost:3000
```

No database setup needed locally: with `DATABASE_URL` empty, the app runs a real Postgres (PGlite) stored in `./.data`.

To try it on your phone over Wi-Fi: `npm run dev -- -H 0.0.0.0`, then open `http://<your-laptop-ip>:3000`. The camera needs HTTPS on most phones, so for the full experience deploy it (below).

## Deploy (Vercel + Neon, both have free tiers)

1. Push this folder to a GitHub repo.
2. Create a Postgres database at neon.tech and copy its connection string.
3. Import the repo in Vercel. Under Environment Variables, add `ANTHROPIC_API_KEY`, `DATABASE_URL` and `APP_PASSCODE`.
4. Deploy. Tables are created automatically on first request.
5. On your phone, open the URL, enter the passcode, then **Share → Add to Home Screen** (iOS) or **Install app** (Android).

It also runs on your own VPS: `npm run build && npm start` behind any HTTPS reverse proxy, with a local Postgres.

## First morning

1. **Add** tab → **Snap a pic** or **Import from gallery**, one piece per photo. Claude tags fabric, colour and formality, and you confirm.
2. **Home** tab → your stylist dresses the mannequin. Tap the heart to save the look.
3. For something different, tap a garment on the mannequin, or press the **mic** and say (or type) your plan.
4. Tap the sparkle button for **Why this**. From there: **I’m wearing it**, **Mirror check** or a second designer’s opinion.
5. Mark pieces **wash** in Wardrobe when they go to the laundry; the stylist will never pick them.
6. In **Saved**, open a look to see its studio: swap pieces, write a note, plan it for a day.

## How "closet-only" is enforced

- Claude answers through a forced tool (`present_outfit`) whose schema only accepts the garment IDs you own **and** have clean. Laundry items aren't even offered.
- `lib/guard.ts` re-checks every ID against the database (right slot, exists, not in laundry). A bad answer gets one retry with the errors spelled out; if that fails too, you get a plain rule-based pick from your clean clothes, never an invented one.
- A backup swap saved to an outfit goes through the same check.
- `npm test` runs the guard's tests (invented garment, laundry item, wrong slot, missing shoes, etc.).

## Map of the code

| Path | What it does |
|---|---|
| `lib/personas.ts` | The designer/stylist personas (add your own) |
| `lib/persona.ts` | Builds each persona's prompt around the fixed closet-only rules |
| `lib/guard.ts` | Tool schemas with ID enums + validation + fallback |
| `lib/stylist.ts` | Builds context (time, Kolkata weather, closet, last 7 days worn) and calls Claude |
| `lib/tagging.ts` | Photo tagging and paste-list parsing (fast model) |
| `lib/db.ts`, `lib/schema.ts`, `lib/closet.ts` | Postgres / PGlite, tables, queries |
| `app/api/*` | `closet`, `closet/tag`, `closet/import`, `closet/bulk`, `style`, `outfits`, `mirror-check`, `weather`, `login` |
| `components/StyleTab.tsx` | Home: stage, look dial, Why-this drawer, mirror check, voice |
| `components/stage/` | The 3D figure (`figure.ts`, `FigureStage.tsx`) and the 2D fallback |
| `lib/trends.ts` | 2026 trend notes the stylist leans on (written by hand, edit as seasons change) |
| `scripts/preview/` | Builds the single-file preview with a sample wardrobe |
| `public/sw.js` | Service worker: installable, caches shell and garment photos |

## Privacy

- Mirror-check selfies are sent to Claude, answered, and discarded. They are never stored.
- Garment photos are stored in your own database, compressed to 1024px on the phone first.
- Set `APP_PASSCODE` before sharing the URL with anyone.

## Notes

- **Models:** Haiku for tagging, Sonnet for styling and mirror checks. Change via `CLAUDE_FAST_MODEL` / `CLAUDE_RICH_MODEL`. The persona block is marked for prompt caching.
- **Voice:** the mic in the navbar uses the phone browser's built-in speech recognition (Chrome on Android, Safari on iOS 14.5+). Where that's unavailable, type instead.
- **Stylists:** tap the round picture button at the bottom right to switch between Manish Malhotra (default), Sabyasachi Mukherjee, Abu Jani & Sandeep Khosla, Tarun Tahiliani, Rahul Mishra, Anaita Shroff Adajania and Rhea Kapoor. **Second opinion** asks another one to judge the look on the stage. Each is an AI playing that person's publicly known aesthetic; it says so if asked sincerely and never invents anecdotes or quotes. Edit or add personas in `lib/personas.ts`.
- **Keep it private:** the personas are real people, so this is meant for your own use behind `APP_PASSCODE`. Don't publish or sell it under their names.

## Next phases

- **Phase 3:** cut-out backgrounds on garment photos so the stage looks like a real flat-lay.
- **Phase 4:** server-side voice transcription, weekly outfit formulas, occasion presets.
- **Phase 5 (optional):** React Three Fiber stage with a fixed front camera, using the blueprint's performance budget.
