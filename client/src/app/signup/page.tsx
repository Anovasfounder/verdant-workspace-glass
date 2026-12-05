import { Toaster } from "@/components/ui/sonner";
import Signup from "./Signup";

export const metadata = {
  title: "Create your account · Quicklee",
  description: "Set up a workspace for yourself as a freelancer, or for your agency and team.",
};

export default function Page() {
  return <>
    <Signup googleEnabled={process.env["QUICKLEE_GOOGLE_AUTH"] === "true"} />
    <Toaster closeButton />
  </>;
}
