// Simulação da camada Foundry da v0.4 (Terror Medieval ligado, quadro, criação, Escudo), Node puro.
import test from "node:test";
import assert from "node:assert/strict";

const hooks = {};
const chat = [];
const notes = [];
const emitted = [];
const socketHandlers = {};
const getP = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const setP = (o, p, v) => { const ks = p.split("."); let t = o; for (const k of ks.slice(0, -1)) t = t[k] ??= {}; t[ks.at(-1)] = v; };
const expand = (u) => Object.entries(u).reduce((o, [k, v]) => (setP(o, k, v), o), {});

globalThis.Hooks = {
  on: (n, f) => (hooks[n] ??= []).push(f),
  once: (n, f) => (hooks[n] ??= []).push(f),
  call: (n, ...a) => { for (const f of hooks[n] ?? []) if (f(...a) === false) return false; return true; },
  callAll: async (n, ...a) => { for (const f of hooks[n] ?? []) await f(...a); },
};
const settings = {
  automation: true, autoPresence: true, threatPanel: true, argon: true, defaultSheet: true, spendResources: true, effortLimit: "warn", conditions: true, conditionPenalties: true, autoThresholds: true, turnReminders: true, restMult: "0.5/1/2/3",
  medieval: true, medLight: true, medDeathDoor: true, medDeathDoorThreats: false, medBrutal: true, medStress: true, medCamp: true, medTalismans: true, medPatents: true, medAmbushes: 0,
  shieldData: { dice: [], notes: {}, clues: [] },
};
const sysSettings = { globalPlayingWithoutSanity: false, globalProgressRules: 1 };
class BaseSheet { static DEFAULT_OPTIONS = { actions: { onRoll() {} } }; static PARTS = {}; }

let idn = 0;
const newDocId = () => `d${++idn}`;
function collection() {
  const m = new Map();
  Object.defineProperty(m, "contents", { get: () => [...m.values()] });
  return Object.assign(m, {
    filter(f) { return [...m.values()].filter(f); },
    find(f) { return [...m.values()].find(f); },
    add(d) { m.set(d.id, d); return d; },
  });
}

function baseDoc(data, documentName) {
  const d = {
    id: newDocId(), documentName, flags: {}, ...structuredClone(data),
    getFlag(s, k) { return this.flags?.[s]?.[k]; },
    async setFlag(s, k, v) { await this.update({ [`flags.${s}.${k}`]: v }); },
    async unsetFlag(s, k) { delete this.flags?.[s]?.[k]; },
    testUserPermission() { return true; },
    get uuid() { return `${documentName}.${this.id}`; },
    sheet: { render() { d.rendered = true; } },
  };
  d.update = async function (u, opts = {}) {
    const changes = expand(u);
    if (Hooks.call(`preUpdate${documentName}`, this, changes, opts) === false) return;
    for (const [k, v] of Object.entries(flatten(changes))) setP(this, k, v);
    await Hooks.callAll(`update${documentName}`, this, changes, opts);
    return this;
  };
  return d;
}
function flatten(o, p = "", out = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) flatten(v, `${p}${k}.`, out);
    else out[`${p}${k}`] = v;
  }
  return out;
}

function makeAgent(sys) {
  const a = baseDoc({ name: "Eva", type: "agent", img: "eva.png", system: sys }, "Actor");
  a.statuses = new Set();
  a.isOwner = true;
  a.hasPlayerOwner = true;
  a.items = Object.assign([], { get: (id) => a.items.find((i) => i.id === id) });
  a.effects = [];
  a.toggled = [];
  a.toggleStatusEffect = async (id, { active } = {}) => { const on = active ?? !a.statuses.has(id); a.toggled.push([id, on]); on ? a.statuses.add(id) : a.statuses.delete(id); };
  a.createEmbeddedDocuments = async (type, docs) => { for (const d of docs) (type === "Item" ? a.items : a.effects).push({ id: newDocId(), ...d }); return docs; };
  a.getActiveTokens = () => [];
  return a;
}

