// Simulação da camada Foundry do fluxo de automação (v0.5), Node puro.
import test from "node:test";
import assert from "node:assert/strict";

const hooks = {};
const chat = [];
const notes = [];
const emitted = [];
const socketHandlers = {};
const getP = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
const setP = (o, p, v) => {
	const ks = p.split(".");
	let t = o;
	for (const k of ks.slice(0, -1)) t = t[k] ??= {};
	t[ks.at(-1)] = v;
};

globalThis.Hooks = {
	on: (n, f) => (hooks[n] ??= []).push(f),
	once: (n, f) => (hooks[n] ??= []).push(f),
	call: (n, ...a) => {
		for (const f of hooks[n] ?? []) if (f(...a) === false) return false;
		return true;
	},
	callAll: async (n, ...a) => {
		for (const f of hooks[n] ?? []) await f(...a);
	},
};
const settings = { automation: true, wfMode: "auto", wfAutoDamage: true, wfSaves: "auto", wfSaveTimeout: 5, wfTemplates: true, wfRemoveTemplates: true, wfEffects: true, conditionPenalties: false };

let idn = 0;
const nid = () => `id${++idn}`;
function flagApi(o) {
	o.flags ??= {};
	o.getFlag = function (s, k) {
		return this.flags?.[s]?.[k];
	};
	o.setFlag = async function (s, k, v) {
		(this.flags[s] ??= {})[k] = v;
		return this;
	};
	o.unsetFlag = async function (s, k) {
		delete this.flags?.[s]?.[k];
		return this;
	};
	return o;
}
function effectsColl(owner) {
	const arr = [];
	arr.get = (id) => arr.find((e) => e.id === id);
	owner.effects = arr;
	return arr;
}

class MockActor {
	constructor({ name, type = "agent", pv = 30, san = 20, res = {}, save = 10, owner = true }) {
		this.id = nid();
		this.name = name;
		this.type = type;
		this.isOwner = owner;
		this.system = type === "agent" ? { PV: { value: pv, max: pv }, SAN: { value: san, max: san }, ritual: { DT: 20 }, resistances: res, skills: {}, attributes: { pre: { value: 3 } } } : { attributes: { hp: { value: pv, max: pv }, pre: { value: 2 } }, resistances: res, skills: {} };
		this.statuses = new Set();
		this._save = save;
		this.saves = [];
		flagApi(this);
		effectsColl(this);
		this.items = [];
	}
	get uuid() {
		return `Actor.${this.id}`;
	}
	testUserPermission(u) {
		return u.id === "gm" || (this._players ?? []).includes(u.id);
	}
	getRollData() {
		return foundry.utils.deepClone(this.system);
	}
	getActiveTokens() {
		return [];
	}
	async update(u) {
		for (const [k, v] of Object.entries(u)) setP(this, k, v);
		return this;
	}
	async rollSkill({ skill }) {
		this.saves.push(skill);
		return [{ total: this._save }];
	}
	async toggleStatusEffect(id, { active } = {}) {
		const on = active ?? !this.statuses.has(id);
		if (on) {
			this.statuses.add(id);
			const eff = flagApi({ id: nid(), statuses: [id], changes: [], async update(u) {
				for (const [k, v] of Object.entries(u)) setP(this, k, v);
			} });
			this.effects.push(eff);
			return eff;
		}
		this.statuses.delete(id);
		const i = this.effects.findIndex((e) => e.statuses?.includes(id));
		if (i >= 0) this.effects.splice(i, 1);
		return false;
	}
	async createEmbeddedDocuments(type, docs) {
		const out = docs.map((d) => flagApi({ id: nid(), ...structuredClone(d) }));
		this.effects.push(...out);
		return out;
	}
	async deleteEmbeddedDocuments(type, ids) {
		for (const id of ids) {
			const i = this.effects.findIndex((e) => e.id === id);
			if (i >= 0) this.effects.splice(i, 1);
		}
	}
	async updateEmbeddedDocuments() {}
	// o applyDamage do sistema: RD do tipo + extraRD
	async applyDamage(amount, { damageType, ignoreRD = false, extraRD = 0 } = {}) {
		const rd = (!ignoreRD && damageType && this.system.resistances?.[damageType]?.value) || 0;
		const final = Math.max(0, amount - rd - extraRD);
		const key = this.type === "agent" ? "system.PV.value" : "system.attributes.hp.value";
		await this.update({ [key]: getP(this, key) - final });
		return { finalDamage: final, blocked: amount - final };
	}
}

