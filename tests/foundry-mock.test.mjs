// Testa a camada Foundry do módulo com um Foundry simulado (Node puro, sem navegador).
import test from "node:test";
import assert from "node:assert/strict";

const hooks = {};
const chat = [];
const notes = [];
let dialogAnswer = null;
let confirmAnswer = false;
const registered = [];
const getP = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const setP = (o, p, v) => { const ks = p.split("."); let t = o; for (const k of ks.slice(0, -1)) t = t[k] ??= {}; t[ks.at(-1)] = v; };

globalThis.Hooks = {
  on: (n, f) => (hooks[n] ??= []).push(f),
  once: (n, f) => (hooks[n] ??= []).push(f),
  call: (n, ...a) => { for (const f of hooks[n] ?? []) if (f(...a) === false) return false; return true; },
  callAll: async (n, ...a) => { for (const f of hooks[n] ?? []) await f(...a); },
};
const settings = { automation: true, autoPresence: true, threatPanel: true, argon: true, defaultSheet: true, spendResources: true, effortLimit: "warn", conditions: true, conditionPenalties: true, autoThresholds: true, turnReminders: true, restMult: "0.5/1/2/3" };
const sysSettings = { globalPlayingWithoutSanity: false, globalProgressRules: 1 };
class BaseSheet { static DEFAULT_OPTIONS = { actions: { onRoll() {} } }; static PARTS = {}; }
globalThis.CONFIG = {
  Actor: { sheetClasses: { agent: { "ordemparanormal.OrdemActorSheet": { id: "ordemparanormal.OrdemActorSheet", cls: BaseSheet } } }, documentClass: class { prepareDerivedData() {} async applyDamage(amount, opts = {}) { globalThis.__dmg = { amount, opts }; return { finalDamage: amount - (opts.extraRD || 0) }; } } },
  Item: { documentClass: class {
    getFlag(s, k) { return this.flags?.[s]?.[k]; }
    async rollAttack(o) { const a = this.system.formulas.attack; globalThis.__atk = { bonus: a.bonus, critical: this.system.critical, dice: this.parent.system.attributes[a.attr].value }; return { hitResult: null }; }
    async rollDamage(o) { const d = this.system.formulas.damage; globalThis.__dmgRoll = { formula: d.formula, parts: structuredClone(d.parts), type: d.type }; return {}; }
  } },
  statusEffects: [], specialStatusEffects: {}, op: { dropdownDamageType: {} },
};
globalThis.game = {
  system: { id: "ordemparanormal" },
  modules: new Map([["op-dossie", {}]]),
  settings: { register: () => {}, get: (scope, key) => (scope === "op-dossie" ? settings[key] : sysSettings[key]) },
  i18n: { localize: (k) => k, format: (k, d) => `${k}${JSON.stringify(d)}` },
  user: { isGM: true, character: null, targets: new Set() },
  users: { activeGM: { isSelf: true } },
  combat: null,
};
globalThis.ui = { notifications: { warn: (m) => notes.push(m), info: () => {}, error: () => {} } };
globalThis.ChatMessage = { create: async (d) => chat.push(d), getSpeaker: () => ({}) };
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = 4; return this; } };
globalThis.foundry = {
  utils: { deepClone: (o) => structuredClone(o), hasProperty: (o, p) => getP(o, p) !== undefined, setProperty: setP, getProperty: getP },
  documents: { collections: { Actors: { registerSheet: (scope, cls, opts) => registered.push({ scope, cls, opts }) } } },
  applications: {
    handlebars: { loadTemplates: () => {} },
    api: { DialogV2: { wait: async () => dialogAnswer, confirm: async () => confirmAnswer } },
    ux: { FormDataExtended: class { constructor(f) { this.object = f; } } },
  },
};

