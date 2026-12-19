/**
 * Fluxo de automação (o "MidiQOL" do Dossiê para Ordem Paranormal).
 *
 * Ataque → dano rolado sozinho para quem foi atingido (crítico incluso) → dano aplicado pelo mestre
 * com RD, imunidade, vulnerabilidade e PV temporários. Rituais e habilidades → alvos (marcados ou
 * dentro da área), testes de resistência contra a DT (pedidos ao jogador dono ou rolados pelo mestre),
 * metade/anula, condições com duração, cura, PV temporários, efeitos passados aos alvos (como o DAE),
 * vínculo com o ritual sustentado, macros por etapa e um card-resumo com Desfazer.
 */
import { MODULE_ID, L, setting, esc, isActiveGM, d20Pool } from "./constants.mjs";
import { registerRpc, callUser, callGM } from "./socket.mjs";
import { ritualPlan, outcome, damageByType, tokensInArea, templateShape, hitTargets, macrosFor, effectData, summaryRows, damageParts, STAGES, evalExpression } from "../logic/workflow.mjs";
import { DMG } from "../data/ritual-auto.mjs";
import { bagOf } from "../logic/effects.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formObject = (form) => new foundry.applications.ux.FormDataExtended(form).object;
const on = () => setting("automation") && setting("wfMode") !== "off";

/* ---------------- Configurações ---------------- */

/** Chave de tradução (o Foundry traduz nomes de configuração na hora de mostrar). */
const t = (key) => `OPD.${key}`;

export function registerWorkflowSettings() {
	const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });
	reg("wfMode", {
		name: t("wf.set.mode", "Fluxo de automação"),
		hint: t("wf.set.modeHint", "Automático: rola dano, pede testes e aplica tudo. Assistido: rola e mostra, mas o mestre aplica no card. Desligado: só os botões do sistema."),
		type: String,
		default: "auto",
		choices: { auto: t("wf.set.auto", "Automático"), assisted: t("wf.set.assisted", "Assistido"), off: t("wf.set.off", "Desligado") },
	});
	reg("wfAutoDamage", { name: t("wf.set.autoDamage", "Rolar dano quando o ataque acerta"), hint: t("wf.set.autoDamageHint", "Também espera a reação (Esquiva/Bloqueio) terminar antes de rolar."), type: Boolean, default: true });
	reg("wfSaves", {
		name: t("wf.set.saves", "Testes de resistência dos alvos"),
		hint: t("wf.set.savesHint", "Pedir ao jogador dono do alvo (e rolar pelo mestre se ele não responder) ou rolar tudo direto."),
		type: String,
		default: "players",
		choices: { players: t("wf.set.savesPlayers", "Pedir ao jogador"), auto: t("wf.set.savesAuto", "Rolar direto") },
	});
	reg("wfSaveTimeout", { name: t("wf.set.timeout", "Tempo para o jogador rolar (s)"), type: Number, default: 30, range: { min: 5, max: 120, step: 5 } });
	reg("wfTemplates", { name: t("wf.set.templates", "Áreas: colocar no mapa e marcar quem está dentro"), type: Boolean, default: true });
	reg("wfRemoveTemplates", { name: t("wf.set.removeTemplates", "Apagar a área de rituais instantâneos depois de resolver"), type: Boolean, default: true });
	reg("wfEffects", { name: t("wf.set.effects", "Passar efeitos dos itens para os alvos (como o DAE)"), type: Boolean, default: true });
}

const mode = () => (on() ? setting("wfMode") : "off");

/* ---------------- Macros por etapa ---------------- */

async function runMacro(ref, scope) {
	const macro = game.macros?.getName?.(ref) ?? (ref.includes(".") ? await fromUuid(ref).catch(() => null) : null);
	if (!macro) {
		console.warn(`${MODULE_ID} | macro "${ref}" não encontrada`);
		return undefined;
	}
	try {
		return await macro.execute(scope);
	} catch (e) {
		console.error(`${MODULE_ID} | macro ${ref}`, e);
		return undefined;
	}
}

/** Roda as macros do item numa etapa; se alguma devolver false, a etapa é cancelada. */
export async function itemMacros(item, stage, ctx = {}) {
	const onUse = item?.getFlag?.(MODULE_ID, "onUse");
	if (!onUse) return true;
	let ok = true;
	for (const ref of macrosFor(onUse, stage)) {
		const r = await runMacro(ref, { actor: item.parent, item, stage, workflow: ctx, token: item.parent?.getActiveTokens?.()[0] ?? null });
		if (r === false) ok = false;
	}
	Hooks.callAll(`opDossie.wf.${stage}`, item, ctx);
	return ok;
}

/* ---------------- Ataques: dano automático ---------------- */

function critOf(item, isCritical) {
	if (!isCritical) return false;
	const mult = item.constructor?._parseCriticalMultiplier?.(item.system?.critical) ?? (Number(String(item.system?.critical ?? "").split("x")[1]) || 2);
	return { isCritical: true, multiplier: mult };
}

async function rollDamageFor(item, atk) {
	if (!item?.system?.formulas?.damage?.parts && !item?.system?.formulas?.damage?.formula) return;
	return item.rollDamage({
		critical: critOf(item, atk.isCritical),
		lastId: true,
		hitResult: { actorUuid: atk.actorUuid, attackMessageId: atk.attackMessageId ?? null, isCritical: !!atk.isCritical, hit: true },
	});
}

/** Chamado pelo invólucro do ataque (automation.mjs) depois que o sistema rola o ataque. */
export async function afterAttack(item, res) {
	if (mode() === "off" || !setting("wfAutoDamage") || !res?.hitResult) return;
	const hr = res.hitResult;
	const list = hr.attackResults?.length ? hr.attackResults : [{ ...hr, isCritical: !!(res.criticalStatus?.isCritical && hr.hit) }];
	for (const atk of list) {
		if (atk.revealed === false) {
			const msg = atk.attackMessageId ? game.messages.get(atk.attackMessageId) : null;
			if (msg?.isOwner) await msg.setFlag(MODULE_ID, "autoDamage", true);
			continue;
		}
		if (atk.hit && atk.actorUuid) await rollDamageFor(item, atk);
	}
	// efeitos do item com "aplicar no alvo atingido"
	await transferItemEffects(item, { hits: hitTargets(hr).map((h) => h.uuid) });
}

