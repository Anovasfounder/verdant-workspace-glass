// Draws the email hero pictures (public/email/hero-*.jpg) and tour icons from HTML with Playwright.
// Run: node scripts/email/heroes.cjs   (needs the pre-installed Chromium)
const { chromium } = require("playwright");
const fs = require("node:fs");

const lee = fs.readFileSync("public/brand/quicklee-icon.svg", "utf8").replace("<svg", '<svg class="lee"');
const css = `
*{box-sizing:border-box;margin:0}
body{width:520px;height:240px;overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#0B1A12}
.bg{position:absolute;inset:0;background:
  radial-gradient(60% 80% at 15% 10%,#F4FFD6 0%,transparent 60%),
  radial-gradient(55% 75% at 90% 20%,#C8F7DE 0%,transparent 60%),
  radial-gradient(70% 90% at 50% 120%,#3FCB8B 0%,transparent 65%),
  linear-gradient(160deg,#E8FBEF 0%,#9EE8C1 55%,#2FB57C 100%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.35) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.35) 1px,transparent 1px);background-size:32px 32px;mask-image:radial-gradient(70% 80% at 50% 30%,#000 30%,transparent 80%)}
.pill{position:absolute;top:30px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:7px;padding:5px 11px 5px 7px;border-radius:999px;background:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.9);box-shadow:0 4px 14px -6px rgba(11,26,18,.25);font-size:11px;font-weight:600;letter-spacing:.2px;white-space:nowrap}
.pill .lee{width:18px;height:auto}
.card{position:absolute;background:rgba(255,255,255,.86);border:1px solid rgba(255,255,255,.95);border-radius:16px;box-shadow:0 18px 40px -18px rgba(11,40,24,.45),0 2px 6px rgba(11,40,24,.06);padding:12px 14px;backdrop-filter:blur(8px)}
.main{left:50%;transform:translateX(-50%);width:210px;top:92px;padding:14px 16px;z-index:2}
.side{width:182px;top:132px;opacity:.97}
.l{left:18px;padding-right:44px}.r{right:18px;padding-left:44px}
.k{font-size:9.5px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:#5E7368}
.big{font-size:22px;font-weight:800;letter-spacing:-.5px;margin-top:4px}
.row{display:flex;align-items:center;gap:8px}
.sm{font-size:11px;color:#41544A}
.b{font-weight:700;color:#0B1A12;font-size:12px}
.chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:700}
.ok{background:#E3FBEA;color:#0E7A55}
.lime{background:#E2FF7A;color:#0B1A12}
.av{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff}
.dots{display:flex;gap:6px;margin:10px 0 8px}
.dots i{width:22px;height:28px;border-radius:7px;background:#0B1A12;display:block;position:relative}
.dots i:after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#E2FF7A}
.bar{height:6px;border-radius:9px;background:#E6EEE8;margin-top:8px;overflow:hidden}.bar span{display:block;height:100%;background:linear-gradient(90deg,#7CF5B0,#0E9F6E);border-radius:9px}
.lee-sm{width:22px;height:auto}
.spark{position:absolute;width:8px;height:8px;border-radius:2px;transform:rotate(45deg)}
`;
const shell = (inner) => `<html><head><style>${css}</style></head><body><div class="bg"></div><div class="grid"></div>
<div class="pill">${lee}quicklee</div>${inner}</body></html>`;

const heroes = {
  code: shell(`
  <div class="card side l"><div class="row"><div class="av" style="background:#0E9F6E">✓</div><div><div class="b">Confirmed</div><div class="sm">in one step</div></div></div></div>
  <div class="card main"><div class="k">Your code</div><div class="dots"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="row" style="justify-content:space-between"><span class="sm">Works for 1 hour</span><span class="chip ok">Secure</span></div></div>
  <div class="card side r"><div class="row">${lee.replace('class="lee"','class="lee-sm"')}<div><div class="b">Workspace</div><div class="sm">ready for you</div></div></div></div>`),
  welcome: shell(`
  <div class="card side l"><div class="k">New enquiry</div><div class="row" style="margin-top:7px"><div class="av" style="background:#7C6CF2">RM</div><div><div class="b">Rahul Mehta</div><div class="sm">Your website</div></div></div></div>
  <div class="card main"><div class="row" style="justify-content:space-between"><span class="k">Invoice INV-104</span><span class="chip ok">Paid</span></div><div class="big">₹40,000</div><div class="sm">Website redesign · Acme Foods</div><div class="bar"><span style="width:100%"></span></div></div>
  <div class="card side r"><div class="row">${lee.replace('class="lee"','class="lee-sm"')}<div class="b">Lee</div></div><div class="sm" style="margin-top:6px">3 things today</div></div>`),
  thanks: shell(`
  <div class="card side l"><div class="k">Payment</div><div class="row" style="margin-top:7px"><div class="av" style="background:#0E9F6E">✓</div><div><div class="b">Received</div><div class="sm">Receipt sent</div></div></div></div>
  <div class="card main" style="background:linear-gradient(150deg,#0B1A12,#133524);color:#fff;border-color:#1F4A33"><div class="row" style="justify-content:space-between"><span class="k" style="color:#7CF5B0">Your plan</span><span class="chip lime">Active</span></div><div class="big" style="color:#E2FF7A">Thank you</div><div class="sm" style="color:#A9C2B4">Everything is unlocked</div><div class="bar" style="background:#23412F"><span style="width:100%"></span></div></div>
  <div class="card side r"><div class="row">${lee.replace('class="lee"','class="lee-sm"')}<div class="b">Lee</div></div><div class="sm" style="margin-top:6px">Ready for more</div></div>
  <div class="spark" style="left:200px;top:52px;background:#E2FF7A"></div><div class="spark" style="right:190px;top:60px;background:#fff"></div><div class="spark" style="left:150px;top:200px;background:#fff"></div>`),
};

(async () => {
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 520, height: 240 }, deviceScaleFactor: 2 });
for (const [name, html] of Object.entries(heroes)) {
  await p.setContent(html);
  await p.screenshot({ path: `public/email/hero-${name}.jpg`, type: "jpeg", quality: 86 });
}
// Tour icons for the welcome email (mail apps don't show SVG).
for (const icon of ["users", "documents", "wand", "megaphone"]) {
  const svg = fs.readFileSync(`public/glossline/${icon}-glass-light.svg`, "utf8");
  const q = await b.newPage({ viewport: { width: 48, height: 48 }, deviceScaleFactor: 2 });
  await q.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg", '<svg style="width:48px;height:48px;display:block"')}</body></html>`);
  await q.screenshot({ path: `public/email/icon-${icon}.png`, omitBackground: true });
  await q.close();
}
await b.close();
console.log("drawn");
})();