function makeActor(sys, statuses = []) {
  const a = {
    name: "Teste", type: "agent", flags: {}, statuses: new Set(statuses), system: structuredClone(sys), uuid: "Actor.x", isOwner: true,
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; },
    async unsetFlag(s, k) { delete this.flags[s]?.[k]; },
    async update(u) { for (const [k, v] of Object.entries(u)) setP(k.startsWith("flags.") ? this : this, k.startsWith("system.") ? k : k, v); await Hooks.callAll("updateActor", this, Object.entries(u).reduce((o, [k, v]) => (setP(o, k, v), o), {})); },
    toggled: [],
    async toggleStatusEffect(id, { active } = {}) { const on = active ?? !this.statuses.has(id); this.toggled.push([id, on]); on ? this.statuses.add(id) : this.statuses.delete(id); },
    items: Object.assign([], { get: (id) => a.items.find((i) => i.id === id) }),
    itemTypes: { class: [] },
    async createEmbeddedDocuments(type, docs) { for (const d of docs) a.items.push({ id: String(a.items.length + 1), ...d }); return docs; },
    rolled: [],
    rollSkill(cfg) { this.rolled.push(cfg); },
    async applyDamage(n) { this.system.PV.value -= n; return { finalDamage: n, blocked: 0 }; },
  };
  return a;
}
const SYS = () => ({ PV: { value: 20, max: 20 }, SAN: { value: 20, max: 20 }, PE: { value: 9, max: 13, perRound: 5 }, PD: { value: 0, max: 0 }, defense: { value: 12, dodge: 14 }, desloc: { value: 9 }, ritual: { DT: 17 } });

await import("../scripts/main.mjs");
await Hooks.callAll("init");
await Hooks.callAll("ready");
const api = game.modules.get("op-dossie").api;

test("registra a ficha Dossiê herdando a do sistema", () => {
  assert.equal(registered.length, 1);
  const { cls, opts } = registered[0];
  assert.ok(cls.prototype instanceof BaseSheet);
  assert.deepEqual(opts.types, ["agent"]);
  assert.equal(opts.makeDefault, true);
  for (const a of ["opdAdjust", "opdUseAbility", "opdCastRitual", "opdToggleCondition", "opdRest", "opdHurt"]) assert.equal(typeof cls.DEFAULT_OPTIONS.actions[a], "function", a);
  assert.ok(cls.PARTS.combat && cls.PARTS.biography.template.startsWith("systems/ordemparanormal"));
});

test("condições viram status do token", () => {
  assert.ok(CONFIG.statusEffects.length >= 39);
  assert.equal(CONFIG.specialStatusEffects.DEFEATED, "dead");
  assert.ok(CONFIG.statusEffects.find((s) => s.id === "shaken" && s.name === "OPD.cond.shaken"));
});

test("Defesa e deslocamento pelas condições", () => {
  const a = makeActor(SYS(), ["exhausted"]);
  CONFIG.Actor.documentClass.prototype.prepareDerivedData.call(a);
  assert.equal(a.system.defense.value, 10);
  assert.equal(a.system.desloc.value, 4.5);
});

test("gasto de PE respeita saldo e limite por rodada", async () => {
  const a = makeActor(SYS());
  game.combat = { id: "c1", round: 1, started: true };
  assert.equal(await api.spendEffort(a, 3), true);
  assert.equal(a.system.PE.value, 6);
  assert.deepEqual(a.flags["op-dossie"].spent, { key: "c1:1", value: 3 });
  confirmAnswer = false;
  assert.equal(await api.spendEffort(a, 3), false, "passa do limite e o mestre recusa");
  assert.equal(a.system.PE.value, 6);
  confirmAnswer = true;
  assert.equal(await api.spendEffort(a, 3), true);
  assert.equal(a.system.PE.value, 3);
  assert.equal(await api.spendEffort(a, 9), false, "sem PE suficiente");
  assert.ok(notes.at(-1).includes("OPD.notEnough"));
  game.combat.round = 2;
  assert.equal(await api.spendEffort(a, 2), true, "rodada nova zera o limite");
  game.combat = null;
});

