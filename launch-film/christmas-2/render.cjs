// node render.cjs OUT_DIR t t t …           → one PNG still per time
// node render.cjs OUT_DIR range FROM TO SUB → frames FROM..TO at 60 fps, SUB samples each, for motion blur
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [out, ...a] = process.argv.slice(2), b = await chromium.launch({args:['--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader']}), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => { console.error(e); process.exit(1) });
  await p.goto('file://' + path.join(__dirname, 'film.html')); await p.evaluate(() => window.ready);
  const shot = async (t, o) => { await p.evaluate(t => window.seek(t), t); await p.screenshot(o) };
  if (a[0] === 'range') { const [f, g, n] = a.slice(1).map(Number);
    for (let i = f; i < g; i++) for (let k = 0; k < n; k++) await shot((i + k / n / 2) / 60, { path: `${out}/${String(i * n + k).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 97 });
  } else for (const t of a) await shot(+t, { path: `${out}/s${(+t).toFixed(2)}.png` });
  await b.close();
})();