/** Ataque que esperava reação: quando o sistema revela o resultado, rola o dano. */
async function onRevealed(msg) {
	if (!(msg.author?.isSelf ?? msg.isAuthor)) return;
	if (!msg.getFlag(MODULE_ID, "autoDamage") || msg.getFlag(MODULE_ID, "autoDamageDone")) return;
	const hr = msg.getFlag("ordemparanormal", "hitResult");
	if (hr?.revealed !== true) return;
	await msg.setFlag(MODULE_ID, "autoDamageDone", true);
	if (!hr.hit || !hr.actorUuid) return;
	const mr = msg.getFlag("ordemparanormal", "messageRoll") ?? {};
	const item = mr.itemUuid ? await fromUuid(mr.itemUuid) : null;
	if (item) await rollDamageFor(item, { ...hr, attackMessageId: msg.id, isCritical: !!(mr.isCritical ?? hr.isCritical) });
}

/* ---------------- Dano: marcação e aplicação automática ---------------- */

let pendingDamage = null;
/** O invólucro de dano avisa qual alvo esta rolagem atinge (para danos de tipos misturados). */
export function markDamage(item, options) {
	const hr = options?.hitResult;
	pendingDamage = hr?.actorUuid ? { itemUuid: item.uuid, actorUuid: hr.actorUuid, attackMessageId: options.attackMessageId ?? hr.attackMessageId ?? null, type: item.system?.formulas?.damage?.type ?? "", at: Date.now() } : null;
}
export const clearDamageMark = () => (pendingDamage = null);

function tagDamageMessage(doc) {
	if (!pendingDamage || Date.now() - pendingDamage.at > 5000 || !doc.rolls?.length) return;
	if (doc.flags?.ordemparanormal?.damageTarget) {
		pendingDamage = null;
		return;
	}
	doc.updateSource({ [`flags.${MODULE_ID}.wfDamage`]: { actorUuid: pendingDamage.actorUuid, damageType: pendingDamage.type, attackMessageId: pendingDamage.attackMessageId } });
	pendingDamage = null;
}

/** Mestre ativo: aplica o dano das mensagens que trazem o alvo. */
async function autoApply(msg) {
	if (!isActiveGM() || mode() !== "auto") return;
	const dt = msg.flags?.ordemparanormal?.damageTarget ?? msg.flags?.[MODULE_ID]?.wfDamage;
	if (!dt?.actorUuid || msg.getFlag("ordemparanormal", "damageApplied")) return;
	const roll = msg.rolls?.[0];
	if (!roll) return;
	const target = await fromUuid(dt.actorUuid);
	if (!target) return;
	const attackMsg = dt.attackMessageId ? game.messages.get(dt.attackMessageId) : null;
	const extraRD = attackMsg?.getFlag("ordemparanormal", "damageBlock")?.amount ?? 0;
	const snap = snapshot(target);
	const r = await target.applyDamage(roll.total, { damageType: dt.damageType || undefined, extraRD });
	await msg.setFlag("ordemparanormal", "damageApplied", { at: Date.now(), by: game.user.id, amount: r?.finalDamage ?? 0, targetUuid: dt.actorUuid, auto: true });
	const blocked = r?.blocked > 0 ? ` (${L("wf.blocked", "{n} bloqueado", { n: r.blocked })})` : "";
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor: target }),
		whisper: game.users.filter((u) => u.isGM || target.testUserPermission(u, "OWNER")).map((u) => u.id),
		content: `<div class="opd-chat opd-wf-applied"><header><i class="fas fa-heart-crack"></i> ${L("wf.applied", "{name} sofreu {n} de dano", { name: esc(target.name), n: r?.finalDamage ?? 0 })}${blocked}</header>${undoButton()}</div>`,
		flags: { [MODULE_ID]: { undo: [snap] } },
	});
}

/* ---------------- Fotografia para Desfazer ---------------- */

const pvPath = (a) => (a.type === "agent" ? "system.PV.value" : "system.attributes.hp.value");
const pvMaxPath = (a) => (a.type === "agent" ? "system.PV.max" : "system.attributes.hp.max");

function snapshot(actor) {
	const get = (p) => foundry.utils.getProperty(actor, p);
	return { uuid: actor.uuid, pv: get(pvPath(actor)), san: get("system.SAN.value"), temp: actor.getFlag(MODULE_ID, "tempPV") ?? 0, effects: [], statuses: [] };
}

const undoButton = () => `<p class="opd-wf-undo-row"><a class="opd-chat-btn" data-opd-wf-undo><i class="fas fa-rotate-left"></i> ${L("wf.undo", "Desfazer")}</a></p>`;

async function undo(msg) {
	const list = msg.getFlag(MODULE_ID, "undo");
	if (!list?.length || msg.getFlag(MODULE_ID, "undone")) return;
	for (const s of list) {
		const a = await fromUuid(s.uuid);
		if (!a) continue;
		const upd = {};
		if (s.pv != null) upd[pvPath(a)] = s.pv;
		if (s.san != null && a.type === "agent") upd["system.SAN.value"] = s.san;
		upd[`flags.${MODULE_ID}.tempPV`] = s.temp ?? 0;
		await a.update(upd);
		const ids = (s.effects ?? []).filter((id) => a.effects.get(id));
		if (ids.length) await a.deleteEmbeddedDocuments("ActiveEffect", ids);
		for (const st of s.statuses ?? []) await a.toggleStatusEffect(st, { active: false });
	}
	const dmg = msg.getFlag(MODULE_ID, "damageMsg");
	if (dmg) await game.messages.get(dmg)?.unsetFlag("ordemparanormal", "damageApplied");
	await msg.setFlag(MODULE_ID, "undone", true);
	ui.notifications.info(L("wf.undone", "Desfeito."));
}

/* ---------------- Aplicar um resultado num alvo (roda no mestre ou no dono) ---------------- */