test("conjurar ritual Discente com Alquebrado", async () => {
  const a = makeActor(SYS(), ["broken"]);
  let rolled = 0;
  const item = { name: "Decadência", system: { circle: 1, element: "death", studentForm: true, trueForm: true }, flags: {}, roll: async () => rolled++ };
  dialogAnswer = { form: "student", extra_student: 2, extra: 0, cond: "normal" };
  chat.length = 0;
  await api.castRitual(a, item);
  assert.equal(a.system.PE.value, 9 - 4); // 1 + 2 (Discente) + 1 (Alquebrado)
  assert.equal(rolled, 1);
  assert.ok(chat.at(-1).content.includes("el-death"));
});

test("usar habilidade gasta o custo", async () => {
  const a = makeActor(SYS());
  const item = { name: "Golpe", system: { cost: 2 }, roll: async () => {} };
  await api.useAbility(a, item);
  assert.equal(a.system.PE.value, 7);
});

test("penalidade de dados das condições no teste", () => {
  const a = makeActor(SYS(), ["shaken", "weak"]);
  const die = { number: 2, modifiers: ["kh"] };
  const roll = { d20: die, data: { attributeId: "str" }, options: { advantageMode: 0 }, attribute: { value: 2 }, resetFormula() { this.reset = true; } };
  Hooks.call("op.postRollConfiguration", [roll], { subject: a, hookNames: ["skill", "abilityCheck", "d20Test", ""], skill: "athleticism" });
  assert.equal(die.number, 2);
  assert.deepEqual(die.modifiers, ["kl"]); // 2 - 2 = 0 → 2d20 pior
  assert.equal(roll.options.opdPenalty.dice, 2);
  const die2 = { number: 3, modifiers: ["kh"] };
  const roll2 = { d20: die2, data: { attributeId: "int" }, options: { advantageMode: 0 }, attribute: { value: 3 }, resetFormula() {} };
  Hooks.call("op.postRollConfiguration", [roll2], { subject: a, hookNames: ["AttributeCheck", "d20Test", ""] });
  assert.equal(die2.number, 2, "Abalado tira 1 dado de qualquer teste");
});

test("condições automáticas por PV e SAN", async () => {
  const a = makeActor(SYS());
  await a.update({ "system.PV.value": 0 });
  assert.ok(a.statuses.has("dying") && a.statuses.has("injured"));
  await a.update({ "system.SAN.value": 8 });
  assert.ok(a.statuses.has("disturbed") && !a.statuses.has("maddening"));
  assert.ok(chat.at(-1).content.includes("OPD.disturbedCard"));
  await a.update({ "system.PV.value": 15 });
  assert.ok(!a.statuses.has("dying") && !a.statuses.has("injured"));
});

test("contador de Morrendo no início do turno", async () => {
  const a = makeActor({ ...SYS(), PV: { value: 0, max: 20 } }, ["dying", "burning"]);
  const combat = { id: "cb", combatants: new Map([["k", { actor: a }]]) };
  for (let i = 0; i < 3; i++) await Hooks.callAll("combatTurnChange", combat, {}, { combatantId: "k" });
  assert.equal(a.flags["op-dossie"].counters.dying, 3);
  assert.ok(a.statuses.has("dead"));
  assert.ok(chat.at(-1).content.includes("OPD.turn.dyingFinal"));
});

test("interlúdio recupera e respeita o máximo", async () => {
  const a = makeActor({ ...SYS(), PV: { value: 10, max: 20 }, PE: { value: 1, max: 13, perRound: 5 }, SAN: { value: 18, max: 20 } });
  await api.runInterlude(a, ["sleep", "relax"], { quality: "comfortable" });
  assert.equal(a.system.PV.value, 20);
  assert.equal(a.system.PE.value, 11);
  assert.equal(a.system.SAN.value, 20);
});

