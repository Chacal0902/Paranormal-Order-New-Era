// v0.4: Terror Medieval, criação estilo C.R.I.S., quadro investigativo e Escudo (lógica pura).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { THREATS, THREATS_MEDIEVAL, toThreatData, bookLabel } from "../scripts/logic/threat-data.mjs";
import { RITUALS } from "../scripts/logic/ritual-data.mjs";
import * as M from "../scripts/logic/medieval.mjs";
import * as D from "../scripts/data/medieval.mjs";
import { CATALOG, catalogItem, originItem, pathItem, toChanges } from "../scripts/logic/medieval-items.mjs";
import * as C from "../scripts/logic/creator.mjs";
import * as B from "../scripts/logic/board.mjs";
import { canonSkill, agentSkill, AGENT_SKILL_KEYS } from "../scripts/logic/effects.mjs";
import { stepErrors, emptyForm, freeNeeded, trainedList, originSkills } from "../scripts/ui/wizard-view.mjs";
import { applySuggestion, formFromThreat, emptyThreatForm, statblockHtml } from "../scripts/ui/threat-view.mjs";
import { validFormula, reportHtml, reportPrestige } from "../scripts/ui/shield-view.mjs";

test("Terror Medieval: 30 ameaças completas e convertíveis", () => {
	assert.equal(THREATS_MEDIEVAL.length, 30);
	assert.equal(THREATS.length, 126);
	const ids = new Set(THREATS.map((t) => t.id));
	assert.equal(ids.size, THREATS.length, "ids repetidos");
	for (const t of THREATS_MEDIEVAL) {
		assert.equal(t.book, "TM");
		assert.ok(t.page > 0 && t.hp > 0 && t.defense > 0, t.id);
		assert.ok(t.actions.length || t.abilities.length, `${t.id} sem ações`);
		if (t.type === "creature" && t.id !== "tm-neonato") assert.ok(t.presence?.dt, `${t.id} sem presença`);
		const d = toThreatData(t);
		assert.equal(d.type, "threat");
		assert.equal(d.flags["op-dossie"].book, "TM");
		assert.ok(d.items.length > 0, t.id);
		for (const i of d.items) assert.ok(["armament", "ability"].includes(i.type), `${t.id}: ${i.type}`);
		if (t.variantOf) assert.ok(ids.has(t.variantOf), `${t.id} variantOf inexistente`);
	}
	assert.ok(THREATS_MEDIEVAL.filter((t) => t.riddleText).length >= 9, "enigmas do medo");
	assert.match(bookLabel("TM"), /Terror Medieval/);
});

test("rituais: livro + 10 do suplemento", () => {
	assert.equal(RITUALS.filter((r) => r.book === "TM").length, 10);
	assert.equal(new Set(RITUALS.map((r) => r.name)).size, RITUALS.length, "nomes de ritual repetidos");
});

test("luz contra escuridão", () => {
	assert.equal(M.lightFromDarkness(0), "bright");
	assert.equal(M.lightFromDarkness(1), "dark");
	assert.equal(M.shiftLight("dark", 1), "dim");
	assert.equal(M.shiftLight("bright", 5), "bright");
	const a = M.lightEffects("dark");
	assert.ok(a.conditions.includes("blind") && a.stress);
	const c = M.lightEffects("dark", { creature: true });
	assert.ok(c.tests > 0 && c.presenceDice > 0 && !c.stress);
	assert.equal(M.adjustPresenceDice("2d6", 1), "3d6");
	assert.equal(M.adjustPresenceDice("1d6", -3), "1d6");
});

test("Portas da Morte e Combate Brutal", () => {
	assert.equal(M.deathDoorDT({}), 10);
	assert.ok(M.deathDoorDT({ previous: 2 }) > M.deathDoorDT({ previous: 0 }));
	assert.ok(M.creatureDeathDoorDT(400) <= M.creatureDeathDoorDT(40), "tabela do suplemento: VD maior, DT menor");
	assert.equal(M.creatureDeathDoorDT(9999), 12);
	const r = M.addRegionDamage({}, { region: "head", amount: 25, maxPV: 40, type: "cuttingDamage" });
	assert.equal(r.kind, "physical");
	assert.ok(r.newLesions >= 1 && r.count === r.state.head.lesions);
	const again = M.addRegionDamage(r.state, { region: "head", amount: 1, maxPV: 40, type: "cuttingDamage" });
	assert.equal(again.newLesions, 0, "dano pequeno não cria lesão nova");
	for (const reg of M.REGIONS) if (M.needsTableRoll(reg, 9)) for (let d = 1; d <= 10; d++) assert.ok(M.lesionTable(reg, d), `${reg} ${d}`);
	assert.equal(M.lesionKind("bloodDamage"), "paranormal");
});

