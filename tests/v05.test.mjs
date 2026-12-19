// v0.5: regras puras do fluxo de automação (rituais, testes, áreas, macros, efeitos).
import test from "node:test";
import assert from "node:assert/strict";
import { RITUAL_AUTO, DMG } from "../scripts/data/ritual-auto.mjs";
import { findRitual } from "../scripts/logic/ritual-data.mjs";
import { CONDITIONS } from "../scripts/logic/conditions.mjs";
import { DAMAGE_TYPES } from "../scripts/logic/effects.mjs";
import * as wf from "../scripts/logic/workflow.mjs";

const condIds = new Set(CONDITIONS.map((c) => c.id));

test("tabela: todo ritual automatizado existe nos dados, com tipos e condições válidos", () => {
	for (const [name, forms] of Object.entries(RITUAL_AUTO)) {
		assert.ok(findRitual(name), `ritual ${name}`);
		for (const [k, f] of Object.entries(forms)) {
			assert.ok(["n", "s", "t"].includes(k), `${name}: forma ${k}`);
			const lists = [f.dmg, f.saved?.dmg, f.selfDmg].filter(Boolean);
			for (const l of lists) for (const [formula, type] of l) {
				assert.ok(DMG[type] && DAMAGE_TYPES.includes(DMG[type]), `${name}: tipo ${type}`);
				assert.match(String(formula), /^[\dd+*()\s]+$/, `${name}: fórmula ${formula}`);
			}
			for (const c of [...(f.cond ?? []), ...(f.saved?.cond ?? []), ...(f.fail?.cond ?? [])]) assert.ok(condIds.has(c[0]), `${name}: condição ${c[0]}`);
		}
	}
	assert.ok(Object.keys(RITUAL_AUTO).length >= 40);
});

test("saveMode lê a resistência do livro", () => {
	assert.deepEqual(wf.saveMode("Fortitude parcial"), { skill: "resilience", mode: "partial" });
	assert.deepEqual(wf.saveMode("Reflexos reduz à metade"), { skill: "reflexes", mode: "half" });
	assert.deepEqual(wf.saveMode("Vontade anula"), { skill: "will", mode: "negate" });
	assert.deepEqual(wf.saveMode("Vontade desacredita"), { skill: "will", mode: "negate" });
	assert.deepEqual(wf.saveMode(""), { skill: null, mode: null });
});

test("formas herdam: Verdadeiro de Eletrocussão = 8d6 em seres escolhidos, sem a linha do Discente", () => {
	const n = wf.ritualPlan("Eletrocussão", "normal");
	const s = wf.ritualPlan("Eletrocussão", "student");
	const t = wf.ritualPlan("Eletrocussão", "true");
	assert.equal(n.dmg[0][0], "3d6");
	assert.equal(s.area.t, "line");
	assert.equal(s.area.d, 30);
	assert.equal(t.dmg[0][0], "8d6");
	assert.equal(t.area, null);
	assert.ok(t.chosen);
	assert.equal(t.save.skill, "resilience");
});

test("Decadência Discente não tem teste; Verdadeiro é explosão em volta", () => {
	assert.equal(wf.ritualPlan("Decadência", "student").save, null);
	const t = wf.ritualPlan("Decadência", "true");
	assert.ok(t.area.self && t.area.t === "sphere");
	assert.ok(t.save, "Verdadeiro volta a ter teste");
});

test("outcome: parcial = metade e sem condição; anula = nada; falha = cheio com condição", () => {
	const p = wf.ritualPlan("Eletrocussão", "normal");
	const fail = wf.outcome(p, false);
	assert.equal(fail.half, false);
	assert.deepEqual(fail.cond, [["vulnerable", 1]]);
	const pass = wf.outcome(p, true);
	assert.ok(pass.half);
	assert.deepEqual(pass.cond, []);
	const seg = wf.outcome(wf.ritualPlan("Segundo Sol"), true);
	assert.ok(seg.none);
	assert.equal(seg.parts.length, 0);
});

