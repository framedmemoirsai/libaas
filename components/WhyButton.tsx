// "Ask why": the stylist's orb with a question mark pinned to it.
import { LogoMark } from "./LogoMark";

export function WhyButton({ onClick, disabled, size = 56, className = "" }: {
  onClick: () => void;
  disabled?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label="Why this works" title="Why this" style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center transition-transform active:scale-95 disabled:opacity-40 ${className}`}>
      <LogoMark size={size} />
      <span aria-hidden className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full border-2 border-white bg-[#5e1f2c] font-bold text-[#f7f4ef]" style={{ width: size * 0.42, height: size * 0.42, fontSize: size * 0.27 }}>
        ?
      </span>
    </button>
  );
}
