"use client";
import "./updates.css";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Sparkles, X } from "lucide-react";
import { TAG_WORD, UPDATES, byMonth, latestUpdate, updateDate, type Update, type UpdateArt } from "@/data/updates";
import { markUpdatesSeen } from "@/lib/updates-seen";
import { haptic, useSheet } from "./Sheet";
import { intent } from "./formIntent";
import { ActionPill, SectionHead } from "./Widgets";

/*
 * "What's new": the updates log, in card-in-card bento style (DESIGN_SYSTEM §7d).
 * The newest update gets the big painted stage: a panel rising over the painting, and inside it
 * a raised card with big rounded buttons, a framed preview and a strip of paintings to flip
 * through the latest few. Older updates follow as bento cards, by month.
 */

const ART: Record<UpdateArt, { day: string; night?: string; pos?: string }> = {
  lake: { day: "/art/water.webp", night: "/art/water-night.webp" },
  pond: { day: "/art/gift-pond.webp", night: "/art/gift-pond-night.webp" },
  kite: { day: "/art/paper/kite-cover.webp", pos: "50% 30%" },
  horizon: { day: "/art/paper/horizon.webp", pos: "50% 62%" },
  mono: { day: "/art/paper/mono-cover.webp", pos: "50% 40%" },
};

/** A painting, image only (no words over it), with its night version where there is one. */
export function UpdateArtwork({ art, sizes, className = "" }: { art: UpdateArt; sizes: string; className?: string }) {
  const a = ART[art];
  const style = a.pos ? { objectPosition: a.pos } : undefined;
  return (
    <div aria-hidden className={`overflow-hidden ${/\babsolute\b/.test(className) ? "" : "relative"} ${className}`}>
      <Image src={a.day} alt="" fill sizes={sizes} style={style} className={`object-cover ${a.night ? "dark:hidden" : ""}`} />
      {a.night && <Image src={a.night} alt="" fill sizes={sizes} style={style} className="hidden object-cover dark:block" />}
    </div>
  );
}

function useTryIt() {
  const { open } = useSheet();
  return (u: Update) => {
    if (!u.open) return;
    haptic();
    if (u.open.intent) intent.set(u.open.intent);
    open(u.open.sheet);
  };
}

const Tag = ({ tag, className = "" }: { tag: Update["tag"]; className?: string }) => (
  <span className={`ub-tag ub-tag-${tag} ${className}`}>{TAG_WORD[tag]}</span>
);

