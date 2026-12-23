// A lead becomes a client in one step: the record is made (or found by company), their portal is
// on, and the documents already written for the lead are linked to it.
import { clientFromLead, type ClientProfile } from "@/data/clients";
import { addClient, newId } from "./data-actions";
import { pipe, pipelineStore } from "./pipeline-store";
import { clientsStore } from "./session";

export async function leadToClient(leadId: string): Promise<ClientProfile | null> {
  const lead = pipelineStore.get().leads.find((l) => l.id === leadId);
  if (!lead) return null;
  const made = clientFromLead(lead, newId("c"), new Date().toLocaleString("en-IN", { month: "short", year: "numeric" }));
  const same = made.company.trim().toLowerCase();
  let c = clientsStore.get().find((x) => x.id === lead.clientId) ?? clientsStore.get().find((x) => x.company.trim().toLowerCase() === same);
  if (!c) {
    if (!(await addClient(made))) return null;
    c = clientsStore.get().find((x) => x.id === made.id) ?? made;
  }
  if (lead.clientId !== c.id) pipe.saveLead({ ...lead, clientId: c.id });
  for (const d of pipelineStore.get().docs) if (d.leadId === leadId && !d.clientId && d.stage !== "void") pipe.share(d.id, c.id);
  return c;
}
