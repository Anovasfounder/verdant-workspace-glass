import { useState } from "react";
import { Building2, Plus, QrCode, Smartphone } from "lucide-react";
import { methodsStore, useSession } from "@/lib/session";
import { toast } from "@/lib/pipeline-store";
import type { MethodKind, PayMethod } from "@/data/money";
import { Chips, GhostBtn, Label, fieldCls } from "./Forms";

/* ---------- how the client pays an invoice ---------- */
/** The studio's payment methods clients can use (cards are for the studio's own records). */
export function useInvoiceMethods(): PayMethod[] {
  const stored = methodsStore.use();
  return stored.filter((m) => m.kind !== "card").sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
}
const methodIcon: Record<Exclude<MethodKind, "card">, typeof Smartphone> = { upi: Smartphone, bank: Building2, qr: QrCode };
const methodName = (m: PayMethod) => (m.kind === "bank" ? "Bank" : m.kind === "qr" ? "QR" : "UPI");

/** Pick which of your UPI / bank / QR details go on the invoice; add one here if there are none yet. */
export function PayOptions({ methods, value, onChange }: { methods: PayMethod[]; value: string[]; onChange: (ids: string[]) => void }) {
  const holder = useSession()?.name ?? "";
  const [kind, setKind] = useState<"upi" | "bank" | "qr">("upi");
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const [adding, setAdding] = useState(methods.length === 0);
  const canSave = !!(label.trim() && detail.trim());
  const save = () => {
    if (!canSave) return;
    const m: PayMethod = { id: `m${Date.now()}`, kind, label: label.trim(), detail: detail.trim(), holder };
    methodsStore.set((l) => [...l, l.some((x) => x.isDefault) ? m : { ...m, isDefault: true }]);
    onChange([...value, m.id]);
    setLabel(""); setDetail(""); setAdding(false);
    toast.show("Saved to Money · Where you get paid");
  };
  const ph = { upi: ["UPI app, e.g. GPay", "yourname@okaxis"], bank: ["Bank name", "Account no. · IFSC"], qr: ["QR name, e.g. PhonePe QR", "yourname@ybl"] }[kind];
  return (
    <Label group label="How can they pay?" hint={methods.length ? "Only these show on the invoice" : "Add where you get paid. It's saved to Money for next time."}>
      {methods.length > 0 && (
        <Chips multi items={methods.map((m) => { const I = methodIcon[m.kind as "upi"]; return { id: m.id, label: <><I className="h-4 w-4" />{methodName(m)} · {m.label}</> }; })}
          value={value} onChange={(id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} />
      )}
      {adding ? (
        <div className="mt-3 space-y-3 rounded-[18px] border border-border p-3.5">
          <Chips items={[{ id: "upi" as const, label: "UPI" }, { id: "bank" as const, label: "Bank" }, { id: "qr" as const, label: "QR" }]} value={kind} onChange={setKind} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={ph[0]} aria-label="Name" className={fieldCls} />
            <input value={detail} onChange={(e) => setDetail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} placeholder={ph[1]} aria-label="Details" className={fieldCls} />
          </div>
          <div className="flex gap-2">
            {methods.length > 0 && <GhostBtn onClick={() => setAdding(false)}>Cancel</GhostBtn>}
            <span className="flex-1" />
            <button type="button" onClick={save} disabled={!canSave} className="h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground disabled:opacity-40">Save method</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"><Plus className="h-3.5 w-3.5" />Add another way to pay</button>
      )}
    </Label>
  );
}
