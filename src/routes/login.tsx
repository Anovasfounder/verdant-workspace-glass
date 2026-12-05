import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, Briefcase, Building2, User, Users } from "lucide-react";
import { useState } from "react";
import { AuthShell, Field, GoogleButton, Input, OrLine, PasswordInput, PrimaryButton } from "@/components/auth/Auth";
import { Segmented } from "@/components/portal/Widgets";
import { demo, signInClient, signInWorkspace } from "@/lib/session";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in · Quicklee" },
      { name: "description", content: "Sign in to your freelancer or agency workspace, or to your client portal." },
      { property: "og:title", content: "Sign in · Quicklee" },
      { property: "og:description", content: "Sign in to your freelancer or agency workspace, or to your client portal." },
    ],
  }),
  component: Login,
});

type Who = "workspace" | "client";

function Login() {
  const navigate = useNavigate();
  const [who, setWho] = useState<Who>("workspace");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  const go = (to: "/" | "/client") => navigate({ to });
  const submit = () => {
    setError("");
    if (!emailOk) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Your password has at least 6 characters.");
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      if (who === "client") {
        if (!signInClient(email, password)) return setError("That email and password don't match a client portal. Ask your freelancer or agency for your login.");
        return go("/client");
      }
      signInWorkspace(email);
      go("/");
    }, 650);
  };

  return (
    <AuthShell title="Welcome back" sub={who === "workspace" ? "Sign in to your freelancer or agency workspace." : "Sign in to see your project, documents and payments."}
      footer={who === "workspace" ? <>New here? <Link to="/signup" className="font-semibold text-foreground underline-offset-4 hover:underline">Create an account</Link></> : <>Clients get their login from their freelancer or agency.</>}>
      <Segmented id="login-who" fill value={who} onChange={(v) => { setWho(v); setError(""); }} className="mb-6"
        items={[{ id: "workspace", label: <><Briefcase className="h-4 w-4" />Workspace</> }, { id: "client", label: <><User className="h-4 w-4" />I'm a client</> }]} />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-4" noValidate>
        <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={who === "client" ? "asha@ashafoods.in" : "you@studio.com"} /></Field>
        <Field label="Password" hint={<button type="button" className="hover:text-foreground">Forgot password?</button>}>
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </Field>
        {error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</motion.p>}
        <PrimaryButton disabled={busy}>{busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}</PrimaryButton>
      </form>
      {who === "workspace" && <><OrLine /><GoogleButton onClick={() => { demo.freelancer(); go("/"); }} /></>}

      <div className="mt-8 rounded-[26px] bg-foreground/[0.035] p-4 shadow-[inset_0_0_0_1px_var(--hairline)]">
        <p className="type-caption text-muted-foreground">Try a demo account</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {([
            ["Freelancer", "Solo workspace", User, () => { demo.freelancer(); go("/"); }],
            ["Agency owner", "Team, roles, switcher", Building2, () => { demo.agency(); go("/"); }],
            ["Team member", "Rohan · Developer", Users, () => { demo.member(); go("/"); }],
            ["Client", "Asha · client portal", Briefcase, () => { demo.client(); go("/client"); }],
          ] as const).map(([label, hint, Icon, run]) => (
            <motion.button key={label} type="button" whileTap={{ scale: 0.97 }} onClick={run} className="gloss-btn flex items-center gap-2.5 rounded-[18px] p-2.5 text-left">
              <span className="ink-ball grid h-9 w-9 shrink-0 place-items-center rounded-full"><Icon className="h-4 w-4" /></span>
              <span className="min-w-0"><span className="type-subhead block truncate font-semibold">{label}</span><span className="type-footnote block truncate text-muted-foreground">{hint}</span></span>
            </motion.button>
          ))}
        </div>
        <p className="type-footnote mt-3 text-muted-foreground">Client login: asha@ashafoods.in · asha2026. Any other email signs in as a new freelancer.</p>
      </div>
    </AuthShell>
  );
}
