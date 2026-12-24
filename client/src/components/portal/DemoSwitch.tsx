import { ArrowUpRight, ChevronDown } from "lucide-react";
import { demoViewer } from "@/lib/demo-live";
import { clientsStore } from "@/lib/session";

/** Demo only, at the foot of the client menu: whose portal this is, and the way back to the studio's side. */
export function DemoSwitch() {
  const id = demoViewer.use();
  const clients = clientsStore.use();
  return (
    <div className="type-footnote rounded-[14px] border border-border p-1">
      <label className="relative flex h-9 items-center rounded-[10px] px-2.5 hover:bg-foreground/[0.04]">
        <span className="shrink-0 text-muted-foreground">Viewing as</span>
        <select aria-label="Demo client" value={id} onChange={(e) => demoViewer.set(e.target.value)} className="h-full min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent pl-1.5 pr-5 font-medium outline-none">
          {clients.map((x) => <option key={x.id} value={x.id}>{x.name}, {x.company}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground" />
      </label>
      <a href="/demo" className="flex h-9 items-center justify-between rounded-[10px] px-2.5 font-medium hover:bg-foreground/[0.04]">Open the studio side<ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" /></a>
    </div>
  );
}
