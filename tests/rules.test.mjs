import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../scripts/logic/rules.mjs";
import * as C from "../scripts/logic/conditions.mjs";

test("custo de ritual por círculo e formas", () => {
  assert.equal(R.ritualCost({ circle: 1 }), 1);
  assert.equal(R.ritualCost({ circle: 2 }), 3);
  assert.equal(R.ritualCost({ circle: 3 }), 6);
  assert.equal(R.ritualCost({ circle: 4 }), 10);
  assert.equal(R.ritualCost({ circle: 1, form: "student" }), 3);
  assert.equal(R.ritualCost({ circle: 1, form: "true" }), 6);
  assert.equal(R.ritualCost({ circle: 2, form: "true" }), 10);
  assert.equal(R.ritualCost({ circle: 4, form: "student" }), 10);
  assert.equal(R.ritualCost({ circle: 1, form: "student", formExtra: 4 }), 5);
  assert.equal(R.ritualCost({ circle: 2, broken: true }), 4);
  assert.equal(R.ritualCost({ circle: 5 }), 0);
});

test("custo de habilidade com Alquebrado", () => {
  assert.equal(R.abilityCost({ cost: 2 }), 2);
  assert.equal(R.abilityCost({ cost: 2, broken: true }), 3);
  assert.equal(R.abilityCost({ cost: 0, broken: true }), 0);
});

test("limite de PE por rodada", () => {
  assert.deepEqual(R.checkSpend({ cost: 3, current: 10, perRound: 2 }).reason, "limit");
  assert.equal(R.checkSpend({ cost: 3, current: 2, perRound: 5 }).reason, "insufficient");
  assert.equal(R.checkSpend({ cost: 2, current: 10, perRound: 4, spentThisRound: 2 }).ok, true);
  assert.equal(R.checkSpend({ cost: 3, current: 10, perRound: 4, spentThisRound: 2 }).reason, "limit");
  assert.equal(R.checkSpend({ cost: 9, current: 10, perRound: 4, enforceLimit: false }).ok, true);
});

test("dados: atributo, penalidade e zero", () => {
  assert.deepEqual(R.dicePool(3), { number: 3, keep: "kh", effective: 3 });
  assert.deepEqual(R.dicePool(1), { number: 1, keep: null, effective: 1 });
  assert.deepEqual(R.dicePool(0), { number: 2, keep: "kl", effective: 0 });
  assert.deepEqual(R.dicePool(2, { penalty: 2 }), { number: 2, keep: "kl", effective: 0 });
  assert.deepEqual(R.dicePool(1, { penalty: 2 }), { number: 3, keep: "kl", effective: -1 });
  assert.equal(R.dicePool(2, { bonus: 1 }).number, 3);
});

test("interlúdio", () => {
  assert.deepEqual(R.restRecovery({ action: "sleep", perRound: 4 }), { PV: 4, PE: 4 });
  assert.deepEqual(R.restRecovery({ action: "sleep", perRound: 4, quality: "poor" }), { PV: 2, PE: 2 });
  assert.deepEqual(R.restRecovery({ action: "relax", perRound: 3, quality: "luxury" }), { SAN: 9 });
  assert.deepEqual(R.restRecovery({ action: "relax", perRound: 3, withoutSanity: true }), { PD: 3 });
  assert.deepEqual(R.restRecovery({ action: "sleep", perRound: 1, quality: "poor" }), { PV: 1, PE: 1 });
  const r = R.applyRecovery({ PV: { value: 8, max: 10 }, PE: { value: 1, max: 6 } }, { PV: 4, PE: 4 });
  assert.deepEqual(r.update, { "system.PV.value": 10, "system.PE.value": 5 });
  assert.deepEqual(r.gained, { PV: 2, PE: 4 });
});

test("condições automáticas por PV/SAN", () => {
  assert.deepEqual([...R.thresholdStatuses({ PV: { value: 10, max: 20 }, SAN: { value: 20, max: 20 } })], ["injured"]);
  assert.deepEqual([...R.thresholdStatuses({ PV: { value: 0, max: 20 }, SAN: { value: 0, max: 20 } })].sort(), ["disturbed", "dying", "injured", "maddening"]);
  assert.deepEqual([...R.thresholdStatuses({ PV: { value: 11, max: 20 }, SAN: { value: 0, max: 20 }, withoutSanity: true })], []);
});

test("condições: expansão e penalidades", () => {
  assert.deepEqual([...C.expandConditions(["exhausted"])].sort(), ["debilitated", "exhausted", "slowed", "vulnerable"]);
  assert.equal(C.conditionPenalty(["shaken"], { type: "attribute", attribute: "dex" }).dice, 1);
  assert.equal(C.conditionPenalty(["frightened"], { type: "attribute", attribute: "dex" }).dice, 0);
  assert.equal(C.conditionPenalty(["frightened"], { type: "skill", attribute: "dex", skill: "stealth" }).dice, 2);
  assert.equal(C.conditionPenalty(["fatigued", "shaken"], { type: "skill", attribute: "str", skill: "athleticism" }).dice, 2);
  assert.equal(C.conditionPenalty(["stunned"], { type: "skill", attribute: "dex", skill: "reflexes" }).dice, 1);
  assert.equal(C.conditionDefense(["flatfooted"]), -5);
  assert.equal(C.conditionDefense(["unconscious"]), -10);
  assert.equal(C.conditionDefense(["exhausted", "flatfooted"]), -7);
  assert.equal(C.conditionSpeed(["grappled"]), "zero");
  assert.equal(C.conditionSpeed(["fatigued"]), null);
  assert.equal(C.conditionSpeed(["exhausted"]), "half");
  assert.equal(C.adjustSpeed(9, "half"), 4.5);
  assert.equal(C.adjustSpeed(12, "half"), 6);
  assert.equal(C.adjustSpeed(7.5, "half"), 3);
  assert.equal(C.conditionCostPlus(["broken"]), 1);
  assert.equal(C.escalation("weak", new Set(["weak"])), "debilitated");
  assert.equal(C.escalation("weak", new Set()), null);
  for (const c of C.CONDITIONS) for (const s of c.implies ?? []) assert.ok(C.CONDITION_MAP[s], `${c.id} -> ${s}`);
});