test("conjurar: custo do livro, concentração e sustentado", async () => {
  const a = makeActor({ ...SYS(), NEX: { value: 20 }, PE: { value: 20, max: 20, perRound: 20 } });
  a.itemTypes.class = [{ name: "Ocultista" }];
  a.items.push({ type: "protection", name: "Proteção Leve", system: { using: { state: true } } });
  const item = { id: "z", name: "Arma Atroz", system: { circle: 1, element: "blood", studentForm: true, trueForm: true, duration: "sustained" }, flags: {}, roll: async () => {} };
  // Verdadeiro exige 3º círculo: NEX 20% de ocultista não pode
  dialogAnswer = { form: "true", extra_true: 5, extra: 0, cond: "bad" };
  notes.length = 0;
  await api.castRitual(a, item);
  assert.equal(a.system.PE.value, 20);
  assert.ok(notes.length, "avisou do bloqueio");
  dialogAnswer = { form: "student", extra_student: 2, extra: 0, cond: "bad" };
  await api.castRitual(a, item);
  assert.equal(a.system.PE.value, 20, "Discente exige 2º círculo (NEX 25%)");
  a.system.NEX.value = 25;
  chat.length = 0;
  await api.castRitual(a, item);
  assert.equal(a.system.PE.value, 17);
  assert.ok(chat.at(-1).content.includes("OPD.concentration"));
  assert.ok(chat.at(-1).content.includes('"dt":18'));
  assert.equal(a.flags["op-dossie"].sustained.name, "Arma Atroz");
  // início do turno lembra de manter
  const combat = { id: "cs", combatants: new Map([["k", { actor: a }]]) };
  await Hooks.callAll("combatTurnChange", combat, {}, { combatantId: "k" });
  assert.ok(chat.at(-1).content.includes("data-opd-sustain"));
  await api.sustainRitual(a, true);
  assert.equal(a.system.PE.value, 16);
  await api.sustainRitual(a, false);
  assert.equal(a.flags["op-dossie"].sustained, undefined);
});

test("grimório adiciona rituais preenchidos", async () => {
  const a = makeActor(SYS());
  dialogAnswer = { _q: "", Decadência: true, "Ouvir os Sussurros": true, Esfolar: false };
  await api.grimoire(a);
  assert.equal(a.items.length, 2);
  const d = a.items.find((i) => i.name === "Decadência");
  assert.equal(d.system.circle, 1);
  assert.equal(d.system.element, "death");
  assert.equal(d.system.range, "touch");
  assert.equal(d.flags["op-dossie"].studentExtra, 2);
  assert.ok(d.system.description.includes("p. 129"));
});

test("interlúdio com prato e bônus guardado", async () => {
  const a = makeActor({ ...SYS(), PV: { value: 1, max: 40 }, PE: { value: 0, max: 40, perRound: 4 }, attributes: { vit: { value: 2 }, int: { value: 1 } } });
  await api.runInterlude(a, ["sleep", "exercise"], { quality: "comfortable", dish: "nutritious" });
  assert.equal(a.system.PV.value, 13);
  assert.equal(a.system.PE.value, 8);
  assert.equal(a.flags["op-dossie"].bonusDice.exercise, 1);
});

/* ---------------- v0.3 ---------------- */
const ItemCls = CONFIG.Item.documentClass;
function makeWeapon(actor, extra = {}) {
  const w = Object.assign(new ItemCls(), {
    name: "Faca", type: "armament", parent: actor, flags: {},
    system: { critical: "19", types: { rangeType: { name: "melee" } }, formulas: { attack: { attr: "str", skill: "fighting", bonus: "" }, damage: { formula: "1d4", type: "cuttingDamage", parts: [] } } },
  }, extra);
  return w;
}

test("ataque: Oficina, efeitos e condições entram no teste e voltam ao normal", async () => {
  const a = makeActor({ ...SYS(), attributes: { str: { value: 2 }, dex: { value: 1 } } });
  a.flags["op-dossie"] = { attack: { bonus: 1 }, dice: { all: 1 } };
  const w = makeWeapon(a, { flags: { "op-dossie": { upgrades: ["certeira", "perigosa"] } } });
  await w.rollAttack({});
  assert.equal(globalThis.__atk.bonus, "3");
  assert.equal(globalThis.__atk.critical, "17/x2");
  assert.equal(globalThis.__atk.dice, 3);
  assert.equal(w.system.formulas.attack.bonus, "");
  assert.equal(w.system.critical, "19");
  assert.equal(a.system.attributes.str.value, 2);
  // condição Abalado (−1d20) também vale no ataque
  a.flags["op-dossie"] = {};
  a.statuses.add("shaken");
  await w.rollAttack({});
  assert.equal(globalThis.__atk.dice, 1);
  a.statuses.delete("shaken");
});

