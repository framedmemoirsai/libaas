// Icons drawn the way the logo's letters are: a hairline on one side, a heavy stroke on
// the other, and ball ends. `on` fills the shape in and knocks the details out.

const SHAPES = {
  home: {
    outer: "M12 2.6 22 11.2l-.6.8h-1.8v8.2H21v1H3v-1h1.4V12H2.6L2 11.2Z",
    holes: "M11 4.6 16.7 9.6v10.6H5.4V9.4Z",
    cut: "M9.6 20.2v-4a2.4 2.4 0 0 1 4.8 0v4Z",
  },
  wardrobe: {
    outer: "M3.6 7C3.6 4 7.8 2.4 12 2.4S20.4 4 20.4 7v12.4h-1.6l-.5 2.4h-1.6l-.7-2.4H8l-.7 2.4H5.7l-.5-2.4H3.6Z",
    holes: "M4.7 7.3C4.7 5.3 7.8 3.9 11.6 3.7v14.6H4.7ZM12.5 3.7c2.9.2 5 1.6 5 3.6v11h-5Z",
    cut: "M11.6 4h.9v14.4h-.9Z",
    balls: [[9.8, 11.6], [14.6, 11.6]],
  },
  mic: {
    outer: "M12 2.2a4 4 0 0 1 4 4v5a4 4 0 0 1-8 0v-5a4 4 0 0 1 4-4ZM4.8 10.6H6c0 3.8 2.6 6.5 6 6.5s5-2.700 5-6.5h2.500c0 4.400-2.900 7.600-6.3 8.100V21h3.2v.9H7.800V21H11v-2.400c-3.500-.400-6.2-3.800-6.2-8Z",
    holes: "M11.4 3.4c-1.400 0-2.300 1.200-2.300 2.800v5c0 1.600.9 2.800 2.300 2.800s2.100-1.200 2.100-2.800v-5c0-1.600-.700-2.800-2.100-2.800Z",
    balls: [[5.6, 10.4], [18.2, 10.4]],
  },
  saved: {
    outer: "M12 21.2C5.3 16.8 2.4 13 2.4 9c0-3.2 2.4-5.4 5.2-5.4 1.9 0 3.5 1 4.4 2.600.900-1.600 2.500-2.600 4.400-2.600 2.800 0 5.200 2.200 5.200 5.400 0 4-2.900 7.800-9.600 12.2Z",
    holes: "M11.5 19.4C6.300 15.700 3.500 12.400 3.500 9.100c0-2.600 1.9-4.500 4.200-4.500 1.800 0 3.200 1.200 3.900 3.700h.7c.7-2 1.9-2.900 3.400-2.900 2 0 3.200 1.600 3.200 3.800 0 3-2.500 6.200-7.4 10.200Z",
  },
  why: {
    outer: "M11 3c.6 6 2.800 8.400 10 9.5-7.200 1.100-9.400 3.500-10 9.500-.6-6-2.800-8.400-8.5-9.500C8.200 11.400 10.400 9 11 3ZM19 2.200a1.7 1.700 0 1 1 0 3.400 1.700 1.700 0 0 1 0-3.400Z",
    holes: "",
  },
  plus: {
    outer: "M10.4 4h3.2v7.2H20v1.6h-6.4V20h-3.2v-7.2H4v-1.6h6.4Z",
    holes: "",
  },
} as const;

export type BrandIconName = keyof typeof SHAPES;

export function BrandIcon({ name, size = 24, on = false, className = "" }: { name: BrandIconName; size?: number; on?: boolean; className?: string }) {
  const shape: { outer: string; holes: string; cut?: string; balls?: readonly (readonly number[])[] } = SHAPES[name];
  // even-odd fill cuts the inner shapes out, with no ids to clash between copies
  const d = shape.outer + ((on ? shape.cut : shape.holes) ?? "");
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`} aria-hidden>
      <path d={d} fillRule="evenodd" />
      {shape.balls?.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.25" className={on ? "fill-[#f7f4ef]" : ""} />
      ))}
    </svg>
  );
}