/**
 * payload: { uuid, damage: {tipo: valor}, ignoreRD, heal, temp, set, cond: [[id, rodadas]], effects: [dadosDeEfeito] }
 * Devolve { dealt, snap }.
 */
async function applyOutcome(p) {
	const a = await fromUuid(p.uuid);
	if (!a) return { dealt: 0, snap: null };
	const snap = snapshot(a);
	let dealt = 0;
	for (const [type, amount] of Object.entries(p.damage ?? {})) {
		if (!(amount > 0)) continue;
		const r = await a.applyDamage(amount, { damageType: type, ignoreRD: !!p.ignoreRD });
		dealt += Number(r?.finalDamage) || 0;
	}
	if (p.set === "pv0") await a.update({ [pvPath(a)]: 0 });
	if (p.set === "san0" && a.type === "agent") await a.update({ "system.SAN.value": 0 });
	if (p.heal > 0) {
		const cur = Number(foundry.utils.getProperty(a, pvPath(a))) || 0;
		const max = Number(foundry.utils.getProperty(a, pvMaxPath(a))) || cur + p.heal;
		await a.update({ [pvPath(a)]: Math.min(max, cur + p.heal) });
	}
	if (p.temp > 0) {
		const cur = Number(a.getFlag(MODULE_ID, "tempPV")) || 0;
		if (p.temp > cur) await a.setFlag(MODULE_ID, "tempPV", p.temp); // PV temporários não somam: fica o maior
	}
	const combat = game.combat;
	for (const [id, rounds] of p.cond ?? []) {
		if (a.statuses?.has(id)) continue;
		const eff = await a.toggleStatusEffect(id, { active: true });
		snap.statuses.push(id);
		if (rounds > 0 && eff?.update) {
			await eff.update({
				duration: combat?.started ? { rounds, startRound: combat.round, startTurn: combat.turn, combat: combat.id } : { rounds },
				[`flags.${MODULE_ID}.roundsLeft`]: rounds,
			});
		}
	}
	if (p.effects?.length) {
		const created = await a.createEmbeddedDocuments("ActiveEffect", p.effects);
		snap.effects.push(...created.map((e) => e.id));
	}
	return { dealt, snap };
}

/** Aplica no próprio cliente se for dono; senão, pelo mestre. */
async function applyRemote(p) {
	const a = await fromUuid(p.uuid);
	if (a?.isOwner) return applyOutcome(p);
	try {
		return await callGM("wfApply", p);
	} catch (e) {
		ui.notifications.warn(L("wf.needGM", "Precisa de um mestre conectado para aplicar em {name}.", { name: a?.name ?? "?" }));
		return { dealt: 0, snap: null };
	}
}

/* ---------------- Testes de resistência ---------------- */

const SAVE_LABEL = () => ({ resilience: L("wf.save.resilience", "Fortitude"), reflexes: L("wf.save.reflexes", "Reflexos"), will: L("wf.save.will", "Vontade") });