test("Estresse e Teste da Mente", () => {
	const s = M.applySanChange({ stress: 0, oldSan: 20, newSan: 15, max: 20 });
	assert.deepEqual(s, { stress: 5, san: 15 });
	assert.equal(M.stressState(20, 20).atLimit, true);
	assert.equal(M.stressState(40, 20).dead, true);
	for (let i = 1; i <= 4; i++) {
		assert.ok(M.afflictionByRoll(i).name);
		assert.ok(M.virtueByRoll(i).name);
	}
	assert.ok(M.mindTestDT(1, 40) > M.mindTestDT(0, 40));
});

test("acampamento", () => {
	assert.ok(M.provisionsNeeded("feast", 4) > M.provisionsNeeded("poor", 4));
	assert.ok(M.campPoints("healthy", 4) > 0);
	assert.ok(M.ambushChance(0) > M.ambushChance(2));
	const acts = M.campActionsFor({ cls: "ocultista" });
	assert.ok(acts.length > 0);
	const pick = acts.slice(0, 1).map((a) => ({ agent: "eva", actionId: a.id }));
	const v = M.validateCamp(pick, 99);
	assert.equal(v.ok, true, JSON.stringify(v));
	assert.equal(M.validateCamp([{ agent: "eva", actionId: "nao-existe" }], 99).ok, false);
	assert.equal(M.validateCamp([...pick, ...pick], 99).ok, false, "repetir ação");
});

test("gerador de áreas e missões é determinístico com semente", () => {
	const a = M.generateArea(M.seededD100(7), { nexList: [40, 40, 40] });
	const b = M.generateArea(M.seededD100(7), { nexList: [40, 40, 40] });
	assert.deepEqual(a, b);
	assert.ok(D.LIGHT_LEVELS.includes(a.light));
	for (const id of D.MISSIONS.map((m) => m.id)) {
		for (let seed = 1; seed < 30; seed++) {
			const m = M.rollMission(id, M.seededD100(seed));
			for (const t of m.threats) assert.ok(THREATS.find((x) => x.id === t.id), `${id}: ${t.id} não existe no bestiário`);
		}
	}
	for (const [k, table] of Object.entries(D.TABLES)) for (let d = 1; d <= 100; d++) assert.ok(M.rollOn(table, d) !== undefined, `${k} ${d}`);
});

test("talismãs, tormentos, patentes", () => {
	assert.equal(D.talismanLimit(40), 1);
	assert.equal(D.talismanLimit(50), 2);
	assert.equal(M.canEquipTalisman(1, 40), false);
	assert.ok(M.findTalisman("biblia-selada"));
	assert.equal(M.patentName("Agente de Elite"), "Campeão");
	assert.equal(M.patentName("Agente de Elite", false), "Agente de Elite");
	for (const k of ["vampire", "werewolf", "fairy", "ghost"]) assert.ok(D.TORMENTS[k].stages?.length, k);
});

test("Arsenal: todo o catálogo vira itens válidos do sistema", () => {
	let n = 0;
	for (const [sec, { list }] of Object.entries(CATALOG)) {
		for (const e of list) {
			const it = sec === "origins" ? originItem(e) : sec === "trilhas" ? pathItem(e) : catalogItem(sec, e);
			assert.ok(it?.name && it.type, `${sec}/${e.id ?? e.name}`);
			assert.ok(["generalEquipment", "armament", "ability", "origin", "path", "protection"].includes(it.type), it.type);
			for (const ef of it.effects ?? []) for (const ch of ef.changes) assert.match(ch.key, /^(system\.(PV|PE|SAN)\.bonus|flags\.op-dossie\.)/);
			n++;
		}
	}
	assert.ok(n >= 190, `catálogo com ${n}`);
	assert.deepEqual(toChanges({ pv: 5 }), [{ key: "system.PV.bonus", mode: 2, value: "5" }]);
});

test("perícias: chaves de agente x ameaça", () => {
	for (const [canon, ag] of Object.entries(AGENT_SKILL_KEYS)) {
		assert.equal(agentSkill(canon), ag);
		assert.equal(canonSkill(ag), canon);
	}
	assert.equal(canonSkill("fighting"), "fighting");
	const tmpl = JSON.parse(fs.readFileSync(new URL("./fixtures/elouise-elahi-anaki.json", import.meta.url)));
	const keys = Object.keys(tmpl.system?.skills ?? {});
	if (keys.length) for (const s of C.SKILL_LIST.filter((x) => x !== "profession")) assert.ok(keys.includes(agentSkill(s)), `ficha do sistema sem ${agentSkill(s)}`);
});

