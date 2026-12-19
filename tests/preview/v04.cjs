// Simulações no Chromium das telas da v0.4 (DOM puro, sem Foundry). Uso: node tests/preview/v04.cjs /tmp/shots [escala]
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");

const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] ?? "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  const out = process.argv[2] || "/tmp/opd-v04";
  const scale = Number(process.argv[3] || 1);
  fs.mkdirSync(out, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}/tests/preview/v04.html`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: scale });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errs.push(m.text()));
  const open = async (q) => { await p.goto(`${base}?${q}`); await p.waitForFunction(() => window.__ready); await p.waitForTimeout(150); };
  const log = () => p.evaluate(() => window.__log);
  const results = [];
  const step = async (name, fn) => { try { await fn(); results.push(`ok   ${name}`); } catch (e) { results.push(`FAIL ${name}: ${e.message.split("\n")[0]}`); } };

  /* ---------- Quadro ---------- */
  await open("view=board");
  await step("quadro: renderiza cards e fios", async () => {
    assert.equal(await p.locator(".opdb-card").count(), 5);
    assert.equal(await p.locator(".opdb-string").count(), 3);
  });
  await p.screenshot({ path: `${out}/quadro-mestre.png` });
  await step("quadro: arrastar card gera update", async () => {
    const c = p.locator('.opdb-card[data-id="b"]');
    const bb = await c.boundingBox();
    await p.mouse.move(bb.x + 60, bb.y + 60);
    await p.mouse.down();
    await p.mouse.move(bb.x + 160, bb.y + 110, { steps: 6 });
    await p.mouse.up();
    const l = await log();
    assert.ok(l.some((o) => o.type === "update" && o.id === "b" && o.patch.x !== undefined), JSON.stringify(l.slice(-2)));
  });
  await step("quadro: ferramenta fio liga dois cards", async () => {
    await p.keyboard.press("c");
    await p.click('.opdb-card[data-id="a"]', { position: { x: 100, y: 120 } });
    await p.click('.opdb-card[data-id="e"]', { position: { x: 60, y: 80 } });
    assert.equal(await p.locator(".opdb-string").count(), 4);
    await p.keyboard.press("v");
  });
  await step("quadro: nota nova pelo atalho N e edição", async () => {
    const n = await p.locator(".opdb-card").count();
    await p.locator(".opdb").focus();
    await p.keyboard.press("n");
    assert.equal(await p.locator(".opdb-card").count(), n + 1);
    const ta = p.locator('.opdb-edit textarea[data-f="text"]');
    await ta.fill("Nova pista escrita");
    await ta.blur();
    assert.ok((await log()).some((o) => o.type === "update" && o.patch?.text === "Nova pista escrita"));
  });
  await step("quadro: maleta com senha errada e certa", async () => {
    const f = p.locator('.opdb-card[data-id="d"] form');
    await f.locator("input").fill("0000");
    await f.locator("input").press("Enter");
    await p.waitForTimeout(100);
    assert.ok(await p.locator('.opdb-card[data-id="d"] .opdb-lock').count(), "abriu com senha errada");
    await p.locator('.opdb-card[data-id="d"] form input').fill("1347");
    await p.locator('.opdb-card[data-id="d"] form input').press("Enter");
    await p.waitForTimeout(100);
    assert.match(await p.locator('.opdb-card[data-id="d"]').innerText(), /Mapa das catacumbas/);
  });
  await step("quadro: luz negra revela tinta invisível", async () => {
    await p.keyboard.press("Escape");
    await p.locator(".opdb").focus();
    await p.keyboard.press("b");
    const bb = await p.locator('.opdb-card[data-id="c"]').boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await p.waitForTimeout(100);
    assert.ok(await p.locator('.opdb-card[data-id="c"].revealed').count());
  });
  await p.screenshot({ path: `${out}/quadro-luz-negra.png` });
  await step("quadro: sala escura com lanterna", async () => {
    await p.selectOption("select[data-light]", "dark");
    await p.keyboard.press("k");
    const bb = await p.locator('.opdb-card[data-id="a"]').boundingBox();
    await p.mouse.move(bb.x + 100, bb.y + 100);
    assert.ok((await log()).some((o) => o.type === "light" && o.value === "dark"));
  });
  await p.screenshot({ path: `${out}/quadro-lanterna.png` });
  await step("quadro: lupa", async () => {
    await p.selectOption("select[data-light]", "normal");
    await p.keyboard.press("l");
    const bb = await p.locator('.opdb-card[data-id="b"]').boundingBox();
    await p.mouse.move(bb.x + 40, bb.y + 40);
    await p.waitForTimeout(80);
    assert.ok(await p.locator(".opdb-loupe .opdb-card").count());
  });
  await p.screenshot({ path: `${out}/quadro-lupa.png` });
  await step("quadro: superfície e luz refletem no seletor", async () => {
    await p.selectOption("select[data-surface]", "wood");
    assert.equal(await p.inputValue("select[data-surface]"), "wood");
    assert.equal(await p.getAttribute(".opdb", "data-surface"), "wood");
  });
  await p.screenshot({ path: `${out}/quadro-madeira.png` });
  await step("quadro: zoom, enquadrar, desfazer e exportar", async () => {
    await p.keyboard.press("v");
    await p.mouse.move(600, 400);
    await p.mouse.wheel(0, -300);
    await p.click("[data-fit]");
    const before = await p.locator(".opdb-card").count();
    await p.click("[data-undo]");
    await p.click("[data-export]");
    const l = await log();
    assert.ok(l.some((o) => o.export > 100));
    assert.ok(l.some((o) => o.type === "replace"));
    assert.ok((await p.locator(".opdb-card").count()) <= before);
  });
  await open("view=board&gm=0");
  await step("quadro (jogador): sem escondidos, sem segredo da maleta", async () => {
    assert.equal(await p.locator(".opdb-card").count(), 4);
    assert.equal(await p.locator("[data-add=lock]").count(), 0);
    assert.doesNotMatch(await p.locator('.opdb-card[data-id="d"]').innerText(), /catacumbas/);
    await p.click('.opdb-card[data-id="b"]', { position: { x: 50, y: 50 } });
    assert.equal(await p.locator('.opdb-edit [data-f="secret"]').count(), 0, "jogador vê o campo de segredo");
  });
  await p.screenshot({ path: `${out}/quadro-jogador.png` });

  /* ---------- Criar Agente ---------- */
  await open("view=wizard");
  await p.screenshot({ path: `${out}/agente-1-atributos.png` });
  await step("agente: atributos travam o Próximo até gastar os pontos", async () => {
    assert.ok(await p.locator("[data-next]").isDisabled());
    for (const a of ["dex", "dex", "pre", "vit"]) await p.click(`[data-inc="${a}"]`);
    assert.ok(!(await p.locator("[data-next]").isDisabled()));
    await p.click("[data-next]");
  });
  await step("agente: origem medieval com escolha de perícia", async () => {
    await p.fill("[data-filter]", "cuid");
    await p.click('[data-origin="tm:cuidadora"]');
    assert.ok(await p.locator("[data-next]").isDisabled());
    await p.selectOption('[data-opick="1"]', "survival");
    await p.click("[data-next]");
  });
  await p.screenshot({ path: `${out}/agente-3-classe-vazia.png` });
  await step("agente: classe, perícias livres e trilha", async () => {
    await p.click('[data-cls="especialista"]');
    for (let i = 0; i < 8; i++) await p.locator("label.opdw-chip:not(.on)").first().click();
    assert.equal(await p.locator("label.opdw-chip.on").count(), 8);
    assert.equal(await p.locator("[data-free]:not(:checked):not(:disabled)").count(), 0, "passou do limite de perícias");
    assert.ok(!(await p.locator("[data-next]").isDisabled()), await p.locator(".opdw-errors").innerText());
    await p.click('[data-trilha="tm:ladra-de-covas"]');
  });
  await p.screenshot({ path: `${out}/agente-3-classe.png` });
  await step("agente: toques finais e criação", async () => {
    await p.click("[data-next]");
    assert.ok(await p.locator("[data-finish]").isDisabled());
    await p.fill('[name="name"]', "Adriella");
    await p.fill('[name="history"]', "Ladra de covas de Valmoor.");
    await p.selectOption('[name="affinity"]', "death");
    await p.screenshot({ path: `${out}/agente-4-final.png` });
    await p.click("[data-finish]");
    await p.waitForTimeout(100);
    const f = (await log()).find((o) => o.finish)?.finish;
    assert.ok(f, "não terminou");
    assert.equal(f.name, "Adriella");
    assert.equal(f.clsName, "Especialista");
    assert.equal(f.trilhaName, "Ladra de Covas");
    assert.equal(f.skills.length, 2 + 8);
  });

  /* ---------- Criar Ameaça ---------- */
  await open("view=threat");
  await step("ameaça: sugerir por VD e criar", async () => {
    assert.ok(await p.locator("[data-create]").isDisabled());
    await p.fill('[name="name"]', "Cão da Capela");
    await p.fill('[name="vd"]', "120");
    await p.click("[data-suggest]");
    assert.ok(Number(await p.inputValue('[name="hp"]')) > 100);
    await p.click('[data-addrow="abilities"]');
    await p.fill('[data-row="abilities.0.name"]', "Faro Sangrento");
    await p.fill('[data-row="abilities.0.text"]', "Sente sangue a 30 m.");
    await p.click('.opdt-chip:has(input[value="blood"])');
    await p.fill('[name="riddle"]', "Tocar o sino ao contrário.");
    await p.fill('[data-row="actions.0.damage"]', "2d8+x");
    assert.ok(await p.locator("[data-create]").isDisabled(), "aceitou dano inválido");
    await p.fill('[data-row="actions.0.damage"]', "3d8+6");
    assert.match(await p.locator(".opdt-preview").innerText(), /Faro Sangrento/);
    await p.screenshot({ path: `${out}/ameaca-criador.png` });
    await p.click("[data-create]");
    const f = (await log()).find((o) => o.create)?.create;
    assert.equal(f.elements[0], "blood");
    assert.equal(f.actions[0].damage, "3d8+6");
  });
  await step("ameaça: partir de uma do bestiário", async () => {
    await p.click("[data-load]");
    assert.match(await p.inputValue('[name="name"]'), /cópia/);
    assert.ok(await p.locator(".opdt-action").count());
  });
  await p.screenshot({ path: `${out}/ameaca-copia.png` });

  /* ---------- Escudo ---------- */
  await open("view=shield");
  await p.screenshot({ path: `${out}/escudo-agentes.png` });
  await step("escudo: ajuste de PV e abas", async () => {
    await p.click('[data-adj="a1:pv:-1"]');
    assert.ok((await log()).some((o) => o.adjust?.[0] === "a1"));
    await p.click('[data-tab="combat"]');
    assert.equal(await p.locator(".opds-init li").count(), 3);
    await p.click('[data-combat="next"]');
    await p.screenshot({ path: `${out}/escudo-combate.png` });
  });
  await step("escudo: pistas", async () => {
    await p.click('[data-tab="investigation"]');
    await p.fill("[data-clue-title]", "Cera de vela negra");
    await p.fill("[data-clue-text]", "No altar, ainda morna.");
    await p.click("[data-clue-add]");
    assert.equal(await p.locator(".opds-clues li").count(), 2);
    await p.screenshot({ path: `${out}/escudo-investigacao.png` });
  });
  await step("escudo: relatório", async () => {
    await p.click('[data-tab="reports"]');
    await p.click("[data-report]");
    assert.ok((await log()).some((o) => o.error), "relatório sem nome passou");
    await p.fill('.opds-report [name="title"]', "A Capela");
    await p.fill('.opds-report [name="summary"]', "Encontraram o cão.");
    await p.selectOption('.opds-report [name="outcome"]', "partial");
    await p.click("[data-report]");
    const r = (await log()).find((o) => o.report);
    assert.equal(r.report.prestige, 10);
    assert.equal(r.report.agents.length, 3);
    assert.match(r.html, /Sucesso parcial/);
    await p.screenshot({ path: `${out}/escudo-relatorio.png` });
  });
  await step("escudo: dados e anotações", async () => {
    await p.click('[data-tab="dice"]');
    await p.fill("[data-die-name]", "Ruim");
    await p.fill("[data-die-formula]", "2d6;alert(1)");
    await p.click("[data-die-add]");
    assert.equal(await p.locator(".opds-die").count(), 2);
    await p.fill("[data-die-name]", "Teste de Vigor");
    await p.fill("[data-die-formula]", "3d20kh+5");
    await p.click("[data-die-add]");
    assert.equal(await p.locator(".opds-die").count(), 3);
    await p.click('[data-roll="2"]');
    await p.screenshot({ path: `${out}/escudo-dados.png` });
    await p.click('[data-tab="notes"]');
    await p.fill(".opds-notes", "Próxima sessão: o abade.");
    await p.waitForTimeout(800);
    assert.ok((await log()).some((o) => o.save?.notes?.general === "Próxima sessão: o abade."));
    await p.screenshot({ path: `${out}/escudo-anotacoes.png` });
  });

  console.log(results.join("\n"));
  console.log("erros da página:", errs.length ? errs : "nenhum");
  await b.close();
  server.close();
  if (errs.length || results.some((r) => r.startsWith("FAIL"))) process.exitCode = 1;
})();
