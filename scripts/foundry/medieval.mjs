// Terror Medieval (suplemento de fã) no Foundry: Luz contra Escuridão, Portas da Morte,
// Combate Brutal, Estresse, Acampamentos, Talismãs, patentes, gerador de missões e Arsenal.
// Cada regra tem um interruptor nas configurações (todas dependem de "Terror Medieval" ligado).
import { MODULE_ID, T, L, setting, esc, isActiveGM, d20Pool } from "./constants.mjs";
import { EXTENSIONS, actorBag } from "./automation.mjs";
import { importThreats, placeTokens } from "./bestiary.mjs";
import { findThreat } from "../logic/threat-data.mjs";
import * as M from "../logic/medieval.mjs";
import { LIGHT, BRUTAL, STRESS, CAMP, MISSIONS, TORMENTS, TABLES } from "../data/medieval.mjs";
import { CATALOG, catalogItem, toChanges } from "../logic/medieval-items.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formObject = (form) => new foundry.applications.ux.FormDataExtended(form).object;
const REGION_ICON = { head: "fa-head-side-virus", torso: "fa-shirt", belly: "fa-person-dots-from-line", arms: "fa-hand-fist", legs: "fa-shoe-prints" };

/* ---------------- Configurações ---------------- */

export function registerMedievalSettings() {
	const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, type: Boolean, default: true, ...data });
	reg("medieval", { name: "OPD.settings.medieval", hint: "OPD.settings.medievalHint", default: false, requiresReload: true });
	reg("medLight", { name: "OPD.settings.medLight", hint: "OPD.settings.medLightHint" });
	reg("medDeathDoor", { name: "OPD.settings.medDeathDoor", hint: "OPD.settings.medDeathDoorHint" });
	reg("medDeathDoorThreats", { name: "OPD.settings.medDeathDoorThreats", hint: "OPD.settings.medDeathDoorThreatsHint", default: false });
	reg("medBrutal", { name: "OPD.settings.medBrutal", hint: "OPD.settings.medBrutalHint" });
	reg("medStress", { name: "OPD.settings.medStress", hint: "OPD.settings.medStressHint" });
	reg("medCamp", { name: "OPD.settings.medCamp", hint: "OPD.settings.medCampHint" });
	reg("medTalismans", { name: "OPD.settings.medTalismans", hint: "OPD.settings.medTalismansHint" });
	reg("medPatents", { name: "OPD.settings.medPatents", hint: "OPD.settings.medPatentsHint" });
	game.settings.register(MODULE_ID, "medAmbushes", { scope: "world", config: false, type: Number, default: 0 });
}

/** Regra ligada? (o interruptor geral e o da regra). */
export const med = (key) => {
	try {
		return Boolean(setting("medieval") && (key ? setting(key) : true));
	} catch {
		return false;
	}
};

/* ---------------- Luz contra Escuridão ---------------- */

export function sceneLight(scene = globalThis.canvas?.scene) {
	if (!scene) return "fair";
	const f = scene.getFlag?.(MODULE_ID, "light");
	if (f && f !== "auto") return f;
	const dark = scene.environment?.darknessLevel ?? scene.darkness ?? 0;
	return M.lightFromDarkness(dark);
}

export const isCreature = (actor) => actor?.type === "threat" && (actor.system?.details?.creatureType ?? "creature") === "creature";

function sensesOf(actor) {
	if (actor?.type === "threat") return actor.system?.traits ?? {};
	return { ...(actor?.getFlag?.(MODULE_ID, "senses") ?? {}), ...(actorBag(actor).sense ?? {}) };
}

export async function setSceneLight(level, scene = canvas?.scene) {
	if (!scene || !game.user.isGM) return;
	await scene.setFlag(MODULE_ID, "light", level);
}

/** Aplica os efeitos de luz da cena aos agentes com token nela (Estresse com teste, condições). */
export async function applyLightToAgents(scene = canvas?.scene) {
	if (!game.user.isGM || !scene) return;
	const level = sceneLight(scene);
	const tokens = scene.tokens.filter((t) => t.actor?.type === "agent");
	for (const tok of tokens) {
		const actor = tok.actor;
		const e = M.lightEffects(level, { senses: sensesOf(actor) });
		const prev = actor.getFlag(MODULE_ID, "lightStatuses") ?? [];
		for (const s of prev) if (!e.conditions.includes(s)) await actor.toggleStatusEffect(s, { active: false });
		for (const s of e.conditions) await actor.toggleStatusEffect(s, { active: true });
		await actor.setFlag(MODULE_ID, "lightStatuses", e.conditions);
		if (!e.stress) continue;
		const roll = await new Roll(e.stress).evaluate();
		const dt = 10 + (Number(actor.system?.PE?.perRound) || 0);
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker({ actor }),
			rolls: [roll],
			content: `<div class="opd-chat med light-${level}"><header><i class="fas fa-moon"></i> ${L("med.light.card", "{name} na luz {level}", { name: esc(actor.name), level: LIGHT[level].label })}</header>
        <p>${L("med.light.stress", "Estresse {n} (Vontade DT {dt} reduz à metade).", { n: roll.total, dt })}</p>
        <div class="opd-chat-buttons">
          <button type="button" data-opd-roll="will" data-dt="${dt}" data-actor="${actor.uuid}"><i class="fas fa-brain"></i> ${L("med.rollWill", "Rolar Vontade")}</button>
          <button type="button" data-opd-stress="${roll.total}" data-actor="${actor.uuid}">${L("med.applyFull", "Aplicar {n}", { n: roll.total })}</button>
          <button type="button" data-opd-stress="${Math.floor(roll.total / 2)}" data-actor="${actor.uuid}">${L("med.applyHalf", "Aplicar metade ({n})", { n: Math.floor(roll.total / 2) })}</button>
        </div></div>`,
		});
	}
}

/** Estresse (ou perda de SAN sem a regra de Estresse). */
export async function applyStress(actor, n) {
	n = Number(n) || 0;
	if (!actor || !n) return;
	const cur = Number(actor.system?.SAN?.value) || 0;
	if (med("medStress") && actor.type === "agent") {
		const stress = (Number(actor.getFlag(MODULE_ID, "stress")) || 0) + n;
		const max = Number(actor.system?.SAN?.max) || 0;
		return actor.update({ "system.SAN.value": Math.max(0, max - stress), [`flags.${MODULE_ID}.stress`]: stress }, { opdStress: true });
	}
	return actor.update({ "system.SAN.value": Math.max(0, cur - n) });
}

