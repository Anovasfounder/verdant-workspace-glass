import Login from "./Login";
import { signedIn } from "@/lib/auth-server";
import type { PortalSearch } from "@/lib/identity";

export const metadata = {
  title: "Sign in · Quicklee",
  description: "Sign in to your freelancer or agency workspace, or to your client portal.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  const search = await searchParams;
  // Signed in with the password (or Google) but 2FA's code still to give: ask for it here.
  const code = (await signedIn().catch(() => null))?.step === "code";
  return <Login code={code} next={typeof search["next"] === "string" ? search["next"] : ""} reset={search["reset"] === "1"} notice={search["notice"] === "invalid-link" || search["notice"] === "reset-link" ? search["notice"] : null} google={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"} />;
}
