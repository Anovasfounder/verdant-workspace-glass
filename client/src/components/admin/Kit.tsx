"use client";

import { useCallback, useState, type ReactNode } from "react";
import { AlertTriangle, CircleCheck, CircleX } from "lucide-react";
import { Toast, Widget } from "@/components/portal/Widgets";

/* ---------- Card ---------- */

export function Card({ title, sub, right, children, i = 0, className = "", inner = "p-5" }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; i?: number; className?: string; inner?: string }) {
  return (
    <Widget i={i} className={`min-w-0 ${className}`} innerClassName={`${inner} h-full flex flex-col`}>
      {(title || right) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="type-headline truncate">{title}</h2>}
            {sub && <p className="type-footnote mt-0.5 text-muted-foreground">{sub}</p>}
          </div>
          {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
        </div>
      )}
      {children}
    </Widget>
  );
}

/* ---------- KPI tile: label · value · note ---------- */

export function Kpi({ label, value, note, i = 0 }: { label: ReactNode; value: string; note?: ReactNode; i?: number }) {
  return (
    <Widget i={i} innerClassName="p-pad-sm flex h-full flex-col gap-2">
      <p className="type-footnote font-medium text-muted-foreground">{label}</p>
      <p className="t-num font-semibold tracking-[-0.03em]">{value}</p>
      <div className="type-footnote min-h-[18px] text-muted-foreground">{note}</div>
    </Widget>
  );
}

/* ---------- Health chip ---------- */

const statusLook = {
  healthy: { label: "Healthy", color: "var(--good)", Icon: CircleCheck },
  watch: { label: "Watch", color: "var(--warn)", Icon: AlertTriangle },
  risk: { label: "At risk", color: "var(--crit)", Icon: CircleX },
} as const;
export function StatusChip({ status }: { status: keyof typeof statusLook }) {
  const s = statusLook[status];
  return <span className="status-chip admin-viz type-footnote"><i style={{ background: s.color }} />{s.label}</span>;
}

/* ---------- Toast helper (stable onDone, so re-renders don't restart the timer) ---------- */

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const done = useCallback(() => setMsg(null), []);
  return [<Toast key="toast" msg={msg} onDone={done} />, setMsg] as const;
}