const actors = [];
const messages = new Map();
class Msg {
	constructor(d) {
		Object.assign(this, structuredClone({ ...d, rolls: undefined }));
		this.rolls = d.rolls ?? [];
		this.id = nid();
		flagApi(this);
		this.author = { isSelf: true };
		this.isOwner = true;
	}
	updateSource(u) {
		for (const [k, v] of Object.entries(u)) setP(this, k, v);
	}
	async update(u) {
		for (const [k, v] of Object.entries(u)) setP(this, k, v);
		await Hooks.callAll("updateChatMessage", this, u);
		return this;
	}
	async setFlag(s, k, v) {
		(this.flags[s] ??= {})[k] = v;
		await Hooks.callAll("updateChatMessage", this, {});
		return this;
	}
}
globalThis.ChatMessage = {
	create: async (d) => {
		const m = new Msg(d);
		Hooks.call("preCreateChatMessage", m);
		messages.set(m.id, m);
		chat.push(m);
		await Hooks.callAll("createChatMessage", m);
		return m;
	},
	getSpeaker: () => ({}),
};
let rollValue = 10;
globalThis.Roll = class {
	constructor(f) {
		this.formula = f;
	}
	async evaluate() {
		this.total = rollValue;
		return this;
	}
	async toMessage(d) {
		return ChatMessage.create({ ...d, rolls: [this] });
	}
};
const macroRuns = [];
const macros = { Cancelar: { execute: async (s) => (macroRuns.push(["Cancelar", s.stage]), false) }, Marcar: { execute: async (s) => macroRuns.push(["Marcar", s.stage, s.args?.[0]]) } };
globalThis.game = {
	system: { id: "ordemparanormal" },
	settings: { register: () => {}, get: (s, k) => settings[k] },
	i18n: { has: () => false, localize: (k) => k, format: (k) => k },
	user: { id: "gm", isGM: true, targets: new Set(), color: { css: "#f00" } },
	users: Object.assign([{ id: "gm", isGM: true, active: true }, { id: "p1", isGM: false, active: true }], { activeGM: { id: "gm", isSelf: true } }),
	socket: { emit: (ch, msg) => emitted.push(msg), on: (ch, fn) => (socketHandlers[ch] = fn) },
	messages,
	macros: { getName: (n) => macros[n] },
	actors,
	scenes: [],
	combat: null,
};
globalThis.ui = { notifications: { warn: (m) => notes.push(m), info: (m) => notes.push(m), error: (m) => notes.push(m) } };
globalThis.CONFIG = { Actor: { documentClass: MockActor }, Item: { documentClass: class {} }, statusEffects: [{ id: "vulnerable", name: "Vulnerável" }] };
globalThis.fromUuid = async (u) => actors.find((a) => a.uuid === u) ?? items.find((i) => i.uuid === u) ?? null;
globalThis.canvas = { ready: false, tokens: { placeables: [] } };
globalThis.foundry = {
	utils: { deepClone: (o) => structuredClone(o), getProperty: getP, setProperty: setP, mergeObject: (a, b) => ({ ...a, ...b }), randomID: () => nid() },
	applications: { api: { DialogV2: { wait: async () => null, confirm: async () => true } }, ux: { FormDataExtended: class {} } },
};
const items = [];

const { registerSocket } = await import("../scripts/foundry/socket.mjs");
const W = await import("../scripts/foundry/workflow.mjs");
const { registerDamagePipeline } = await import("../scripts/foundry/automation.mjs");
registerDamagePipeline();
W.registerWorkflow();
registerSocket();

function ritualItem(name, actor, extra = {}) {
	const it = flagApi({ id: nid(), name, type: "ritual", img: "r.png", parent: actor, system: {}, effects: [], ...extra });
	Object.defineProperty(it, "uuid", { get: () => `Item.${it.id}` });
	items.push(it);
	return it;
}
const addActor = (o) => {
	const a = new MockActor(o);
	actors.push(a);
	return a;
};
const target = (...as) => (game.user.targets = new Set(as.map((a) => ({ actor: a }))));
const lastWf = () => [...chat].reverse().find((m) => m.flags?.["op-dossie"]?.workflow);

