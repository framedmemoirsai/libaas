// "Ask why": the stylist's photo with a question mark pinned to it.
import { LogoMark } from "./LogoMark";

export function WhyButton({ photo, onClick, disabled, size = 56, className = "" }: {
  photo?: string;
  onClick: () => void;
  disabled?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label="Why this works" title="Why this" style={{ width: size, height: size }} className={`shrink-0 rounded-full bg-[#fbf8f1] text-[#5e1f2c] shadow-[0_0_0_2px_#fff,0_0_0_3.5px_#c9a45c,0_10px_18px_-8px_rgba(60,30,20,.6)] disabled:opacity-40 ${className}`}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover object-top" />
        ) : (
          <LogoMark size={size * 0.75} />
        )}
      </span>
      <span aria-hidden className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full border-2 border-white bg-[#5e1f2c] font-bold text-[#f7f4ef]" style={{ width: size * 0.42, height: size * 0.42, fontSize: size * 0.27 }}>
        ?
      </span>
    </button>
  );
}
