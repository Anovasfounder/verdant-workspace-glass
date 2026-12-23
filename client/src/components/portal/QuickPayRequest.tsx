"use client";

// Quick payment request: the client asked for something extra mid-project (a new feature, a rush,
// another revision round), so the studio bills it in one short form instead of building an
// invoice by hand. It makes an invoice (labelled "Payment request"), sends it, and the client
// sees it in their portal's Payments with the "Pay with" ways picked here.
import { GstField } from "./GstField";
import { useBusiness } from "@/lib/business";
import { useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { IndianRupee, Send } from "lucide-react";
import { totals } from "@/data/pipeline";
import { useClientsWithProjects } from "@/lib/session";
import { publishDocuments, pipe } from "@/lib/pipeline-store";
import { Chips, GhostBtn, InkBtn, Label, Modal, QuickPicks, fieldCls } from "./Forms";
import { PayOptions, useInvoiceMethods } from "./PayOptions";

/* ---------- open it from anywhere (quick dock, a client's page) ---------- */
/** What a request can start with: a project payment, an extra round, a change the client asked for. */
export interface PayPrefill { what: string; amount: number; gst?: boolean; projectId?: string; milestoneId?: string }
let want: { clientId: string; pre?: PayPrefill } | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const quickPay = {
  open(clientId = "", pre?: PayPrefill) { want = { clientId, ...(pre ? { pre } : {}) }; emit(); },
  close() { want = null; emit(); },
  use: () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => want, () => null),
};

/** Mount once in the studio: shows the form whenever quickPay.open() is called. */
export function QuickPayHost() {
  const w = quickPay.use();
  return <AnimatePresence>{w && <QuickPayRequest key="quick-pay" clientId={w.clientId} pre={w.pre} onClose={quickPay.close} />}</AnimatePresence>;
}

const reasons = ["Extra feature", "Extra revision round", "Rush delivery", "Hosting & domain"] as const;
const dueIn = [{ id: "0", label: "On receipt" }, { id: "3", label: "3 days" }, { id: "7", label: "7 days" }, { id: "15", label: "15 days" }];
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function QuickPayRequest({ clientId, pre, onClose }: { clientId: string; pre?: PayPrefill | undefined; onClose: () => void }) {
  const clients = useClientsWithProjects();
  const [id, setId] = useState(clientId || clients.find((c) => c.status === "active")?.id || clients[0]?.id || "");
  const c = clients.find((x) => x.id === id);
  const [what, setWhat] = useState(pre?.what ?? "");
  const [amount, setAmount] = useState(pre?.amount ? String(pre.amount) : "");
  const usual = useBusiness().gst === true;
  const [gst, setGst] = useState(pre?.gst ?? usual);
  const [due, setDue] = useState("7");
  const methods = useInvoiceMethods();
  const [payTo, setPayTo] = useState<string[] | null>(null);
  const picked = payTo?.filter((m) => methods.some((x) => x.id === m)) ?? (methods.find((m) => m.isDefault) ? [methods.find((m) => m.isDefault)!.id] : methods.map((m) => m.id));
  const value = Number(amount) || 0;
  const t = useMemo(() => totals({ lines: [{ id: "x", label: "", amount: value }], gstRate: gst ? 0.18 : 0 }), [value, gst]);
  // A project payment stays tied to its project as long as it goes to that client.
  const link = pre?.projectId && id === clientId ? { projectId: pre.projectId, ...(pre.milestoneId ? { milestoneId: pre.milestoneId } : {}) } : null;
  const milestone = !!link?.milestoneId;
  const project = c?.project?.name;
  const ok = !!c && !!what.trim() && value > 0 && picked.length > 0;

  const send = () => {
    if (!ok || !c) return;
    const title = what.trim();
    const d = pipe.create({
      kind: "invoice", ...(milestone ? {} : { tool: "request" }), ...(link ?? {}), clientId: c.id, client: c.company, contact: c.name, title,
      ...(project && !milestone ? { intro: `Added to ${project} at your request.` } : {}),
      lines: [{ label: title, amount: value }], gstRate: gst ? 0.18 : 0, payTo: picked,
      due: new Date(Date.now() + Number(due) * 86_400_000).toISOString(),
      ...(c.email || c.details?.gstin ? { billTo: { ...(c.email ? { email: c.email } : {}), ...(c.details?.gstin ? { gstin: c.details.gstin } : {}) } } : {}),
    });
    publishDocuments([d.id]);
    onClose();
  };

  return (
    <Modal label="Request a payment" title="Request a payment" sub={milestone ? "The next payment for this project" : "For extra work on a running project"} icon={<IndianRupee />} onClose={onClose}
      footer={<><GhostBtn onClick={onClose}>Cancel</GhostBtn><span className="flex-1" /><InkBtn type="submit" form="quick-pay" disabled={!ok}><Send className="h-4 w-4" />Send {value > 0 ? inr(t.total) : "request"}</InkBtn></>}>
      {!clients.length ? (
        <p className="type-subhead text-muted-foreground">Add a client first. Then you can bill them for extra work from here.</p>
      ) : (
        <form id="quick-pay" className="space-y-6" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <Label label="Client" hint={project ? `Project: ${project}` : undefined}>
            <select value={id} onChange={(e) => setId(e.target.value)} className={fieldCls}>
              {clients.map((x) => <option key={x.id} value={x.id}>{x.company} · {x.name}</option>)}
            </select>
          </Label>
          <Label label="What is it for?">
            <input autoFocus value={what} onChange={(e) => setWhat(e.target.value)} maxLength={120} placeholder={project ? `e.g. Wishlist page for ${project}` : "e.g. Wishlist page"} className={fieldCls} />
            <QuickPicks items={reasons} value={reasons.find((r) => r === what)} onPick={(r) => setWhat(r)} />
          </Label>
          <Label label="Amount" hint={!gst ? undefined : value > 0 ? `${inr(t.total)} with GST` : "Before GST"}>
            <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="15000" className={`${fieldCls} tabular-nums`} />
          </Label>
          <GstField hint={gst && value > 0 ? `${inr(t.gst)} GST` : undefined} on={gst} onChange={setGst} />
          <Label group label="Due"><Chips items={dueIn} value={due} onChange={setDue} /></Label>
          <PayOptions methods={methods} value={picked} onChange={setPayTo} />
          <button type="submit" hidden />
        </form>
      )}
    </Modal>
  );
}