test("criação: atributos, origem, classe e prévia", () => {
	assert.equal(C.validateAttributes({ dex: 3, str: 1, int: 2, pre: 2, vit: 1 }).ok, true);
	assert.equal(C.validateAttributes({ dex: 3, str: 3, int: 3, pre: 1, vit: 1 }).ok, false);
	assert.equal(C.validateAttributes({ dex: 3, str: 0, int: 3, pre: 1, vit: 2 }).ok, true, "zerar um dá +1");
	assert.equal(C.attributeIncreases(50), 2);
	assert.deepEqual(C.parseOriginSkills("<p><strong>Perícias treinadas.</strong> Ciências e Investigação.</p>"), ["sciences", "investigation"]);
	const p = C.previewStats("combatente", { vit: 2, pre: 1 }, 5);
	assert.deepEqual([p.pv, p.pe, p.san], [22, 3, 12]);
	const p2 = C.previewStats("Ocultista", { vit: 1, pre: 3 }, 15);
	assert.equal(p2.pe, 4 + 3 + 2 * (4 + 3));
	const d = C.buildAgentData({ name: "A", nex: 5, attrs: { dex: 1, str: 1, int: 1, pre: 1, vit: 1 }, skills: ["athletics", "insight"], clsName: "Combatente" });
	assert.ok(d.system.skills.athleticism && d.system.skills.intuition);
});

test("assistente: passos e perícias", () => {
	const origins = [{ id: "o1", name: "Acadêmico", skills: ["sciences", "investigation"] }, { id: "o2", name: "Despertado", skills: ["any", "any"] }];
	const ctx = { origins, skillKeys: C.SKILL_LIST };
	const f = { ...emptyForm(), attrs: { dex: 3, str: 1, int: 2, pre: 2, vit: 1 } };
	assert.deepEqual(stepErrors("attributes", f, ctx), []);
	assert.ok(stepErrors("origin", f, ctx).length);
	f.origin = "o2";
	assert.ok(stepErrors("origin", f, ctx).length, "any precisa escolher");
	f.originPicks = { 0: "fighting", 1: "fighting" };
	assert.ok(stepErrors("origin", f, ctx).some((e) => /mesma/.test(e)));
	f.originPicks = { 0: "fighting", 1: "will" };
	assert.deepEqual(stepErrors("origin", f, ctx), []);
	f.cls = "ocultista";
	assert.equal(freeNeeded(f, ctx), 3 + 2 + 1, "Vontade repetida dá uma livre a mais");
	f.free = ["arts", "crime", "diplomacy", "deception", "stealth", "medicine"];
	assert.deepEqual(stepErrors("class", f, ctx), []);
	assert.equal(trainedList(f, ctx).length, 2 + 1 + 6);
	assert.ok(stepErrors("finish", f, ctx).length);
	f.name = "Eva";
	assert.deepEqual(stepErrors("finish", f, ctx), []);
	assert.deepEqual(originSkills(origins[0], {}), ["sciences", "investigation"]);
});

test("criador de ameaças: VD, formulário e todo o bestiário de ida e volta", () => {
	const t = C.vdTable();
	const vds = Object.keys(t).map(Number).sort((a, b) => a - b);
	for (let i = 1; i < vds.length; i++) assert.ok(t[vds[i]].hp >= t[vds[i - 1]].hp, "PV não cresce com o VD");
	const f = applySuggestion({ ...emptyThreatForm(), name: "Coisa", vd: 80 });
	assert.ok(f.hp > 30 && f.actions.length === 1);
	assert.equal(C.validateThreatForm(f).ok, true);
	const data = C.threatActorFromForm(f);
	assert.equal(data.type, "threat");
	assert.equal(data.flags["op-dossie"].homebrew, true);
	for (const def of THREATS) {
		const ff = formFromThreat(def);
		assert.equal(C.validateThreatForm(ff).ok, true, def.id);
		const back = C.threatFromForm(ff);
		assert.equal(back.hp, def.hp);
		assert.equal(back.defense, def.defense);
		assert.ok(statblockHtml(ff).includes("PV"));
	}
});

