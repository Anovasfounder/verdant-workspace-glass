import OpenLink from "./OpenLink";

export const metadata = { title: "Reset password · Quicklee", robots: { index: false } };

/** Where an emailed reset link lands, by way of /auth/callback?flow=recovery. */
export default function Page() {
  return <OpenLink />;
}
