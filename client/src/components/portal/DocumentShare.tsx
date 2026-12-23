import { useEffect, useState } from "react";
import { documentLinkAction } from "@/app/actions/client-access";
import type { PDoc } from "@/data/pipeline";
import { documentShareLinks } from "@/lib/document-links";
import { useSync } from "@/lib/records";
import { toast } from "@/lib/pipeline-store";
import { demoPortalUrl } from "@/lib/demo-live";
import { isDemo } from "@/lib/store";

export function DocumentShare({ doc, email }: { doc: PDoc; email: string }) {
  const { cloud, saving, failed } = useSync();
  const [link, setLink] = useState<string | null>();
  const [attempt, retry] = useState(0);
  const { id, clientId } = doc;
  useEffect(() => {
    if (!cloud || saving || failed || !clientId) return;
    let current = true;
    setLink(undefined);
    void documentLinkAction(id, clientId).then((result) => {
      if (current) setLink(result.ok && result.data
        ? `${window.location.origin}/c/${result.data}?doc=${encodeURIComponent(id)}` : null);
    }).catch(() => { if (current) setLink(null); });
    return () => { current = false; };
  }, [id, clientId, cloud, saving, failed, attempt]);

  if (!cloud) return isDemo() && clientId ? <a href={`${demoPortalUrl(clientId)}&sheet=${doc.kind === "invoice" || doc.kind === "receipt" ? "payments" : "documents"}`} target="_blank" rel="noopener" className="text-xs font-medium underline underline-offset-4">See it in {doc.contact.split(" ")[0]}'s portal</a> : null;
  if (failed) return <p role="alert">Save failed. Reload to verify the document before sharing.</p>;
  if (!clientId) return null;
  if (saving || link === undefined) return <p role="status">Checking portal access…</p>;
  if (!link) return <p className="text-xs">Check the active link and permissions in Clients → Portal, or ask an owner to share. <button className="underline" onClick={() => retry(attempt + 1)}>Retry</button></p>;
  const urls = documentShareLinks(link, doc.number, email);
  return <section className="space-y-2 rounded-[18px] border border-border p-3.5 text-xs">
    <h3 className="font-semibold">Share the portal link</h3>
    <p className="text-muted-foreground">Email and WhatsApp open a draft for you to send. New devices need approval.</p>
    <input aria-label="Document link" className="form-field w-full px-2 py-1" readOnly value={link} onFocus={(e) => e.target.select()} />
    <div className="flex flex-wrap gap-4 font-medium underline underline-offset-4">
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(link); toast.show("Portal link copied"); }
        catch { toast.show("Select the link above and copy it"); }
      }}>Copy link</button>
      <a href={urls.email}>Email</a>
      <a href={urls.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
    </div>
  </section>;
}
