import { Flame, Medal } from "@/components/avatar/Rewards";
import { flameFor, flames, nextFlame, nextTier, tierAmount, tierFor, tierProgress, tiers } from "@/data/rewards";
import { useRevenueTier, useStreak } from "@/lib/streak";
import { Widget } from "./Widgets";

const first = tiers[0]!;
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/**
 * My profile → Streak & badges. Left: the streak flame, this week, and the six flames to earn.
 * Right: the revenue medal pinned to your avatar, how far the next one is, and the ladder.
 */
export function ProfileRewards({ i = 1 }: { i?: number }) {
  const { count, best, week } = useStreak();
  const { mrr, tier } = useRevenueTier();
  const look = flameFor(count);
  const nf = nextFlame(count);
  const nt = nextTier(mrr);
  const progress = tierProgress(mrr);
  return (
    <Widget i={i}>
      <header>
        <h2 className="type-headline">Streak &amp; badges</h2>
        <p className="type-footnote mt-0.5 text-muted-foreground">Open your workspace every day to keep the flame going. Your badge follows last month&apos;s revenue.</p>
      </header>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-[var(--hairline)]">
        {/* Streak */}
        <section className="min-w-0 sm:pr-6" aria-label="Streak">
          <div className="flex items-center gap-4">
            <div className="grid h-[92px] w-[80px] shrink-0 place-items-center"><Flame streak={count} size={64} label={`${look.name} flame`} /></div>
            <div className="min-w-0">
              <p className="text-[40px] font-semibold leading-none tracking-[-0.03em] [font-feature-settings:'tnum']">{count}</p>
              <p className="type-callout mt-1 font-medium">day streak · {look.name}</p>
              <p className="type-footnote text-muted-foreground">Best {best} day{best === 1 ? "" : "s"}</p>
            </div>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="This week">
            {week.map((d) => (
              <li key={d.key} className="flex flex-col items-center gap-1">
                <span className={`grid h-8 w-8 place-items-center rounded-full ${d.on ? "bg-[oklch(0.97_0.04_60)] dark:bg-[oklch(0.32_0.06_40)]" : "bg-muted"} ${d.today ? "ring-2 ring-foreground/70" : ""}`}>
                  {d.on ? <Flame streak={count} size={15} still /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />}
                </span>
                <span className={`text-[11px] ${d.today ? "font-semibold" : "text-muted-foreground"}`}>{d.label}</span>
                <span className="sr-only">{d.on ? "visited" : "missed"}</span>
              </li>
            ))}
          </ol>
          <p className="type-footnote mt-4 text-muted-foreground">
            {nf ? <><span className="font-semibold text-foreground">{nf.min - count} more day{nf.min - count === 1 ? "" : "s"}</span> to the {nf.name}.</> : "Top flame. Keep it burning."}
          </p>
          <ul className="mt-3 flex items-end justify-between gap-1">
            {flames.map((f) => {
              const got = count >= f.min;
              return (
                <li key={f.stage} className="flex min-w-0 flex-col items-center gap-1" title={`${f.name} · ${f.min}+ days`}>
                  <span className={got ? "" : "opacity-35 grayscale"}><Flame streak={f.min} size={24} still /></span>
                  <span className={`text-[11px] [font-feature-settings:'tnum'] ${got ? "font-semibold" : "text-muted-foreground"}`}>{f.min}d</span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Revenue badge */}
        <section className="min-w-0 sm:pl-6" aria-label="Revenue badge">
          <div className="flex items-center gap-4">
            <div className="grid h-[92px] w-[80px] shrink-0 place-items-center">
              <Medal tier={tier ?? first} size={68} locked={!tier} label={tier ? `${tier.name} badge` : "No badge yet"} />
            </div>
            <div className="min-w-0">
              <p className="type-headline">{tier ? `${tier.name} badge` : "No badge yet"}</p>
              <p className="type-footnote mt-0.5 text-muted-foreground">{mrr ? <>{inr(mrr)} came in last month</> : "Every workspace starts at Silver"}</p>
              {tier && <p className="type-footnote text-muted-foreground">Pinned to your avatar</p>}
            </div>
          </div>
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={nt ? `Progress to ${nt.name}` : "Top badge"}>
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(4, progress * 100)}%`, background: `linear-gradient(90deg, ${(tier ?? first).rim[0]}, ${(nt ?? tier ?? first).rim[1]})` }} />
            </div>
            <p className="type-footnote mt-2 text-muted-foreground">
              {nt ? <><span className="font-semibold text-foreground">{inr(nt.min - mrr)} more a month</span> for {nt.name}.</> : "The top badge. Legendary."}
            </p>
          </div>
          <ul className="mt-3 flex items-end justify-between gap-1">
            {tiers.map((t) => {
              const got = !!tier && mrr >= t.min;
              const here = tierFor(mrr)?.id === t.id;
              return (
                <li key={t.id} className="flex min-w-0 flex-col items-center gap-1" title={`${t.name} · ${tierAmount(t.min)}+ a month`}>
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${here ? "ring-2 ring-foreground/70" : ""}`}><Medal tier={t} size={26} locked={!got} /></span>
                  <span className={`text-[11px] [font-feature-settings:'tnum'] ${got ? "font-semibold" : "text-muted-foreground"}`}>{t.min === 0 ? "Start" : tierAmount(t.min)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </Widget>
  );
}
