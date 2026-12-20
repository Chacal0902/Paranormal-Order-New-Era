// v0.6: registro das fichas mesmo com a fila de registros do Foundry, e dados das fichas-documento.
import test from "node:test";
import assert from "node:assert/strict";
import { fileNumber, sheetMode, threatLevel, pct, buildThreatDoc } from "../scripts/logic/sheet-doc.mjs";

const hooks = {};
const registered = [];
globalThis.Hooks = { on: (n, f) => (hooks[n] ??= []).push(f), once: (n, f) => (hooks[n] ??= []).push(f), call: () => true, callAll: async (n, ...a) => { for (const f of hooks[n] ?? []) await f(...a); } };
// Como no Foundry real: durante o init o CONFIG.Actor.sheetClasses ainda está vazio (registros ficam numa fila).
globalThis.CONFIG = { Actor: { sheetClasses: {}, documentClass: class { prepareDerivedData() {} } }, Item: { documentClass: class {} }, statusEffects: [], specialStatusEffects: {}, op: {} };
const settings = { defaultSheet: true, defaultThreatSheet: true, sheetFx: true, conditions: false, argon: false, threatPanel: true };
globalThis.game = {
  system: { id: "ordemparanormal" }, modules: new Map([["op-dossie", {}], ["op-dossie-arquivos", { active: true }]]),
  settings: { register: () => {}, get: (s, k) => settings[k] ?? null }, i18n: { localize: (k) => k, has: () => false, format: (k) => k },
  user: { isGM: true, targets: new Set() }, users: { activeGM: { isSelf: true } },
};
globalThis.document = { body: { classList: { set: new Set(), toggle(c, on) { on ? this.set.add(c) : this.set.delete(c); } } } };
globalThis.foundry = {
  utils: { deepClone: structuredClone, hasProperty: () => false, setProperty: () => {}, getProperty: () => undefined, mergeObject: Object.assign },
  documents: { collections: { Actors: { registerSheet(scope, cls, opts) { registered.push({ scope, cls, opts }); } } } },
  applications: { handlebars: { loadTemplates: () => {} }, api: {}, ux: {} },
};
class OrdemActorSheet { static DEFAULT_OPTIONS = { actions: {} }; static PARTS = {}; }
class OrdemThreatSheet {
  static DEFAULT_OPTIONS = { actions: {} };
  static PARTS = { threat: { id: "sheet", template: "systems/ordemparanormal/templates/threat/actor-threat-sheet.hbs" }, attacks: { id: "attacks", template: "x" } };
  async _prepareContext() { return { system: this.document.system }; }
}

await import("../scripts/main.mjs");
// O sistema registra as fichas dele dentro do próprio init (antes do nosso).
foundry.documents.collections.Actors.registerSheet("ordemparanormal", OrdemActorSheet, { types: ["agent"], makeDefault: true });
foundry.documents.collections.Actors.registerSheet("ordemparanormal", OrdemThreatSheet, { types: ["threat"], makeDefault: true });
await Hooks.callAll("init");
await Hooks.callAll("ready");

test("registra Agente e Dossiê de Criatura mesmo com CONFIG.Actor.sheetClasses vazio no init", () => {
  const mine = registered.filter((r) => r.scope === "op-dossie");
  assert.equal(mine.length, 2);
  const agent = mine.find((r) => r.opts.types[0] === "agent");
  const threat = mine.find((r) => r.opts.types[0] === "threat");
  assert.ok(agent.cls.prototype instanceof OrdemActorSheet);
  assert.ok(threat.cls.prototype instanceof OrdemThreatSheet);
  assert.equal(agent.opts.makeDefault, true);
  assert.equal(threat.opts.makeDefault, true);
  assert.equal(threat.cls.PARTS.threat.template, "modules/op-dossie/templates/threat/header.hbs");
  assert.equal(threat.cls.PARTS.attacks.template, "x", "mantém as outras partes do sistema");
});

test("liga a classe opd-art quando o pacote de arte está ativo", () => {
  assert.ok(document.body.classList.set.has("opd-art"));
  assert.ok(!document.body.classList.set.has("opd-nofx"));
});

test("Dossiê de Criatura: contexto e troca de modo", async () => {
  const Cls = registered.find((r) => r.scope === "op-dossie" && r.opts.types[0] === "threat").cls;
  const flags = {};
  const sheet = Object.create(Cls.prototype);
  sheet.document = {
    id: "abc", isOwner: true, flags, prototypeToken: { disposition: -1 },
    system: { elements: { main: "blood" }, attributes: { hp: { value: 50, max: 200 }, vd: { value: 120 } }, details: { creatureType: "creature" }, disturbingPresence: { dt: 20 } },
    async setFlag(s, k, v) { (flags[s] ??= {})[k] = v; },
  };
  const ctx = await sheet._prepareContext({});
  assert.equal(ctx.opdDoc.mode, "creature");
  assert.equal(ctx.opdDoc.element, "blood");
  assert.equal(ctx.opdDoc.hpPct, 25);
  assert.equal(ctx.opdDoc.vdLevel, 3);
  await Cls.DEFAULT_OPTIONS.actions.opdSheetMode.call(sheet);
  assert.equal(flags["op-dossie"].sheetMode, "person");
});

test("modo da ficha: marcação, disposição amistosa e tipo", () => {
  assert.equal(sheetMode({ disposition: 1 }), "ally");
  assert.equal(sheetMode({ disposition: -1, creatureType: "person" }), "person");
  assert.equal(sheetMode({ disposition: 1, flag: "creature" }), "creature");
  assert.equal(sheetMode({}), "creature");
});

test("número de arquivo estável e nível de ameaça", () => {
  assert.equal(fileNumber("abc", "AG"), fileNumber("abc", "AG"));
  assert.match(fileNumber("xyz", "AM"), /^AM-[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.notEqual(fileNumber("a"), fileNumber("b"));
  assert.deepEqual([0, 20, 40, 100, 200, 400].map((v) => threatLevel(v).level), [0, 1, 2, 3, 4, 5]);
  assert.equal(pct(5, 0), 0);
  assert.equal(pct(300, 200), 100);
});

test("aliado esconde Presença Perturbadora sem DT e mostra textos próprios", () => {
  const d = buildThreatDoc({ id: "x", mode: "ally", system: { disturbingPresence: { dt: 0 } } });
  assert.equal(d.hidePresence, true);
  assert.equal(d.title, "Registro de Aliado");
  assert.match(d.fileNo, /^AL-/);
  assert.equal(d.nextMode, "creature");
  assert.equal(buildThreatDoc({ id: "x", mode: "ally", system: { disturbingPresence: { dt: 15 } } }).hidePresence, false);
  assert.equal(buildThreatDoc({ id: "x", mode: "creature", system: {} }).element, "none");
  assert.equal(buildThreatDoc({ id: "x", mode: "creature", system: {} }).attrs.length, 5);
});
