// Prints das fichas v0.6. Uso: node tests/preview/v06.cjs /tmp/saida [escala]
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const out = process.argv[2] || "/tmp/opd-v06";
  const scale = Number(process.argv[3] || 1);
  require("fs").mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 800, height: 920 }, deviceScaleFactor: scale });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("requestfailed", (r) => { if (!r.url().includes("cdnjs")) errs.push("falhou: " + r.url()); });
  for (const mode of ["creature", "person", "ally"]) {
    await p.goto("file://" + path.resolve(__dirname, `v06-threat-${mode}.html`));
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/dossie-${mode}.png` });
    const bad = await p.evaluate(() => [...document.querySelectorAll(".opd-doc input, .opd-doc select")].filter((e) => e.getBoundingClientRect().width < 18).map((e) => e.name));
    if (bad.length) errs.push(`${mode}: campos espremidos ${bad.join(", ")}`);
  }
  console.log(errs.length ? "ERROS:\n" + errs.join("\n") : "ok, sem erros");
  await b.close();
})();