test("outcome: Lâmina do Medo zera PV em quem falha e causa 10d8 ignorando RD em quem passa", () => {
	const p = wf.ritualPlan("Lâmina do Medo");
	const f = wf.outcome(p, false);
	assert.equal(f.set, "pv0");
	assert.ok(f.cond.some(([c]) => c === "dying"));
	assert.equal(f.parts.length, 0);
	const s = wf.outcome(p, true);
	assert.equal(s.parts[0].formula, "10d8");
	assert.equal(s.parts[0].type, "fearDamage");
	assert.ok(s.ignoreRD);
	assert.ok(s.cond.some(([c]) => c === "frightened"));
});

test("outcome: Trombeta do Apocalipse — passar só evita a surdez", () => {
	const s = wf.outcome(wf.ritualPlan("Trombeta do Apocalipse"), true);
	assert.equal(s.half, false);
	assert.equal(s.parts.length, 1);
	assert.deepEqual(s.cond, []);
});

test("outcome: Fome Insaciável — só quem passa sofre o dano de Medo", () => {
	const p = wf.ritualPlan("Fome Insaciável");
	assert.equal(wf.outcome(p, false).parts.length, 0);
	assert.equal(wf.outcome(p, true).parts[0].formula, "4d8");
});

test("Pira Humana Discente: falha dá -2 Defesa por efeito; passar tira o efeito", () => {
	const p = wf.ritualPlan("Pira Humana", "student");
	assert.ok(wf.outcome(p, false).effect);
	assert.equal(wf.outcome(p, true).effect, null);
});

test("damageByType soma por tipo e arredonda a metade para baixo", () => {
	const r = [{ type: "mentalDamage", total: 21 }, { type: "fearDamage", total: 15 }, { type: "fearDamage", total: 2 }];
	assert.deepEqual(wf.damageByType(r), { mentalDamage: 21, fearDamage: 17 });
	assert.deepEqual(wf.damageByType(r, { half: true }), { mentalDamage: 10, fearDamage: 8 });
});

test("parseArea entende o texto de área dos livros", () => {
	assert.deepEqual(wf.parseArea("esfera com 6m de raio"), { t: "sphere", d: 6 });
	assert.deepEqual(wf.parseArea("cone de 9m"), { t: "cone", d: 9 });
	assert.deepEqual(wf.parseArea("linha de 30m"), { t: "line", d: 30 });
	assert.equal(wf.parseArea("1 enxame Grande"), null);
	assert.equal(wf.ritualPlan("Paradoxo").area.d, 6);
	assert.equal(wf.ritualPlan("Deflagração de Energia").area.d, 15);
});

// grade de 100 px = 1,5 m; tokens 1x1 com canto em (col*100, lin*100)
const grid = { size: 100, distance: 1.5 };
const tok = (id, col, row, size = 1) => ({ id, x: col * 100, y: row * 100, w: size * 100, h: size * 100 });

test("área: esfera de 3 m pega quem está a até 2 quadrados do centro", () => {
	const toks = [tok("a", 5, 5), tok("b", 7, 5), tok("c", 8, 5), tok("d", 6, 7)];
	const ids = wf.tokensInArea({ t: "sphere", x: 550, y: 550, distance: 3 }, toks, grid);
	assert.deepEqual(ids.sort(), ["a", "b"], "d fica a 2,2 quadrados na diagonal");
});

test("área: cone para a direita não pega quem está atrás", () => {
	const toks = [tok("frente", 7, 5), tok("diag", 8, 6), tok("atras", 3, 5), tok("longe", 12, 5)];
	const ids = wf.tokensInArea({ t: "cone", x: 550, y: 550, direction: 0, distance: 6, angle: 90 }, toks, grid);
	assert.deepEqual(ids.sort(), ["diag", "frente"]);
});

