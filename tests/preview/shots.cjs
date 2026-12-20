const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const out = process.argv[2] || "/tmp/opd";
  const scale = Number(process.argv[3] || 1);
  require("fs").mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 960 }, deviceScaleFactor: scale });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  for (const mode of ["normal", "critical", "nosan"]) {
    await p.goto("file://" + path.resolve(__dirname, `sheet-${mode}.html`));
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${mode}-agente.png` });
    if (mode !== "normal") continue;
    for (const tab of ["combat", "abilities", "rituals", "inventory"]) {
      await p.click(`[data-tab="${tab}"].opd-tab`);
      await p.waitForTimeout(150);
      await p.screenshot({ path: `${out}/${mode}-${tab}.png` });
    }
  }
  console.log("errors:", errs);
  await b.close();
})();
