// Automação do Dossiê: o que o MidiQOL e o DAE fazem no D&D 5e, adaptado para Ordem Paranormal.
// Efeitos Ativos com chaves flags.op-dossie.*, ataques e dano com modificadores, imunidade,
// vulnerabilidade e RD extra, durações especiais e o editor de efeitos com autocompletar.
import { MODULE_ID, T, L, setting, esc } from "./constants.mjs";
import { attackMods, adjustCritical, adjustDamageFormula, incomingDamage, bagOf, effectKeys, expiringEffects, SPECIAL_DURATIONS, PHYSICAL, canonSkill } from "../logic/effects.mjs";
import { itemBonuses, doubleMargin } from "../logic/workshop.mjs";
import { conditionPenalty } from "../logic/conditions.mjs";
import { spendEffort } from "./resources.mjs";
import { afterAttack, itemMacros, markDamage, clearDamageMark } from "./workflow.mjs";

const isActiveGM = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);

/**
 * Pontos de extensão (usados pelas regras do Terror Medieval e por outros módulos via API):
 * test(actor, {skill, attribute}) → {dice, bonus}; attack(actor, item) → {bonus, dice, margin};
 * afterDamage(actor, {amount, type, before, after, options}) async; presence(actor) → delta de dados.
 */
export const EXTENSIONS = { test: [], attack: [], afterDamage: [], presence: [] };
const safe = (fn, fallback, ...args) => {
	try {
		return fn(...args) ?? fallback;
	} catch (e) {
		console.error(`${MODULE_ID} | extensão`, e);
		return fallback;
	}
};
const DialogV2 = () => foundry.applications.api.DialogV2;

/** RD automática de proteções equipadas (Proteção Pesada: RD 2 física, regra do livro). */
export function armorRD(actor) {
	if (actor?.type !== "agent") return 0;
	return actor.items.some((i) => i.type === "protection" && i.system?.using?.state !== false && /pesad/i.test(i.name)) ? 2 : 0;
}

/** Bag de efeitos + RD de armadura, já como objeto. */
export function actorBag(actor) {
	const bag = foundry.utils.deepClone(bagOf(actor));
	const ar = armorRD(actor);
	if (ar) {
		bag.rd ??= {};
		bag.rd.physical = (Number(bag.rd.physical) || 0) + ar;
	}
	return bag;
}

/* ---------------- Ataques ---------------- */

function marginOf(critical) {
	const p = String(critical || "20").split("/").find((x) => x && !x.includes("x"));
	return Number(p) || 20;
}

