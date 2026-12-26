import { notFound } from "next/navigation";
import { DevStage } from "./DevStage";

export const dynamic = "force-dynamic";

/** Visual test bed for the stage. Only in development (or NEXT_PUBLIC_DEV_STAGE=1). */
export default function DevStagePage() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_DEV_STAGE !== "1") notFound();
  return <DevStage />;
}
