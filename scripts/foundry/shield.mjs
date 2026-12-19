/**
 * Escudo do Mestre (estilo C.R.I.S.) no Foundry: liga a view (scripts/ui/shield-view.mjs)
 * aos atores, ao combate, aos quadros e a um ajuste do mundo para dados e anotações.
 */
import { MODULE_ID, L, withoutSanity, setting } from "./constants.mjs";
import { openWindow, getWindow } from "./window.mjs";
import { mountShield } from "../ui/shield-view.mjs";
import { listBoards, openBoard, createBoard, pushOp, boardsDialog } from "./board.mjs";
import { med } from "./medieval.mjs";
import { newId } from "../logic/board.mjs";

const KEY = "shield";
const REPORTS = () => L("shield.reportsFolder", "Relatórios de Missão");

export function registerShieldSettings() {
	game.settings.register(MODULE_ID, "shieldData", { scope: "world", config: false, type: Object, default: { dice: [], notes: {}, clues: [] } });
}

function store() {
	try {
		return foundry.utils.deepClone(setting("shieldData") ?? {});
	} catch {
		return {};
	}
}

function statusNames(actor) {
	const out = [];
	for (const id of actor.statuses ?? []) {
		const e = CONFIG.statusEffects.find((x) => x.id === id);
		out.push(e ? game.i18n.localize(e.name ?? e.label ?? id) : id);
	}
	return out;
}

function agentRow(a) {
	const s = a.system ?? {};
	const res = (r) => (s[r] ? { value: Number(s[r].value) || 0, max: Number(s[r].max) || 0 } : null);
	const noSan = withoutSanity();
	const owner = game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"));
	return {
		id: a.id,
		name: a.name,
		img: a.img,
		nex: s.NEX?.value,
		cls: s.class,
		player: owner?.name ?? "",
		pv: res("PV"),
		san: noSan ? null : res("SAN"),
		pe: noSan ? null : res("PE"),
		pd: noSan ? res("PD") : null,
		defense: s.defense?.value,
		perception: s.skills?.perception?.value != null ? `+${s.skills.perception.value}` : "—",
		will: s.skills?.will?.value != null ? `+${s.skills.will.value}` : "—",
		stress: med("medStress") ? Number(a.getFlag(MODULE_ID, "stress")) || 0 : null,
		conditions: statusNames(a),
		dying: Boolean(a.statuses?.has?.("dying") || a.getFlag(MODULE_ID, "deathDoor")),
	};
}

function combatRows() {
	const c = game.combat;
	if (!c) return null;
	return {
		id: c.id,
		round: c.round,
		combatants: c.turns.map((x) => {
			const a = x.actor;
			const hp = a?.type === "threat" ? a.system?.attributes?.hp : a?.system?.PV;
			return { id: x.id, name: x.name, img: x.img ?? a?.img, initiative: x.initiative, defeated: x.isDefeated, current: c.combatant?.id === x.id, type: a?.type ?? "", hp: hp ? { value: hp.value, max: hp.max } : null };
		}),
	};
}

function reportFolder() {
	return game.folders.find((f) => f.type === "JournalEntry" && f.name === REPORTS());
}

export function shieldData() {
	const s = store();
	const agents = game.actors.filter((a) => a.type === "agent" && a.hasPlayerOwner).map(agentRow);
	const rf = reportFolder();
	return {
		agents,
		combat: combatRows(),
		boards: listBoards().map((j) => ({ id: j.id, name: j.name, cards: (j.getFlag(MODULE_ID, "board")?.cards ?? []).length })),
		reports: rf ? game.journal.filter((j) => j.folder?.id === rf.id).map((j) => ({ id: j.id, name: j.name })) : [],
		dice: s.dice ?? [],
		notes: s.notes ?? {},
		clues: s.clues ?? [],
	};
}

async function save(patch) {
	const s = { ...store(), ...patch };
	await game.settings.set(MODULE_ID, "shieldData", s);
}

async function adjust(id, res, delta) {
	const a = game.actors.get(id);
	if (!a) return;
	const key = { pv: "PV", san: "SAN", pe: "PE", pd: "PD" }[res];
	const cur = a.system?.[key];
	if (!cur) return;
	const v = Math.max(res === "pv" ? -Math.abs(cur.max) : 0, Math.min(cur.max, (Number(cur.value) || 0) + delta));
	await a.update({ [`system.${key}.value`]: v });
}