test("dano: Cruel, Lancinante e dados extras de efeito", async () => {
  const a = makeActor({ ...SYS(), attributes: { str: { value: 2 } } });
  a.flags["op-dossie"] = { damage: { dice: 1 } };
  const w = makeWeapon(a, { flags: { "op-dossie": { upgrades: ["cruel", "lancinante"] } } });
  await w.rollDamage({});
  assert.equal(globalThis.__dmgRoll.formula, "2d4+2");
  assert.deepEqual(globalThis.__dmgRoll.parts, [["1d8", "bloodDamage"]]);
  w.system.critical = "19/x3";
  await w.rollDamage({ hitResult: { isCritical: true } });
  assert.deepEqual(globalThis.__dmgRoll.parts, [["3d8", "bloodDamage"]]);
  assert.equal(w.system.formulas.damage.formula, "1d4");
});

test("dano recebido: vulnerável dobra, imune zera, Proteção Pesada dá RD 2", async () => {
  const proto = CONFIG.Actor.documentClass.prototype;
  const threat = { type: "threat", name: "Zumbi", isOwner: true, flags: {}, items: [], system: { resistances: { deathDamage: { value: 0, vulnerable: true }, bloodDamage: { value: 10, immune: true } } } };
  await proto.applyDamage.call(threat, 10, { damageType: "deathDamage" });
  assert.equal(globalThis.__dmg.amount, 20);
  await proto.applyDamage.call(threat, 10, { damageType: "bloodDamage" });
  assert.equal(globalThis.__dmg.amount, 0);
  const agent = { type: "agent", name: "Ag", isOwner: true, flags: {}, items: [{ type: "protection", name: "Proteção Pesada", system: { using: { state: true } } }], system: {} };
  await proto.applyDamage.call(agent, 10, { damageType: "ballisticDamage" });
  assert.equal(globalThis.__dmg.opts.extraRD, 2);
  // quem não é dono só repassa (o mestre ajusta pelo socket)
  await proto.applyDamage.call({ ...threat, isOwner: false }, 10, { damageType: "deathDamage" });
  assert.equal(globalThis.__dmg.amount, 10);
});

test("testes: dados do livro para ameaças e bônus de efeitos", async () => {
  const threat = makeActor({ attributes: { pre: { value: 1 } } });
  threat.type = "threat";
  threat.statuses = new Set();
  threat.flags["op-dossie"] = { bookDice: { will: 3 }, bonus: { will: 2 } };
  const terms = [];
  const roll = { d20: { number: 1, modifiers: [] }, options: {}, data: { attributeId: "pre" }, attribute: { value: 1 }, terms, resetFormula() {} };
  globalThis.foundry.dice = { terms: { OperatorTerm: class { constructor(o) { Object.assign(this, o); } }, NumericTerm: class { constructor(o) { Object.assign(this, o); } } } };
  await Hooks.callAll("op.postRollConfiguration", [roll], { subject: threat, hookNames: ["skill"], skill: "will" });
  assert.equal(roll.d20.number, 3);
  assert.deepEqual(roll.d20.modifiers, ["kh"]);
  assert.equal(terms.at(-1).number, 2);
});