export function UpdatesPage() {
  useEffect(() => { markUpdatesSeen(); }, []);
  const featured = UPDATES.slice(0, 5);
  const [pick, setPick] = useState(0);
  const u = featured[pick] ?? latestUpdate;
  const tryIt = useTryIt();
  const rest = UPDATES.slice(featured.length);

  return (
    <div>
      <SectionHead eyebrow="Quicklee" title="What's new" sub={`${UPDATES.length} updates · latest ${updateDate(latestUpdate.date)}`} />

      {/* The stage: a painting, a panel rising over it, a raised card inside the panel. */}
      <section aria-label="Latest update" className="ub-stage rise-in">
        <UpdateArtwork key={`bg-${u.id}`} art={u.art} sizes="(min-width: 1024px) 1100px, 100vw" className="ub-fade absolute inset-0" />
        <div className="ub-panel">
          <div className="ub-panel-top">
            <span className="ub-chip"><Sparkles className="h-4 w-4" />{pick === 0 ? "Latest" : updateDate(u.date)}</span>
            <Tag tag={u.tag} />
          </div>
          <div className="ub-card">
            <div className="ub-row">
              <span className="ub-btn ub-btn-icon" aria-hidden><Sparkles className="h-5 w-5" /></span>
              <h2 key={u.id} className="ub-btn ub-title ub-fade">{u.title}</h2>
              {u.open
                ? <button type="button" onClick={() => tryIt(u)} className="ub-btn ub-btn-icon" aria-label={u.open.label} title={u.open.label}><ArrowUpRight className="h-5 w-5" strokeWidth={2.4} /></button>
                : <span className="ub-btn ub-btn-icon" aria-hidden><Check className="h-5 w-5" strokeWidth={2.4} /></span>}
            </div>
            <div className="ub-preview">
              <UpdateArtwork key={`pv-${u.id}`} art={u.art} sizes="(min-width: 1024px) 760px, 90vw" className="ub-fade absolute inset-0" />
              <div key={`in-${u.id}`} className="ub-sheet ub-fade">
                <p className="ub-sheet-date">{updateDate(u.date)}</p>
                <p className="ub-sheet-body">{u.body}</p>
                {u.points && <ul className="ub-points">{u.points.map((p) => <li key={p}><Check className="h-3.5 w-3.5" strokeWidth={2.6} />{p}</li>)}</ul>}
                {u.open && <ActionPill tone="primary" label={u.open.label} onClick={() => tryIt(u)} className="mt-4 self-start" />}
              </div>
            </div>
            <div className="ub-strip">
              <span className="ub-count" aria-hidden><b>{pick + 1}</b>/{featured.length}</span>
              <div className="ub-thumbs" role="tablist" aria-label="Latest updates">
                {featured.map((f, i) => (
                  <button key={f.id} type="button" role="tab" aria-selected={i === pick} aria-label={f.title} title={f.title}
                    onClick={() => { haptic(); setPick(i); }} className="ub-thumb">
                    <UpdateArtwork art={f.art} sizes="96px" className="absolute inset-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {byMonth(rest).map(([month, list]) => (
        <section key={month} aria-label={month} className="mt-[var(--section)]">
          <h2 className="type-title mb-4 font-semibold tracking-[-0.02em]">{month}</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-g sm:grid-cols-2 xl:grid-cols-3">
            {list.map((x, i) => <UpdateTile key={x.id} u={x} i={i} onTry={() => tryIt(x)} />)}
          </div>
        </section>
      ))}
      {!rest.length && <p className="type-footnote mt-6 text-center text-muted-foreground">That's everything so far.</p>}
    </div>
  );
}

/** An older update: painting on top, words in the raised card below (card in card). */
function UpdateTile({ u, i, onTry }: { u: Update; i: number; onTry: () => void }) {
  return (
    <article className="ub-tile rise-in" style={{ animationDelay: `${0.04 * i}s` }}>
      <UpdateArtwork art={u.art} sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw" className="ub-tile-art" />
      <div className="ub-tile-card">
        <div className="flex items-center gap-2"><Tag tag={u.tag} /><span className="type-footnote text-muted-foreground">{updateDate(u.date)}</span></div>
        <h3 className="mt-2.5 text-[clamp(19px,0.6vw+14px,24px)] font-semibold leading-[1.15] tracking-[-0.02em]">{u.title}</h3>
        <p className="type-subhead mt-1.5 text-muted-foreground">{u.body}</p>
        {u.open && <ActionPill label={u.open.label} onClick={onTry} className="mt-4" />}
      </div>
    </article>
  );
}

/** Home: the newest update as a bento card, until it's opened or closed in this browser. */
export function WhatsNewCard() {
  const { open } = useSheet();
  const u = latestUpdate;
  return (
    <section aria-label="What's new" className="ub-home rise-in">
      <UpdateArtwork art={u.art} sizes="(min-width: 640px) 220px, 100vw" className="ub-home-art" />
      <div className="ub-home-card">
        <div className="flex items-center gap-2">
          <span className="ub-chip ub-chip-sm"><Sparkles className="h-3.5 w-3.5" />What's new</span>
          <Tag tag={u.tag} />
          <span className="type-footnote ml-auto text-muted-foreground">{updateDate(u.date)}</span>
          <button type="button" onClick={() => { haptic(); markUpdatesSeen(); }} aria-label="Hide what's new"
            className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 className="mt-3 text-[clamp(22px,1vw+14px,32px)] font-semibold leading-[1.08] tracking-[-0.03em]">{u.title}</h2>
        <p className="type-subhead mt-1.5 line-clamp-2 text-muted-foreground">{u.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionPill tone="primary" label="See what's new" onClick={() => open("updates")} />
        </div>
      </div>
    </section>
  );
}