/** Rola o teste aqui, sem diálogo do sistema. Devolve o total. */
async function rollSaveLocal(actor, skill, dt, label) {
	try {
		const rolls = await actor.rollSkill({ skill }, { configure: false }, { create: true, data: { flavor: `${label} · DT ${dt}` } });
		const t = rolls?.[0]?.total;
		if (Number.isFinite(t)) return t;
	} catch (e) {
		console.warn(`${MODULE_ID} | rollSkill falhou, usando fórmula própria`, e);
	}
	const sk = actor.system?.skills?.[skill] ?? {};
	const attr = sk.attr?.[0] ?? { resilience: "vit", reflexes: "dex", will: "pre" }[skill];
	const n = Number(actor.system?.attributes?.[attr]?.value) || 0;
	const bonus = (Number(sk.degree?.value ?? sk.value) || 0) + (Number(sk.mod) || 0);
	const roll = await new Roll(d20Pool(n, bonus)).evaluate();
	await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${esc(actor.name)}: ${label} · DT ${dt}` });
	return roll.total;
}

/** No cliente do jogador: pergunta se quer rolar agora (com a DT à vista). */
async function promptSave({ uuid, skill, dt, source }) {
	const actor = await fromUuid(uuid);
	if (!actor) return null;
	const label = SAVE_LABEL()[skill] ?? skill;
	const ok = await DialogV2().confirm({
		window: { title: L("wf.saveTitle", "Teste de resistência"), icon: "fas fa-shield-halved" },
		content: `<p>${L("wf.savePrompt", "{name}: role {save} contra DT {dt} ({source}).", { name: `<strong>${esc(actor.name)}</strong>`, save: `<strong>${label}</strong>`, dt, source: esc(source ?? "") })}</p>`,
		yes: { label: L("wf.roll", "Rolar"), icon: "fas fa-dice-d20" },
		no: { label: L("wf.rollLater", "Deixar o mestre rolar") },
		rejectClose: false,
	});
	if (!ok) return null;
	return rollSaveLocal(actor, skill, dt, label);
}

/** Quem rola o teste do alvo: o jogador dono (se pedido), o próprio cliente ou o mestre. */
export async function requestSave(actor, skill, dt, source = "") {
	const label = SAVE_LABEL()[skill] ?? skill;
	const players = game.users.filter((u) => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
	const timeout = (Number(setting("wfSaveTimeout")) || 30) * 1000;
	if (setting("wfSaves") === "players" && players.length) {
		const u = players.find((p) => p.character?.id === actor.id) ?? players[0];
		try {
			const t = await callUser(u.id, "wfSave", { uuid: actor.uuid, skill, dt, source }, timeout);
			if (Number.isFinite(t)) return t;
		} catch {
			/* sem resposta: segue para o mestre */
		}
	}
	if (actor.isOwner) return rollSaveLocal(actor, skill, dt, label);
	try {
		return await callGM("wfSaveAuto", { uuid: actor.uuid, skill, dt }, timeout);
	} catch {
		return rollSaveLocal(actor, skill, dt, label);
	}
}

/* ---------------- Áreas no mapa ---------------- */

function tokenOf(actor) {
	return actor?.getActiveTokens?.(true)?.[0] ?? globalThis.canvas?.tokens?.controlled?.find((t) => t.actor === actor) ?? null;
}

function sceneTokens() {
	return (globalThis.canvas?.tokens?.placeables ?? []).map((t) => ({ id: t.id, x: t.document.x, y: t.document.y, w: t.w ?? t.document.width * canvas.grid.size, h: t.h ?? t.document.height * canvas.grid.size, token: t }));
}

/** Espera um clique no mapa (Esc ou botão direito cancela). Mostra a área seguindo o mouse. */
function pickPoint(origin, area) {
	return new Promise((resolve) => {
		const view = globalThis.canvas?.app?.view;
		if (!view) return resolve(null);
		const g = new PIXI.Graphics();
		const layer = canvas.controls ?? canvas.interface ?? canvas.stage;
		layer.addChild(g);
		const px = (m) => (m / canvas.grid.distance) * canvas.grid.size;
		const draw = () => {
			const p = canvas.mousePosition ?? { x: 0, y: 0 };
			g.clear();
			g.lineStyle(3, 0xc0392b, 0.9).beginFill(0xc0392b, 0.18);
			const shape = templateShape(area.t);
			if (shape === "circle") g.drawCircle(p.x, p.y, px(area.d));
			else {
				const dir = Math.atan2(p.y - origin.y, p.x - origin.x);
				const R = px(area.d);
				if (shape === "cone") {
					const half = ((CONFIG.MeasuredTemplate?.defaults?.angle ?? 53.13) * Math.PI) / 360;
					g.moveTo(origin.x, origin.y).arc(origin.x, origin.y, R, dir - half, dir + half).lineTo(origin.x, origin.y);
				} else {
					const w = px(canvas.grid.distance) / 2;
					const nx = -Math.sin(dir) * w, ny = Math.cos(dir) * w;
					const ex = origin.x + Math.cos(dir) * R, ey = origin.y + Math.sin(dir) * R;
					g.drawPolygon([origin.x + nx, origin.y + ny, ex + nx, ey + ny, ex - nx, ey - ny, origin.x - nx, origin.y - ny]);
				}
			}
			g.endFill();
		};
		const done = (val) => {
			view.removeEventListener("pointermove", draw);
			view.removeEventListener("pointerdown", down, true);
			document.removeEventListener("keydown", key, true);
			g.destroy();
			resolve(val);
		};
		const down = (ev) => {
			ev.stopPropagation();
			ev.preventDefault();
			if (ev.button === 2) return done(null);
			const p = canvas.mousePosition;
			done(p ? { x: p.x, y: p.y } : null);
		};
		const key = (ev) => {
			if (ev.key === "Escape") done(null);
		};
		view.addEventListener("pointermove", draw);
		view.addEventListener("pointerdown", down, true);
		document.addEventListener("keydown", key, true);
		ui.notifications.info(L("wf.placeHint", "Clique no mapa para colocar a área (Esc cancela)."));
		draw();
	});
}

/**
 * Coloca a área (centrada no conjurador ou onde o usuário clicar), marca quem está dentro
 * e devolve { targets: [Actor], templateId }.
 */
export async function placeArea(caster, area, { label = "" } = {}) {
	if (!globalThis.canvas?.ready || !area?.d) return null;
	const tok = tokenOf(caster);
	const center = tok ? { x: tok.center.x, y: tok.center.y } : null;
	let point = null;
	if (area.self) point = center;
	else {
		point = await pickPoint(center ?? canvas.mousePosition, area);
		if (!point) return null;
	}
	if (!point) return null;
	const shape = templateShape(area.t);
	const directional = shape === "cone" || shape === "ray";
	const origin = directional && center ? center : point;
	const direction = directional && center ? (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI : 0;
	const geo = { t: area.t, x: origin.x, y: origin.y, direction, distance: area.d, angle: CONFIG.MeasuredTemplate?.defaults?.angle ?? 53.13, width: canvas.grid.distance };
	const toks = sceneTokens();
	const ids = tokensInArea(geo, toks, { size: canvas.grid.size, distance: canvas.grid.distance }, { exclude: area.self && tok ? [tok.id] : [] });
	let templateId = null;
	try {
		const data = { t: shape, x: origin.x, y: origin.y, distance: area.d, direction, angle: geo.angle, width: canvas.grid.distance, fillColor: game.user.color?.css ?? "#c0392b", flags: { [MODULE_ID]: { workflow: label, caster: caster.uuid } } };
		const [tpl] = await canvas.scene.createEmbeddedDocuments("MeasuredTemplate", [data]);
		templateId = tpl?.id ?? null;
	} catch (e) {
		console.warn(`${MODULE_ID} | não foi possível desenhar a área`, e);
	}
	const chosen = toks.filter((t) => ids.includes(t.id));
	for (const t of canvas.tokens.placeables) t.setTarget?.(false, { releaseOthers: false, groupSelection: true });
	for (const t of chosen) t.token.setTarget?.(true, { releaseOthers: false, groupSelection: true });
	return { targets: chosen.map((t) => t.token.actor).filter(Boolean), templateId };
}

/* ---------------- Efeitos dos itens (DAE) ---------------- */

/** Efeitos do item marcados para irem aos alvos: applyTo = target | targetFail | self. */
function itemEffectsFor(item, who) {
	return [...(item?.effects ?? [])].filter((e) => !e.transfer && e.getFlag?.(MODULE_ID, "applyTo") === who && !e.disabled);
}

function effectCopy(e, item, caster) {
	const data = e.toObject();
	delete data._id;
	data.origin = item.uuid;
	data.transfer = false;
	const rd = caster?.getRollData?.() ?? {};
	data.changes = (data.changes ?? []).map((c) => ({ ...c, value: String(evalExpression(String(c.value), rd)) }));
	data.flags = foundry.utils.mergeObject(data.flags ?? {}, { [MODULE_ID]: { workflow: true, fromItem: item.uuid } });
	return data;
}

export async function transferItemEffects(item, { hits = [], failed = [], self = true } = {}) {
	if (!setting("wfEffects") || !item?.effects?.size) return;
	const caster = item.parent;
	const send = async (uuid, effects) => effects.length && applyRemote({ uuid, effects: effects.map((e) => effectCopy(e, item, caster)) });
	for (const u of hits) await send(u, itemEffectsFor(item, "target"));
	for (const u of failed) await send(u, itemEffectsFor(item, "targetFail"));
	if (self && caster && (hits.length || failed.length)) await send(caster.uuid, itemEffectsFor(item, "self"));
}

/* ---------------- Fluxo de rituais e habilidades ---------------- */

async function rollParts(parts, data = {}) {
	const out = [];
	for (const p of parts) {
		const roll = await new Roll(p.formula, data).evaluate();
		out.push({ ...p, total: roll.total, roll });
	}
	return out;
}

/**
 * Executa o fluxo para um ritual (ou habilidade com automação própria).
 * opts: { form, dt, plan, sustainedKey }
 */
export async function runWorkflow(caster, item, opts = {}) {
	if (mode() === "off") return null;
	const custom = item.getFlag(MODULE_ID, "auto") ?? null;
	const plan = opts.plan ?? ritualPlan(item.getFlag(MODULE_ID, "ritualKey") ?? item.name, opts.form ?? "normal", { custom: custom && Object.keys(custom).length ? custom : null });
	if (item.system?.duration === "sustained") plan.sustained = true;
	const hasItemEffects = [...(item.effects ?? [])].some((e) => e.getFlag?.(MODULE_ID, "applyTo"));
	if (!plan.known && !hasItemEffects) return null;
	if ((await itemMacros(item, "cast", { plan })) === false) return null;
	const bag = bagOf(caster);
	const dt = opts.dt ?? (Number(caster.system?.ritual?.DT) || 10) + (Number(bag.dt?.ritual) || 0) + (Number(bag.dt?.all) || 0);

	// 1) alvos
	let targets = [];
	let templateId = null;
	if (plan.self) targets = [caster];
	else {
		const marked = [...(game.user?.targets ?? [])].map((t) => t.actor).filter(Boolean);
		if (plan.area && setting("wfTemplates") && (plan.area.self || !marked.length)) {
			const placed = await placeArea(caster, plan.area, { label: item.name });
			if (placed) {
				// área colocada: valem só os que estão dentro (mesmo que ninguém)
				targets = placed.targets;
				templateId = placed.templateId;
				if (!targets.length) {
					ui.notifications.warn(L("wf.emptyArea", "{name}: ninguém dentro da área.", { name: item.name }));
					return null;
				}
			} else targets = marked;
		} else targets = marked;
	}
	if (!targets.length) {
		ui.notifications.warn(L("wf.noTargets", "{name}: marque os alvos (tecla T) para automatizar.", { name: item.name }));
		return null;
	}

	// 2) testes de resistência
	const saves = new Map();
	if (plan.save?.skill) {
		await itemMacros(item, "preSave", { plan, targets, dt });
		await Promise.all(
			targets.map(async (t) => {
				const total = await requestSave(t, plan.save.skill, dt, item.name);
				saves.set(t.uuid, { total, dt, success: Number.isFinite(total) && total >= dt });
			})
		);
		await itemMacros(item, "postSave", { plan, targets, dt, saves });
	}

	// 3) dano: uma rolagem para todos (como nos livros), mais a do "passou" se for diferente
	const rd = caster.getRollData?.() ?? {};
	const failParts = damageParts(plan.dmg);
	const rolledFail = await rollParts(failParts, rd);
	const rolledSaved = plan.saved?.dmg ? await rollParts(damageParts(plan.saved.dmg), rd) : null;
	await itemMacros(item, "postDamage", { plan, rolled: rolledFail, rolledSaved });
	const heal = plan.heal ? (await new Roll(String(plan.heal), rd).evaluate()).total : 0;
	const temp = plan.temp ? (await new Roll(String(plan.temp), rd).evaluate()).total : 0;

	// 4) aplicar
	const sustainedBy = plan.sustained ? `${caster.uuid}|${item.id}` : null;
	const results = [];
	const snaps = [];
	const assisted = mode() === "assisted";
	const pending = [];
	const apply = async (payload) => {
		if (assisted) {
			pending.push(payload);
			return null;
		}
		return applyRemote(payload);
	};
	let totalDealt = 0;
	const failedUuids = [];
	const hitUuids = [];
	for (const t of targets) {
		const sv = saves.get(t.uuid) ?? null;
		const o = outcome(plan, sv ? sv.success : null);
		const useSaved = sv?.success && plan.saved;
		const rolled = useSaved ? rolledSaved ?? [] : o.parts.length ? rolledFail : [];
		const damage = damageByType(rolled, { half: o.half });
		const effects = [];
		const effSpec = o.effect ?? (plan.effect && !plan.self ? plan.effect : null);
		if (effSpec) effects.push(effectData(effSpec, { origin: item.uuid, img: item.img, data: caster.getRollData?.() ?? {}, sustainedBy }));
		if (plan.self && plan.effect) effects.push(effectData(plan.effect, { origin: item.uuid, img: item.img, data: caster.getRollData?.() ?? {}, sustainedBy }));
		const res = await apply({ uuid: t.uuid, damage, ignoreRD: o.ignoreRD, heal, temp, set: o.set, cond: o.cond, effects: effects.filter(Boolean) });
		if (res?.snap) snaps.push(res.snap);
		totalDealt += res?.dealt ?? Object.values(damage).reduce((a, v) => a + v, 0);
		if (!o.none) hitUuids.push(t.uuid);
		if (sv && !sv.success) failedUuids.push(t.uuid);
		const rolledTotal = Object.values(damage).reduce((s, v) => s + v, 0);
		results.push({
			name: t.name,
			save: sv,
			damage: res?.dealt ?? rolledTotal,
			half: o.half,
			conds: o.cond.map(([id]) => id),
			note: [o.set === "pv0" ? L("wf.pv0", "PV a 0") : "", o.set === "san0" ? L("wf.san0", "SAN a 0") : "", heal ? `+${heal} PV` : "", temp ? `+${temp} PV temp.` : ""].filter(Boolean).join(" · "),
		});
	}
	if (plan.tempFromDamage && totalDealt > 0) {
		const r = await apply({ uuid: caster.uuid, temp: totalDealt });
		if (r?.snap) snaps.push(r.snap);
	}
	if (plan.selfDmg) {
		const rs = await rollParts(damageParts(plan.selfDmg), rd);
		const r = await apply({ uuid: caster.uuid, damage: damageByType(rs) });
		if (r?.snap) snaps.push(r.snap);
	}
	if (!plan.save) failedUuids.push(...hitUuids);
	if (!assisted) await transferItemEffects(item, { hits: hitUuids, failed: failedUuids });

	// 5) área: apaga se instantâneo; se sustentado, fica ligada ao ritual
	if (templateId) {
		if (sustainedBy) await canvas.scene.updateEmbeddedDocuments("MeasuredTemplate", [{ _id: templateId, [`flags.${MODULE_ID}.sustainedBy`]: sustainedBy }]).catch(() => {});
		else if (setting("wfRemoveTemplates")) setTimeout(() => canvas.scene?.deleteEmbeddedDocuments("MeasuredTemplate", [templateId]).catch(() => {}), 2500);
	}

	// 6) card-resumo
	const wf = { plan, dt, targets: targets.map((t) => t.uuid), results };
	await itemMacros(item, "postApply", wf);
	await summaryCard(caster, item, { plan, dt, results, rolls: [...rolledFail, ...(rolledSaved ?? [])].map((r) => r.roll), snaps, pending: assisted ? { list: pending, item: item.uuid, hits: hitUuids, failed: failedUuids } : null });
	return wf;
}

async function summaryCard(caster, item, { plan, dt, results, rolls, snaps, pending = null }) {
	const rows = summaryRows(results)
		.map((r) => {
			const conds = r.conds.map((c) => game.i18n.localize(CONFIG.statusEffects?.find((s) => s.id === c)?.name ?? c)).join(", ");
			return `<tr><td>${esc(r.name)}</td><td>${r.save}</td><td>${r.damage}${r.half ? " ½" : ""}</td><td>${esc([conds, r.note].filter(Boolean).join(" · "))}</td></tr>`;
		})
		.join("");
	const saveTxt = plan.save ? `${SAVE_LABEL()[plan.save.skill]} · DT ${dt} · ${L(`wf.mode.${plan.save.mode}`, { half: "metade", partial: "parcial", negate: "anula" }[plan.save.mode] ?? plan.save.mode)}` : L("wf.noSave", "sem teste");
	const notes = [plan.manual ? `<p class="opd-hint"><i class="fas fa-hand"></i> ${esc(plan.manual)}</p>` : "", plan.repeat ? `<p class="opd-hint"><i class="fas fa-repeat"></i> ${L("wf.repeat", "Repete a cada turno enquanto durar.")}</p>` : ""].join("");
	const gmUndo = pending ? applyButton() : undoButton();
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor: caster }),
		rolls: rolls.filter(Boolean),
		content: `<div class="opd-chat opd-wf"><header><i class="fas fa-diagram-project"></i> ${esc(item.name)}${plan.form && plan.form !== "normal" ? ` (${L(`wf.form.${plan.form}`, { student: "Discente", true: "Verdadeiro" }[plan.form] ?? plan.form)})` : ""}</header>
			<p class="opd-hint">${saveTxt}</p>
			<table class="opd-wf-table"><thead><tr><th>${L("wf.col.target", "Alvo")}</th><th>${L("wf.col.save", "Teste")}</th><th>${L("wf.col.damage", "Dano")}</th><th>${L("wf.col.effects", "Efeitos")}</th></tr></thead><tbody>${rows}</tbody></table>
			${notes}${gmUndo}</div>`,
		flags: { [MODULE_ID]: { undo: snaps.filter(Boolean), workflow: true, ...(pending ? { pending } : {}) } },
	});
}

const applyButton = () => `<p class="opd-wf-undo-row"><a class="opd-chat-btn" data-opd-wf-apply><i class="fas fa-check"></i> ${L("wf.applyAll", "Aplicar nos alvos")}</a></p>`;

/** Modo assistido: o mestre confere o card e aplica tudo de uma vez (com Desfazer depois). */
async function applyPending(msg) {
	const p = msg.getFlag(MODULE_ID, "pending");
	if (!p?.list?.length || msg.getFlag(MODULE_ID, "applied")) return;
	await msg.setFlag(MODULE_ID, "applied", true);
	const snaps = [];
	for (const payload of p.list) {
		const r = await applyOutcome(payload);
		if (r?.snap) snaps.push(r.snap);
	}
	const item = p.item ? await fromUuid(p.item) : null;
	if (item) await transferItemEffects(item, { hits: p.hits ?? [], failed: p.failed ?? [] });
	await msg.update({ content: msg.content.replace(/<p class="opd-wf-undo-row">[\s\S]*?<\/p>/, undoButton()), [`flags.${MODULE_ID}.undo`]: snaps });
}

/** Fim de um ritual sustentado: remove efeitos e áreas ligados a ele. */
export async function endSustained(caster, itemId) {
	const key = `${caster.uuid}|${itemId}`;
	const run = async () => {
		const unlinked = (globalThis.canvas?.tokens?.placeables ?? []).filter((t) => !t.document?.actorLink).map((t) => t.actor);
		for (const a of [...(game.actors ?? []), ...unlinked]) {
			if (!a?.effects) continue;
			const ids = a.effects.filter((e) => e.getFlag(MODULE_ID, "sustainedBy") === key).map((e) => e.id);
			if (ids.length) await a.deleteEmbeddedDocuments("ActiveEffect", ids);
		}
		for (const s of game.scenes ?? []) {
			const tids = s.templates?.filter((t) => t.getFlag(MODULE_ID, "sustainedBy") === key).map((t) => t.id) ?? [];
			if (tids.length) await s.deleteEmbeddedDocuments("MeasuredTemplate", tids);
		}
	};
	if (game.user.isGM) return run();
	return callGM("wfEndSustained", { uuid: caster.uuid, itemId }).catch(() => {});
}

/* ---------------- Editor de automação do item (o "Midi/DAE" do item) ---------------- */

const DMG_OPTIONS = Object.keys(DMG);
const COND_IDS = () => (CONFIG.statusEffects ?? []).map((s) => ({ id: s.id, name: game.i18n.localize(s.name ?? s.label ?? s.id) }));

/** Diálogo para configurar a automação de um ritual ou habilidade (dano, teste, condição, área, macros). */
export async function automationConfig(item) {
	const cur = item.getFlag(MODULE_ID, "auto") ?? {};
	const n = cur.n ?? {};
	const d0 = n.dmg?.[0] ?? ["", "blood"];
	const c0 = n.cond?.[0] ?? ["", 1];
	const onUse = item.getFlag(MODULE_ID, "onUse") ?? "";
	const sel = (name, opts, v) => `<select name="${name}">${opts.map((o) => `<option value="${o.v}" ${String(o.v) === String(v ?? "") ? "selected" : ""}>${esc(o.l)}</option>`).join("")}</select>`;
	const plan = ritualPlan(item.name, "normal");
	const content = `<div class="opd-dialog opd-wf-config">
		${plan.known && !cur.n ? `<p class="opd-hint">${L("wf.cfg.builtin", "Este ritual já tem automação pronta do Dossiê. Preencha aqui só se quiser trocar.")}</p>` : ""}
		<fieldset><legend>${L("wf.cfg.damage", "Dano ou cura")}</legend>
			<label class="opd-row">${L("wf.cfg.formula", "Fórmula")} <input name="dmg" value="${esc(d0[0])}" placeholder="3d6+@attributes.pre.value"></label>
			<label class="opd-row">${L("wf.cfg.type", "Tipo")} ${sel("type", DMG_OPTIONS.map((k) => ({ v: k, l: game.i18n.localize(`op.damageTypeChoices.${DMG[k]}`) })), d0[1])}</label>
			<label class="opd-row">${L("wf.cfg.heal", "Cura (PV)")} <input name="heal" value="${esc(n.heal ?? "")}"></label>
			<label class="opd-row">${L("wf.cfg.temp", "PV temporários")} <input name="temp" value="${esc(n.temp ?? "")}"></label>
		</fieldset>
		<fieldset><legend>${L("wf.cfg.save", "Teste de resistência")}</legend>
			<label class="opd-row">${L("wf.cfg.resistance", "Resistência")} ${sel("res", [{ v: "", l: "—" }, { v: "Fortitude parcial", l: "Fortitude parcial" }, { v: "Fortitude reduz à metade", l: "Fortitude metade" }, { v: "Fortitude anula", l: "Fortitude anula" }, { v: "Reflexos parcial", l: "Reflexos parcial" }, { v: "Reflexos reduz à metade", l: "Reflexos metade" }, { v: "Reflexos anula", l: "Reflexos anula" }, { v: "Vontade parcial", l: "Vontade parcial" }, { v: "Vontade reduz à metade", l: "Vontade metade" }, { v: "Vontade anula", l: "Vontade anula" }], n.res)}</label>
			<label class="opd-row">${L("wf.cfg.cond", "Condição em quem falha")} ${sel("cond", [{ v: "", l: "—" }, ...COND_IDS().map((c) => ({ v: c.id, l: c.name }))], c0[0])}</label>
			<label class="opd-row">${L("wf.cfg.rounds", "Rodadas (0 = até remover)")} <input type="number" name="rounds" value="${Number(c0[1]) || 0}"></label>
		</fieldset>
		<fieldset><legend>${L("wf.cfg.targets", "Alvos")}</legend>
			<label class="opd-row">${L("wf.cfg.who", "Quem")} ${sel("who", [{ v: "targets", l: L("wf.cfg.whoTargets", "Alvos marcados") }, { v: "self", l: L("wf.cfg.whoSelf", "Só o usuário") }, { v: "area", l: L("wf.cfg.whoArea", "Área") }], n.self ? "self" : n.area ? "area" : "targets")}</label>
			<label class="opd-row">${L("wf.cfg.area", "Área")} ${sel("areaT", [{ v: "sphere", l: L("wf.area.sphere", "Esfera/explosão") }, { v: "cone", l: L("wf.area.cone", "Cone") }, { v: "line", l: L("wf.area.line", "Linha") }, { v: "emanation", l: L("wf.area.emanation", "Emanação (em volta do usuário)") }], n.area?.t)} <input type="number" name="areaD" value="${n.area?.d ?? 6}" step="1.5" style="max-width:5em"> m</label>
		</fieldset>
		<fieldset><legend>${L("wf.cfg.macros", "Macros por etapa")}</legend>
			<textarea name="onUse" rows="3" placeholder="postApply|Minha Macro; cast|Outra">${esc(typeof onUse === "string" ? onUse : onUse.map((m) => `${m.stage}|${m.macro}`).join("; "))}</textarea>
			<p class="opd-hint">${L("wf.cfg.stages", "Etapas")}: ${STAGES.join(", ")}</p>
		</fieldset>
		<p class="opd-hint">${L("wf.cfg.effectsHint", "Efeitos Ativos do item com \"Aplicar em: alvo\" são copiados para os alvos (aba Efeitos do item).")}</p>
	</div>`;
	const res = await DialogV2().wait({
		window: { title: L("wf.cfg.title", "Automação: {name}", { name: item.name }), icon: "fas fa-diagram-project" },
		classes: ["opd-dialog-app"],
		position: { width: 520 },
		content,
		buttons: [
			{ action: "save", label: L("wf.cfg.save2", "Salvar"), icon: "fas fa-check", default: true, callback: (ev, btn) => formObject(btn.form) },
			{ action: "clear", label: L("wf.cfg.clear", "Limpar") },
			{ action: "cancel", label: game.i18n.localize("Cancel") },
		],
		rejectClose: false,
	});
	if (!res || res === "cancel") return;
	if (res === "clear") {
		await item.unsetFlag(MODULE_ID, "auto");
		return item.unsetFlag(MODULE_ID, "onUse");
	}
	const form = {};
	if (res.dmg) form.dmg = [[String(res.dmg), res.type]];
	if (res.heal) form.heal = String(res.heal);
	if (res.temp) form.temp = String(res.temp);
	if (res.res) form.res = res.res;
	else form.noSave = true;
	if (res.cond) form.cond = [[res.cond, Number(res.rounds) || 0]];
	if (res.who === "self") form.self = true;
	if (res.who === "area") form.area = { t: res.areaT, d: Number(res.areaD) || 6, self: res.areaT === "emanation" };
	else form.area = null;
	await item.setFlag(MODULE_ID, "auto", { n: form });
	await item.setFlag(MODULE_ID, "onUse", String(res.onUse ?? ""));
	ui.notifications.info(L("wf.cfg.saved", "Automação salva."));
}

/* ---------------- Registro ---------------- */

export function registerWorkflow() {
	registerRpc("wfApply", (p) => applyOutcome(p));
	registerRpc("wfSave", (p) => promptSave(p));
	registerRpc("wfSaveAuto", async (p) => {
		const a = await fromUuid(p.uuid);
		return a ? rollSaveLocal(a, p.skill, p.dt, SAVE_LABEL()[p.skill] ?? p.skill) : null;
	});
	registerRpc("wfEndSustained", async (p) => {
		const a = await fromUuid(p.uuid);
		if (a) await endSustained(a, p.itemId);
		return true;
	});

	Hooks.on("preCreateChatMessage", (doc) => tagDamageMessage(doc));
	Hooks.on("createChatMessage", (msg) => autoApply(msg).catch((e) => console.error(`${MODULE_ID} | autoApply`, e)));
	Hooks.on("updateChatMessage", (msg) => onRevealed(msg).catch((e) => console.error(`${MODULE_ID} | reveal`, e)));

	// Botão Desfazer (só o mestre vê)
	Hooks.on("renderChatMessageHTML", (msg, html) => {
		const ap = html.querySelector?.("[data-opd-wf-apply]");
		if (ap) {
			if (!game.user.isGM || msg.getFlag(MODULE_ID, "applied")) ap.closest(".opd-wf-undo-row")?.remove();
			else ap.addEventListener("click", (ev) => {
				ev.preventDefault();
				applyPending(msg);
			});
		}
		const btn = html.querySelector?.("[data-opd-wf-undo]");
		if (!btn) return;
		if (!game.user.isGM || msg.getFlag(MODULE_ID, "undone")) {
			btn.closest(".opd-wf-undo-row")?.remove();
			return;
		}
		btn.addEventListener("click", (ev) => {
			ev.preventDefault();
			undo(msg);
		});
	});

	// Rodadas das condições aplicadas pelo fluxo
	Hooks.on("updateCombat", async (combat, changes) => {
		if (!isActiveGM() || !("round" in changes)) return;
		for (const c of combat.combatants) {
			const a = c.actor;
			if (!a) continue;
			const del = [];
			const upd = [];
			for (const e of a.effects) {
				const left = e.getFlag(MODULE_ID, "roundsLeft");
				if (!left) continue;
				if (left <= 1) del.push(e.id);
				else upd.push({ _id: e.id, [`flags.${MODULE_ID}.roundsLeft`]: left - 1 });
			}
			if (del.length) await a.deleteEmbeddedDocuments("ActiveEffect", del);
			if (upd.length) await a.updateEmbeddedDocuments("ActiveEffect", upd);
		}
	});

	// macro.execute nos efeitos (como o DAE): "NomeDaMacro arg1 arg2" roda com args[0] = "on"/"off"
	const effectMacro = async (effect, state) => {
		if (!isActiveGM()) return;
		const actor = effect.parent?.documentName === "Actor" ? effect.parent : null;
		if (!actor) return;
		for (const ch of effect.changes ?? []) {
			if (ch.key !== "macro.execute" && ch.key !== `flags.${MODULE_ID}.macro`) continue;
			const [name, ...args] = String(ch.value).match(/"[^"]+"|\S+/g)?.map((s) => s.replace(/^"|"$/g, "")) ?? [];
			if (name) await runMacro(name, { actor, effect, token: actor.getActiveTokens?.()[0] ?? null, args: [state, ...args] });
		}
	};
	Hooks.on("createActiveEffect", (e) => effectMacro(e, "on"));
	Hooks.on("deleteActiveEffect", (e) => effectMacro(e, "off"));

	// Botão "Automação" nas fichas de ritual e habilidade (como a aba do Midi/DAE nos itens)
	Hooks.on("getHeaderControlsApplicationV2", (app, controls) => addItemControl(app, controls));

	// "Aplicar em" no editor de efeitos
	Hooks.on("renderActiveEffectConfig", (app, html) => {
		const root = html instanceof HTMLElement ? html : html?.[0];
		const doc = app.document;
		if (!root || doc.parent?.documentName !== "Item" || root.querySelector(".opd-apply-to")) return;
		const cur = doc.getFlag(MODULE_ID, "applyTo") ?? "";
		const box = document.createElement("fieldset");
		box.className = "opd-apply-to";
		box.innerHTML = `<legend>${L("wf.applyToTitle", "Aplicar em (automação)")}</legend>
			<select>${[["", L("wf.applyTo.none", "Só no dono (padrão do Foundry)")], ["target", L("wf.applyTo.target", "Alvos atingidos")], ["targetFail", L("wf.applyTo.fail", "Alvos que falharem no teste")], ["self", L("wf.applyTo.self", "Usuário, quando usar o item")]].map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
			<p class="opd-hint">${L("wf.applyTo.hint", "Para ir aos alvos, desmarque \"Aplicar no ator\" (transferir).")}</p>`;
		box.querySelector("select").addEventListener("change", async (ev) => {
			const v = ev.target.value;
			if (v) await doc.update({ transfer: false, [`flags.${MODULE_ID}.applyTo`]: v });
			else await doc.unsetFlag(MODULE_ID, "applyTo");
		});
		(root.querySelector('section[data-tab="details"], .tab[data-tab="details"]') ?? root.querySelector("form") ?? root).append(box);
	});
}

function addItemControl(app, controls) {
	const item = app.document;
	if (item?.documentName !== "Item" || !["ritual", "ability"].includes(item.type) || !item.isOwner) return;
	if (controls.some((c) => c.action === "opdAutomation")) return;
	controls.push({ action: "opdAutomation", icon: "fas fa-diagram-project", label: L("wf.cfg.button", "Automação"), onClick: () => automationConfig(item) });
}

export { STAGES };
