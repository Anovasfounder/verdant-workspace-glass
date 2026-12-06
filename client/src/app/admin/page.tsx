import { Suspense } from "react";
import { Gate } from "@/components/portal/Gate";
import type { Session } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import Admin from "./Admin";

export const metadata = {
  title: "Founder console · Quicklee",
  robots: { index: false, follow: false },
};

// Open to anyone while every number is sample data. Add a sign-in check here (and keep
// /admin out of public links) once the console reads real revenue and customer data.
const founder: Session = { accountId: "founder-console", kind: "freelancer", name: "Founder", email: "", workspace: "Quicklee", userId: null, actingAs: null };

export default function Page() {
  if (siteLocked) return null;
  return <Gate session={founder}><Suspense><Admin /></Suspense></Gate>;
}
