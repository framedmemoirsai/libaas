// The app's own icon set, drawn on a 24px grid from the fitting room: two faces with
// hair, an armoire, a hanger, a swing heart. `on` fills the body and knocks
// the details out in white.

import type { SVGProps } from "react";

export const ICONS = {
  home: { body: "M4 10.500 12 4l8 6.500V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19Z", detail: "M10 20.500V15h4v5.500", line: "" },
  wardrobe: { body: "M4.5 5A2 2 0 0 1 6.500 3h11a2 2 0 0 1 2 2v13.500h-15Z", detail: "M12 3.500v14.500M9.500 9.500v3M14.500 9.500v3", line: "M7 18.500V21M17 18.500V21" },
  add: { body: "M12 8.500 3.800 15.200c-1 .8-.4 2.300.8 2.300h14.800c1.200 0 1.800-1.500.8-2.300Z", detail: "M12 11.600v4M10 13.600h4", line: "M12 8.500V8a2.200 2.200 0 1 0-2.200-2.200" },
  saved: { body: "M12 20.300S3.500 15.300 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6-8.500 11-8.500 11Z", detail: "M6.800 9.300a2.100 2.100 0 0 1 2.100-2.100", line: "" },
  stylist: { body: "M4.4 13.6a7.6 7.6 0 1 1 15.2 0a7.6 7.6 0 1 1-15.2 0Z", detail: "M5 11.6c3 .2 5.6-1.2 7-3.4 1.4 2.2 4 3.6 7 3.4M9.3 14h.01M14.7 14h.01M9.4 16.8q2.6 2.1 5.2 0", line: "M9.4 3.9a2.6 2.3 0 1 1 5.2 0a2.6 2.3 0 1 1-5.2 0Z" },
  back: { body: "", detail: "", line: "M19.500 12H5M11 6l-6 6 6 6" },
  mic: { body: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0Z", detail: "", line: "M5.500 10.500a6.500 6.500 0 0 0 13 0M12 17v3.500M9 20.500h6" },
  plus: { body: "", detail: "", line: "M12 5.500v13M5.500 12h13" },
  minus: { body: "", detail: "", line: "M5.500 12h13" },
  why: { body: "M10.500 4c.8 4.600 2.400 6.200 7 7-4.600.8-6.200 2.400-7 7-.8-4.600-2.400-6.200-7-7 4.600-.8 6.200-2.400 7-7Z", detail: "", line: "M18.500 3.500v4M16.500 5.500h4M18.500 17v3M17 18.500h3" },
  next: { body: "", detail: "", line: "m9.500 5.500 6.500 6.500-6.500 6.500" },
  swap: { body: "", detail: "", line: "M4 8.500h14l-3.500-3.500M20 15.500H6l3.500 3.500" },
  check: { body: "", detail: "", line: "m4.500 12.500 5 5 10-11" },
  calendar: { body: "", detail: "", line: "M5.5 5.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM3.5 10h17M8 3.500v4M16 3.500v4" },
  close: { body: "", detail: "", line: "M6 6l12 12M18 6 6 18" },
  camera: { body: "M3.500 9A2 2 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z", detail: "M15.200 13a3.200 3.200 0 1 1-6.400 0 3.200 3.200 0 0 1 6.400 0Z", line: "" },
  photo: { body: "M3.500 6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z", detail: "m4 17 5-5 4 4 3-3 4 4M15.500 8.500h.01", line: "" },
  trash: { body: "M6 7.500h12L17 19a2 2 0 0 1-2 1.800H9A2 2 0 0 1 7 19Z", detail: "M10 11v6M14 11v6", line: "M4.500 7.500h15M9 7V4.500h6V7" },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, on = false, tint = 0.1, className = "", ...rest }: { name: IconName; size?: number; on?: boolean; /** body fill when off */ tint?: number } & SVGProps<SVGSVGElement>) {
  const { body, detail, line } = ICONS[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden {...rest}>
      {body && <path d={body} fill="currentColor" fillOpacity={on ? 1 : tint} />}
      {detail && <path d={detail} stroke={on && body ? "#fff" : "currentColor"} />}
      {line && <path d={line} />}
    </svg>
  );
}

/** The talk button's mark: a solid mic with a voice wave either side, in the button's text colour. */
export function MicMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <rect x="11.5" y="4" width="9" height="16" rx="4.5" fill="currentColor" stroke="none" />
      <path d="M8 15.5a8 8 0 0 0 16 0M16 23.5V28M3.5 13v4M28.500 13v4" />
    </svg>
  );
}
