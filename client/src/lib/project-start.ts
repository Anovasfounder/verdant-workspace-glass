// From a signed deal straight into the New project steps, with the client, scope and prices
// already filled in. Offered on Home, on the signed document and on the won lead.
import { setProjectPrefill } from "@/components/portal/projectPrefill";
import { intent } from "@/components/portal/formIntent";
import { pipelineStore } from "./pipeline-store";
import { clientsStore } from "./session";

/** Fills in the wizard from the accepted proposal. The caller then opens Projects. */
export function prefillProject(proposalId: string) {
  const p = pipelineStore.get();
  const prop = p.docs.find((d) => d.id === proposalId);
  if (!prop) return;
  const lead = p.leads.find((l) => l.id === prop.leadId);
  const known = clientsStore.get().find((c) => c.id === prop.clientId);
  // The project keeps the promise the client signed: "2 revision rounds included".
  const terms = [prop, ...p.docs.filter((d) => d.parentId === proposalId && d.kind === "contract")].flatMap((d) => d.terms);
  const rounds = terms.map((t) => /(\d+)\s+(?:revision\s+rounds?|rounds?\s+of\s+revisions?)/i.exec(t)?.[1]).find(Boolean);
  setProjectPrefill({
    ...(rounds ? { revisions: Number(rounds) } : {}),
    proposalId, name: prop.title, brief: lead?.note || prop.intro || prop.title,
    client: { name: known?.name ?? prop.contact, company: known?.company ?? prop.client, email: known?.email ?? lead?.email ?? "", phone: known?.phone ?? lead?.phone ?? "" },
    items: prop.lines.map((l) => ({ label: l.label, amount: l.amount })),
  });
  intent.set("new-project");
}