/** Reduz Estresse (cura de SAN). */
export async function reduceStress(actor, n) {
	n = Number(n) || 0;
	if (!actor || !n) return;
	if (med("medStress") && actor.type === "agent") {
		const stress = Math.max(0, (Number(actor.getFlag(MODULE_ID, "stress")) || 0) - n);
		const max = Number(actor.system?.SAN?.max) || 0;
		return actor.update({ "system.SAN.value": Math.max(0, max - stress), [`flags.${MODULE_ID}.stress`]: stress }, { opdStress: true });
	}
	const cur = Number(actor.system?.SAN?.value) || 0;
	return actor.update({ "system.SAN.value": Math.min(Number(actor.system?.SAN?.max) || cur + n, cur + n) });
}

/* ---------------- HUD (luz e mira) ---------------- */

export function renderMedievalHud() {
	if (!med()) return document.getElementById("opd-med-hud")?.remove();
	let hud = document.getElementById("opd-med-hud");
	if (!hud) {
		hud = document.createElement("section");
		hud.id = "opd-med-hud";
		hud.className = "opd-med-hud";
		document.body.append(hud);
	}
	const level = sceneLight();
	const flag = canvas?.scene?.getFlag?.(MODULE_ID, "light") ?? "auto";
	const aim = game.user.getFlag(MODULE_ID, "aim") ?? "";
	const gm = game.user.isGM;
	const light = med("medLight")
		? `<div class="opd-hud-light light-${level}" data-tooltip="${esc(LIGHT[level].examples)}">
        <i class="fas ${level === "dark" ? "fa-moon" : level === "bright" ? "fa-sun" : "fa-fire"}"></i>
        ${gm ? `<select data-opd-light>${["auto", ...M.LIGHT_LEVELS].map((l) => `<option value="${l}" ${l === flag ? "selected" : ""}>${l === "auto" ? L("med.light.auto", "Auto ({level})", { level: LIGHT[level].label }) : LIGHT[l].label}</option>`).join("")}</select>
        <button type="button" data-opd-light-apply data-tooltip="${L("med.light.applyHint", "Aplicar Estresse e condições de luz aos agentes da cena")}"><i class="fas fa-eye-low-vision"></i></button>` : `<span>${LIGHT[level].label}</span>`}
      </div>`
		: "";
	const brutal = med("medBrutal")
		? `<div class="opd-hud-aim" data-tooltip="${L("med.aim.hint", "Região mirada nos seus próximos ataques (Combate Brutal)")}">
        ${["", ...M.REGIONS].map((r) => `<button type="button" class="${r === aim ? "on" : ""}" data-opd-aim="${r}" data-tooltip="${r ? BRUTAL.regions[r].label : L("med.aim.none", "Sem mira")}"><i class="fas ${r ? REGION_ICON[r] : "fa-crosshairs"}"></i></button>`).join("")}
      </div>`
		: "";
	const tools = gm
		? `<div class="opd-hud-tools">
        ${med("medCamp") ? `<button type="button" data-opd-camp data-tooltip="${L("med.camp.title", "Acampamento")}"><i class="fas fa-campground"></i></button>` : ""}
        <button type="button" data-opd-mission data-tooltip="${L("med.mission.title", "Gerador de áreas e missões")}"><i class="fas fa-dungeon"></i></button>
        <button type="button" data-opd-arsenal data-tooltip="${L("med.arsenal.title", "Arsenal Medieval")}"><i class="fas fa-shield-halved"></i></button>
      </div>`
		: `<div class="opd-hud-tools"><button type="button" data-opd-arsenal data-tooltip="${L("med.arsenal.title", "Arsenal Medieval")}"><i class="fas fa-shield-halved"></i></button></div>`;
	hud.innerHTML = `<span class="opd-hud-title">${L("med.short", "Terror Medieval")}</span>${light}${brutal}${tools}`;
	hud.querySelector("[data-opd-light]")?.addEventListener("change", (ev) => setSceneLight(ev.target.value));
	hud.querySelector("[data-opd-light-apply]")?.addEventListener("click", () => applyLightToAgents());
	for (const b of hud.querySelectorAll("[data-opd-aim]")) b.addEventListener("click", () => game.user.setFlag(MODULE_ID, "aim", b.dataset.opdAim).then(renderMedievalHud));
	hud.querySelector("[data-opd-camp]")?.addEventListener("click", () => campDialog());
	hud.querySelector("[data-opd-mission]")?.addEventListener("click", () => missionDialog());
	hud.querySelector("[data-opd-arsenal]")?.addEventListener("click", () => arsenal());
}

/* ---------------- Portas da Morte ---------------- */

function talismanMods(actor) {
	const ids = actor.items?.filter((i) => i.getFlag?.(MODULE_ID, "talisman") && i.system?.using?.state).map((i) => i.getFlag(MODULE_ID, "talisman")) ?? [];
	return {
		deathDoor: (ids.includes("juramento-morte") ? -1 : 0) + (ids.includes("biblia-selada") ? 4 : 0),
		mind: (ids.includes("juramento-morte") ? 1 : 0) + (ids.includes("biblia-selada") ? -2 : 0),
	};
}

async function enterDeathDoor(actor) {
	await actor.setFlag(MODULE_ID, "deathDoor", { tests: 0 });
	Hooks.callAll("opDossie.deathDoor", actor, { state: "enter" });
	for (const s of ["nauseated", "broken"]) await actor.toggleStatusEffect(s, { active: true });
	if (actor.statuses?.has("dying")) await actor.toggleStatusEffect("dying", { active: false });
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor }),
		content: `<div class="opd-chat med deathdoor"><header><i class="fas fa-door-open"></i> ${L("med.door.enter", "{name} está nas Portas da Morte", { name: esc(actor.name) })}</header>
      <p>${L("med.door.text", "Continua de pé: Enjoado, Alquebrado e –1d20 nos testes. Cada dano sofrido: 1d8+1 de Estresse e teste de Vigor (DT {dt}, +2 por teste). Qualquer cura encerra.", { dt: M.deathDoorDT({ creature: actor.type === "threat", vd: actor.system?.attributes?.vd?.value, mod: talismanMods(actor).deathDoor }) })}</p></div>`,
	});
}

