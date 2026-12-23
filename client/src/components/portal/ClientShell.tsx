import { useContext } from "react";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { leavePortalAction } from "@/app/actions/device";
import { BriefcaseBusiness, Gift, MessageCircle } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { useWorkspaceData } from "@/data/workspace";
import { usePortalBase } from "@/lib/portal-base";
import { haptic, useSheet } from "./Sheet";
import { BellMenu, ProfileMenu } from "./TopMenus";
import { useSession } from "@/lib/session";
import { SideBrand, SideCard, SideNav } from "./SideNav";
import { kitUi } from "@/lib/welcome";
import { useClientFeed } from "@/lib/client-feed";
import { DemoSwitch } from "./DemoSwitch";
import { PortalLive } from "./useMessages";
import { LogoMark } from "@/components/brand/LogoMark";
import { Lockup } from "@/components/brand/Brand";
import type { Activity } from "@/data/activity";
import { ago } from "@/data/pipeline";
import { useNow, usePipeline } from "@/lib/pipeline-store";

// Overview is the client's one real page; the rest open as sheets over it.
const nav: { id: string; label: string; gloss: GlossName }[] = [
  { id: "overview", label: "Overview", gloss: "home" },
  { id: "projects", label: "Projects", gloss: "folder" },
  { id: "documents", label: "Documents", gloss: "documents" },
  { id: "payments", label: "Payments", gloss: "wallet" },
  { id: "messages", label: "Messages", gloss: "chat" },
];

function NavIcon({ gloss }: { gloss: GlossName }) {
  return <GlossIcon name={gloss} className="h-6 w-6" />;
}

function useNav() {
  const { current, open, close } = useSheet();
  return { active: current ?? "overview", go: (id: string) => (id === "overview" ? (haptic(), close()) : open(id)) };
}

/** Tablet and up: the labelled side menu (SideNav.tsx), under the studio's own mark. */
export function ClientSidebar() {
  const { active, go } = useNav();
  const { client } = useWorkspaceData();
  const demo = useContext(PortalLive)?.demo;
  const studio = client.user.freelancer || "Your studio";
  const logo = <LogoMark logo={client.user.logo} name={studio} className="h-8 w-8 rounded-full text-[13px]" />;
  return (
    <SideNav items={nav} active={active} onOpen={go} mark={logo}
      brand={<SideBrand mark={logo} title={<p className="type-callout truncate font-semibold">{studio}</p>} sub="Client portal" />}
      card={<SideCard title="Need something?" sub={`Write to ${studio}. Replies show up here.`} Icon={MessageCircle} cta="Send a message" onClick={() => go("messages")} />}
      foot={demo ? <DemoSwitch /> : <div className="flex flex-col items-center gap-1.5 pt-1"><span className="type-caption text-muted-foreground">Powered by</span><Lockup height={20} still /></div>} />
  );
}

export function ClientMobileBar() {
  const { active, go } = useNav();
  return (
    <nav data-tour="tabbar" className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {nav.map((n) => {
        const on = active === n.id;
        return (
          <motion.button key={n.id} layout whileTap={{ scale: 0.86 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined}
            className={on ? "on-ink flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground [&_svg]:text-ink-foreground" : "gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"}>
            <NavIcon gloss={n.gloss} />{on && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }}>{n.label}</motion.span>}
          </motion.button>
        );
      })}
    </nav>
  );
}

export function ClientTopPill({ freelancer }: { freelancer: string }) {
  const { activity, client } = useWorkspaceData();
  const feed = useClientFeed();
  const live = !!useContext(PortalLive);
  const { docs } = usePipeline();
  const now = useNow();
  const reminders = docs.filter((d) => d.reminder && (d.stage === "sent" || d.stage === "viewed") && !d.claim).map((d): Activity => ({
    id: `remind-${d.id}-${d.reminder!.at}`, subject: freelancer || "Your studio", verb: `sent a reminder about ${d.number}`, time: ago(d.reminder!.at, now),
    icon: d.kind === "invoice" ? "paid" : "sign", thumb: d.kind === "invoice" ? "receipt" : "doc", sheet: d.kind === "invoice" ? "payments" : "documents", unread: true,
  }));
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4 }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
        <LogoMark logo={client.user.logo} name={freelancer || "Studio"} className="h-8 w-8 rounded-full text-[13px]" />
        <span className="min-w-0 truncate text-[13px] font-semibold">{freelancer || "Not connected yet"}</span>
      </span>
      <BellMenu items={[...reminders, ...(live ? feed.bell : activity.client)]} {...(live ? { onSeen: feed.markSeen } : {})} account={`Updates from ${freelancer || "your studio"}`} label="Updates" audience="client" />
      <ClientProfileMenu />
    </motion.div>
  );
}

/** Client's profile menu: their own name; a workspace user previewing the portal gets a way back. */
function ClientProfileMenu() {
  const s = useSession();
  const base = usePortalBase();
  const { user } = useWorkspaceData().client;
  const demo = useContext(PortalLive)?.demo;
  // A browser let in through a shared link has no account to sign out of, only its device cookie.
  const device = usePathname() === "/portal";
  const name = (s?.kind === "client" ? s.name : user.name) || "Client";
  const org = `${(s?.kind === "client" ? s.workspace : user.company) || "Client portal"} · Client`;
  return <ProfileMenu name={name} org={org} letter={name[0]?.toUpperCase() ?? "C"} {...(device ? { onSignOut: leavePortalAction } : {})} extra={s && s.kind !== "client" ? { label: "Back to my workspace", to: base || "/" } : undefined}
    actions={[{ label: "Welcome kit", icon: <Gift strokeWidth={1.8} />, onClick: kitUi.open }, ...(demo ? [{ label: "Open the studio side", icon: <BriefcaseBusiness strokeWidth={1.8} />, onClick: () => window.location.assign("/demo") }] : [])]} />;
}