test("Eletrocussão: quem falha sofre tudo e fica Vulnerável; quem passa sofre metade", async () => {
	const caster = addActor({ name: "Ocultista" });
	const a = addActor({ name: "Falha", save: 5 });
	const b = addActor({ name: "Passa", save: 25 });
	target(a, b);
	rollValue = 11;
	const wf = await W.runWorkflow(caster, ritualItem("Eletrocussão", caster), { form: "normal" });
	assert.equal(wf.dt, 20);
	assert.deepEqual(a.saves, ["resilience"]);
	assert.equal(a.system.PV.value, 19);
	assert.ok(a.statuses.has("vulnerable"));
	assert.equal(b.system.PV.value, 25, "metade de 11 = 5");
	assert.ok(!b.statuses.has("vulnerable"));
	const card = lastWf();
	assert.match(card.content, /opd-wf-table/);
	assert.equal(card.flags["op-dossie"].undo.length, 2);
});

test("Desfazer devolve PV e tira a condição", async () => {
	const card = lastWf();
	const [a] = actors.filter((x) => x.name === "Falha");
	const btn = { listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, closest: () => null };
	const html = { querySelector: (s) => (s === "[data-opd-wf-undo]" ? btn : null) };
	Hooks.call("renderChatMessageHTML", card, html);
	await btn.listeners.click({ preventDefault() {} });
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(a.system.PV.value, 30);
	assert.ok(!a.statuses.has("vulnerable"));
	assert.ok(card.getFlag("op-dossie", "undone"));
});

test("Lâmina do Medo: falha zera PV e deixa Morrendo; RD não conta para quem passa", async () => {
	const caster = addActor({ name: "C2" });
	const f = addActor({ name: "F", save: 1 });
	const p = addActor({ name: "P", save: 40, res: { fearDamage: { value: 5 } } });
	target(f, p);
	rollValue = 12;
	await W.runWorkflow(caster, ritualItem("Lâmina do Medo", caster));
	assert.equal(f.system.PV.value, 0);
	assert.ok(f.statuses.has("dying"));
	assert.equal(p.system.PV.value, 18, "10d8 ignora a RD 5");
	assert.ok(p.statuses.has("frightened"));
});

test("RD do tipo e imunidade por efeito valem no dano do ritual", async () => {
	const caster = addActor({ name: "C3" });
	const t1 = addActor({ name: "RD", save: 1, res: { bloodDamage: { value: 4 } } });
	const t2 = addActor({ name: "Imune", save: 1 });
	t2.flags["op-dossie"] = { immune: { bloodDamage: 1 } };
	target(t1, t2);
	rollValue = 10;
	await W.runWorkflow(caster, ritualItem("Flagelo de Sangue", caster));
	assert.equal(t1.system.PV.value, 24);
	assert.equal(t2.system.PV.value, 30);
	assert.ok(t2.statuses.has("nauseated"), "condição vem do teste, não do dano");
});

test("Consumir Manancial dá PV temporários que absorvem o próximo dano", async () => {
	const c = addActor({ name: "Temp" });
	game.user.targets = new Set();
	rollValue = 9;
	await W.runWorkflow(c, ritualItem("Consumir Manancial", c));
	assert.equal(c.getFlag("op-dossie", "tempPV"), 9);
	await c.applyDamage(6, { damageType: "cuttingDamage" });
	assert.equal(c.system.PV.value, 30);
	assert.equal(c.getFlag("op-dossie", "tempPV"), 3);
	await c.applyDamage(5, { damageType: "cuttingDamage" });
	assert.equal(c.system.PV.value, 28);
	assert.equal(c.getFlag("op-dossie", "tempPV"), 0);
});

test("efeito de ritual sustentado fica ligado e sai quando a sustentação acaba", async () => {
	const c = addActor({ name: "Monstro" });
	game.user.targets = new Set();
	const it = ritualItem("Forma Monstruosa", c, { system: { duration: "sustained" } });
	await W.runWorkflow(c, it);
	const eff = c.effects.find((e) => e.name === "Forma Monstruosa");
	assert.ok(eff);
	assert.equal(eff.changes[0].key, "flags.op-dossie.attack.bonus");
	assert.equal(eff.flags["op-dossie"].sustainedBy, `${c.uuid}|${it.id}`);
	await W.endSustained(c, it.id);
	assert.ok(!c.effects.some((e) => e.name === "Forma Monstruosa"));
});