/** Pergunta quais maldições com custo ativar neste ataque (Energética, Antielemento...). */
async function askSpend(item, spend) {
	if (!spend.length) return [];
	const rows = spend.map((s) => `<label class="opd-check"><input type="checkbox" name="${s.id}"> ${esc(s.name)} (${s.cost} PE)</label>`).join("");
	const res = await DialogV2().wait({
		window: { title: T("OPD.auto.spendTitle", { name: item.name }), icon: "fas fa-bolt" },
		classes: ["opd-dialog-app"],
		content: `<div class="opd-dialog">${rows}</div>`,
		buttons: [
			{ action: "ok", label: T("OPD.attack"), icon: "fas fa-dice-d20", default: true, callback: (ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object },
			{ action: "cancel", label: T("Cancel") },
		],
		rejectClose: false,
	});
	if (!res || res === "cancel") return null;
	const picked = spend.filter((s) => res[s.id]);
	for (const s of picked) {
		const ok = await spendEffort(item.parent, s.cost, { label: `${item.name}: ${s.name}` });
		if (!ok) return null;
	}
	return picked;
}

/**
 * Aplica (na memória, sem gravar) os modificadores do ataque: efeitos, condições,
 * oficina e maldições ativadas. Devolve uma função que desfaz.
 */
export function tempAttack(item, picked = []) {
	const actor = item.parent;
	const sys = item.system;
	const atk = sys.formulas?.attack;
	if (!actor || !atk) return () => {};
	const melee = sys.types?.rangeType?.name !== "ranged";
	const bag = actorBag(actor);
	const mods = attackMods(bag, { melee, skill: atk.skill });
	const up = itemBonuses(item.getFlag(MODULE_ID, "upgrades") ?? []);
	let penalty = 0;
	if (setting("conditionPenalties") && actor.statuses?.size) {
		penalty = conditionPenalty(actor.statuses, { type: "skill", attribute: atk.attr, skill: atk.skill }).dice;
	}
	const ext = EXTENSIONS.attack.map((fn) => safe(fn, {}, actor, item));
	const extraBonus = mods.bonus + up.attack + picked.reduce((s, p) => s + (p.attack || 0), 0) + ext.reduce((s, e) => s + (Number(e.bonus) || 0), 0);
	const extraDice = mods.dice - penalty + ext.reduce((s, e) => s + (Number(e.dice) || 0), 0);
	mods.margin += ext.reduce((s, e) => s + (Number(e.margin) || 0), 0);
	const saved = { bonus: atk.bonus, critical: sys.critical, attr: actor.system.attributes?.[atk.attr]?.value };
	if (extraBonus) atk.bonus = String((Number(atk.bonus) || 0) + extraBonus);
	let crit = adjustCritical(sys.critical, { margin: mods.margin + up.margin, mult: mods.mult + up.mult });
	if (up.marginDouble) crit = `${doubleMargin(marginOf(crit))}/x${crit.split("x")[1]}`;
	if (crit !== adjustCritical(sys.critical)) sys.critical = crit;
	if (extraDice && actor.system.attributes?.[atk.attr]) actor.system.attributes[atk.attr].value = (Number(saved.attr) || 0) + extraDice;
	return () => {
		atk.bonus = saved.bonus;
		sys.critical = saved.critical;
		if (actor.system.attributes?.[atk.attr]) actor.system.attributes[atk.attr].value = saved.attr;
	};
}

/** Idem para o dano. */
export function tempDamage(item, options = {}) {
	const actor = item.parent;
	const dmg = item.system.formulas?.damage;
	if (!actor || !dmg) return () => {};
	const bag = actorBag(actor);
	const up = itemBonuses(item.getFlag(MODULE_ID, "upgrades") ?? []);
	const picked = item._opdSpend ?? [];
	const crit = options.critical?.isCritical || options.hitResult?.isCritical;
	const mult = crit ? Number(String(item.system.critical || "").split("x")[1]) || 2 : 1;
	const saved = { formula: dmg.formula, parts: dmg.parts, type: dmg.type };
	const extras = [];
	for (const e of up.extras) {
		const f = crit && e.crit ? e.formula.replace(/^(\d*)d/, (m, n) => `${(Number(n) || 1) * mult}d`) : e.formula;
		extras.push([f, e.type ?? dmg.type]);
	}
	for (const p of picked) if (p.damage) extras.push([p.damage, dmg.type]);
	if (bag.damage?.formula) extras.push([String(bag.damage.formula), dmg.type]);
	dmg.formula = adjustDamageFormula(dmg.formula, { dice: (Number(bag.damage?.dice) || 0) + up.damageDice, bonus: (Number(bag.damage?.bonus) || 0) + up.damage });
	if (extras.length) dmg.parts = [...(dmg.parts ?? []), ...extras];
	const conv = picked.find((p) => p.type);
	if (conv) {
		dmg.type = conv.type;
		dmg.parts = (dmg.parts ?? []).map(([f]) => [f, conv.type]);
	}
	return () => {
		dmg.formula = saved.formula;
		dmg.parts = saved.parts;
		dmg.type = saved.type;
	};
}

export function registerAttackWrappers() {
	const Item = CONFIG.Item?.documentClass;
	if (!Item) return;
	const origAttack = Item.prototype.rollAttack;
	const origDamage = Item.prototype.rollDamage;
	if (typeof origAttack === "function") {
		Item.prototype.rollAttack = async function (options = {}) {
			if (this._opdActive || !this.parent || !setting("automation")) return origAttack.call(this, options);
			const up = itemBonuses(this.getFlag(MODULE_ID, "upgrades") ?? []);
			const picked = up.spend.length ? await askSpend(this, up.spend) : [];
			if (picked === null) return null;
			if ((await itemMacros(this, "preAttack", { options })) === false) return null;
			this._opdSpend = picked;
			const restore = tempAttack(this, picked);
			this._opdActive = true;
			try {
				const res = await origAttack.call(this, options);
				await expireOn(this.parent, "nextAttack", { local: true });
				await expireOn(this.parent, "nextTest", { local: true });
				if (res?.hitResult?.hit && up.onHitStatus.length) await statusOnHit(res.hitResult, up.onHitStatus);
				this._opdActive = false;
				restore();
				await itemMacros(this, "postAttack", { result: res });
				await afterAttack(this, res);
				return res;
			} finally {
				this._opdActive = false;
				restore();
			}
		};
	}
	if (typeof origDamage === "function") {
		Item.prototype.rollDamage = async function (options = {}) {
			if (this._opdDmg || !this.parent || !setting("automation")) return origDamage.call(this, options);
			const restore = tempDamage(this, options);
			this._opdDmg = true;
			markDamage(this, options);
			try {
				const res = await origDamage.call(this, options);
				await expireOn(this.parent, "nextDamage", { local: true });
				await itemMacros(this, "postDamage", { roll: res, options });
				return res;
			} finally {
				clearDamageMark();
				this._opdDmg = false;
				this._opdSpend = [];
				restore();
			}
		};
	}
}

async function statusOnHit(hitResult, statuses) {
	const uuids = hitResult.attackResults?.filter((a) => a.hit).map((a) => a.actorUuid) ?? [hitResult.actorUuid];
	for (const uuid of new Set(uuids.filter(Boolean))) {
		const target = await fromUuid(uuid);
		if (!target) continue;
		for (const s of statuses) {
			if (target.isOwner) await target.toggleStatusEffect(s, { active: true });
		}
	}
}

/* ---------------- Dano recebido ---------------- */

export function registerDamagePipeline() {
	const Actor = CONFIG.Actor?.documentClass;
	const orig = Actor?.prototype?.applyDamage;
	if (typeof orig !== "function") return;
	Actor.prototype.applyDamage = async function (amount, options = {}) {
		// Quem não é dono manda para o mestre pelo socket do sistema; o ajuste acontece lá.
		if (!setting("automation") || !this.isOwner) return orig.call(this, amount, options);
		const type = options.damageType;
		const threatRes = this.type === "threat" ? this.system.resistances : null;
		const r = incomingDamage(amount, type, { bag: actorBag(this), threatRes });
		if (r.notes.length) {
			const label = r.notes.map((n) => T(`OPD.auto.${n}`)).join(", ");
			ui.notifications.info(`${this.name}: ${label}`);
		}
		const pvKey = this.type === "agent" ? "system.PV.value" : "system.attributes.hp.value";
		const before = Number(foundry.utils.getProperty(this, pvKey)) || 0;
		// PV temporários (do fluxo de automação) absorvem o dano que passa da RD
		let dmgIn = r.amount;
		const temp = Number(this.flags?.[MODULE_ID]?.tempPV) || 0;
		if (temp > 0 && dmgIn > 0) {
			const baseRd = (!options.ignoreRD && type && Number(this.system.resistances?.[type]?.value)) || 0;
			const through = Math.max(0, dmgIn - baseRd - Math.max(0, (options.extraRD || 0) + r.extraRD));
			const absorb = Math.min(temp, through);
			if (absorb > 0) {
				dmgIn -= absorb;
				await this.setFlag(MODULE_ID, "tempPV", temp - absorb);
				ui.notifications.info(`${this.name}: ${L("wf.tempAbsorb", "{n} absorvido pelos PV temporários", { n: absorb })}`);
			}
		}
		const res = await orig.call(this, dmgIn, { ...options, extraRD: (options.extraRD || 0) + r.extraRD });
		const after = Number(foundry.utils.getProperty(this, pvKey)) || 0;
		if (r.amount > 0) await expireOn(this, "isDamaged", { local: true });
		for (const fn of EXTENSIONS.afterDamage) {
			try {
				await fn(this, { amount: Math.max(0, before - after), raw: r.amount, type, before, after, options });
			} catch (e) {
				console.error(`${MODULE_ID} | afterDamage`, e);
			}
		}
		return res;
	};
}

/* ---------------- Testes: bônus de efeitos e dados de ameaças ---------------- */

/** Dados extras e bônus de efeitos + dados do livro para ameaças. Usado pelo hook de testes. */
export function testAdjust(actor, { skill: rawSkill, attribute } = {}) {
	const skill = rawSkill ? canonSkill(rawSkill) : rawSkill;
	const bag = actorBag(actor);
	const dice = (Number(bag.dice?.all) || 0) + (skill ? Number(bag.dice?.[skill]) || 0 : 0) + (attribute ? Number(bag.dice?.attr?.[attribute]) || 0 : 0);
	const bonus = skill ? (Number(bag.bonus?.all) || 0) + (Number(bag.bonus?.[skill]) || 0) : 0;
	const override = actor?.type === "threat" && skill ? actor.getFlag(MODULE_ID, "bookDice")?.[rawSkill] : undefined;
	let d = dice, b = bonus;
	for (const fn of EXTENSIONS.test) {
		const e = safe(fn, {}, actor, { skill, attribute });
		d += Number(e.dice) || 0;
		b += Number(e.bonus) || 0;
	}
	return { dice: d, bonus: b, override: override ?? null };
}

/* ---------------- Durações especiais ---------------- */

export async function expireOn(actor, trigger, { local = false } = {}) {
	if (!actor) return;
	if (local ? !actor.isOwner : !isActiveGM()) return;
	const ids = expiringEffects([...(actor.effects ?? [])], trigger).map((e) => e.id);
	for (const item of actor.items ?? []) {
		const iids = expiringEffects([...(item.effects ?? [])], trigger);
		for (const e of iids) await e.delete();
	}
	if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
}

export function registerDurations() {
	Hooks.on("combatTurnChange", async (combat, prior, current) => {
		if (!isActiveGM()) return;
		const before = combat.combatants.get(prior?.combatantId)?.actor;
		const now = combat.combatants.get(current?.combatantId)?.actor;
		if (before) await expireOn(before, "turnEnd");
		if (now) await expireOn(now, "turnStart");
	});
	Hooks.on("updateCombat", async (combat, changes) => {
		if (!isActiveGM() || !("round" in changes)) return;
		for (const c of combat.combatants) if (c.actor) await expireOn(c.actor, "roundEnd");
	});
	Hooks.on("deleteCombat", async (combat) => {
		if (!isActiveGM()) return;
		for (const c of combat.combatants) if (c.actor) await expireOn(c.actor, "combatEnd");
	});
	Hooks.on("createChatMessage", async (msg) => {
		if (!msg.rolls?.length || !(msg.author?.isSelf ?? msg.isAuthor)) return;
		const type = msg.flags?.ordemparanormal?.roll?.type;
		if (!type || !["skill", "attribute", "check"].includes(type)) return;
		const actor = ChatMessage.getSpeakerActor(msg.speaker);
		if (actor) await expireOn(actor, "nextTest", { local: true });
	});
}

/* ---------------- Editor de efeitos: chaves e durações (o "DAE" do Dossiê) ---------------- */

export function registerEffectEditor() {
	const keys = effectKeys();
	Hooks.on("renderActiveEffectConfig", (app, html) => {
		const root = html instanceof HTMLElement ? html : html?.[0];
		if (!root) return;
		const doc = app.document;
		if (!root.querySelector("#opd-effect-keys")) {
			const dl = document.createElement("datalist");
			dl.id = "opd-effect-keys";
			dl.innerHTML = keys.map((k) => `<option value="${k.key}">${esc(k.label)}</option>`).join("");
			root.append(dl);
		}
		for (const input of root.querySelectorAll('input[name$=".key"]')) input.setAttribute("list", "opd-effect-keys");
		if (root.querySelector(".opd-durations")) return;
		const current = doc.getFlag(MODULE_ID, "expires") ?? [];
		const list = Array.isArray(current) ? current : [current];
		const box = document.createElement("fieldset");
		box.className = "opd-durations";
		box.innerHTML = `<legend>${T("OPD.auto.durations")}</legend>${SPECIAL_DURATIONS.map(
			(d) => `<label class="opd-check"><input type="checkbox" data-opd-exp="${d}" ${list.includes(d) ? "checked" : ""}> ${T(`OPD.auto.exp.${d}`)}</label>`
		).join("")}`;
		box.addEventListener("change", async () => {
			const val = [...box.querySelectorAll("[data-opd-exp]:checked")].map((i) => i.dataset.opdExp);
			await doc.setFlag(MODULE_ID, "expires", val);
		});
		const target = root.querySelector('section[data-tab="duration"], .tab[data-tab="duration"]') ?? root.querySelector(".window-content form, form") ?? root;
		target.append(box);
	});
	// Se o DAE carregar (ele só carrega em D&D 5e hoje), as chaves aparecem no autocompletar dele.
	Hooks.on("dae.addAutoFields", (add) => {
		try {
			add(keys.map((k) => k.key));
		} catch (e) {
			console.warn(`${MODULE_ID} | dae.addAutoFields`, e);
		}
	});
}

/** Efeito pronto: cria um Efeito Ativo no ator (para macros e para o painel rápido). */
export async function quickEffect(actor, { name, img = "icons/svg/aura.svg", changes = [], expires = [], rounds = null } = {}) {
	if (!actor) return null;
	const data = {
		name,
		img,
		changes: changes.map((c) => ({ mode: 2, ...c, value: String(c.value) })),
		flags: { [MODULE_ID]: { expires } },
	};
	if (rounds) data.duration = { rounds };
	const [eff] = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
	return eff;
}

export { PHYSICAL };
