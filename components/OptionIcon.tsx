// A small line icon for every answer in the Ask sheet, drawn on a 24px grid.
const PATHS: Record<string, string> = {
  Kurti: "M9 3l3 2.500L15 3l4 2.500-2 4.500-1.500-1v12h-7V9L7 10 5 5.500ZM12 5.500V11",
  Shirt: "M8.500 3.500 12 6.500l3.500-3L21 7l-2 4-2-.8V21H7V10.200L5 11 3 7ZM12 6.500V21",
  Gown: "M9 3v4l1.800 3.500L6 21h12l-4.800-10.500L15 7V3M9 7.500h6M10.800 10.500h2.400",
  Jeans: "M7 3h10l1.500 18h-4L12 10l-2.500 11h-4ZM7 6h10",
  "Surprise me": "M11 3.500c.6 4.600 2.400 6.400 7.500 7.500-5.100 1.100-6.900 2.900-7.500 7.500-.6-4.600-2.400-6.400-7.500-7.500 5.100-1.100 6.900-2.900 7.500-7.500ZM19 3v4M17 5h4",
  Work: "M4 8h16v11H4ZM9 8V5h6v3M4 13h16",
  "Casual day": "M5 10h11v4a5.500 5.500 0 0 1-11 0ZM16 11h1.500a2.500 2.500 0 0 1 0 5H15.500M8 3.500v3M12 3.500v3",
  Date: "M12 20S4 15.500 4 9.500A4.200 4.200 0 0 1 12 7.600 4.200 4.200 0 0 1 20 9.500C20 15.500 12 20 12 20Z",
  Party: "M5 4h14l-7 8ZM12 12v8M8 20h8M8.500 7.500h7",
  Wedding: "M9 9.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11ZM15 9.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11ZM10 3.500h4L12 6.500Z",
  Travel: "M5 8h14v12H5ZM9 8V4.500h6V8M9 11v6M15 11v6",
  Relaxed: "M5 19C5 10 11 5 19.500 4.500 19.500 14 14 19 5 19ZM5 19l8-8",
  Confident: "M4 8.500 8.500 12 12 5.500 15.500 12 20 8.500 18.500 17h-13ZM5.500 20h13",
  Romantic: "M9 18.500S2.500 14.800 2.500 9.800A3.400 3.400 0 0 1 9 8.400a3.400 3.400 0 0 1 6.500 1.400c0 5-6.500 8.700-6.500 8.700ZM14.500 6.800a3.300 3.300 0 0 1 7 1.200c0 4.200-4.500 7.200-6.500 8.400",
  Bold: "M13 3 5.500 13.500H11L10 21l8.500-11.500H13Z",
  Elegant: "M7.500 4h9L21 9l-9 11L3 9ZM3 9h18M9 4 8 9l4 11 4-11-1-5",
};

export function OptionIcon({ label }: { label: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[label] ?? PATHS["Surprise me"]} />
    </svg>
  );
}
