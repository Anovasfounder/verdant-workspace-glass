import { motion } from "framer-motion";
import { FolderKanban, FileText, Gift, LayoutGrid, MessageCircle, Wallet } from "lucide-react";
import homeIcon from "@/assets/icon-home.png.asset.json";
import { clientActivity } from "@/data/activity";
import { haptic, useSheet } from "./Sheet";
import { BellMenu, ProfileMenu } from "./TopMenus";
import { useSession } from "@/lib/session";
import { Dock, type DockItem } from "./Dock";
import { kitUi } from "@/lib/welcome";

// Overview is the client's one real page; the rest open as sheets over it.
const nav = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "documents", label: "Documents", Icon: FileText },
  { id: "payments", label: "Payments", Icon: Wallet },
  { id: "messages", label: "Messages", Icon: MessageCircle },
];

function NavIcon({ id, Icon }: { id: string; Icon: (typeof nav)[number]["Icon"] }) {
  return id === "overview" ? <img src={homeIcon.url} alt="" className="glyph h-6 w-6" /> : <Icon className="h-[18px] w-[18px] text-ink" strokeWidth={2.2} />;
}

function useNav() {
  const { current, open, close } = useSheet();
  return { active: current ?? "overview", go: (id: string) => (id === "overview" ? (haptic(), close()) : open(id)) };
}

/** Desktop: the macOS-style section dock on the left edge (Dock.tsx). */
export function ClientSidebar() {
  const { active, go } = useNav();
  const items: DockItem[] = nav.map((n) => ({ id: n.id, label: n.label, icon: n.id === "overview" ? <img src={homeIcon.url} alt="" className="glyph" /> : <n.Icon /> }));
  return <Dock items={items} active={active} onOpen={go} />;
}

export function ClientMobileBar() {
  const { active, go } = useNav();
  return (
    <nav className="glass glass-thin fixed bottom-4 left-1/2 z-[65] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full p-1.5 md:hidden">
      {nav.map((n) => {
        const on = active === n.id;
        return (
          <motion.button key={n.id} layout whileTap={{ scale: 0.86 }} onClick={() => go(n.id)} aria-label={n.label} aria-current={on ? "page" : undefined}
            className={on ? "on-ink flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-ink-foreground [&_img]:h-5 [&_img]:w-5 [&_svg]:text-ink-foreground" : "gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full [&_img]:h-5 [&_img]:w-5"}>
            <NavIcon id={n.id} Icon={n.Icon} />{on && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }}>{n.label}</motion.span>}
          </motion.button>
        );
      })}
    </nav>
  );
}

export function ClientTopPill({ freelancer }: { freelancer: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.4 }}
      className="glass glass-thin flex w-full min-w-0 items-center gap-1.5 rounded-full p-1.5 sm:w-auto">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2">
        <span className="bg-success grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-primary-foreground">{freelancer[0]}</span>
        <span className="min-w-0"><span className="block text-[11px] leading-none text-muted-foreground">Your studio</span><span className="block truncate text-[13px] font-semibold">{freelancer}</span></span>
      </span>
      <BellMenu items={clientActivity} account="asha@ashafoods.in" label="Updates" />
      <ClientProfileMenu />
    </motion.div>
  );
}

/** Client's profile menu: their own name; a workspace user previewing the portal gets a way back. */
function ClientProfileMenu() {
  const s = useSession();
  const name = s?.kind === "client" ? s.name : "Asha Rao";
  const org = `${s?.kind === "client" ? s.workspace : "Asha Foods"} · Client`;
  return <ProfileMenu name={name} org={org} letter={name[0] ?? "A"} extra={s && s.kind !== "client" ? { label: "Back to my workspace", to: "/" } : undefined}
    actions={[{ label: "Welcome kit", icon: <Gift strokeWidth={1.8} />, onClick: kitUi.open }]} />;
}