import { buildAgentView } from "../scripts/logic/viewmodel.mjs";
import { sampleAgent } from "./sample-agent.mjs";

test("view model da ficha", () => {
  const v = buildAgentView({ actor: sampleAgent(), settings: { withoutSanity: false, progressRule: 1 }, spent: { value: 1 } });
  assert.equal(v.resources.map((r) => r.key).join(","), "PV,SAN,PE");
  assert.equal(v.attributes.length, 5);
  assert.equal(v.attributes[0].abbr, "AGI");
  assert.equal(v.effort.left, v.effort.perRound - 1);
  assert.ok(v.skills.find((s) => s.key === "occultism").trained);
  assert.equal(v.skills.at(-1).key, "freeSkill");
  assert.equal(v.rituals[0].circle, 1);
  assert.equal(v.rituals[0].items[0].element, "blood");
  assert.ok(v.conditions.find((c) => c.id === "vulnerable" && c.implied));
  assert.equal(v.broken, false);
  const v2 = buildAgentView({ actor: { ...sampleAgent(), statuses: ["broken"] }, settings: { withoutSanity: true } });
  assert.equal(v2.resources.map((r) => r.key).join(","), "PV,PD");
  assert.equal(v2.rituals[0].items[0].cost, 2);
  assert.equal(v2.costKey, "PD");
});

import { findRitual, toSystemData, RITUALS } from "../scripts/logic/ritual-data.mjs";

test("dados dos rituais dos livros", () => {
  assert.ok(RITUALS.length >= 95);
  const a = findRitual("amaldicoar arma");
  assert.deepEqual([a.circle, a.student.extra, a.student.requires, a.true.extra, a.true.requires, a.true.affinity], [1, 2, 2, 5, 3, true]);
  assert.equal(findRitual("Zerar Entropia").true.extra, 11);
  assert.equal(findRitual("Esfolar").book, "SaH");
  for (const r of RITUALS) {
    assert.ok([1, 2, 3, 4].includes(r.circle), r.name);
    assert.ok(r.elements.length >= 1, r.name);
  }
  const s = toSystemData(findRitual("Decadência"));
  assert.deepEqual([s.circle, s.element, s.execution, s.range, s.duration, s.skillResis, s.resistance, s.studentForm], [1, "death", "default", "touch", "instantaneous", "resilience", "reducesByHalf", true]);
  assert.equal(toSystemData(findRitual("Arma Atroz")).duration, "sustained");
  assert.equal(findRitual("Arma Atroz").sustained, true);
});

test("círculo por NEX, concentração e elementos", () => {
  assert.equal(R.maxCircleForNex(20), 1);
  assert.equal(R.maxCircleForNex(25), 2);
  assert.equal(R.maxCircleForNex(55), 3);
  assert.equal(R.maxCircleForNex(99), 4);
  assert.equal(R.concentrationDT(6, "bad"), 21);
  assert.equal(R.concentrationDT(6, "terrible"), 26);
  assert.equal(R.concentrationDT(6, "normal"), null);
  assert.equal(R.formAllowed({ extra: 5, requires: 3 }, { maxCircle: 2 }).reason, "circle");
  assert.equal(R.formAllowed({ extra: 5, requires: 3, affinity: true }, { maxCircle: 3, affinity: "blood", elements: ["death"] }).reason, "affinity");
  assert.equal(R.formAllowed({ extra: 5, requires: 3, affinity: true }, { maxCircle: 3, affinity: "death", elements: ["death"] }).ok, true);
  assert.equal(R.elementMatchup("blood", "knowledge"), -2);
  assert.equal(R.elementMatchup("blood", "blood"), 2);
  assert.equal(R.elementMatchup("fear", "blood"), 0);
});

test("interlúdio completo com pratos e grupo", () => {
  // NEX 35% → limite 7 (exemplo do livro: 7 PV e 7 PE)
  assert.deepEqual(R.interludeGains({ actions: ["sleep"], perRound: 7 }).gains, { PV: 7, PE: 7 });
  assert.deepEqual(R.interludeGains({ actions: ["sleep"], perRound: 4, quality: "comfortable", dish: "nutritious" }).gains, { PV: 12, PE: 8 });
  assert.deepEqual(R.interludeGains({ actions: ["relax"], perRound: 4, dish: "favorite", relaxGroup: 3 }).gains, { SAN: 8 });
  assert.deepEqual(R.interludeGains({ actions: ["exercise", "read"], perRound: 4 }).extras, { exercise: 1, read: 1 });
  assert.deepEqual(R.interludeGains({ actions: ["sleep", "sleep"], perRound: 2 }).gains, { PV: 2, PE: 2 }, "só dorme uma vez");
});