test("Argon: adaptador registra painéis de Ordem Paranormal", async () => {
  class Comp { get actor() { return globalThis.__argonActor; } }
  const defs = {};
  const CoreHUD = {
    ARGON: {
      PORTRAIT: { PortraitPanel: class extends Comp { async _getButtons() { return [{ id: "a" }, { id: "min" }]; } } },
      DRAWER: { DrawerPanel: class extends Comp {}, DrawerButton: class { constructor(b) { this.b = b; } } },
      MAIN: { ActionPanel: class extends Comp {}, BUTTONS: { ItemButton: class extends Comp { constructor({ item }) { super(); this.item = item; } }, ButtonPanelButton: class extends Comp {}, ActionButton: class extends Comp {} }, BUTTON_PANELS: { ButtonPanel: class { constructor(o) { this.o = o; } } } },
      MovementHud: class extends Comp {}, WeaponSets: class extends Comp {}, PREFAB: { PassTurnPanel: class {} },
    },
    definePortraitPanel: (c) => (defs.portrait = c), defineDrawerPanel: (c) => (defs.drawer = c), defineMainPanels: (c) => (defs.main = c),
    defineMovementHud: (c) => (defs.move = c), defineWeaponSets: (c) => (defs.sets = c), defineSupportedActorTypes: (t) => (defs.types = t),
  };
  await Hooks.callAll("argonInit", CoreHUD);
  assert.deepEqual(defs.types, ["agent", "threat"]);
  assert.equal(defs.main.length, 6);
  const a = makeActor({ ...SYS(), NEX: { value: 35 }, attributes: { dex: { value: 2 }, str: { value: 1 }, int: { value: 1 }, pre: { value: 3 }, vit: { value: 1 } }, skills: { will: { attr: ["pre"], degree: { value: 5 }, value: 0, label: "Vontade" } } });
  a.items.push(makeWeapon(a, { id: "w1" }), { id: "r1", name: "Decadência", type: "ritual", system: { execution: "default", circle: 1 } }, { id: "h1", name: "Reação", type: "ability", system: { activation: "reaction" } });
  globalThis.__argonActor = a;
  const portrait = new defs.portrait();
  assert.equal(portrait.description, "NEX 35%");
  const stats = await portrait.getStatBlocks();
  assert.deepEqual(stats.map((s) => s[0].text), ["PV", "SAN", "PE", "Def"]);
  const [Standard, Movement, Full, Reaction] = defs.main;
  const std = await new Standard()._getButtons();
  assert.equal(std[0].item.name, "Faca");
  assert.equal(std.length, 2); // arma + painel de rituais
  const rea = await new Reaction()._getButtons();
  assert.equal(rea.length, 2); // habilidades de reação + esquiva
  const move = new defs.move();
  globalThis.canvas = { scene: { dimensions: { distance: 1.5 } } };
  assert.equal(move.movementMax, 6);
  const drawer = new defs.drawer();
  const cats = drawer.categories;
  assert.equal(cats[0].buttons.length, 5);
  assert.equal(cats[1].buttons.length, 1);
});

test("Bestiário importa para a pasta e Presença Perturbadora vai ao chat", async () => {
  const created = [];
  globalThis.game.folders = { find: () => ({ id: "F1" }) };
  globalThis.Actor = { createDocuments: async (d) => { created.push(...d); return d; } };
  await api.importThreats([api.threats.find((t) => t.name === "Zumbi de Sangue")]);
  assert.equal(created[0].folder, "F1");
  assert.equal(created[0].system.disturbingPresence.dt, 15);
  const threat = { name: "Zumbi de Sangue", type: "threat", system: created[0].system };
  await api.presence(threat);
  assert.ok(chat.at(-1).content.includes('data-opd-roll="will" data-dt="15"'));
  assert.ok(chat.at(-1).content.includes("data-opd-mental"));
});

test("Oficina grava upgrades, categoria e efeito transferido", async () => {
  const effects = [];
  const item = {
    name: "Proteção Pesada", type: "protection", isOwner: true, flags: {}, system: { category: "2" }, effects: { find: () => null },
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async update(u) { for (const [k, v] of Object.entries(u)) setP(this, k, v); },
    async createEmbeddedDocuments(t, d) { effects.push(...d); },
  };
  await api.applyUpgrades(item, ["reforcada", "cinetica"]);
  assert.equal(item.system.category, "4");
  assert.deepEqual(item.flags["op-dossie"].upgrades, ["reforcada", "cinetica"]);
  assert.equal(effects[0].transfer, true);
  assert.deepEqual(effects[0].changes.map((c) => c.key), ["system.defense.value", "system.defense.value", "flags.op-dossie.rd.physical"]);
  assert.equal(effects[0].changes[2].value, "5");
});