async function leaveDeathDoor(actor) {
	await actor.unsetFlag(MODULE_ID, "deathDoor");
	for (const s of ["nauseated", "broken"]) if (actor.statuses?.has(s)) await actor.toggleStatusEffect(s, { active: false });
}

/** Golpe recebido nas Portas da Morte: Estresse e teste de Vigor (–1d20). */
export async function deathDoorStrike(actor) {
	const door = actor.getFlag(MODULE_ID, "deathDoor") ?? { tests: 0 };
	const creature = actor.type === "threat";
	const dt = M.deathDoorDT({ previous: door.tests, creature, vd: actor.system?.attributes?.vd?.value, mod: talismanMods(actor).deathDoor });
	const vig = Number(actor.system?.attributes?.vit?.value) || 0;
	const bonus = creature ? Number(actor.system?.skills?.resilience?.degree?.override ?? actor.system?.skills?.resilience?.degree?.value) || 0 : 0;
	const roll = await new Roll(d20Pool(vig - 1, bonus)).evaluate();
	const ok = roll.total >= dt;
	let stressTxt = "";
	if (!creature) {
		const s = await new Roll(DEATH_STRESS).evaluate();
		await applyStress(actor, s.total);
		stressTxt = L("med.door.stress", "Sofreu {n} de Estresse.", { n: s.total });
	}
	await actor.setFlag(MODULE_ID, "deathDoor", { tests: door.tests + 1 });
	if (!ok) await actor.toggleStatusEffect("dead", { active: true, overlay: true });
	Hooks.callAll("opDossie.deathDoor", actor, { state: ok ? "resisted" : "dead" });
	await roll.toMessage({
		speaker: ChatMessage.getSpeaker({ actor }),
		flavor: `<div class="opd-chat med deathdoor"><header><i class="fas fa-skull"></i> ${L("med.door.test", "Portas da Morte: Vigor DT {dt}", { dt })}</header><p>${stressTxt} ${ok ? L("med.door.ok", "Resistiu.") : L("med.door.dead", "{name} morreu.", { name: esc(actor.name) })}</p></div>`,
	});
	return ok;
}
const DEATH_STRESS = "1d8+1";

/* ---------------- Combate Brutal ---------------- */

/** Quem mirou neste alvo nos últimos 2 minutos? */
function findAim(target) {
	const now = Date.now();
	const actors = canvas?.tokens?.placeables?.map((t) => t.actor).filter(Boolean) ?? [];
	for (const a of [...actors, ...game.actors]) {
		const aim = a.getFlag?.(MODULE_ID, "aimAt");
		if (aim?.region && aim.targets?.includes(target.uuid) && now - aim.t < 120000) return aim.region;
	}
	return null;
}

async function askRegion(actor, amount, type) {
	const buttons = M.REGIONS.map((r) => `<button type="button" data-opd-lesion="${r}" data-actor="${actor.uuid}" data-amount="${amount}" data-type="${type ?? ""}"><i class="fas ${REGION_ICON[r]}"></i> ${BRUTAL.regions[r].label}</button>`).join("");
	await ChatMessage.create({
		whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
		content: `<div class="opd-chat med brutal"><header><i class="fas fa-bone"></i> ${L("med.brutal.where", "{name} sofreu {n}: em que região?", { name: esc(actor.name), n: amount })}</header><div class="opd-chat-buttons">${buttons}</div></div>`,
	});
}

