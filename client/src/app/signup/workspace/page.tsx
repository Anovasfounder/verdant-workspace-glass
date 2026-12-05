import { redirect } from "next/navigation";
import { verifiedUser } from "@/lib/auth-server";
import { afterLogin, needsGoogleWorkspaceSetup, sessionFromUser, type PortalSearch } from "@/lib/identity";
import { siteLocked } from "@/lib/site";
import Signup from "../Signup";

export const metadata = { title: "Set up your workspace · Quicklee" };

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  if (siteLocked) return null;
  const search = await searchParams;
  const next = afterLogin("freelancer", typeof search["next"] === "string" ? search["next"] : "");
  const user = await verifiedUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  const session = sessionFromUser(user);
  if (!needsGoogleWorkspaceSetup(user)) redirect(afterLogin(session.kind, next));

  return <Signup key={session.accountId} googleAccount={{ id: session.accountId, name: session.name, email: session.email, next }} />;
}
