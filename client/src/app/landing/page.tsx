import { Landing } from "@/components/landing/Landing";

export const metadata = {
  title: "Quicklee · Run every client. Get paid in full.",
  description: "Leads, projects, client portal, documents and payments. One calm workspace for freelancers and studios.",
};

export default function Page() {
  return (
    <>
      {/* The serif italic used for the accent word in headings. React hoists this into <head>. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap" precedence="default" />
      <Landing />
    </>
  );
}
