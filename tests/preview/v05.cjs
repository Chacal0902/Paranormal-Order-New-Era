// Simulação no Chromium do fluxo de automação (v0.5): área no mapa, testes, dano, card e editor.
// Uso: node tests/preview/v05.cjs /tmp/shots [escala]
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");

const ROOT = path.resolve(__dirname, "../..");
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
	const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
	if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
		res.writeHead(404);
		return res.end();
	}
	res.writeHead(200, { "content-type": TYPES[path.extname(p)] ?? "application/octet-stream" });
	fs.createReadStream(p).pipe(res);
});

(async () => {
	const out = process.argv[2] || "/tmp/opd-v05";
	const scale = Number(process.argv[3] || 1);
	fs.mkdirSync(out, { recursive: true });
	await new Promise((r) => server.listen(0, r));
	const base = `http://127.0.0.1:${server.address().port}/tests/preview/v05.html`;
	const b = await chromium.launch();
	const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: scale });
	const errs = [];
	p.on("pageerror", (e) => errs.push(e.message));
	p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errs.push(m.text()));
	const results = [];
	const step = async (name, fn) => {
		try {
			await fn();
			results.push(`ok   ${name}`);
		} catch (e) {
			results.push(`FAIL ${name}: ${e.message.split("\n")[0]}`);
		}
	};
	await p.goto(base);
	await p.waitForFunction(() => window.__ready);

	await step("área: Paradoxo pede clique no mapa e pega só quem está na esfera de 6 m", async () => {
		await p.evaluate(() => {
			const c = new Actor("Ocultista", { type: "agent" });
			window.caster = c;
			addToken(c, 1, 1);
			window.a = new Actor("Ogro", { save: 5 });
			window.b = new Actor("Lich", { save: 40, res: { deathDamage: { value: 5 } } });
			window.c2 = new Actor("Longe", { save: 5 });
			addToken(a, 8, 8);
			addToken(b, 10, 9, 2);
			addToken(c2, 15, 2);
			setRoll(20);
			const item = { id: "r1", name: "Paradoxo", img: "", parent: c, system: {}, effects: [], flags: {}, getFlag(s, k) { return this.flags?.[s]?.[k]; } };
			window.__run = W.runWorkflow(c, item, { form: "normal" });
		});
		await p.waitForTimeout(100);
		await p.mouse.move(470, 470);
		await p.waitForTimeout(50);
		await p.screenshot({ path: `${out}/area-mirando.png` });
		await p.mouse.click(475, 475);
		const wf = await p.evaluate(async () => {
			const r = await window.__run;
			return { targets: r.targets.length, a: a.system.attributes.hp.value, b: b.system.attributes.hp.value, c: c2.system.attributes.hp.value };
		});
		assert.equal(wf.targets, 2, JSON.stringify(wf));
		assert.equal(wf.a, 20, "Ogro falhou: 20 de dano");
		assert.equal(wf.b, 35, "Lich passou: metade (10) menos RD 5");
		assert.equal(wf.c, 40, "fora da área");
	});
	await p.waitForTimeout(100);
	await p.screenshot({ path: `${out}/card-resumo.png` });

	await step("card-resumo tem tabela com 2 alvos e Desfazer", async () => {
		const rows = await p.locator(".opd-wf-table tbody tr").count();
		assert.equal(rows, 2);
		assert.equal(await p.locator("[data-opd-wf-undo]").count(), 1);
	});
	await step("Desfazer devolve os PV", async () => {
		await p.click("[data-opd-wf-undo]");
		await p.waitForTimeout(100);
		const v = await p.evaluate(() => [a.system.attributes.hp.value, b.system.attributes.hp.value]);
		assert.deepEqual(v, [40, 40]);
	});
	await step("emanação em volta do conjurador não pede clique e não pega o próprio conjurador", async () => {
		await p.evaluate(() => {
			setRoll(12);
			window.viz = new Actor("Vizinho", { save: 1 });
			addToken(viz, 2, 2);
			const item = { id: "r2", name: "Presença do Medo", img: "", parent: caster, system: {}, effects: [], flags: {}, getFlag() {} };
			window.__run = W.runWorkflow(caster, item);
		});
		const r = await p.evaluate(async () => {
			const x = await window.__run;
			return { names: x.results.map((t) => t.name), pv: caster.system.PV.value };
		});
		assert.deepEqual(r.names, ["Vizinho"], "só quem está a até 9 m; alvos marcados antes não contam");
		assert.equal(r.pv, 40);
	});
	await step("Esc cancela a área; sem alvos marcados, avisa e não faz nada", async () => {
		await p.evaluate(() => {
			for (const t of canvas.tokens.placeables) t.setTarget(false);
			window.__log.length = 0;
			window.__run = W.runWorkflow(caster, { id: "r4", name: "Paradoxo", img: "", parent: caster, system: {}, effects: [], flags: {}, getFlag() {} });
		});
		await p.waitForTimeout(100);
		await p.keyboard.press("Escape");
		const r = await p.evaluate(async () => ({ r: await window.__run, log: window.__log }));
		assert.equal(r.r, null);
		assert.ok(r.log.some((l) => l.warn && /marque os alvos/.test(l.warn)), JSON.stringify(r.log));
	});
	await step("editor de automação: salva dano, resistência, área e macros no item", async () => {
		await p.evaluate(() => {
			window.homebrew = { name: "Chuva de Agulhas", type: "ability", isOwner: true, flags: {}, getFlag(s, k) { return this.flags?.[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; }, async unsetFlag(s, k) { delete this.flags[s]?.[k]; } };
			window.__cfg = W.automationConfig(homebrew);
		});
		await p.waitForSelector("#dialog.open");
		await p.fill('input[name="dmg"]', "4d6+@attributes.pre.value");
		await p.selectOption('select[name="type"]', "piercing");
		await p.selectOption('select[name="res"]', "Reflexos reduz à metade");
		await p.selectOption('select[name="cond"]', "vulnerable");
		await p.fill('input[name="rounds"]', "2");
		await p.selectOption('select[name="who"]', "area");
		await p.selectOption('select[name="areaT"]', "cone");
		await p.fill('input[name="areaD"]', "9");
		await p.fill('textarea[name="onUse"]', "postApply|Sangrar");
		await p.screenshot({ path: `${out}/editor-automacao.png` });
		await p.click('#dbtns button[data-action="save"]');
		await p.evaluate(() => window.__cfg);
		const f = await p.evaluate(() => homebrew.flags["op-dossie"]);
		assert.deepEqual(f.auto.n.dmg, [["4d6+@attributes.pre.value", "piercing"]]);
		assert.equal(f.auto.n.res, "Reflexos reduz à metade");
		assert.deepEqual(f.auto.n.cond, [["vulnerable", 2]]);
		assert.deepEqual(f.auto.n.area, { t: "cone", d: 9, self: false });
		assert.equal(f.onUse, "postApply|Sangrar");
	});
	await step("habilidade caseira em cone: só quem está na frente", async () => {
		await p.evaluate(() => {
			for (const t of canvas.tokens.placeables) t.setTarget(false);
			window.front = new Actor("Frente", { save: 1 });
			window.back = new Actor("Atrás", { save: 1 });
			addToken(front, 4, 1);
			addToken(back, 0, 4);
			setRoll(9);
			homebrew.parent = caster;
			homebrew.effects = [];
			homebrew.system = {};
			homebrew.uuid = "Item.hb";
			window.__run = W.runWorkflow(caster, homebrew);
		});
		await p.waitForTimeout(100);
		await p.mouse.move(300, 75);
		await p.mouse.click(300, 75);
		const r = await p.evaluate(async () => {
			await window.__run;
			return { f: front.system.attributes.hp.value, b: back.system.attributes.hp.value, fs: [...front.statuses] };
		});
		assert.equal(r.f, 31, JSON.stringify(r));
		assert.equal(r.b, 40);
		assert.deepEqual(r.fs, ["vulnerable"]);
	});
	await p.screenshot({ path: `${out}/cone.png` });
	await step("modo assistido mostra Aplicar e só aplica no clique", async () => {
		await p.evaluate(() => {
			settings.wfMode = "assisted";
			for (const t of canvas.tokens.placeables) t.setTarget(t.actor === back);
			setRoll(6);
			window.__run = W.runWorkflow(caster, { id: "r3", name: "Hemofagia", img: "", parent: caster, system: {}, effects: [], flags: {}, getFlag() {} });
		});
		await p.evaluate(() => window.__run);
		assert.equal(await p.evaluate(() => back.system.attributes.hp.value), 40);
		await p.click("[data-opd-wf-apply] >> nth=-1");
		await p.waitForTimeout(100);
		assert.equal(await p.evaluate(() => back.system.attributes.hp.value), 34);
		assert.ok(await p.locator("[data-opd-wf-undo]").count());
	});
	await p.screenshot({ path: `${out}/assistido.png` });
	await step("sem erros no console", async () => assert.deepEqual(errs, []));
	console.log(results.join("\n"));
	await b.close();
	server.close();
	process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
})();
