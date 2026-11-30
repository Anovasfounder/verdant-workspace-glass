/** Full-screen "Coming soon" shown instead of the app while the site is locked (see lib/site.ts). */
export function ComingSoon() {
  return (
    <div className="fixed inset-0 z-[200] grid place-items-center overflow-hidden bg-background px-5">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[38%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[oklch(0.86_0.13_150/0.35)] blur-[90px]" />
      </div>
      <div role="dialog" aria-modal="true" aria-labelledby="cs-title" className="cs-pop widget relative w-full max-w-[420px]">
        <div className="widget-inner px-7 pb-8 pt-9 text-center">
          <span className="boot-mark cs-mark mx-auto"><i /><i /><i /></span>
          <p className="mt-6 text-[12px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Freelancer &amp; Client Portal</p>
          <h1 id="cs-title" className="mt-2 text-[34px] font-semibold leading-tight tracking-[-0.03em]">Coming soon</h1>
          <p className="mx-auto mt-3 max-w-[300px] text-[14px] leading-relaxed text-muted-foreground">
            We're putting the finishing touches on a calmer way to run your clients, from first hello to getting paid.
          </p>
          <div className="mx-auto mt-6 h-1.5 w-28 overflow-hidden rounded-full bg-[oklch(0.2_0_0/0.07)]"><div className="cs-bar h-full w-1/2 rounded-full bg-success" /></div>
        </div>
      </div>
    </div>
  );
}
