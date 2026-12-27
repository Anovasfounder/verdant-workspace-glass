// A won lead hands its details to the New project wizard (Leads → "Set up project").
export interface ProjectPrefill {
  name: string;
  brief: string;
  client: { name: string; company: string; email: string; phone: string };
  /** The accepted proposal: its advance invoice becomes the project's first payment. */
  proposalId?: string;
  /** Change rounds promised in the signed papers. */
  revisions?: number;
  /** Priced lines from the accepted proposal. */
  items: { label: string; amount: number }[];
}
let pending: ProjectPrefill | null = null;
export const setProjectPrefill = (p: ProjectPrefill) => { pending = p; };
export const takeProjectPrefill = () => { const p = pending; pending = null; return p; };
