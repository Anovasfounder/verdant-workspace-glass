import { playSound } from "@/lib/chime";
import { Attachment } from "./Attachment";
import { LinkText } from "./LinkText";
import { ChatProblem, MessageEditor, MessageMenu } from "./MessageActions";
import { bubbleIn, threadReveal, useArrivals, useStickToBottom } from "./chatMotion";
import { ChatSkeleton } from "./Skeleton";
import { useLiveChat,asChat } from "@/lib/live-chat";
import { useSession } from "@/lib/session";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCheck, Clock, Download, Eye, FileText, Flag, Lock, Mail, Phone, PenLine, Wallet } from "lucide-react";
import { EncryptionNotice, noticeIndex } from "./EncryptionNotice";
import { quickReplies, type CMsg } from "@/data/clientMessages";
import { useWorkspaceData } from "@/data/workspace";
import { inr } from "./useCountUp";
import { haptic, useSheet } from "./Sheet";
import { Thumb } from "./TopMenus";
import { SectionHead, Segmented, Widget, springy } from "./Widgets";
import { usePortalLive } from "./useMessages";
import { dayLabel } from "@/lib/messages";
import { Composer, ComposerChip } from "./Composer";
import { downloadStandIn } from "@/lib/download";
import { FullScreenChat, useIsPhone } from "./FullScreenChat";

type Filter = "all" | "revision" | "payment" | "file";
const filters: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "revision", label: "Revisions" }, { id: "payment", label: "Payments" }, { id: "file", label: "Files" }];
const match = (m: CMsg, f: Filter) => f === "all" || m.kind === f || (f === "file" && m.kind === "delivery");

