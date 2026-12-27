"use client";

import { Loader2, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { removeTwoFactor, twoFactorStatus, type Authenticator, type TwoFactorStatus } from "@/app/auth/two-factor";
import { CodeBoxes, TwoFactorSetup } from "@/components/auth/TwoFactor";
import { MAX_AUTHENTICATORS } from "@/lib/two-factor";
import { usesServerData } from "@/lib/store";
import { GhostBtn, InkBtn, Modal } from "./Forms";
import { Widget } from "./Widgets";

const added = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * Settings → Security: two-step sign-in (2FA) with an authenticator app (src/app/auth/two-factor.ts).
 * Per account, so every teammate sets up their own.
 */
export function Security({ onToast }: { onToast: (m: string) => void }) {
  const live = usesServerData();
  const [status, setStatus] = useState<TwoFactorStatus | null | "loading">(live ? "loading" : null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Authenticator | null>(null);

  const load = useCallback(() => { twoFactorStatus("workspace").then(setStatus, () => setStatus(null)); }, []);
  useEffect(() => { if (live) load(); }, [live, load]);

  const on = status !== "loading" && !!status?.on;
  const list = status !== "loading" ? status?.authenticators ?? [] : [];

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] xl:grid-cols-12">
      <div className="xl:col-span-8">
        <Widget i={0} innerClassName="p-5">
          <div className="flex items-start gap-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${on ? "bg-success/15 text-success" : "bg-pane"}`}><ShieldCheck className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="type-headline">Two-step sign-in (2FA)</p>
              <p className="type-footnote text-muted-foreground">
                {on ? "On. Signing in with your password or Google also asks for a code from your authenticator app."
                  : "Off. Turn it on so a stolen password alone can’t open your workspace: signing in will also ask for a code from an app on your phone."}
              </p>
            </div>
            {status === "loading" ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              : live && status && !on && <InkBtn onClick={() => setAdding(true)}>Turn on</InkBtn>}
          </div>

          {!live && <p className="type-footnote mt-4 rounded-[16px] bg-pane px-4 py-3 text-muted-foreground">This is the demo, so there’s no account to protect. Sign in to your own workspace to turn on 2FA.</p>}
          {live && status === null && <p className="type-footnote mt-4 rounded-[16px] bg-pane px-4 py-3 text-muted-foreground">Couldn’t load your 2FA settings. Reload the page and try again.</p>}

          {on && (
            <ul className="mt-4 divide-y divide-[var(--hairline)] rounded-[18px] bg-pane">
              {list.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <Smartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="type-subhead block truncate font-medium">{a.name}</span>
                    <span className="type-footnote block text-muted-foreground">Added {added(a.added)}</span>
                  </span>
                  <button type="button" onClick={() => setRemoving(a)} aria-label={`Remove ${a.name}`} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          {on && list.length < MAX_AUTHENTICATORS && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <GhostBtn onClick={() => setAdding(true)}>Add another device</GhostBtn>
              <p className="type-footnote min-w-0 flex-1 text-muted-foreground">A second phone or a password manager keeps you in if you lose this one.</p>
            </div>
          )}
        </Widget>
      </div>
      <div className="xl:col-span-4">
        <Widget i={1} innerClassName="p-5">
          <p className="type-headline">Lost your phone?</p>
          <p className="type-footnote mt-1 text-muted-foreground">Use another device you added here. If you have none, email support@quicklee.pro from your account’s email address and we’ll check it’s you before turning 2FA off.</p>
        </Widget>
      </div>

      {adding && (
        <Modal label="Turn on 2FA" title={on ? "Add another device" : "Turn on 2FA"} sub="Scan the code with an authenticator app" icon={<ShieldCheck />} onClose={() => setAdding(false)}>
          <TwoFactorSetup area="workspace" onCancel={() => setAdding(false)} onDone={() => { setAdding(false); onToast(on ? "Device added" : "2FA is on"); load(); }} />
        </Modal>
      )}
      {removing && <RemoveDevice device={removing} last={list.length === 1} onClose={() => setRemoving(null)} onDone={(stillOn) => { setRemoving(null); onToast(stillOn ? "Device removed" : "2FA is off"); load(); }} />}
    </div>
  );
}

function RemoveDevice({ device, last, onClose, onDone }: { device: Authenticator; last: boolean; onClose: () => void; onDone: (on: boolean) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  function go(value = code) {
    if (value.length !== 6 || busy) return;
    setError("");
    start(async () => {
      const r = await removeTwoFactor("workspace", device.id, value);
      if (r.error !== null) { setError(r.error); setCode(""); }
      else onDone(r.on);
    });
  }
  return (
    <Modal label="Remove device" title={last ? "Turn off 2FA?" : "Remove this device?"} sub={device.name} icon={<Trash2 />} onClose={onClose}
      footer={<><GhostBtn onClick={onClose}>Cancel</GhostBtn><InkBtn disabled={code.length !== 6 || busy} onClick={() => go()}>{busy ? "Please wait…" : last ? "Turn off 2FA" : "Remove"}</InkBtn></>}>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex flex-col gap-4">
        <p className="type-subhead text-muted-foreground">{last ? "This is your only device, so 2FA turns off and signing in needs only your password again." : "That app’s codes stop working. Your other devices keep working."}</p>
        <div>
          <span id="remove-code-label" className="type-subhead block font-medium">A current code from any of your devices</span>
          <CodeBoxes id="remove-code-label" value={code} onChange={(v) => { setCode(v); setError(""); }} onComplete={go} disabled={busy} />
        </div>
        {error && <p role="alert" className="type-footnote rounded-[16px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
      </form>
    </Modal>
  );
}
