// Testes da v0.3: bestiário, motor de efeitos e Oficina (funções puras).
import test from "node:test";
import assert from "node:assert/strict";
import { THREATS, toThreatData, findThreat, diceLabel, attrForDice, encounterDifficulty, filterThreats } from "../scripts/logic/threat-data.mjs";
import { testMods, attackMods, adjustCritical, adjustDamageFormula, incomingDamage, expiringEffects, effectKeys } from "../scripts/logic/effects.mjs";
import { itemBonuses, actorChanges, doubleMargin, upgradesFor, itemKind, MODIFICATIONS, CURSES } from "../scripts/logic/workshop.mjs";

test("bestiário: todas as ameaças dos dois livros com números completos", () => {
	assert.equal(THREATS.filter((t) => t.book !== "TM").length, 96);
	assert.equal(THREATS.filter((t) => t.book === "LR").length, 65);
	assert.equal(THREATS.filter((t) => t.type === "creature" && t.book !== "TM").length, 62);
	const ids = new Set(THREATS.map((t) => t.id));
	assert.equal(ids.size, THREATS.length, "ids únicos");
	for (const t of THREATS.filter((x) => x.book !== "TM")) {
		assert.ok(t.hp > 0, `${t.name} PV`);
		assert.ok(t.page > 0, `${t.name} página`);
		assert.ok(["creature", "person", "animal"].includes(t.type), `${t.name} tipo`);
		if (t.type === "creature") {
			assert.ok(t.presence?.dt > 0, `${t.name} Presença`);
			assert.ok(t.elements.length > 0, `${t.name} elemento`);
		}
		for (const a of t.actions) for (const k of a.attacks) assert.match(k.damage, /^\d+d\d+([+-]\d+)?$|^\d+$/, `${t.name}: ${k.name}`);
	}
	// sem texto descritivo do livro nos dados
	const json = JSON.stringify(THREATS.filter((x) => x.book !== "TM"));
	assert.ok(json.length < 100000);
	assert.ok(!/@[a-z0-9-]+\.(com|br)/i.test(json));
});

test("bestiário: Zumbi de Sangue Bestial vira ficha de Ameaça do sistema", () => {
	const t = findThreat("Zumbi de Sangue Bestial");
	assert.equal(t.vd, 100);
	assert.equal(t.page, 203);
	const d = toThreatData(t);
	assert.equal(d.type, "threat");
	assert.equal(d.system.attributes.hp.max, 200);
	assert.equal(d.system.defense.value, 23);
	assert.equal(d.system.disturbingPresence.dt, 20);
	assert.equal(d.system.disturbingPresence.mentalDamage, "4d6");
	assert.equal(d.system.disturbingPresence.immuneNex, 45);
	assert.equal(d.system.elements.main, "blood");
	assert.equal(d.system.skills.resilience.degree.override, 10);
	assert.deepEqual(d.system.skills.resilience.attr, ["vit"]);
	assert.equal(d.system.skills.fighting.degree.override, 15);
	assert.equal(d.system.skills.freeSkill.name, "Furtividade");
	assert.equal(d.system.resistances.bloodDamage.value, 10);
	assert.equal(d.system.resistances.ballisticDamage.value, 5);
	assert.equal(d.system.resistances.deathDamage.vulnerable, true);
	assert.equal(d.system.traits.blindsight, true);
	const bite = d.items.find((i) => i.name === "Mordida de Sangue");
	assert.equal(bite.system.formulas.damage.formula, "2d10+5");
	assert.equal(bite.system.formulas.damage.type, "piercingDamage");
	assert.equal(bite.system.formulas.attack.skill, "fighting");
	assert.equal(bite.system.formulas.attack.attr, "str");
	const claws = d.items.find((i) => i.name === "Garras de Sangue");
	assert.equal(claws.system.numberOfAttacks, 2);
	assert.ok(d.items.some((i) => i.type === "ability" && i.name === "Furtivo e Letal"));
	assert.equal(d.prototypeToken.width, 2);
});

test("bestiário: NPC com arma de fogo, crítico e bônus de ataque", () => {
	const d = toThreatData(findThreat("Assassino"));
	const pistol = d.items.find((i) => i.name === "Pistola");
	assert.equal(pistol.system.critical, "16/x4");
	assert.equal(pistol.system.formulas.attack.skill, "aim");
	assert.equal(pistol.system.types.rangeType.name, "ranged");
	const faca = d.items.find((i) => i.name === "Faca");
	// teste do livro 4O+17 com Luta +17
	assert.equal(Number(faca.system.formulas.attack.bonus || 0) + d.system.skills.fighting.degree.override, 17);
	assert.equal(d.flags["op-dossie"].extraSkills.length, 2);
});

test("bestiário: dados negativos e utilidades", () => {
	assert.equal(diceLabel([2, 10]), "2O+10");
	assert.equal(diceLabel([1, 0]), "O");
	assert.equal(diceLabel([-2, 0]), "–2O");
	assert.deepEqual(attrForDice({ dex: 3, str: 2, int: 0, pre: 0, vit: 1 }, -2, "pre"), { attr: "pre", exact: true });
	assert.deepEqual(attrForDice({ dex: 1, str: 1, int: 1, pre: 1, vit: 1 }, 4, "dex"), { attr: "dex", exact: false });
	const anarq = toThreatData(findThreat("Anárquico"));
	assert.equal(anarq.system.attributes.pre.value, 0); // –2O em Vontade: atributo 0
	assert.equal(encounterDifficulty(40, [10, 10, 10, 10]).label, "balanced");
	assert.equal(encounterDifficulty(20, [10, 10, 10, 10]).label, "easy");
	assert.equal(encounterDifficulty(60, [10, 10, 10, 10]).label, "hard");
	assert.equal(encounterDifficulty(200, [10, 10, 10, 10]).label, "deadly");
	assert.ok(filterThreats({ element: "energy", type: "creature" }).every((t) => t.elements.includes("energy")));
	assert.ok(filterThreats({ q: "zumbi" }).length >= 2);
});

