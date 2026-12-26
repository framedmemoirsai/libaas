// The display rail on the Add screen: three drawn outfits on wooden hangers, stirring a little.
// Each is drawn around its own centre line, with the shoulders at y = 0.

/** Shared by all three: a walnut hanger and the brass hook that goes over the rail. */
function Hanger() {
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M0 -10V-16C0 -21 8 -22 8 -29C8 -37 -7 -37 -7 -29" stroke="#a9854a" strokeWidth="2.600" />
      <path d="M-36 8C-22 2 -10 -4 0 -10C10 -4 22 2 36 8" stroke="url(#walnut)" strokeWidth="7" />
    </g>
  );
}

function Anarkali() {
  const dress = "M-11 -2Q0 14 11 -2L28 5C31 22 27 40 17 60C27 96 40 130 50 166Q25 176 0 172Q-25 176 -50 166C-40 130 -27 96 -17 60C-27 40 -31 22 -28 5Z";
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path d="M22 4C34 8 37 22 40 42L43 76L33 78L27 44L21 24Z" fill="#6e2435" />
          <path d="M33.500 72L43 70.500L43.600 76L33.600 78Z" fill="url(#zari)" />
        </g>
      ))}
      <path d={dress} fill="url(#maroon)" />
      {/* the fall of the skirt */}
      <path d="M-9 64Q-16 116 -30 170M0 66V172M10 64Q18 116 32 169" stroke="#3d0f1b" strokeOpacity=".45" strokeWidth="3.500" fill="none" />
      <path d="M-4 66Q-8 118 -16 172M5 66Q10 118 18 172" stroke="#c4667a" strokeOpacity=".35" strokeWidth="2" fill="none" />
      {/* gold: neckline, yoke, waist and two hem bands */}
      <path d="M-11 -2Q0 14 11 -2" stroke="url(#zari)" strokeWidth="3" fill="none" />
      <path d="M-18 6Q0 34 18 6" stroke="url(#zari)" strokeWidth="1.400" strokeDasharray="1 3.500" strokeLinecap="round" fill="none" />
      <path d="M0 14l3.500 6l-3.500 6l-3.500-6Z" fill="url(#zari)" />
      <path d="M-17 58Q0 63 17 58L18 64Q0 69 -18 64Z" fill="url(#zari)" />
      <path d="M-47.500 157Q-24 167 0 163Q24 167 47.500 157L50 166Q25 176 0 172Q-25 176 -50 166Z" fill="url(#zari)" />
      <path d="M-44 148Q-22 157 0 154Q22 157 44 148" stroke="url(#zari)" strokeWidth="1.600" strokeDasharray="1 4" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Kurta() {
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path d="M23 4C34 9 37 24 39 46L42 100L32 102L27 52L22 26Z" fill="#e6dac0" />
          <path d="M32.400 96L42 94.500L42.300 100L32 102Z" fill="#c2a46a" />
        </g>
      ))}
      <path d="M-10 -3Q0 6 10 -3L28 5C31 24 27 46 24 66L30 156Q0 162 -30 156L-24 66C-27 46 -31 24 -28 5Z" fill="url(#ivory)" />
      <path d="M-11 70L-17 156M11 70L17 156" stroke="#c9b58c" strokeOpacity=".55" strokeWidth="2.500" fill="none" />
      {/* side slits, stand collar, buttoned placket and fine work round the yoke and hem */}
      <path d="M-26.500 104L-30 156M26.500 104L30 156" stroke="#a98f60" strokeWidth="1.200" fill="none" />
      <path d="M-11 -4Q0 6 11 -4L10 2Q0 11 -10 2Z" fill="#d8c496" />
      <path d="M-3.500 7V60H3.500V7" fill="#efe5cc" stroke="#c2a46a" strokeWidth=".9" />
      {[16, 28, 40, 52].map((y) => (
        <circle key={y} cy={y} r="1.700" fill="#8b6c38" />
      ))}
      <path d="M-15 8C-15 36 -9 62 0 68C9 62 15 36 15 8" stroke="#b08a4a" strokeWidth="2.200" strokeDasharray=".5 4.500" strokeLinecap="round" fill="none" />
      <path d="M-29 147Q0 153 29 147" stroke="#b08a4a" strokeWidth="2.400" strokeDasharray=".5 5" strokeLinecap="round" fill="none" />
      <path d="M-29.700 152Q0 158 29.700 152" stroke="#c2a46a" strokeWidth="1.200" fill="none" />
    </g>
  );
}