test("modo assistido: nada é aplicado até o mestre clicar em Aplicar", async () => {
	settings.wfMode = "assisted";
	const c = addActor({ name: "C4" });
	const t = addActor({ name: "Alvo", save: 1 });
	target(t);
	rollValue = 8;
	await W.runWorkflow(c, ritualItem("Hemofagia", c));
	assert.equal(t.system.PV.value, 30);
	const card = lastWf();
	assert.ok(card.getFlag("op-dossie", "pending").list.length);
	const btn = { listeners: {}, addEventListener(t2, f) { this.listeners[t2] = f; }, closest: () => null };
	Hooks.call("renderChatMessageHTML", card, { querySelector: (s) => (s === "[data-opd-wf-apply]" ? btn : null) });
	await btn.listeners.click({ preventDefault() {} });
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(t.system.PV.value, 22);
	assert.ok(card.getFlag("op-dossie", "applied"));
	assert.equal(card.flags["op-dossie"].undo.length, 1);
	settings.wfMode = "auto";
});

test("ataque: acerto revelado rola dano com crítico; reação pendente espera a revelação", async () => {
	const atk = addActor({ name: "Atirador" });
	const calls = [];
	const item = flagApi({ id: nid(), name: "Faca", parent: atk, effects: [], system: { critical: "19/x3", formulas: { damage: { formula: "1d4", parts: [] } } }, constructor: { _parseCriticalMultiplier: () => 3 }, rollDamage: async (o) => calls.push(o) });
	Object.defineProperty(item, "uuid", { get: () => `Item.${item.id}` });
	items.push(item);
	await W.afterAttack(item, { hitResult: { hit: true, revealed: true, actorUuid: "Actor.X", attackMessageId: "m1" }, criticalStatus: { isCritical: true } });
	assert.equal(calls.length, 1);
	assert.deepEqual(calls[0].critical, { isCritical: true, multiplier: 3 });
	assert.ok(calls[0].lastId);
	// pendente
	const msg = await ChatMessage.create({ flags: { ordemparanormal: { hitResult: { hit: true, revealed: false, actorUuid: "Actor.Y" }, messageRoll: { itemUuid: item.uuid, isCritical: false } } } });
	await W.afterAttack(item, { hitResult: { hit: true, revealed: false, actorUuid: "Actor.Y", attackMessageId: msg.id }, criticalStatus: { isCritical: false } });
	assert.equal(calls.length, 1, "esperando a reação");
	assert.ok(msg.getFlag("op-dossie", "autoDamage"));
	await msg.update({ "flags.ordemparanormal.hitResult": { hit: true, revealed: true, actorUuid: "Actor.Y" } });
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(calls.length, 2);
	assert.equal(calls[1].hitResult.actorUuid, "Actor.Y");
	await msg.update({ "flags.ordemparanormal.hitResult": { hit: true, revealed: true, actorUuid: "Actor.Y" } });
	assert.equal(calls.length, 2, "não rola duas vezes");
	// rajada com um erro
	await W.afterAttack(item, { hitResult: { attackResults: [{ hit: true, revealed: true, actorUuid: "A" }, { hit: false, revealed: true, actorUuid: "B" }] } });
	assert.equal(calls.length, 3);
});

test("mestre aplica sozinho o dano das mensagens com alvo (com Bloqueio e sem duplicar)", async () => {
	const t = addActor({ name: "Defensor" });
	const attackMsg = await ChatMessage.create({ flags: { ordemparanormal: { damageBlock: { amount: 3 } } } });
	const dmg = await ChatMessage.create({ rolls: [{ total: 10 }], flags: { ordemparanormal: { damageTarget: { actorUuid: t.uuid, damageType: "cuttingDamage", attackMessageId: attackMsg.id } } } });
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(t.system.PV.value, 23);
	assert.ok(dmg.getFlag("ordemparanormal", "damageApplied"));
	await Hooks.callAll("createChatMessage", dmg);
	assert.equal(t.system.PV.value, 23);
});