test("efeitos: testes, ataques, crítico e dano", () => {
	const bag = { dice: { all: 1, stealth: 1, attr: { str: 1 } }, bonus: { all: 2, stealth: 3 }, attack: { bonus: 2, melee: 1, dice: 1 }, crit: { margin: 2, mult: 1 } };
	assert.deepEqual(testMods(bag, { skill: "stealth", attribute: "dex" }), { dice: 2, bonus: 5 });
	assert.deepEqual(testMods(bag, { attribute: "str" }), { dice: 2, bonus: 0 });
	assert.deepEqual(attackMods(bag, { melee: true, skill: "fighting" }), { dice: 2, bonus: 5, margin: 2, mult: 1 });
	assert.equal(adjustCritical("19/x3", { margin: 2, mult: 1 }), "17/x4");
	assert.equal(adjustCritical("20", {}), "20/x2");
	assert.equal(adjustCritical("x3", { margin: 2 }), "18/x3");
	assert.equal(adjustDamageFormula("2d10+5", { dice: 1, bonus: 2 }), "3d10+5+2");
	assert.equal(adjustDamageFormula("d6", { dice: 1 }), "2d6");
	assert.equal(adjustDamageFormula("1d8", { extra: "2d6" }), "1d8+2d6");
});

test("efeitos: imunidade, vulnerabilidade e RD", () => {
	assert.deepEqual(incomingDamage(10, "fireDamage", { bag: { immune: { fireDamage: 1 } } }), { amount: 0, extraRD: 0, notes: ["immune"] });
	const res = { deathDamage: { vulnerable: true, immune: false }, bloodDamage: { immune: true } };
	assert.equal(incomingDamage(10, "deathDamage", { threatRes: res }).amount, 20);
	assert.equal(incomingDamage(10, "bloodDamage", { threatRes: res }).amount, 0);
	const r = incomingDamage(10, "cuttingDamage", { bag: { rd: { all: 1, physical: 2, cuttingDamage: 3 } } });
	assert.equal(r.extraRD, 6);
	assert.equal(incomingDamage(10, "energyDamage", { bag: { rd: { physical: 2 } } }).extraRD, 0);
	const effs = [{ id: "a", flags: { "op-dossie": { expires: ["turnEnd", "isDamaged"] } } }, { id: "b", flags: { "op-dossie": { expires: "nextTest" } } }, { id: "c", flags: {} }];
	assert.deepEqual(expiringEffects(effs, "turnEnd").map((e) => e.id), ["a"]);
	assert.deepEqual(expiringEffects(effs, "nextTest").map((e) => e.id), ["b"]);
	const keys = effectKeys().map((k) => k.key);
	assert.ok(keys.includes("flags.op-dossie.rd.physical"));
	assert.ok(keys.includes("flags.op-dossie.dice.stealth"));
	assert.equal(new Set(keys).size, keys.length);
});

test("oficina: modificações e maldições do livro", () => {
	assert.equal(MODIFICATIONS.length, 19);
	assert.equal(CURSES.length, 33);
	const b = itemBonuses(["certeira", "cruel", "perigosa", "lancinante", "energetica"]);
	assert.equal(b.attack, 2);
	assert.equal(b.damage, 2);
	assert.equal(b.margin, 2);
	assert.deepEqual(b.extras[0], { formula: "1d8", type: "bloodDamage", crit: true, source: "Lancinante" });
	assert.equal(b.spend[0].cost, 2);
	assert.equal(b.spend[0].attack, 5);
	assert.equal(doubleMargin(19), 17); // exemplo do livro: fuzil de caça predador
	assert.equal(doubleMargin(18), 15);
	assert.equal(doubleMargin(20), 19);
	assert.deepEqual(actorChanges("cinetica", { heavy: true }), [
		{ key: "system.defense.value", mode: 2, value: "2" },
		{ key: "flags.op-dossie.rd.physical", mode: 2, value: "5" },
	]);
	assert.deepEqual(actorChanges("pujanca"), [{ key: "system.attributes.str.value", mode: 2, value: "1" }]);
	assert.deepEqual(actorChanges("vitalidade"), [{ key: "system.PV.bonus", mode: 2, value: "15" }]);
	const pistol = { type: "armament", name: "Pistola", system: { proficiency: "tactical", types: { rangeType: { name: "ranged" }, ammunitionType: "bullets" } } };
	const knife = { type: "armament", name: "Faca", system: { types: { rangeType: { name: "melee" } } } };
	assert.equal(itemKind(pistol), "firearm");
	assert.equal(itemKind(knife), "melee");
	assert.ok(upgradesFor(pistol).some((u) => u.id === "mira-laser"));
	assert.ok(!upgradesFor(knife).some((u) => u.id === "mira-laser"));
	assert.ok(upgradesFor(knife).some((u) => u.id === "lancinante"));
	assert.ok(upgradesFor({ type: "protection", name: "Proteção Leve", system: {} }).some((u) => u.id === "cinetica"));
});
