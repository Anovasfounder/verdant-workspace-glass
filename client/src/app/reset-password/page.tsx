import { redirect } from "next/navigation";
import { verifiedUser } from "@/lib/auth-server";
import ResetPassword from "./ResetPassword";

export const metadata = { title: "Reset password · Quicklee" };

export default async function Page() {
  const user = await verifiedUser();
  if (!user) redirect("/login?reset=1&notice=reset-link");
  return <ResetPassword email={user.email ?? ""} />;
}