/** Registra o dano numa região e aplica as lesões. */
export async function lesion(actor, region, amount, type = "") {
	const maxPV = actor.type === "agent" ? Number(actor.system?.PV?.max) || 1 : Number(actor.system?.attributes?.hp?.max) || 1;
	const state = actor.getFlag(MODULE_ID, "brutal") ?? {};
	const res = M.addRegionDamage(state, { region, amount, maxPV, type });
	const lines = [];
	if (res.newLesions && actor.type === "threat") {
		const saves = Number(state._saves) || 0;
		const dt = M.creatureLesionDT(saves);
		const r = actor.system?.skills?.resilience;
		const roll = await new Roll(d20Pool(Number(actor.system?.attributes?.vit?.value) || 0, Number(r?.degree?.override ?? r?.degree?.value) || 0)).evaluate();
		res.state._saves = saves + 1;
		if (roll.total >= dt) {
			res.state[region].lesions -= res.newLesions;
			lines.push(L("med.brutal.resisted", "Fortitude {t} contra DT {dt}: evitou a lesão.", { t: roll.total, dt }));
			res.newLesions = 0;
		} else lines.push(L("med.brutal.failed", "Fortitude {t} contra DT {dt}: sofreu a lesão.", { t: roll.total, dt }));
	}
	await actor.setFlag(MODULE_ID, "brutal", res.state);
	if (!res.newLesions) {
		if (lines.length) await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="opd-chat med brutal"><p>${lines.join("<br>")}</p></div>` });
		return res;
	}
	const statuses = new Set(res.statuses);
	if (res.kind === "physical") statuses.add("bleeding");
	if (res.kind === "paranormal" && type !== "deathDamage") statuses.add("bleeding");
	let table = null;
	if (res.table) {
		const d10 = await new Roll("1d10").evaluate();
		table = M.lesionTable(region, d10.total);
		if (table?.status) statuses.add(table.status);
		lines.push(`1d10 = ${d10.total}: ${esc(table?.label ?? "")}`);
		if (table?.deathDoor && actor.type === "agent" && med("medDeathDoor")) await enterDeathDoor(actor);
	}
	for (const s of statuses) await actor.toggleStatusEffect(s, { active: true });
	Hooks.callAll("opDossie.lesion", actor, { region, kind: res.kind, count: res.count, table });
	const kindText = res.kind === "paranormal" ? `${res.paranormal?.name ?? ""}: ${res.paranormal?.text ?? ""}` : res.kind === "other" ? BRUTAL.byDamage.other.label : BRUTAL.byDamage.physical.label;
	await ChatMessage.create({
		speaker: ChatMessage.getSpeaker({ actor }),
		content: `<div class="opd-chat med brutal"><header><i class="fas ${REGION_ICON[region]}"></i> ${L("med.brutal.lesion", "Lesão em {region} ({n}ª)", { region: BRUTAL.regions[region].label, n: res.count })}</header>
      <p>${esc(kindText)}</p>${BRUTAL.regions[region].note && res.count >= 2 ? `<p>${esc(BRUTAL.regions[region].note)}</p>` : ""}
      ${lines.length ? `<p>${lines.join("<br>")}</p>` : ""}
      ${res.dismember ? `<p class="opd-warn">${L("med.brutal.dismember", "Desmembramento possível nesta região (ação completa + manobra).")}</p>` : ""}
      <p class="opd-hint">${esc(BRUTAL.treatment.text)}</p>
      <div class="opd-chat-buttons"><button type="button" data-opd-treat="${region}" data-actor="${actor.uuid}"><i class="fas fa-kit-medical"></i> ${L("med.brutal.treat", "Lesão tratada")}</button></div></div>`,
	});
	return res;
}

export async function treatLesion(actor, region) {
	const state = actor.getFlag(MODULE_ID, "brutal") ?? {};
	const cur = state[region];
	if (!cur) return;
	const off = new Set(M.regionStatuses(region, cur.lesions));
	off.add("bleeding");
	const stillOther = M.REGIONS.filter((r) => r !== region && state[r]?.lesions).flatMap((r) => M.regionStatuses(r, state[r].lesions));
	for (const s of off) if (!stillOther.includes(s) && actor.statuses?.has(s)) await actor.toggleStatusEffect(s, { active: false });
	await actor.update({ [`flags.${MODULE_ID}.brutal.${region}`]: { dmg: 0, lesions: 0 } });
}

/* ---------------- Estresse e Teste da Mente ---------------- */

export async function mindTest(actor) {
	const prev = Number(actor.getFlag(MODULE_ID, "mindTests")) || 0;
	const nex = Number(actor.system?.NEX?.value) || 0;
	const dt = M.mindTestDT(prev, nex, talismanMods(actor).mind);
	const roll = await new Roll(d20Pool(Number(actor.system?.attributes?.pre?.value) || 0)).evaluate();
	const ok = roll.total >= dt;
	const d4 = await new Roll("1d4").evaluate();
	const entry = ok ? M.virtueByRoll(d4.total) : M.afflictionByRoll(d4.total);
	const kind = ok ? "virtue" : "affliction";
	const effect = {
		name: `${ok ? L("med.virtue", "Virtude") : L("med.affliction", "Aflição")}: ${entry.name}`,
		img: ok ? "icons/svg/sun.svg" : "icons/svg/terror.svg",
		changes: toChanges(entry.actor ?? {}),
		statuses: entry.status ?? [],
		description: entry.text,
		flags: { [MODULE_ID]: { mind: kind, mindId: entry.id, expires: ok ? ["combatEnd"] : [] } },
	};
	await actor.createEmbeddedDocuments("ActiveEffect", [effect]);
	await actor.update({ [`flags.${MODULE_ID}.mindTests`]: prev + 1, [`flags.${MODULE_ID}.mind`]: { kind, id: entry.id } });
	if (ok && entry.heal) {
		const h = await new Roll(entry.heal).evaluate();
		await reduceStress(actor, h.total);
	}
	if (ok && entry.healPV) {
		const h = await new Roll(entry.healPV).evaluate();
		await actor.update({ "system.PV.value": Math.min(actor.system.PV.max, actor.system.PV.value + h.total) });
	}
	const limit = Number(actor.system?.PE?.perRound) || 0;
	await roll.toMessage({
		speaker: ChatMessage.getSpeaker({ actor }),
		flavor: `<div class="opd-chat med mind ${kind}"><header><i class="fas fa-brain"></i> ${L("med.mind.title", "Teste da Mente: Presença DT {dt}", { dt })}</header>
      <p><strong>${esc(effect.name)}</strong> (1d4 = ${d4.total}). ${esc(entry.text)}</p>
      ${ok ? "" : `<p>${L("med.mind.end", "Fim de cena: Vontade DT {dt} para encerrar.", { dt: M.afflictionSaveDT(limit, 0) })}</p>
      <div class="opd-chat-buttons"><button type="button" data-opd-roll="will" data-dt="${M.afflictionSaveDT(limit, 0)}" data-actor="${actor.uuid}">${L("med.rollWill", "Rolar Vontade")}</button>
      <button type="button" data-opd-mind-end data-actor="${actor.uuid}">${L("med.mind.clear", "Encerrar aflição")}</button></div>`}</div>`,
	});
	Hooks.callAll("opDossie.mindTest", actor, { kind, entry, dt, total: roll.total });
	return { ok, entry, dt, total: roll.total };
}

export async function endMind(actor) {
	const ids = actor.effects.filter((e) => e.getFlag(MODULE_ID, "mind")).map((e) => e.id);
	if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
	await actor.unsetFlag(MODULE_ID, "mind");
}

/* ---------------- Acampamento ---------------- */

function partyActors() {
	const sel = canvas?.tokens?.controlled?.map((t) => t.actor).filter((a) => a?.type === "agent") ?? [];
	if (sel.length) return sel;
	return game.actors.filter((a) => a.type === "agent" && a.hasPlayerOwner);
}

export async function campDialog() {
	if (!game.user.isGM) return ui.notifications.warn(T("OPD.gmOnly"));
	const party = partyActors();
	if (!party.length) return ui.notifications.warn(T("OPD.noActor"));
	const meals = Object.entries(CAMP.meals).map(([k, m]) => `<option value="${k}" ${k === "healthy" ? "selected" : ""}>${m.label} (${M.provisionsNeeded(k, party.length)} ${L("med.camp.prov", "provisões")}, ${m.pa} PA/${L("med.camp.each", "cada")})</option>`).join("");
	const rows = party
		.map((a) => {
			const acts = M.campActionsFor({ cls: a.system?.class, trilha: a.system?.trilha });
			return `<fieldset class="opd-camp-agent"><legend>${esc(a.name)}</legend>${acts.map((x) => `<label class="opd-check" data-tooltip="${esc(x.text)}"><input type="checkbox" name="${a.id}__${x.id}" data-pa="${x.pa}"> ${esc(x.name)} <em>${x.pa} PA</em></label>`).join("")}</fieldset>`;
		})
		.join("");
	const content = `<div class="opd-dialog opd-camp">
      <label>${L("med.camp.meal", "Refeição")} <select name="_meal">${meals}</select></label>
      <label>${L("med.camp.extra", "PA extras (Rum Ancestral etc.)")} <input type="number" name="_extra" value="0" min="0"></label>
      <p class="opd-camp-budget">PA: <strong data-opd-pa></strong></p>
      <div class="opd-camp-grid">${rows}</div>
      <label class="opd-check"><input type="checkbox" name="_ambush" checked> ${L("med.camp.ambush", "Rolar emboscada ({p}%)", { p: Math.round(M.ambushChance(setting("medAmbushes")) * 100) })}</label>
      <p class="opd-hint">${L("med.camp.hint", "Precisa de um Pacote de Lenha. Ações marcadas como grupo valem para todos até o próximo acampamento.")}</p></div>`;
	const res = await DialogV2().wait({
		window: { title: L("med.camp.title", "Acampamento"), icon: "fas fa-campground" },
		classes: ["opd-dialog-app"],
		position: { width: 620 },
		content,
		render: (event, dialog) => {
			const root = dialog.element ?? event?.target?.element;
			const out = root.querySelector("[data-opd-pa]");
			const calc = () => {
				const meal = root.querySelector("[name=_meal]").value;
				const budget = M.campPoints(meal, party.length, Number(root.querySelector("[name=_extra]").value) || 0);
				const spent = [...root.querySelectorAll(".opd-camp-agent input:checked")].reduce((s, i) => s + Number(i.dataset.pa), 0);
				out.textContent = `${spent} / ${budget}`;
				out.classList.toggle("over", spent > budget);
			};
			root.addEventListener("change", calc);
			root.addEventListener("input", calc);
			calc();
		},
		buttons: [{ action: "ok", label: L("med.camp.do", "Acampar"), icon: "fas fa-fire", default: true, callback: (ev, btn) => formObject(btn.form) }, { action: "cancel", label: T("Cancel") }],
		rejectClose: false,
	});
	if (!res || typeof res !== "object") return;
	return runCamp(party, res);
}

export async function runCamp(party, res) {
	const meal = res._meal ?? "healthy";
	const budget = M.campPoints(meal, party.length, Number(res._extra) || 0);
	const picks = Object.entries(res)
		.filter(([k, v]) => v === true && k.includes("__"))
		.map(([k]) => {
			const [agent, actionId] = k.split("__");
			return { agent, actionId };
		});
	const check = M.validateCamp(picks, budget);
	if (!check.ok) {
		ui.notifications.warn(check.errors.join("; "));
		return { ok: false, errors: check.errors };
	}
	const lines = [];
	for (const a of party) {
		const limit = Number(a.system?.PE?.perRound) || 0;
		const r = M.mealRecovery(meal, limit);
		const upd = {};
		if (r.pv) upd["system.PV.value"] = Math.min(a.system.PV.max, a.system.PV.value + r.pv);
		if (r.pe) upd["system.PE.value"] = Math.min(a.system.PE.max, a.system.PE.value + r.pe);
		if (Object.keys(upd).length) await a.update(upd);
		if (r.stress > 0) await applyStress(a, r.stress);
		if (r.stress < 0) await reduceStress(a, -r.stress);
		const old = a.effects.filter((e) => e.getFlag(MODULE_ID, "camp")).map((e) => e.id);
		if (old.length) await a.deleteEmbeddedDocuments("ActiveEffect", old);
		lines.push(`<strong>${esc(a.name)}</strong>: +${r.pv} PV, +${r.pe} PE${r.stress ? `, ${r.stress > 0 ? "+" : ""}${r.stress} ${L("med.stress", "Estresse")}` : ""}`);
	}
	const byId = Object.fromEntries(CAMP.actions.map((x) => [x.id, x]));
	for (const p of picks) {
		const act = byId[p.actionId];
		const who = party.find((a) => a.id === p.agent);
		if (!act || !who) continue;
		const targets = act.group ? party : [who];
		if (act.actor) {
			for (const t of targets) {
				await t.createEmbeddedDocuments("ActiveEffect", [{ name: `${L("med.camp.title", "Acampamento")}: ${act.name}`, img: "icons/svg/fire.svg", changes: toChanges(act.actor), flags: { [MODULE_ID]: { camp: true } } }]);
			}
		}
		if (act.id === "encourage") await who.update({ "system.PE.value": Math.min(who.system.PE.max, who.system.PE.value + (Number(who.system.attributes?.pre?.value) || 0)) });
		lines.push(`${esc(who.name)}: ${esc(act.name)} — ${esc(act.text)}`);
	}
	let ambush = "";
	if (res._ambush) {
		const prev = setting("medAmbushes") || 0;
		const chance = M.ambushChance(prev);
		const d = await new Roll("1d20").evaluate();
		const hit = d.total <= Math.round(chance * 20);
		ambush = hit ? L("med.camp.ambushHit", "Emboscada! (1d20 = {n})", { n: d.total }) : L("med.camp.ambushMiss", "Sem emboscada (1d20 = {n}).", { n: d.total });
		if (hit) await game.settings.set(MODULE_ID, "medAmbushes", prev + 1);
	}
	await ChatMessage.create({
		content: `<div class="opd-chat med camp"><header><i class="fas fa-campground"></i> ${L("med.camp.card", "Acampamento: {meal}", { meal: CAMP.meals[meal].label })}</header><p>${lines.join("<br>")}</p><p>PA ${check.spent}/${budget}</p>${ambush ? `<p class="opd-warn">${ambush}</p>` : ""}</div>`,
	});
	return { ok: true, spent: check.spent, budget };
}

/* ---------------- Gerador de áreas e missões ---------------- */

const d100 = () => Math.floor(Math.random() * 100) + 1;

export async function missionDialog() {
	if (!game.user.isGM) return ui.notifications.warn(T("OPD.gmOnly"));
	const nex = partyActors().map((a) => Number(a.system?.NEX?.value) || 0);
	const content = `<div class="opd-dialog opd-mission">
      <label>${L("med.mission.party", "NEX do grupo")} <input type="text" name="_nex" value="${nex.join(", ")}"></label>
      <label>${L("med.mission.table", "Tabela de encontros")} <select name="_mission"><option value="">${L("med.mission.random", "Área aleatória (tabelas do suplemento)")}</option>${MISSIONS.map((m) => `<option value="${m.id}">${esc(m.name)} (p. ${m.page})</option>`).join("")}</select></label>
      <label class="opd-check"><input type="checkbox" name="_light" checked> ${L("med.mission.setLight", "Aplicar o nível de luz na cena atual")}</label>
      <label class="opd-check"><input type="checkbox" name="_import"> ${L("med.mission.import", "Importar e posicionar as ameaças sorteadas")}</label></div>`;
	const res = await DialogV2().wait({
		window: { title: L("med.mission.title", "Gerador de áreas e missões"), icon: "fas fa-dungeon" },
		classes: ["opd-dialog-app"],
		content,
		buttons: [{ action: "ok", label: L("med.mission.roll", "Sortear"), icon: "fas fa-dice-d20", default: true, callback: (ev, btn) => formObject(btn.form) }],
		rejectClose: false,
	});
	if (!res || typeof res !== "object") return;
	const list = String(res._nex || "").split(/[,;\s]+/).map(Number).filter((n) => n > 0);
	return res._mission ? runMission(res._mission, { importThem: res._import }) : runArea({ nexList: list, setLight: res._light });
}

export async function runArea({ nexList = [], setLight = false, rand = d100 } = {}) {
	const a = M.generateArea(rand, { nexList });
	if (setLight && canvas?.scene) await setSceneLight(a.light);
	const kinds = a.threats.kinds.map((k) => ({ reward: L("med.kind.reward", "recompensa"), reality: L("med.kind.reality", "ameaça da Realidade"), otherSide: L("med.kind.other", "ameaça do Outro Lado"), hazard: L("med.kind.hazard", "perigo") })[k]).join(", ");
	const html = `<div class="opd-chat med mission"><header><i class="fas fa-dungeon"></i> ${L("med.mission.area", "Área sorteada")}</header>
    <p><strong>${esc(a.region)}</strong> · ${a.open ? L("med.open", "aberto") : L("med.closed", "fechado")} · ${L("med.lightWord", "luz")} ${LIGHT[a.light].label}</p>
    <p>${L("med.terrain", "Terreno")}: ${a.terrain.map((t) => `<span data-tooltip="${esc(t.text)}">${esc(t.name)}</span>`).join(", ")} · ${L("med.weather", "Clima")}: ${a.weather.map(esc).join(", ")}</p>
    <p>${L("med.threats", "Ameaças")}: ${a.threats.label ? esc(a.threats.label) : `${a.threats.count} (${kinds})`} · ${T(`OPD.bestiary.diff.${a.threats.difficulty}`)}${a.threats.targetVD ? ` · VD ${a.threats.targetVD}` : ""}</p>
    ${a.hazards.length ? `<p>${L("med.hazards", "Perigos")}: ${a.hazards.map((h) => `<span data-tooltip="${esc(h.text)}">${esc(h.name)}</span>`).join(", ")}</p>` : ""}
    ${a.reward ? `<p>${L("med.reward", "Recompensa")}: ${L("med.cat", "categoria")} ${a.reward.category}${a.reward.locked ? ` (${L("med.locked", "atrás de um teste")})` : ""}</p>` : ""}
    <p>${L("med.membrane", "Membrana")}: <strong>${esc(a.membrane.name)}</strong> — ${esc(a.membrane.text)} · ${L("med.entity", "Entidade")}: ${T(`op.elementChoices.${a.entity}`)}</p></div>`;
	await ChatMessage.create({ content: html, whisper: game.users.filter((u) => u.isGM).map((u) => u.id) });
	return a;
}

export async function runMission(id, { importThem = false, rand = d100 } = {}) {
	const r = M.rollMission(id, rand);
	if (!r) return null;
	const html = `<div class="opd-chat med mission"><header><i class="fas fa-dungeon"></i> ${esc(r.mission)}</header>
    <p>${r.rolls.map((x) => `d100 ${x.n}: ${esc(x.label)}`).join("<br>")}</p>
    ${r.threats.length ? `<p>${r.threats.map((t) => `${esc(findThreat(t.id)?.name ?? t.id)} ×${t.qty}`).join(", ")}</p>` : ""}</div>`;
	await ChatMessage.create({ content: html, whisper: game.users.filter((u) => u.isGM).map((u) => u.id) });
	if (importThem && r.threats.length) {
		const list = r.threats.flatMap((t) => Array.from({ length: t.qty }, () => findThreat(t.id)).filter(Boolean));
		const docs = await importThreats(list);
		if (canvas?.scene) await placeTokens(docs);
	}
	return r;
}

/* ---------------- Arsenal Medieval (catálogo) ---------------- */

export async function arsenal(actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character) {
	const tabs = Object.entries(CATALOG);
	const body = tabs
		.map(
			([key, sec], i) => `<section class="opd-ars-sec ${i ? "" : "active"}" data-sec="${key}">${sec.list
				.map((e, j) => `<label class="opd-grim-row" data-search="${esc(M.normalizeId(e.name))}"><input type="checkbox" name="${key}__${j}"><span class="nm">${esc(e.name)}</span><span class="meta">${esc(e.meta ?? "")}</span><span class="src">TM ${e.page ?? ""}</span><small>${esc(e.text ?? "")}</small></label>`)
				.join("")}</section>`
		)
		.join("");
	const nav = tabs.map(([key, sec], i) => `<button type="button" class="${i ? "" : "active"}" data-tab="${key}">${esc(sec.label)}</button>`).join("");
	const content = `<div class="opd-dialog opd-arsenal"><nav class="opd-ars-nav">${nav}</nav><input type="search" name="_q" placeholder="${L("med.arsenal.search", "Buscar...")}"><div class="opd-grim-list">${body}</div>
    <p class="opd-hint">${actor ? L("med.arsenal.to", "Os itens marcados vão para {name}.", { name: esc(actor.name) }) : L("med.arsenal.world", "Sem personagem selecionado: os itens vão para a pasta Arsenal Medieval.")}</p></div>`;
	const res = await DialogV2().wait({
		window: { title: L("med.arsenal.title", "Arsenal Medieval"), icon: "fas fa-shield-halved" },
		classes: ["opd-dialog-app", "opd-grimoire-app"],
		position: { width: 720, height: 680 },
		content,
		render: (event, dialog) => {
			const root = dialog.element ?? event?.target?.element;
			for (const b of root.querySelectorAll("[data-tab]"))
				b.addEventListener("click", () => {
					root.querySelectorAll("[data-tab],[data-sec]").forEach((x) => x.classList.remove("active"));
					b.classList.add("active");
					root.querySelector(`[data-sec="${b.dataset.tab}"]`).classList.add("active");
				});
			root.querySelector("[name=_q]").addEventListener("input", (ev) => {
				const q = M.normalizeId(ev.target.value);
				for (const row of root.querySelectorAll(".opd-grim-row")) row.style.display = !q || row.dataset.search.includes(q) ? "" : "none";
			});
		},
		buttons: [{ action: "ok", label: T("OPD.add"), icon: "fas fa-plus", default: true, callback: (ev, btn) => formObject(btn.form) }],
		rejectClose: false,
	});
	if (!res || typeof res !== "object") return;
	const datas = Object.entries(res)
		.filter(([k, v]) => v === true && k.includes("__"))
		.map(([k]) => {
			const [sec, j] = k.split("__");
			return catalogItem(sec, CATALOG[sec].list[Number(j)]);
		})
		.filter(Boolean);
	return createCatalogItems(datas, actor);
}

export async function createCatalogItems(datas, actor = null) {
	if (!datas.length) return [];
	// Outros módulos (ex.: o acervo de artes do Terror Medieval) podem trocar a imagem aqui.
	for (const d of datas) Hooks.callAll("opDossie.itemData", d);
	if (actor) {
		if (!actor.isOwner) return ui.notifications.warn(T("OPD.notOwner"));
		return actor.createEmbeddedDocuments("Item", datas);
	}
	if (!game.user.isGM) return ui.notifications.warn(T("OPD.noActor"));
	const name = L("med.arsenal.title", "Arsenal Medieval");
	const folder = game.folders.find((f) => f.type === "Item" && f.name === name) ?? (await Folder.create({ name, type: "Item", color: "#3b2a14" }));
	return Item.createDocuments(datas.map((d) => ({ ...d, folder: folder.id })));
}

/* ---------------- Atormentados ---------------- */

export async function setTorment(actor, type) {
	const t = TORMENTS[type];
	if (!t || !actor) return;
	const nex = Number(actor.system?.NEX?.value) || 0;
	await actor.setFlag(MODULE_ID, "torment", { type, startNex: nex });
	await syncTorment(actor, true);
}

export async function syncTorment(actor, announce = false) {
	const f = actor.getFlag(MODULE_ID, "torment");
	if (!f) return;
	const t = TORMENTS[f.type];
	const stage = M.tormentStage(actor.system?.NEX?.value, f.startNex);
	const name = `${L("med.torment", "Atormentado")} (${t.name}) — ${["I", "II", "III", "IV"][stage - 1]}`;
	const eff = actor.effects.find((e) => e.getFlag(MODULE_ID, "torment"));
	const desc = t.stages.slice(0, stage).map((s, i) => `<p><strong>${["I", "II", "III", "IV"][i]}.</strong> ${esc(s)}</p>`).join("") + `<p><em>${L("med.tormentActions", "Ações de tormento")}:</em> ${t.actions.map(esc).join(", ")}</p>`;
	const changed = !eff || eff.getFlag(MODULE_ID, "torment") !== stage;
	if (!eff) await actor.createEmbeddedDocuments("ActiveEffect", [{ name, img: "icons/svg/blood.svg", description: desc, flags: { [MODULE_ID]: { torment: stage } } }]);
	else if (changed) await eff.update({ name, description: desc, [`flags.${MODULE_ID}.torment`]: stage });
	if (announce || changed)
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker({ actor }),
			content: `<div class="opd-chat med torment"><header><i class="fas fa-moon"></i> ${esc(name)}</header><p>${esc(t.stages[stage - 1])}</p><p>${L("med.tormentPick", "Escolha duas ações de tormento deste estágio (TM p. {p}).", { p: t.page })}</p></div>`,
		});
}

/* ---------------- Registro ---------------- */

export function registerMedieval() {
	if (!med()) return;

	// Luz e mira nos testes e ataques.
	EXTENSIONS.test.push((actor) => {
		if (!med("medLight")) return {};
		const creature = isCreature(actor);
		const e = M.lightEffects(sceneLight(), { creature, senses: sensesOf(actor) });
		return { bonus: e.tests };
	});
	EXTENSIONS.attack.push((actor, item) => {
		const out = { bonus: 0, margin: 0 };
		if (med("medLight")) {
			const level = sceneLight();
			out.bonus += M.lightEffects(level, { creature: isCreature(actor), senses: sensesOf(actor) }).tests;
			const targets = [...(game.user?.targets ?? [])].map((t) => t.actor).filter(Boolean);
			if (targets.some(isCreature)) out.bonus -= M.lightEffects(level, { creature: true }).defense;
		}
		if (med("medBrutal")) {
			const region = game.user?.getFlag?.(MODULE_ID, "aim");
			if (region) {
				const m = M.aimMods(region);
				out.bonus += m.attack;
				out.margin += m.margin;
				const targets = [...(game.user?.targets ?? [])].map((t) => t.actor?.uuid).filter(Boolean);
				if (actor?.isOwner) actor.setFlag(MODULE_ID, "aimAt", { region, targets, t: Date.now() });
			}
		}
		return out;
	});
	EXTENSIONS.presence.push((threat) => (med("medLight") && isCreature(threat) ? M.lightEffects(sceneLight(), { creature: true }).presenceDice : 0));

	// Dano: Portas da Morte e Combate Brutal.
	EXTENSIONS.afterDamage.push(async (actor, { amount, raw, type, before, after }) => {
		if (!isActiveGM() && !actor.isOwner) return;
		const doorOn = actor.type === "agent" ? med("medDeathDoor") : med("medDeathDoorThreats");
		if (doorOn && raw > 0 && before <= 0 && actor.getFlag(MODULE_ID, "deathDoor")) await deathDoorStrike(actor);
		if (med("medBrutal") && amount > 0 && !actor.getFlag(MODULE_ID, "noBody")) {
			const region = findAim(actor);
			if (region) await lesion(actor, region, amount, type);
			else await askRegion(actor, amount, type);
		}
	});

	Hooks.on("updateActor", async (actor, changes, options) => {
		if (!isActiveGM()) return;
		const pv = actor.type === "agent" ? foundry.utils.getProperty(changes, "system.PV.value") : foundry.utils.getProperty(changes, "system.attributes.hp.value");
		const doorOn = actor.type === "agent" ? med("medDeathDoor") : med("medDeathDoorThreats");
		if (doorOn && pv !== undefined) {
			const door = actor.getFlag(MODULE_ID, "deathDoor");
			if (pv <= 0 && !door && !actor.statuses?.has("dead")) await enterDeathDoor(actor);
			else if (pv > 0 && door) await leaveDeathDoor(actor);
		}
		if (actor.type === "agent" && med("medStress") && foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.stress`)) {
			const s = M.stressState(actor.getFlag(MODULE_ID, "stress"), actor.system?.SAN?.max);
			if (s.dead && !actor.statuses?.has("dead")) {
				await actor.toggleStatusEffect("dead", { active: true, overlay: true });
				await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="opd-chat med mind"><header><i class="fas fa-heart-crack"></i> ${L("med.stressDeath", "{name} sofreu um ataque cardíaco (Estresse no dobro do limite).", { name: esc(actor.name) })}</header></div>` });
			} else if (s.atLimit && !actor.getFlag(MODULE_ID, "mind")) await mindTest(actor);
		}
		if (actor.type === "agent" && foundry.utils.hasProperty(changes, "system.NEX.value") && actor.getFlag(MODULE_ID, "torment")) await syncTorment(actor);
	});

	// Estresse no lugar da Sanidade: perder SAN vira Estresse (a SAN da ficha espelha o limite − Estresse).
	Hooks.on("preUpdateActor", (actor, changes, options) => {
		if (actor.type !== "agent" || !med("medStress") || options?.opdStress) return;
		const newSan = foundry.utils.getProperty(changes, "system.SAN.value");
		if (newSan === undefined) return;
		const resist = Number(actorBag(actor).rd?.stress) || 0;
		const r = M.applySanChange({ stress: actor.getFlag(MODULE_ID, "stress"), oldSan: actor.system.SAN.value, newSan, max: actor.system.SAN.max, resist });
		foundry.utils.setProperty(changes, "system.SAN.value", r.san);
		foundry.utils.setProperty(changes, `flags.${MODULE_ID}.stress`, r.stress);
	});

	// Talismãs: limite de equipados (1, ou 2 a partir de NEX 50%) e efeitos só quando equipados.
	const tooMany = (item, equipping) => {
		if (!med("medTalismans") || !equipping || !item.getFlag?.(MODULE_ID, "talisman")) return false;
		const actor = item.parent;
		if (actor?.type !== "agent") return false;
		const others = actor.items.filter((i) => i.id !== item.id && i.getFlag(MODULE_ID, "talisman") && i.system?.using?.state).length;
		if (M.canEquipTalisman(others, actor.system?.NEX?.value)) return false;
		ui.notifications.warn(L("med.talismanLimit", "Limite de talismãs equipados: {n} (2 a partir de NEX 50%).", { n: M.talismanLimit(actor.system?.NEX?.value) }));
		return true;
	};
	Hooks.on("preUpdateItem", (item, changes) => {
		const st = foundry.utils.getProperty(changes, "system.using.state");
		if (st === true && tooMany(item, true)) return false;
	});
	Hooks.on("updateItem", async (item, changes) => {
		const st = foundry.utils.getProperty(changes, "system.using.state");
		if (st === undefined || !item.getFlag(MODULE_ID, "talisman") || !item.isOwner) return;
		const upd = item.effects.map((e) => ({ _id: e.id, disabled: !st }));
		if (upd.length) await item.updateEmbeddedDocuments("ActiveEffect", upd);
	});

	// Patentes renomeadas (Novato, Curioso, Explorador, Aventureiro, Campeão).
	const Cls = CONFIG.Actor.documentClass;
	const orig = Cls.prototype.prepareDerivedData;
	Cls.prototype.prepareDerivedData = function (...args) {
		orig.apply(this, args);
		try {
			if (this.type === "agent" && this.system?.patent?.name && med("medPatents")) this.system.patent.name = M.patentName(this.system.patent.name);
		} catch (e) {
			console.error(`${MODULE_ID} | patentes`, e);
		}
	};

	// Botões dos cards.
	Hooks.on("renderChatMessageHTML", (msg, html) => {
		const on = (sel, fn) =>
			html.querySelectorAll(sel).forEach((b) =>
				b.addEventListener("click", async (ev) => {
					ev.preventDefault();
					const actor = b.dataset.actor ? await fromUuid(b.dataset.actor) : null;
					if (b.dataset.actor && !actor?.isOwner) return ui.notifications.warn(T("OPD.notOwner"));
					fn(actor, b);
				})
			);
		on("[data-opd-stress]", (a, b) => applyStress(a, b.dataset.opdStress));
		on("[data-opd-lesion]", (a, b) => lesion(a, b.dataset.opdLesion, Number(b.dataset.amount) || 0, b.dataset.type));
		on("[data-opd-treat]", (a, b) => treatLesion(a, b.dataset.opdTreat));
		on("[data-opd-mind-end]", (a) => endMind(a));
	});

	// Estresse na ficha (agente).
	Hooks.on("renderActorSheetV2", (app, html) => {
		const actor = app.document ?? app.actor;
		if (actor?.type !== "agent" || !med("medStress")) return;
		const root = html instanceof HTMLElement ? html : html?.[0];
		if (!root) return;
		root.querySelector(".opd-stress-badge")?.remove();
		const stress = Number(actor.getFlag(MODULE_ID, "stress")) || 0;
		const limit = Number(actor.system?.SAN?.max) || 0;
		const s = M.stressState(stress, limit);
		const el = document.createElement("div");
		el.className = `opd-stress-badge ${s.atLimit ? "limit" : s.disturbed ? "half" : ""}`;
		el.innerHTML = `<i class="fas fa-head-side-virus"></i> ${L("med.stress", "Estresse")} <strong>${stress}</strong> / ${limit}${actor.getFlag(MODULE_ID, "mind") ? ` · ${esc(actor.effects.find((e) => e.getFlag(MODULE_ID, "mind"))?.name ?? "")}` : ""}`;
		(root.querySelector(".window-content") ?? root).prepend(el);
	});

	Hooks.on("canvasReady", () => renderMedievalHud());
	Hooks.on("updateScene", (scene, changes) => {
		if (scene.id === canvas?.scene?.id && (foundry.utils.hasProperty(changes, `flags.${MODULE_ID}`) || changes.environment || changes.darkness !== undefined)) renderMedievalHud();
	});
	Hooks.on("updateUser", (user) => user.isSelf && renderMedievalHud());
}

export { TABLES };
