import Login from "./Login";
import type { PortalSearch } from "@/lib/identity";

export const metadata = {
  title: "Sign in · Quicklee",
  description: "Sign in to your freelancer or agency workspace, or to your client portal.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  const search = await searchParams;
  return <Login next={typeof search["next"] === "string" ? search["next"] : ""} reset={search["reset"] === "1"} notice={search["notice"] === "invalid-link" || search["notice"] === "reset-link" ? search["notice"] : null} google={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"} />;
}