test("dano de tipos misturados recebe o alvo pelo invólucro e também é aplicado", async () => {
	const t = addActor({ name: "Misto" });
	const item = { uuid: "Item.misto", system: { formulas: { damage: { type: "fireDamage" } } } };
	W.markDamage(item, { hitResult: { actorUuid: t.uuid } });
	const m = await ChatMessage.create({ rolls: [{ total: 7 }], flags: {} });
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(m.flags["op-dossie"].wfDamage.actorUuid, t.uuid);
	assert.equal(t.system.PV.value, 23);
});

test("efeitos do item com 'aplicar em: alvos' vão para quem foi atingido, com @ resolvido", async () => {
	const c = addActor({ name: "Bruxa" });
	const t = addActor({ name: "Vítima", save: 1 });
	const eff = flagApi({ transfer: false, disabled: false, flags: { "op-dossie": { applyTo: "targetFail" } }, toObject() {
		return { _id: "x", name: "Maldição", changes: [{ key: "flags.op-dossie.defense", mode: 2, value: "-@attributes.pre.value" }], flags: structuredClone(this.flags) };
	} });
	const it = ritualItem("Ritual Caseiro", c, { effects: Object.assign([eff], { size: 1 }) });
	await it.setFlag("op-dossie", "auto", { n: { res: "Vontade anula" } });
	target(t);
	await W.runWorkflow(c, it);
	const got = t.effects.find((e) => e.name === "Maldição");
	assert.ok(got, "copiado");
	assert.equal(got.changes[0].value, "-3");
	assert.equal(got.origin, it.uuid);
});

test("macros: preAttack/cast com false cancela; macro.execute nos efeitos roda com on/off", async () => {
	const c = addActor({ name: "Macro" });
	const it = ritualItem("Hemofagia", c);
	await it.setFlag("op-dossie", "onUse", "cast|Cancelar");
	const t = addActor({ name: "Nada", save: 1 });
	target(t);
	const r = await W.runWorkflow(c, it);
	assert.equal(r, null);
	assert.equal(t.system.PV.value, 30);
	assert.deepEqual(macroRuns.at(-1), ["Cancelar", "cast"]);
	const e = { parent: Object.assign(c, { documentName: "Actor" }), changes: [{ key: "macro.execute", value: "Marcar extra" }] };
	await Hooks.callAll("createActiveEffect", e);
	await Hooks.callAll("deleteActiveEffect", e);
	assert.deepEqual(macroRuns.slice(-2).map((m) => m[2]), ["on", "off"]);
});

test("teste pedido ao jogador dono pelo socket; sem resposta, o mestre rola", async () => {
	settings.wfSaves = "players";
	const t = addActor({ name: "PJ", save: 3 });
	t._players = ["p1"];
	emitted.length = 0;
	const p = W.requestSave(t, "will", 15, "Teste");
	await new Promise((r) => setTimeout(r, 5));
	const req = emitted.find((m) => m.kind === "rpc");
	assert.equal(req.to, "p1");
	assert.equal(req.name, "wfSave");
	socketHandlers["module.op-dossie"]({ kind: "rpcResult", id: req.id, to: "gm", from: "p1", result: 22 });
	assert.equal(await p, 22);
	settings.wfSaveTimeout = 0.05;
	const p2 = W.requestSave(t, "will", 15, "Teste");
	assert.equal(await p2, 3, "rolou localmente depois do tempo");
	settings.wfSaves = "auto";
	settings.wfSaveTimeout = 5;
});

test("sem alvos: avisa e não faz nada; desligado: não roda", async () => {
	const c = addActor({ name: "Só" });
	game.user.targets = new Set();
	notes.length = 0;
	assert.equal(await W.runWorkflow(c, ritualItem("Hemofagia", c)), null);
	assert.ok(notes.some((n) => /marque os alvos/.test(n)));
	settings.wfMode = "off";
	assert.equal(await W.runWorkflow(c, ritualItem("Hemofagia", c)), null);
	settings.wfMode = "auto";
});

test("ritual sem automação conhecida não gera card", async () => {
	const c = addActor({ name: "X" });
	const before = chat.length;
	assert.equal(await W.runWorkflow(c, ritualItem("Ritual Que Não Existe", c)), null);
	assert.equal(chat.length, before);
});