async function combat(action, id) {
	const c = game.combat;
	const selected = () => (canvas?.tokens?.controlled ?? []).map((t) => t.document).filter((d) => !d.inCombat);
	switch (action) {
		case "start": {
			const toks = selected();
			if (!toks.length) return ui.notifications.warn(L("shield.selectTokens", "Selecione os tokens na cena."));
			const cb = await Combat.implementation.create({ scene: canvas.scene?.id, active: true });
			await TokenDocument.implementation.createCombatants(toks, { combat: cb });
			return cb.startCombat();
		}
		case "add": {
			const toks = selected();
			if (c && toks.length) await TokenDocument.implementation.createCombatants(toks, { combat: c });
			return;
		}
		case "next":
			return c?.nextTurn();
		case "prev":
			return c?.previousTurn();
		case "rollNPC":
			return c?.rollNPC();
		case "end":
			return c?.endCombat();
		case "defeat": {
			const x = c?.combatants.get(id);
			return x?.update({ defeated: !x.isDefeated });
		}
		case "remove":
			return c?.combatants.get(id)?.delete();
		case "ping": {
			const tok = c?.combatants.get(id)?.token?.object;
			if (tok) {
				tok.control({ releaseOthers: true });
				return canvas.animatePan({ x: tok.center.x, y: tok.center.y, duration: 250 });
			}
		}
	}
}

async function report(r, html) {
	let f = reportFolder();
	if (!f) f = await Folder.create({ name: REPORTS(), type: "JournalEntry", color: "#2c3e50" });
	const j = await JournalEntry.create({ name: r.title, folder: f.id, pages: [{ name: r.title, type: "text", text: { content: html } }], flags: { [MODULE_ID]: { report: r } } });
	const pts = Number(r.prestige) || 0;
	if (pts) {
		for (const id of r.agents ?? []) {
			const a = game.actors.get(id);
			if (a) await a.update({ "system.patent.prestigePoints": (Number(a.system?.patent?.prestigePoints) || 0) + pts });
		}
	}
	ui.notifications.info(L("shield.reportDone", "Relatório salvo{pp}.", { pp: pts ? ` (+${pts} prestígio)` : "" }));
	return j;
}

async function roll(x) {
	try {
		const r = await new Roll(x.formula).evaluate();
		await r.toMessage({ speaker: { alias: L("shield.title", "Escudo do Mestre") }, flavor: x.name }, { rollMode: x.blind ? CONST.DICE_ROLL_MODES.PRIVATE : CONST.DICE_ROLL_MODES.PUBLIC });
	} catch (e) {
		ui.notifications.error(`${x.formula}: ${e.message}`);
	}
}

async function clueToBoard(clue) {
	if (!clue) return;
	let j = listBoards()[0];
	if (!j) j = await createBoard(null, { open: false });
	pushOp(j, { type: "add", card: { id: newId("c"), kind: "clue", title: clue.title, text: clue.text, x: Math.round(Math.random() * 600), y: Math.round(Math.random() * 400), w: 220, h: 160, color: "#ffffff", hidden: !clue.found } });
	openBoard(j);
}

export function shield() {
	if (!game.user.isGM) return ui.notifications.warn(L("gmOnly", "Só o mestre pode fazer isso."));
	return openWindow({
		key: KEY,
		id: KEY,
		title: L("shield.title", "Escudo do Mestre"),
		icon: "fas fa-shield-halved",
		width: 1000,
		height: 700,
		classes: ["opd-shield-window"],
		mount: (el) =>
			mountShield(el, {
				t: (k, f) => L(k, f),
				data: shieldData(),
				today: new Date().toLocaleDateString(game.i18n.lang),
				onOpen: (id) => game.actors.get(id)?.sheet?.render(true),
				onAdjust: adjust,
				onCombat: combat,
				onBoard: (id) => (id ? openBoard(id) : boardsDialog()),
				onJournal: (id) => game.journal.get(id)?.sheet?.render(true),
				onReport: report,
				onRoll: roll,
				onSave: save,
				onClueToBoard: clueToBoard,
				onError: (m) => ui.notifications.warn(m),
			}),
	});
}

let refreshTimer = null;
function refresh() {
	clearTimeout(refreshTimer);
	refreshTimer = setTimeout(() => {
		const w = getWindow(KEY);
		if (w?.mounted?.update) w.mounted.update(shieldData());
	}, 120);
}

export function registerShieldHooks() {
	for (const h of ["updateActor", "createActiveEffect", "deleteActiveEffect", "updateCombat", "createCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant", "createJournalEntry", "deleteJournalEntry"]) Hooks.on(h, refresh);
}
