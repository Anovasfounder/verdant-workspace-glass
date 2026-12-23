import { ArrowRight } from "lucide-react";
import { seePlans } from "@/lib/plan-limits";

/** Why the plan stops here, with the way to the plans. Studio screens only: clients never hear about plans. */
export function PlanNote({ text }: { text: string }) {
  return (
    <div className="capsule flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] px-4 py-3">
      <p className="type-footnote min-w-0 flex-1 basis-48">{text}</p>
      <button type="button" onClick={seePlans} className="type-footnote flex h-8 shrink-0 items-center gap-1 font-semibold underline-offset-4 hover:underline">See plans<ArrowRight className="h-3.5 w-3.5" /></button>
    </div>
  );
}
