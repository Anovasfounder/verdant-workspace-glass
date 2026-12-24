import { Toaster } from "@/components/ui/sonner";
import Signup from "./Signup";
import { isGiftPath, type PortalSearch } from "@/lib/identity";

export const metadata = {
  title: "Create your account · Quicklee",
  description: "Set up a workspace for yourself as a freelancer, or for your agency and team.",
};

export default async function Page({ searchParams }: { searchParams: Promise<PortalSearch> }) {
  const next = (await searchParams)["next"];
  return <>
    <Signup googleEnabled={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"} next={typeof next === "string" && isGiftPath(next) ? next : ""} />
    <Toaster closeButton />
  </>;
}