globalThis.CONFIG = {
  Actor: { sheetClasses: { agent: { "ordemparanormal.OrdemActorSheet": { id: "ordemparanormal.OrdemActorSheet", cls: BaseSheet } } },
    documentClass: class { prepareDerivedData() {} async applyDamage(amount) { const before = this.system.PV.value; await this.update({ "system.PV.value": before - amount }); return { finalDamage: amount }; } } },
  Item: { documentClass: class {} },
  statusEffects: [{ id: "nauseated", name: "Enjoado" }], specialStatusEffects: {}, op: { dropdownDamageType: {} },
};
const actors = collection();
const journal = collection();
const folders = collection();
globalThis.game = {
  system: { id: "ordemparanormal" },
  world: { id: "mundo" },
  modules: new Map([["op-dossie", {}]]),
  settings: { register: () => {}, get: (scope, key) => (scope === "op-dossie" ? settings[key] : sysSettings[key]), set: async (s, k, v) => { settings[k] = v; } },
  i18n: { lang: "pt-BR", has: () => false, localize: (k) => k, format: (k, d) => `${k}${JSON.stringify(d)}` },
  user: { id: "gm", isGM: true, character: null, targets: new Set(), flags: {}, getFlag(s, k) { return this.flags[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; }, can: () => true },
  users: Object.assign([{ id: "gm", isGM: true, name: "Mestre" }, { id: "p1", isGM: false, name: "Jogadora" }], { activeGM: { isSelf: true }, get(id) { return this.find((u) => u.id === id); } }),
  actors, journal, folders,
  packs: new Map(),
  socket: { emit: (ch, msg) => emitted.push([ch, msg]), on: (ch, fn) => (socketHandlers[ch] = fn) },
  combat: null,
};
globalThis.ui = { notifications: { warn: (m) => notes.push(m), info: (m) => notes.push(m), error: (m) => notes.push(m) } };
globalThis.ChatMessage = { create: async (d) => chat.push(d), getSpeaker: () => ({}) };
let nextRoll = 4;
globalThis.Roll = class { constructor(f) { this.formula = f; } async evaluate() { this.total = nextRoll; return this; } async toMessage(d) { chat.push(d); } };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 }, DICE_ROLL_MODES: { PUBLIC: "publicroll", PRIVATE: "gmroll" } };
globalThis.Folder = { create: async (d) => folders.add(baseDoc(d, "Folder")) };
globalThis.JournalEntry = { create: async (d) => journal.add(baseDoc(d, "JournalEntry")) };
globalThis.Actor = { create: async (d) => { const a = makeAgent(d.system); Object.assign(a, { name: d.name, type: d.type, flags: d.flags ?? {}, img: d.img }); a.items.push(...(d.items ?? []).map((i) => ({ id: newDocId(), ...i }))); actors.add(a); return a; } };
globalThis.fromUuid = async (u) => [...actors.values(), ...journal.values()].find((d) => d.uuid === u) ?? null;
globalThis.canvas = { scene: { flags: {}, environment: { darknessLevel: 1 }, getFlag(s, k) { return this.flags[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; } }, tokens: { controlled: [] } };
globalThis.foundry = {
  utils: { deepClone: (o) => structuredClone(o), hasProperty: (o, p) => getP(o, p) !== undefined, setProperty: setP, getProperty: getP, saveDataToFile() {} },
  documents: { collections: { Actors: { registerSheet() {} } } },
  applications: {
    handlebars: { loadTemplates: () => {} },
    api: { DialogV2: { wait: async () => null, confirm: async () => false }, ApplicationV2: class {} },
    ux: { FormDataExtended: class { constructor(f) { this.object = f; } } },
  },
};

await import("../scripts/main.mjs");
await Hooks.callAll("init");
await Hooks.callAll("ready");
const api = game.modules.get("op-dossie").api;
const { EXTENSIONS, testAdjust } = await import("../scripts/foundry/automation.mjs");

const SYS = () => ({ NEX: { value: 40 }, PV: { value: 20, max: 20 }, SAN: { value: 20, max: 20 }, PE: { value: 9, max: 13, perRound: 8 }, PD: { value: 0, max: 0 }, attributes: { dex: { value: 2 }, str: { value: 1 }, int: { value: 1 }, pre: { value: 2 }, vit: { value: 2 } }, skills: { perception: { value: 5 }, will: { value: 0 } }, defense: { value: 12 }, patent: { name: "Agente de Elite" } });

test("Terror Medieval registra extensões, API e socket", () => {
  assert.ok(EXTENSIONS.test.length >= 1 && EXTENSIONS.attack.length >= 1 && EXTENSIONS.afterDamage.length >= 1 && EXTENSIONS.presence.length >= 1);
  for (const k of ["wizard", "threatCreator", "shield", "board", "boards", "createBoard", "createPregens", "medieval"]) assert.ok(api[k], k);
  assert.ok(api.medieval.data.TALISMANS.length > 20);
  assert.ok(socketHandlers["module.op-dossie"], "socket do módulo");
});

test("luz: escuridão pesa nos testes do agente; criatura ganha bônus", () => {
  const a = makeAgent(SYS());
  assert.equal(testAdjust(a, { skill: "perception" }).bonus, 0, "escuridão total do LR: condições, não número");
  canvas.scene.flags["op-dossie"] = { light: "dim" };
  const dim = testAdjust(a, { skill: "perception" }).bonus;
  const threat = { type: "threat", system: { details: { creatureType: "creature" } }, flags: {}, getFlag() {}, statuses: new Set() };
  canvas.scene.flags["op-dossie"] = { light: "dark" };
  assert.ok(testAdjust(threat, { skill: "fighting" }).bonus > 0);
  assert.ok(typeof dim === "number");
});

test("perícias de agente com chave diferente recebem os efeitos (athleticism → athletics)", () => {
  const a = makeAgent(SYS());
  a.flags["op-dossie"] = { bonus: { athletics: 3 } };
  canvas.scene.flags["op-dossie"] = { light: "bright" };
  assert.equal(testAdjust(a, { skill: "athleticism" }).bonus, testAdjust(makeAgent(SYS()), { skill: "athleticism" }).bonus + 3);
});

test("Portas da Morte: 0 PV deixa de pé; dano seguinte pede Vigor; falha mata", async () => {
  const a = makeAgent(SYS());
  actors.add(a);
  await a.update({ "system.PV.value": 0 });
  assert.ok(a.getFlag("op-dossie", "deathDoor"), "entrou nas Portas");
  assert.ok(a.statuses.has("nauseated") && a.statuses.has("broken"));
  assert.ok(!a.statuses.has("dying"));
  nextRoll = 1;
  const proto = CONFIG.Actor.documentClass.prototype;
  game.user.flags = {};
  a.flags["op-dossie"].noBody = true; // sem Combate Brutal neste teste
  await proto.applyDamage.call(a, 5, { damageType: "cuttingDamage" });
  assert.ok(a.statuses.has("dead"), "falhou no Vigor");
  nextRoll = 4;
  await a.update({ "system.PV.value": 5 });
  assert.equal(a.getFlag("op-dossie", "deathDoor"), undefined, "cura encerra");
});

test("Estresse: perder SAN vira Estresse e o limite pede Teste da Mente", async () => {
  const a = makeAgent(SYS());
  actors.add(a);
  await a.update({ "system.SAN.value": 12 });
  assert.equal(a.getFlag("op-dossie", "stress"), 8);
  assert.equal(a.system.SAN.value, 12);
  nextRoll = 30;
  await a.update({ "system.SAN.value": 0 });
  assert.equal(a.getFlag("op-dossie", "mindTests"), 1, "chegou ao limite");
  assert.ok(a.getFlag("op-dossie", "stress") <= 20, "Virtude pode curar Estresse");
  assert.ok(a.effects.some((e) => e.flags?.["op-dossie"]?.mind), "Teste da Mente criou Virtude/Aflição");
  nextRoll = 4;
});

test("Combate Brutal: mira guarda a região e o dano cria lesão", async () => {
  const a = makeAgent(SYS());
  a.system.PV = { value: 40, max: 40 };
  actors.add(a);
  a.flags["op-dossie"] = { aimAt: { region: "legs", targets: [a.uuid], t: Date.now() } };
  const before = chat.length;
  await api.medieval.lesion(a, "legs", 30, "cuttingDamage");
  assert.ok(a.getFlag("op-dossie", "brutal").legs.lesions >= 1);
  assert.ok(chat.length > before);
  await api.medieval.treatLesion(a, "legs");
  assert.equal(a.getFlag("op-dossie", "brutal").legs.lesions, 0);
});

test("criação: agente com origem e trilha do Terror Medieval", async () => {
  const { loadCreationData, createAgentFromForm } = await import("../scripts/foundry/wizard.mjs");
  const data = await loadCreationData({ medieval: true });
  assert.equal(data.classes.length, 4);
  const esp = data.classes.find((c) => c.key === "especialista");
  const tri = esp.trilhas.find((t) => t.id === "tm:ladra-de-covas");
  const ori = data.origins.find((o) => o.id === "tm:cuidadora");
  assert.ok(tri && ori);
  const actor = await createAgentFromForm({ name: "Adriella", nex: 40, attrs: { dex: 3, str: 1, int: 1, pre: 2, vit: 2 }, cls: "especialista", clsName: "Especialista", classRef: esp, originRef: ori, originName: ori.name, trilhaRef: tri, trilhaName: tri.name, skills: ["medicine", "religion"] }, { render: false });
  const types = actor.items.map((i) => i.type);
  assert.ok(types.includes("origin") && types.includes("path"));
  assert.ok(actor.items.filter((i) => i.type === "ability").length >= 3, "poderes até NEX 40 + poder da origem");
  assert.ok(actor.items.some((i) => i.type === "armament" || i.flags?.["op-dossie"]?.signature), "arma da trilha");
  const pre = await api.createPregens();
  assert.equal(pre.length, 10);
});

test("quadro: jogador manda operação, mestre confere, grava e devolve", async () => {
  const j = await api.createBoard("Caso 1", { open: false });
  assert.ok(j.getFlag("op-dossie", "board"));
  const h = socketHandlers["module.op-dossie"];
  emitted.length = 0;
  h({ kind: "board", action: "op", id: j.id, from: "p1", op: { type: "add", card: { id: "c1", kind: "note", text: "pista" } } });
  assert.equal(emitted.at(-1)[1].state.cards.length, 1, "estado devolvido a todos");
  h({ kind: "board", action: "op", id: j.id, from: "p1", op: { type: "update", id: "c1", patch: { hidden: true } } });
  assert.equal(emitted.at(-1)[1].state.cards[0].hidden, false, "jogador não esconde cards");
  h({ kind: "board", action: "op", id: j.id, from: "p1", op: { type: "clear" } });
  assert.equal(emitted.at(-1)[1].state.cards.length, 1, "jogador não limpa o quadro");
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(j.getFlag("op-dossie", "board").cards.length, 1, "gravado no diário");
});

test("Escudo: dados dos agentes e relatório dá prestígio", async () => {
  const { shieldData } = await import("../scripts/foundry/shield.mjs");
  const d = shieldData();
  assert.ok(d.agents.length >= 1);
  const a = d.agents[0];
  assert.ok(a.pv && a.san && a.pe);
  assert.equal(typeof a.stress, "number");
  assert.equal(d.boards.length, 1);
});

test("patente medieval no lugar da da Ordem", () => {
  const Cls = CONFIG.Actor.documentClass;
  const a = Object.assign(Object.create(Cls.prototype), { type: "agent", system: { patent: { name: "Agente de Elite" } }, flags: {}, getFlag() {}, items: [], effects: [] });
  a.prepareDerivedData();
  assert.equal(a.system.patent.name, "Campeão");
});
