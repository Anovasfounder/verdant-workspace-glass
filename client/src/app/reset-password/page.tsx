import { redirect } from "next/navigation";
import { verifiedUser } from "@/lib/auth-server";
import ResetPassword from "./ResetPassword";

export const metadata = { title: "Reset password · Quicklee" };

export default async function Page() {
  if (!await verifiedUser()) redirect("/login?notice=invalid-link");
  return <ResetPassword />;
}
