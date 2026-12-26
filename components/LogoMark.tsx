// The app icon's mark: a hanger made from the hook of the logo's "l", with its red dot.
const HANGER =
  "M221 -1500C221 -1668 430 -1712 430 -1852C430 -1960 381 -2046 310 -2046C246 -2046 196 -2004 174 -1925C204 -1905 214 -1878 214 -1850C214 -1802 176 -1768 130 -1768C82 -1768 48 -1808 48 -1868C48 -1992 160 -2082 310 -2082C478 -2082 602 -1975 602 -1836C602 -1670 429 -1628 429 -1500L429 -1418C600 -1270 940 -1085 1200 -940C1300 -884 1340 -822 1308 -772C1286 -738 1248 -728 1190 -728L-545 -728C-610 -728 -652 -758 -652 -806C-652 -852 -620 -886 -560 -918C-300 -1058 60 -1270 221 -1430ZM300 -1300C150 -1158 -240 -935 -515 -792L1085 -792C820 -942 470 -1125 300 -1300Z";

export function LogoMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-855 -2555 2360 2360" aria-hidden>
      <path d={HANGER} fill="currentColor" stroke="currentColor" strokeWidth="30" fillRule="evenodd" />
      <circle cx="935" cy="-1800" r="135" fill="#e8494a" />
    </svg>
  );
}
