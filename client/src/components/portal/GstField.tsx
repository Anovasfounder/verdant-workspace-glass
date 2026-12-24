import { setBusiness, useBusiness, useCanEditBusiness } from "@/lib/business";
import { GhostBtn, InkBtn, ToggleRow } from "./Forms";
import type { ReactNode } from "react";

/**
 * GST on a form that has a price. Studios that charge GST get the switch, studios that don't see
 * nothing, and one that has never said is asked once (the answer lives in Settings → Business).
 */
export function GstField({ on, onChange, hint }: { on: boolean; onChange: (v: boolean) => void; hint?: ReactNode }) {
  const { gst } = useBusiness();
  const canEdit = useCanEditBusiness();
  if (gst === false && !on) return null;
  if (gst === undefined && !on && canEdit) {
    const answer = (v: boolean) => { setBusiness({ gst: v }); onChange(v); };
    return (
      <div role="group" aria-label="Do you charge GST?" className="form-field flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0"><span className="type-callout block font-medium">Do you charge GST?</span><span className="type-footnote block text-muted-foreground">Asked once. Change it in Settings → Business</span></span>
        <span className="flex gap-2"><GhostBtn onClick={() => answer(false)}>No</GhostBtn><InkBtn onClick={() => answer(true)}>Yes</InkBtn></span>
      </div>
    );
  }
  return <ToggleRow label="Add 18% GST" hint={hint} on={on} onChange={onChange} />;
}
