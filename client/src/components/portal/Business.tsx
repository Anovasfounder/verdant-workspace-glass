import { Check, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { SERVICE_LENGTH, addService, renameService } from "@/data/business";
import { SERVICES } from "@/data/onboarding";
import { setBusiness, useBusiness, useCanEditBusiness, useServices } from "@/lib/business";
import { DeleteButton } from "./DeleteButton";
import { fieldCls } from "./Forms";
import { ServiceInput } from "./ServicePicker";
import { haptic } from "./Sheet";
import { Switch, Widget } from "./Widgets";

/**
 * Settings → Business: the services the studio offers (its own list, with suggestions to start
 * from) and whether it charges GST. Saves as you go; teammates see it but can't change it.
 */
export function BusinessSettings({ onToast }: { onToast: (m: string) => void }) {
  const services = useServices();
  const { gst } = useBusiness();
  const canEdit = useCanEditBusiness();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const save = (next: string[], msg: string) => { if (next === services) return; haptic(); setBusiness({ services: next }); onToast(msg); };
  const suggestions = SERVICES.filter((s) => addService(services, s) !== services);
  const renamed = editing === null ? services : renameService(services, editing, name);
  const taken = editing !== null && !!name.trim() && name.trim() !== editing && renamed === services;
  const rename = () => {
    if (taken || !name.trim()) return;
    save(renamed, "Service renamed");
    setEditing(null);
  };

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] items-start xl:grid-cols-12">
      <Widget i={0} className="xl:col-span-7" innerClassName="p-5">
        <div className="flex items-center gap-4">
          <GlossIcon name="briefcase" className="!h-14 !w-14" />
          <div className="min-w-0 flex-1">
            <p className="type-headline">Services</p>
            <p className="type-footnote text-muted-foreground">What you offer. Used as project types and shown on your public page.</p>
          </div>
        </div>

        {services.length > 0 ? (
          <ul className="mt-5 flex flex-col">
            {services.map((s) => (
              <li key={s} className="flex min-h-14 items-center gap-2 border-b border-[var(--hairline)] py-2 last:border-0">
                {editing === s ? (
                  <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); rename(); }}>
                    <span className="min-w-0 flex-1">
                      <input autoFocus value={name} maxLength={SERVICE_LENGTH} onChange={(e) => setName(e.target.value)} aria-label={`Rename ${s}`}
                        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(null); } }} className={fieldCls} />
                      {taken && <span className="type-footnote mt-1 block text-destructive">Already on the list</span>}
                    </span>
                    <button type="submit" disabled={taken || !name.trim()} aria-label="Save name" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-ink-foreground disabled:opacity-40"><Check className="h-4 w-4" strokeWidth={3} /></button>
                  </form>
                ) : (
                  <>
                    <span className="type-callout min-w-0 flex-1 truncate font-medium">{s}</span>
                    {canEdit && <>
                      <button type="button" onClick={() => { setEditing(s); setName(s); }} aria-label={`Edit ${s}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Pencil className="h-4 w-4" /></button>
                      <DeleteButton immediate iconOnly aria-label={`Remove ${s}`} onClick={() => save(services.filter((x) => x !== s), `${s} removed`)} />
                    </>}
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="type-subhead mt-5 text-muted-foreground">No services yet.{canEdit ? " Add your own, or start from a suggestion." : ""}</p>}

        {canEdit && (
          <div className="mt-4 space-y-4">
            <ServiceInput list={services} onChange={(next) => save(next, `${next.at(-1)} added`)} />
            {suggestions.length > 0 && (
              <div role="group" aria-label="Suggestions">
                <p className="type-footnote mb-2 text-muted-foreground">Suggestions</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => save(addService(services, s), `${s} added`)} className="gloss-btn type-footnote flex h-9 items-center gap-1.5 rounded-full px-3.5 font-medium"><Plus className="h-3.5 w-3.5" />{s}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Widget>

      <Widget i={1} className="xl:col-span-5" innerClassName="p-5">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="type-headline">I charge GST</p>
            <p className="type-footnote text-muted-foreground">{gst ? "New quotes and invoices add 18% GST. You can still leave it off any one of them." : "Turn this on if you're registered for GST. While it's off, new quotes and invoices don't ask about it."}</p>
          </div>
          {canEdit ? <Switch on={!!gst} label="I charge GST" onChange={(v) => { haptic(); setBusiness({ gst: v }); onToast(v ? "GST on for new documents" : "GST off for new documents"); }} />
            : <span className="type-callout font-medium">{gst ? "Yes" : "No"}</span>}
        </div>
        <p className="type-footnote mt-4 text-muted-foreground">Documents and projects you've already made keep the GST they have.{canEdit ? "" : " Only the owner or an admin can change this."}</p>
      </Widget>
    </div>
  );
}
