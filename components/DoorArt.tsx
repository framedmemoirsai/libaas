// The carving on a wardrobe door, white on white: a dashed border, half of a scalloped arch
// (the other door completes it) and paisleys. The relief comes from the light and shade put
// on it by `.door-carving`. Drawn for the left door; the right one mirrors it.

const CARVE = "#fffefb";

/** A cusped arch from the foot of its left side up to a point at the right edge. */
const ARCH =
  "M12 220V128A17 17 0 0 1 17 98A20 20 0 0 1 32 70A22 22 0 0 1 56 49A24 24 0 0 1 86 35A26 26 0 0 1 119 27C140 24 155 17 160 4";

/** The mango-shaped outline of a paisley, its tip curled over. */
const DROP = "M48 124C24 124 10 106 12 84C14 58 38 46 54 34C66 25 70 14 62 10C56 7 49 11 50 18C43 10 50 0 62 1C78 2 86 16 83 32C80 46 86 56 90 72C97 100 76 124 48 124Z";
/** Shrinks the outline towards the middle of its belly. */
const inner = (k: number) => `translate(50 90) scale(${k}) translate(-50 -90)`;

/** A paisley: nested outlines, a stitched band between them and a row of brass beads.
 *  Its tip curls towards the door's meeting edge. */
function Paisley({ className = "", x, y, width }: { className?: string; x?: number; y?: number; width?: number }) {
  return (
    <svg className={className} x={x} y={y} width={width} height={width && width * 1.3} viewBox="0 0 100 130" overflow="visible">
      <g transform="translate(100 0) scale(-1 1)">
        <path d={DROP} fill={CARVE} fillOpacity=".35" stroke={CARVE} strokeWidth="2.2" strokeLinejoin="round" />
        <path d={DROP} transform={inner(0.8)} fill="none" stroke={CARVE} strokeWidth="1.6" strokeDasharray="5 5" strokeLinecap="round" />
        <path d={DROP} transform={inner(0.6)} fill={CARVE} fillOpacity=".55" stroke={CARVE} strokeWidth="2" />
        <path d={DROP} transform={inner(0.32)} fill={CARVE} />
        <circle cx="46" cy="94" r="4" fill={CARVE} />
        {[[8, 70], [11, 57], [19, 46], [30, 38], [41, 30]].map(([cx, cy]) => (
          <circle key={cy} cx={cx} cy={cy} r="2.6" fill={CARVE} />
        ))}
      </g>
    </svg>
  );
}

/** The stretch of the meeting edge left clear for the arch flower, logo, caption and handles. */
const MIDDLE = { x: "90%", y: "13%", width: "20%", height: "69%", fill: "#000" };

export function DoorArt({ id }: { id: string }) {
  return (
    <>
      {/* the stitch sews itself round: a thread revealed along the edge */}
      <svg className="absolute left-3 top-3 h-[calc(100%-24px)] w-[calc(100%-24px)] overflow-visible" fill="none">
        <mask id={`${id}-sew`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120%" height="120%">
          <rect className="splash-sew" width="100%" height="100%" rx="8" pathLength={1} stroke="#fff" strokeWidth="8" />
          <rect {...MIDDLE} />
        </mask>
        <rect width="100%" height="100%" rx="8" stroke={CARVE} strokeWidth="2.6" strokeDasharray="9 7" strokeLinecap="round" mask={`url(#${id}-sew)`} />
      </svg>
      <svg className="absolute left-[18px] top-[18px] h-[calc(100%-36px)] w-[calc(100%-36px)] overflow-visible" fill="none">
        <mask id={`${id}-brass`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120%" height="120%">
          <rect x="-10" y="-10" width="120%" height="120%" fill="#fff" />
          <rect {...MIDDLE} />
        </mask>
        <rect width="100%" height="100%" rx="5" stroke={CARVE} strokeWidth="1.6" strokeOpacity=".9" mask={`url(#${id}-brass)`} />
      </svg>

      <svg className="absolute right-0 top-[6%] h-[31%] w-[calc(100%-28px)] overflow-visible" viewBox="0 0 160 220" preserveAspectRatio="xMaxYMax meet" fill="none">
        <mask id={`${id}-arch`} maskUnits="userSpaceOnUse" x="0" y="-10" width="170" height="240">
          <path className="splash-sew" d={ARCH} pathLength={1} stroke="#fff" strokeWidth="14" />
        </mask>
        <g mask={`url(#${id}-arch)`}>
          <path d={ARCH} stroke={CARVE} strokeWidth="3.4" />
          <path d={ARCH} stroke={CARVE} strokeWidth="2.4" strokeDasharray="6 6" strokeLinecap="round" transform="translate(160 220) scale(.9) translate(-160 -220)" />
          <path d={ARCH} stroke={CARVE} strokeWidth="1.8" transform="translate(160 220) scale(.82) translate(-160 -220)" />
        </g>
        {/* under the point of the arch: the other door's makes it a facing pair */}
        <g className="splash-bloom">
          <Paisley x={112} y={56} width={40} />
        </g>
        {/* a small one in the corner above */}
        <g className="splash-bloom" opacity=".9">
          <Paisley x={6} y={6} width={26} />
        </g>
      </svg>

      <div className="splash-bloom absolute inset-x-0 bottom-[6%] flex h-[22%] justify-center">
        <Paisley className="h-full w-[60%]" />
      </div>

    </>
  );
}
