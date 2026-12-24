"use client";

// Right after a client is saved: their portal link is already made and stored, with how they get
// in and the next things to do. Nothing for the studio to set up by hand.
import { Check, Copy, FolderPlus, Link2, Mail, Share2, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClientLinkAction } from "@/app/actions/client-access";
import type { ClientProfile } from "@/data/clients";
import { setClientPortal } from "@/lib/data-actions";
import { demoPortalUrl } from "@/lib/demo-live";
import { isDemo, usesServerData } from "@/lib/store";
import { GhostBtn, InkBtn, Modal, intent } from "./Forms";
import { haptic, useSheet } from "./Sheet";

type Link = { url: string } | { error: string } | null;

/** Makes the client's portal link once (real workspaces), or points at the sample portal on /demo. */
function usePortalLink(c: ClientProfile): Link | "busy" {
  const [link, setLink] = useState<Link | "busy">(c.portal?.enabled ? "busy" : null);
  useEffect(() => {
    if (!c.portal?.enabled) return;
    if (isDemo()) { setLink({ url: new URL(demoPortalUrl(c.id), window.location.origin).href }); return; }
    if (!usesServerData()) { setLink(null); return; }
    let live = true;
    void createClientLinkAction(c.id).then((r) => {
      if (!live) return;
      if (!r.ok) { setLink({ error: r.message }); return; }
      setClientPortal(c.id, r.data.portal as ClientProfile["portal"]);
      setLink(r.data.access.token ? { url: `${window.location.origin}/c/${r.data.access.token}` } : null);
    });
    return () => { live = false; };
  }, [c.id, c.portal?.enabled]);
  return link;
}

export function ClientReady({ c, onClose, onOpen }: { c: ClientProfile; onClose: () => void; onOpen: () => void }) {
  const link = usePortalLink(c);
  const { open } = useSheet();
  const first = c.name.split(" ")[0] || c.company;
  const url = link && link !== "busy" && "url" in link ? link.url : null;
  const message = url ? `Hi ${first}, here's your project portal: ${url}\nOpen it, tap Continue, and tell me the 4-digit code you see.` : "";
  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); haptic(); toast.success("Link copied"); } catch { toast.error("Couldn't copy. Select the link and copy it."); }
  };
  const startProject = () => { onClose(); intent.set("new-project"); open("projects"); };

  return (
    <Modal size="md" label={`${c.company} is ready`} onClose={onClose} icon={<Check />} title={`${c.company} is ready`} sub={c.portal?.enabled ? "Their portal link is made and saved. Send it whenever you like." : "Saved. Their portal is off; turn it on from their profile."}
      footer={<>
        <GhostBtn onClick={onOpen}><UserRound className="h-4 w-4" />Open profile</GhostBtn>
        <span className="mr-auto" />
        <InkBtn onClick={startProject}><FolderPlus className="h-4 w-4" />Start a project</InkBtn>
      </>}>
      {c.portal?.enabled && (
        <div className="space-y-6">
          <div className="space-y-3">
            {link === "busy" && <p className="type-footnote text-muted-foreground">Making {first}'s link…</p>}
            {link && link !== "busy" && "error" in link && <p className="type-footnote text-destructive">{link.error} You can make the link later from {first}'s profile → Portal.</p>}
            {!link && <p className="type-footnote text-muted-foreground">Portal links work once the database is connected.</p>}
            {url && (
              <>
                <div className="capsule flex items-center gap-2 rounded-[16px] py-1.5 pl-3 pr-1.5">
                  <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Portal link" className="type-footnote min-w-0 flex-1 bg-transparent outline-none" />
                  <button type="button" onClick={copy} className="gloss-btn type-footnote flex h-8 items-center gap-1 rounded-full px-3 font-medium"><Copy className="h-3.5 w-3.5" />Copy</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.phone && <GhostBtn onClick={() => window.open(`https://wa.me/${c.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer")}><Share2 className="h-4 w-4" />Send on WhatsApp</GhostBtn>}
                  {c.email && <GhostBtn onClick={() => { window.location.href = `mailto:${c.email}?subject=${encodeURIComponent("Your project portal")}&body=${encodeURIComponent(message)}`; }}><Mail className="h-4 w-4" />Send by email</GhostBtn>}
                </div>
              </>
            )}
          </div>
          <div>
            <p className="type-callout font-semibold">How {first} gets in</p>
            <ol className="mt-3 space-y-2.5">
              {[
                ["Opens the link", "No account or password needed."],
                ["Taps Continue", "Their screen shows a 4-digit code."],
                ["You tap Allow", "A pop-up appears here. Allow it if the code matches; that browser stays signed in."],
              ].map(([t, s], i) => (
                <li key={t} className="flex items-start gap-3">
                  <span className="type-footnote grid h-6 w-6 shrink-0 place-items-center rounded-full bg-foreground/[0.07] font-semibold">{i + 1}</span>
                  <span><span className="type-subhead block font-medium">{t}</span><span className="type-footnote block text-muted-foreground">{s}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Modal>
  );
}