test("área: linha de 9 m para baixo pega só a coluna", () => {
	const toks = [tok("a", 5, 6), tok("b", 5, 10), tok("lado", 6, 7), tok("fim", 5, 12)];
	const ids = wf.tokensInArea({ t: "line", x: 550, y: 550, direction: 90, distance: 9 }, toks, grid);
	assert.deepEqual(ids.sort(), ["a", "b"]);
});

test("área: criatura grande conta se qualquer quadrado dela estiver dentro; exclusão do conjurador", () => {
	const toks = [tok("grande", 8, 4, 2), tok("eu", 5, 5)];
	const ids = wf.tokensInArea({ t: "emanation", x: 550, y: 550, distance: 4.5 }, toks, grid, { exclude: ["eu"] });
	assert.deepEqual(ids, ["grande"]);
});

test("hitTargets: rajada devolve só quem foi atingido, com crítico", () => {
	const hr = { attackResults: [{ hit: true, actorUuid: "A", isCritical: true }, { hit: false, actorUuid: "B" }, { hit: true, actorUuid: "C" }] };
	assert.deepEqual(wf.hitTargets(hr), [{ uuid: "A", critical: true }, { uuid: "C", critical: false }]);
	assert.deepEqual(wf.hitTargets({ hit: true, actorUuid: "X", isCritical: false }), [{ uuid: "X", critical: false }]);
	assert.deepEqual(wf.hitTargets(null), []);
});

test("macros por etapa: texto e lista", () => {
	assert.deepEqual(wf.macrosFor("postDamage|Sangrar; cast|Brilho\nFinal", "postDamage"), ["Sangrar"]);
	assert.deepEqual(wf.macrosFor("postDamage|Sangrar; cast|Brilho\nFinal", "postApply"), ["Final"]);
	assert.deepEqual(wf.macrosFor([{ stage: "cast", macro: "X" }], "cast"), ["X"]);
	assert.deepEqual(wf.macrosFor(null, "cast"), []);
});

test("expressões @ dos efeitos usam os dados do conjurador", () => {
	const data = { attributes: { pre: { value: 3 } }, ritual: { DT: 18 } };
	assert.equal(wf.evalExpression("@attributes.pre.value * 2", data), "6");
	assert.equal(wf.evalExpression("@ritual.DT", data), "18");
	assert.equal(wf.evalExpression("1d6+@attributes.pre.value", data), "1d6+3");
	assert.equal(wf.evalExpression("@nada", data), "0");
	assert.equal(wf.evalExpression("sem arroba", data), "sem arroba");
	assert.equal(wf.evalExpression("@x; alert(1)", { x: 1 }), "1; alert(1)", "texto que não é conta fica como está");
});

test("effectData monta o Efeito Ativo com duração, cena e vínculo de sustentação", () => {
	const e = wf.effectData({ name: "Forma", changes: [["flags.op-dossie.attack.bonus", "@b"]], rounds: 2, scene: true }, { origin: "Item.x", data: { b: 5 }, sustainedBy: "Actor.a|i1" });
	assert.equal(e.changes[0].value, "5");
	assert.equal(e.changes[0].mode, 2);
	assert.equal(e.duration.rounds, 2);
	assert.deepEqual(e.flags["op-dossie"].expires, ["combatEnd"]);
	assert.equal(e.flags["op-dossie"].sustainedBy, "Actor.a|i1");
	assert.equal(wf.effectData(null), null);
});

test("plano de ritual caseiro salvo no item", () => {
	const p = wf.ritualPlan("Meu Ritual", "normal", { custom: { n: { dmg: [["2d6", "fire"]], res: "Reflexos reduz à metade", area: { t: "cone", d: 9 } } }, ritual: null });
	assert.ok(p.known);
	assert.equal(p.save.skill, "reflexes");
	assert.equal(p.save.mode, "half");
	assert.equal(wf.outcome(p, true).half, true);
	assert.equal(wf.damageParts(p.dmg)[0].type, "fireDamage");
});