test("quadro: operações, permissões e visão do jogador", () => {
	let s = B.emptyBoard("Caso");
	s = B.applyOp(s, { type: "add", card: { id: "a", kind: "note", text: "x" } });
	s = B.applyOp(s, { type: "add", card: { id: "b", kind: "lock", text: "segredo", lock: { hash: B.hashCode("4242"), hint: "ano" } } });
	s = B.applyOp(s, { type: "add", card: { id: "h", kind: "note", hidden: true } });
	s = B.applyOp(s, { type: "link", link: { from: "a", to: "b" } });
	s = B.applyOp(s, { type: "link", link: { from: "b", to: "a" } });
	assert.equal(s.links.length, 1, "fio duplicado");
	s = B.applyOp(s, { type: "link", link: { from: "a", to: "a" } });
	assert.equal(s.links.length, 1);
	s = B.applyOp(s, { type: "unlock", id: "b", code: "0000" });
	assert.equal(s.cards.find((c) => c.id === "b").lock.open, false);
	const pv = B.playerView(s);
	assert.equal(pv.cards.length, 2);
	assert.equal(pv.cards.find((c) => c.id === "b").text, "");
	s = B.applyOp(s, { type: "unlock", id: "b", code: "4242" });
	assert.equal(B.playerView(s).cards.find((c) => c.id === "b").text, "segredo");
	assert.equal(B.playerMayApply({ type: "clear" }, s), false);
	assert.equal(B.playerMayApply({ type: "update", id: "a", patch: { hidden: false } }, s), false);
	assert.equal(B.playerMayApply({ type: "update", id: "a", patch: { x: 5 } }, s), true);
	assert.equal(B.playerMayApply({ type: "add" }, s, { canEdit: false }), false);
	assert.equal(B.playerMayApply({ type: "unlock" }, s, { canEdit: false }), true);
	s = B.applyOp(s, { type: "remove", id: "a" });
	assert.equal(s.links.length, 0, "remover card corta os fios");
	const json = B.exportBoard(s);
	assert.deepEqual(B.importBoard(json).cards.map((c) => c.id), s.cards.map((c) => c.id));
	assert.throws(() => B.importBoard({ format: "outro" }));
	const big = B.sanitizeCard({ w: 99999, x: 1e9, kind: "virus", text: "a".repeat(9000) });
	assert.equal(big.w, 1200);
	assert.equal(big.kind, "note");
	assert.equal(big.text.length, 4000);
	assert.equal(B.applyOp(s, { type: "bogus" }).rev, s.rev);
});

test("Escudo: fórmulas e relatório", () => {
	assert.equal(validFormula("3d20kh+5"), true);
	assert.equal(validFormula("2d6; alert(1)"), false);
	assert.equal(validFormula(""), false);
	assert.equal(reportPrestige("success"), 20);
	const html = reportHtml({ title: "<b>X</b>", agents: ["a"], outcome: "fail", prestige: 0 }, [{ id: "a", name: "Eva" }]);
	assert.ok(html.includes("&lt;b&gt;") && html.includes("Eva") && html.includes("Fracasso"));
});

test("textos: toda chave L() tem pt-BR e inglês", () => {
	const pt = JSON.parse(fs.readFileSync("lang/pt-BR.json")).OPD;
	const en = JSON.parse(fs.readFileSync("lang/en.json")).OPD;
	const get = (o, k) => k.split(".").reduce((a, x) => a?.[x], o);
	const files = [];
	const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = `${d}/${f}`; if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith(".mjs")) files.push(p); } };
	walk("scripts");
	const re = /\b(?:L|t)\(\s*"([\w.]+)"\s*,/g;
	for (const f of files) {
		const s = fs.readFileSync(f, "utf8");
		for (const m of s.matchAll(re)) {
			if (/^(op|OPD)\./.test(m[1]) || m[1] === "chave") continue;
			assert.equal(typeof get(pt, m[1]), "string", `pt sem ${m[1]} (${f})`);
			assert.equal(typeof get(en, m[1]), "string", `en sem ${m[1]} (${f})`);
		}
	}
	for (const k of ["medieval", "medLight", "medDeathDoor", "medBrutal", "medStress", "medCamp", "medTalismans", "medPatents"]) {
		assert.ok(pt.settings[k] && en.settings[k] && pt.settings[`${k}Hint`], k);
	}
});

test("module.json aponta para arquivos que existem", () => {
	const m = JSON.parse(fs.readFileSync("module.json"));
	assert.equal(m.socket, true);
	for (const f of [...m.esmodules, ...m.styles, ...m.languages.map((l) => l.path)]) assert.ok(fs.existsSync(f), f);
	assert.match(m.download, new RegExp(`/v${m.version.replace(/\./g, "\\.")}/op-dossie\\.zip$`));
});

test("dados do suplemento sem e-mails ou marcas d'água", () => {
	for (const f of ["scripts/data/medieval.mjs", "scripts/data/threats-medieval.mjs"]) {
		const s = fs.readFileSync(f, "utf8");
		assert.ok(!/@[a-z0-9-]+\.(com|br)/i.test(s), f);
	}
});
