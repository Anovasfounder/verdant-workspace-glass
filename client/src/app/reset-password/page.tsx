import { redirect } from "next/navigation";
import { signedIn } from "@/lib/auth-server";
import { SignInCodePage } from "@/components/auth/TwoFactor";
import ResetPassword from "./ResetPassword";

export const metadata = { title: "Reset password · Quicklee" };

export default async function Page() {
  const s = await signedIn();
  if (!s) redirect("/login?reset=1&notice=reset-link");
  // With 2FA on, Supabase only changes the password once the code is given too.
  if (s.step === "code") {
    return <SignInCodePage stay title="Enter your code" sub="Your account has two-step sign-in (2FA) on. Enter the code from your authenticator app, then choose your new password." />;
  }
  return <ResetPassword email={s.user.email ?? ""} />;
}