type Edit = { canEdit: boolean; onEdit: (text: string) => void; onDelete: () => void };
function Bubble({ m, last, arrived, edit }: { m: CMsg; last: boolean; arrived: boolean; edit?: Edit | undefined }) {
  const { open } = useSheet();
  const me = m.from === "me";
  const [editing, setEditing] = useState(false);
  const base = `max-w-[min(560px,82%)] ${me ? "ml-auto" : ""}`;
  let body;
  if (editing && edit) body = <MessageEditor text={m.text} onCancel={() => setEditing(false)} onSave={(text) => { setEditing(false); edit.onEdit(text); }} />;
  else if (m.locked) body = <p className={`flex items-start gap-2 rounded-[22px] bg-surface-2 px-4 py-2.5 text-[14px] italic leading-relaxed text-muted-foreground shadow-soft ${me ? "rounded-br-md" : "rounded-bl-md"}`}><Lock className="mt-1 h-3.5 w-3.5 shrink-0" />{m.text}</p>;
  else if(m.attachment) body=<div className="min-w-0 max-w-full rounded-[22px] bg-surface-2 p-3 shadow-soft"><Attachment file={m.attachment}/>{m.text!==m.attachment.name&&<p>{m.text}</p>}</div>;
  else if (m.kind === "payment") body = (
    <div className={`money-tile w-[min(300px,80vw)] overflow-hidden rounded-[22px] p-4 ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] opacity-70">{me ? "Payment" : "Payment request"}{m.invoice ? ` · ${m.invoice}` : ""}</p>
      <p className="display-num mt-1 text-[32px] leading-none">₹{inr(m.amount ?? 0)}</p>
      <p className="mt-1 text-[12.5px] font-medium">{m.title ?? m.text}</p>
      <motion.button whileTap={{ scale: 0.95 }} onClick={() => open("payments")} className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><Wallet className="h-4 w-4" />Open & pay</motion.button>
    </div>
  );
  else if (m.kind === "delivery") body = (
    <div className={`w-[min(340px,80vw)] overflow-hidden rounded-[22px] bg-surface-2 p-2 shadow-soft ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <div className="h-28 rounded-[18px] bg-[linear-gradient(150deg,oklch(0.86_0.1_150),oklch(0.55_0.12_155))] p-3"><span className="block h-2 w-1/2 rounded-full bg-white/80" /><span className="mt-1.5 block h-1.5 w-1/3 rounded-full bg-white/60" /></div>
      <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-2.5">
        <div className="min-w-0"><p className="truncate text-[13.5px] font-semibold">{m.title}</p><p className="truncate text-[11.5px] text-muted-foreground">{m.text}</p></div>
        <motion.button whileTap={{ scale: 0.92 }} onClick={() => open("projects")} className="bg-success flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-medium text-primary-foreground"><Eye className="h-3.5 w-3.5" />Review</motion.button>
      </div>
    </div>
  );
  else if (m.kind === "file") body = (
    <div className={`flex w-[min(340px,80vw)] items-center gap-3 rounded-[22px] bg-surface-2 p-3 shadow-soft ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <Thumb kind="signed" />
      <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{m.text}</p><p className="truncate text-[11px] text-muted-foreground">{m.meta}</p></div>
      <button aria-label="Download" onClick={() => downloadStandIn(m.text, "your studio")} className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><Download className="h-4 w-4" /></button>
    </div>
  );
  else if (m.kind === "revision") body = (
    <div className={`w-[min(380px,80vw)] rounded-[22px] p-4 ${me ? "rounded-br-md bg-ink text-ink-foreground" : "rounded-bl-md bg-surface-2 shadow-soft"}`}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] opacity-70"><PenLine className="h-3.5 w-3.5" />Revision{m.round?" #"+m.round:""}</p>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-[13.5px] leading-snug"><LinkText text={m.text} /></p>
      <div className="mt-3 flex gap-1">{["requested", "in progress", "done"].map((s, i) => {
        const at = ["requested", "in progress", "done"].indexOf(m.status ?? "requested");
        return <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-[oklch(0.72_0.17_150)]" : "bg-current opacity-20"}`} />; })}</div>
      <p className="mt-1.5 text-[11px] capitalize opacity-70">{m.status}</p>
    </div>
  );
  else if (m.kind === "update") body = (
    <div className={`rounded-[22px] bg-accent/70 px-4 py-3 text-accent-foreground ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <p className="type-footnote flex items-center gap-1.5 font-semibold"><Flag className="h-3.5 w-3.5" />Project update</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-relaxed"><LinkText text={m.text} /></p>
    </div>
  );
  else body = <p className={`whitespace-pre-wrap break-words rounded-[22px] px-4 py-2.5 text-[14px] leading-relaxed ${me ? "bg-success rounded-br-md text-primary-foreground" : "rounded-bl-md bg-surface-2 shadow-soft"}`}><LinkText text={m.text} /></p>;

  const enter = bubbleIn(me, arrived);
  const menu = edit && !editing && !m.pending && (
    <MessageMenu align={me ? "right" : "left"} text={m.attachment || m.locked ? undefined : m.text}
      onEdit={edit.canEdit && !m.attachment && !m.locked ? () => setEditing(true) : undefined} onDelete={edit.onDelete} />);
  return (
    <motion.li layout="position" {...enter} style={{ transformOrigin: me ? "bottom right" : "bottom left" }} className={`group/msg flex flex-col ${editing ? "w-full max-w-[560px] self-end" : base} ${me ? "items-end" : "items-start"}`}>
      <div className={`flex max-w-full items-center gap-1 ${me ? "justify-end" : ""} ${editing ? "w-full" : ""}`}>
        {me && menu}
        <div className={`min-w-0 transition-opacity duration-300 ${editing ? "w-full" : ""} ${m.pending ? "opacity-60" : ""}`}>{body}</div>
      </div>
      {!editing && <span className="mt-1 flex items-center gap-1 px-2 text-[10.5px] text-muted-foreground">{m.pending ? "Sending…" : m.time}{me && last && (m.pending ? <Clock className="h-3 w-3" /> : <CheckCheck className="h-3 w-3 text-primary" />)}</span>}
    </motion.li>
  );
}

export function MessagesPage() {
  const chatWith = useWorkspaceData().clientMessages.with;
  if (!chatWith) return <SectionHead eyebrow="Messages" title="No conversation yet" sub="Once your studio connects your portal, you can message them here." />;
  return <Conversation chatWith={chatWith} />;
}

function Conversation({ chatWith }: { chatWith: { name: string; studio: string; online: boolean; replies: string } }) {
  const { messages, autoReplies, fallbackReply } = useWorkspaceData().clientMessages;
  const session=useSession();
  const live=usePortalLive();
  const cid=live?session?.clientId??null:null;
  const [revision,setRevision]=useState(false);
  const canRevise=live?.permissions.includes("revisions");
  const chat=useLiveChat(cid??null,true);
  const [local, setMsgs] = useState(messages);
  const msgs:CMsg[]=cid?chat.messages.map(m=>({...asChat(m,true,cid),kind:m.attachment?"file":m.kind==="revision"||m.kind==="update"?m.kind:m.kind==="payment"&&m.amount?"payment":"text",status:m.done?"done":"requested",day:dayLabel(m.sent)})):local;
  const [filter, setFilter] = useState<Filter>("all");
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Phones: the thread opens full-screen over the sheet; Back slides it away, then closes the sheet.
  const phone = useIsPhone();
  const { close } = useSheet();
  const [shown, setShown] = useState(true);
  const list = useMemo(() => msgs.filter((m) => match(m, filter)), [msgs, filter]);
  const loading = !!cid && chat.loading;
  const arrived = useArrivals(msgs.map((m) => m.id), !loading);
  const newest = list.at(-1);
  useStickToBottom(box, `${newest?.id}${typing ? "-typing" : ""}`, !loading, newest?.from === "me");
  const mine = useMemo(() => new Set(chat.messages.filter((r) => r.mine && !r.pending).map((r) => r.id)), [chat.messages]);
  const editFor = (m: CMsg): Edit | undefined => {
    const run = chat.run;
    if (!run || !mine.has(m.id)) return undefined;
    return { canEdit: true, onEdit: (text) => void run({ op: "edit", id: m.id, text }), onDelete: () => void run({ op: "delete", id: m.id }) };
  };

  const send = (t: string) => {
    if (!t.trim()) return;
    haptic();
    setFilter("all");
    if(cid){void chat.send(t.trim(),canRevise&&revision?"revision":"normal");setRevision(false);setText("");return;}
    playSound("message-sent");
    setMsgs((l) => [...l, { id: `x${Date.now()}`, from: "me", kind: "text", text: t.trim(), time: "Now", day: "Today" }]);
    setText("");
    // Sample replies (demo only) until messages come from the backend.
    const reply = autoReplies[t] ?? fallbackReply;
    if (!reply) return;
    setTimeout(() => setTyping(true), 600);
    setTimeout(() => { playSound("message-received"); setTyping(false); setMsgs((l) => [...l, { id: `y${Date.now()}`, from: "them", kind: "text", text: reply, time: "Now", day: "Today" }]); }, 2000);
  };

  let lastDay = "";
  const lastMine = [...list].reverse().find((m) => m.from === "me")?.id;
  const note = noticeIndex(list);
  const notice = (since: boolean) => cid && !live?.demo && <li key={`e2e-${since}`} className="self-center"><EncryptionNotice chat={cid} portal other={chatWith.studio} since={since} /></li>;
  const thread = (full: boolean) => (
    <section className={`flex min-h-0 flex-col overflow-hidden bg-pane ${full ? "h-full" : "h-[calc(100dvh-180px)] min-h-[440px] rounded-[30px] shadow-[0_0_0_1px_var(--hairline),0_20px_40px_-30px_oklch(0.2_0_0/0.14)] lg:h-full"}`}>

        <header className="flex min-h-[72px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-foreground/[0.06] bg-surface px-4 py-3 sm:px-6">
          {full && <button onClick={() => setShown(false)} aria-label="Back" className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><ArrowLeft className="h-4 w-4" /></button>}
          <div className="relative"><span className="bg-success grid h-11 w-11 place-items-center rounded-[15px] text-[17px] font-semibold text-primary-foreground">{chatWith.name[0]?.toUpperCase()}</span>{chatWith.online && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface bg-[oklch(0.72_0.18_150)]" />}</div>
          <div className="min-w-0 flex-1"><p className="type-headline truncate">{chatWith.name}</p><p className="type-footnote truncate text-muted-foreground"><span className="text-primary">{typing ? "typing…" : cid ? "Messages" : "Online"}</span> · {chatWith.replies}</p></div>
          <Segmented id="client-messages" size="sm" value={filter} onChange={setFilter} items={filters} className="order-last w-full sm:order-none sm:w-auto" />
        </header>
        <div className="relative min-h-0 flex-1">
          <div ref={box} data-chat-scroll className="h-full overflow-y-auto overscroll-contain px-3 py-5 sm:px-6 lg:px-8">
            {!loading && (
              <motion.ul {...threadReveal} className="flex flex-col gap-3">
                {chat.older && <li className="self-center"><button type="button" onClick={() => void chat.older?.()} className="capsule type-footnote flex h-8 items-center rounded-full px-3.5 font-medium">Load earlier messages</button></li>}
                {note.at === 0 && notice(false)}
                {list.map((m, i) => {
                  const sep = m.day !== lastDay ? m.day : null; lastDay = m.day;
                  return [
                    sep && <li key={`d-${m.id}`} className="type-caption my-2 self-center rounded-full bg-surface-2 px-3 py-1 text-muted-foreground shadow-soft">{sep}</li>,
                    i > 0 && note.at === i && notice(true),
                    <Bubble key={m.id} m={m} last={m.id === lastMine} arrived={arrived(m.id)} edit={editFor(m)} />,
                  ];
                })}
                <AnimatePresence>{typing && (
                  <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="flex w-16 gap-1 rounded-[20px] bg-surface-2 px-4 py-3 shadow-soft">
                    {[0, 1, 2].map((d) => <span key={d} className="anim-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 0.12}s` }} />)}
                  </motion.li>)}</AnimatePresence>
                {list.length > 0 && note.at === list.length && notice(true)}
                {!list.length && <li className="type-subhead py-10 text-center text-muted-foreground">{filter === "all" ? `No messages yet. Say hello to ${chatWith.name.split(" ")[0]}.` : "Nothing here yet."}</li>}
              </motion.ul>
            )}
          </div>
          <AnimatePresence>{loading && (
            <motion.div key="loading" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.22 } }} className="absolute inset-0 bg-pane"><ChatSkeleton /></motion.div>
          )}</AnimatePresence>
        </div>
        <ChatProblem error={chat.error} retry={chat.retry} />
        <div className={full ? "pb-[env(safe-area-inset-bottom)]" : "contents"}>
        <Composer tools={canRevise && <ComposerChip on={revision} onClick={()=>setRevision(v=>!v)} icon={<PenLine size={16}/>}>Revision</ComposerChip>} upload={chat.upload} value={text} onChange={setText} onSend={() => send(text)} label={`Message ${chatWith.name}`} placeholder={`Message ${chatWith.name.split(" ")[0]}…`}
          above={quickReplies.map((q) => <motion.button key={q} type="button" whileTap={{ scale: 0.94 }} onClick={() => send(q)} className="capsule type-footnote h-8 shrink-0 rounded-full px-3.5 font-medium">{q}</motion.button>)} />
        </div>
      </section>
  );
  return (
    <>
    {phone && <FullScreenChat open={shown} onExitComplete={close} label={`Messages with ${chatWith.name}`}>{thread(true)}</FullScreenChat>}
    <div className="hidden lg:block"><SectionHead eyebrow={chatWith.studio} title="Messages" sub={`Talk to ${chatWith.name} · revisions, payments and files stay in this thread`} /></div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:h-[calc(100dvh-clamp(240px,9vw+130px,340px))] lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_clamp(280px,20vw,380px)]">
      {/* The conversation is the main thing: it takes the wide column, the profile sits beside it. */}
      {!phone && thread(false)}

      <aside className="hidden min-h-0 flex-col gap-4 lg:flex">
        <Widget i={0} innerClassName="p-5 text-center">
          <div className="relative mx-auto w-fit"><span className="bg-success grid h-20 w-20 place-items-center rounded-[26px] text-[30px] font-semibold text-primary-foreground">{chatWith.name[0]?.toUpperCase()}</span>
            <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-[3px] border-surface bg-[oklch(0.72_0.18_150)]" /></div>
          <p className="type-headline mt-3">{chatWith.name}</p>
          <p className="type-footnote text-muted-foreground">{chatWith.studio} · {chatWith.replies}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button aria-label="Call on WhatsApp" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Hi ${chatWith.name.split(" ")[0]}, can we hop on a quick call?`)}`, "_blank", "noopener")} className="gloss-btn type-footnote flex h-11 items-center justify-center gap-1.5 rounded-full font-medium"><Phone className="h-4 w-4" /> Call</button>
            <button aria-label="Email" onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent(`Question for ${chatWith.studio}`)}`; }} className="gloss-btn type-footnote flex h-11 items-center justify-center gap-1.5 rounded-full font-medium"><Mail className="h-4 w-4" /> Email</button>
          </div>
        </Widget>
        <Widget i={1} className="min-h-0 flex-1" innerClassName="p-4 overflow-y-auto">
          <p className="type-subhead mb-2 font-semibold">Shared in this chat</p>
          {msgs.filter((m) => m.kind === "file" || m.kind === "delivery").map((m) => m.attachment?<Attachment key={m.id} file={m.attachment} compact/>:(
            <div key={m.id} className="flex items-center gap-3 py-2"><span className="metal grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"><FileText className="h-4 w-4 text-muted-foreground" /></span><span className="type-subhead min-w-0 flex-1 truncate">{m.title ?? m.text}</span><span className="type-footnote text-muted-foreground">{m.day}</span></div>
          ))}
        </Widget>
      </aside>
    </div>
    </>
  );
}
