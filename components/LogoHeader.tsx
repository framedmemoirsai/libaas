// The top of the home screen: the logo.
import { Wordmark } from "./Wordmark";

export function LogoHeader() {
  return (
    <header className="date-head relative z-10 shrink-0 text-center">
      <h1 className="flex h-[58px] items-center">
        <Wordmark width={136} />
      </h1>
    </header>
  );
}