function SilkDress() {
  const dress = "M-22 3L-15 0C-13 14 -7 22 0 22C7 22 13 14 15 0L22 3C24 24 19 42 16 60C24 92 34 140 40 172Q12 182 -40 168C-32 132 -23 92 -16 60C-19 42 -24 24 -22 3Z";
  return (
    <g>
      <path d={dress} fill="url(#emerald)" />
      {/* a cowl at the neck and the long folds of silk */}
      <path d="M-13 14C-6 30 6 30 13 14M-16 26C-6 42 6 42 16 26" stroke="#0c3529" strokeOpacity=".5" strokeWidth="2.200" fill="none" />
      <path d="M-6 64C-6 110 -20 140 -26 172M6 64C12 108 22 138 26 175" stroke="#0c3529" strokeOpacity=".5" strokeWidth="4" fill="none" />
      <path d="M0 66C2 112 -6 148 -8 175M11 68C18 104 30 140 33 170" stroke="#8fd0b6" strokeOpacity=".4" strokeWidth="2.400" fill="none" />
      {/* the tied sash */}
      <path d="M-16 57Q0 64 16 57L16 64Q0 71 -16 64Z" fill="#17493a" />
      <path d="M6 64C12 82 8 96 14 108L20 105C14 92 18 78 11 63Z M4 65C2 84 -4 92 -2 104L4 104C6 92 10 82 9 65Z" fill="#1b5443" />
      <circle cx="7" cy="64" r="3.600" fill="url(#zari)" />
    </g>
  );
}

const OUTFITS = [Anarkali, SilkDress, Kurta];

export function Rail() {
  return (
    <div className="studio-wall relative h-[clamp(200px,34dvh,320px)] select-none overflow-hidden rounded-[30px] border border-white shadow-[0_18px_30px_-20px_rgba(60,35,20,.55),inset_0_0_0_1px_#e6ddd0]">
      <svg viewBox="0 0 330 250" className="h-full w-full" role="img" aria-label="A maroon anarkali, an emerald silk dress and an ivory kurti on a brass rail">
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6e6bd" />
            <stop offset=".55" stopColor="#b8934f" />
            <stop offset="1" stopColor="#7f6030" />
          </linearGradient>
          <linearGradient id="walnut" gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="0" y2="12">
            <stop offset="0" stopColor="#b9804f" />
            <stop offset="1" stopColor="#6d4527" />
          </linearGradient>
          <linearGradient id="zari" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f7e2a4" />
            <stop offset=".5" stopColor="#c59a4a" />
            <stop offset="1" stopColor="#ecd28c" />
          </linearGradient>
          {/* lit from the left, like the wall behind */}
          <linearGradient id="maroon" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#87303f" />
            <stop offset=".45" stopColor="#6b2030" />
            <stop offset="1" stopColor="#4d1421" />
          </linearGradient>
          <linearGradient id="ivory" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fdf7e8" />
            <stop offset=".6" stopColor="#f1e6cc" />
            <stop offset="1" stopColor="#ddceae" />
          </linearGradient>
          <linearGradient id="emerald" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1f6b54" />
            <stop offset=".3" stopColor="#348a70" />
            <stop offset=".55" stopColor="#1c5a48" />
            <stop offset="1" stopColor="#103d30" />
          </linearGradient>
        </defs>

        {/* the rail on its two finials */}
        <rect x="14" y="25" width="302" height="6" rx="3" fill="url(#brass)" style={{ filter: "drop-shadow(0 6px 4px rgba(60,35,10,.3))" }} />
        {[16, 314].map((x) => (
          <circle key={x} cx={x} cy="28" r="8" fill="url(#brass)" />
        ))}

        {OUTFITS.map((Outfit, i) => (
          <g key={i} className="hang" style={{ transformOrigin: `${62 + i * 103}px 28px`, animationDelay: `${i * -1.4}s` }}>
            <g transform={`translate(${62 + i * 103} 62)`} style={{ filter: "drop-shadow(5px 7px 5px rgba(60,40,20,.26))" }}>
              <Hanger />
              <Outfit />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
