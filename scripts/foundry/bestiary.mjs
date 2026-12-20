// Bestiário: as ameaças dos livros prontas para importar, Presença Perturbadora automática,
// calculadora de encontro e painel extra na ficha de Ameaça do sistema.
import { MODULE_ID, T, setting, withoutSanity, esc } from "./constants.mjs";
import { THREATS, toThreatData, findThreat, diceLabel, encounterDifficulty, normalize, bookLabel } from "../logic/threat-data.mjs";

import { EXTENSIONS } from "./automation.mjs";
import { adjustPresenceDice } from "../logic/medieval.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formObject = (form) => new foundry.applications.ux.FormDataExtended(form).object;
const isActiveGM = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);
const EL_ICON = { blood: "blood", death: "skull", knowledge: "eye", energy: "lightning", fear: "terror" };
const elLabel = (e) => T(`op.elementChoices.${e}`);
const typeLabel = (t) => T(`OPD.bestiary.type.${t}`);

async function bestiaryFolder() {
	const name = T("OPD.bestiary.folder");
	return game.folders.find((f) => f.type === "Actor" && f.name === name) ?? Folder.create({ name, type: "Actor", color: "#5a0b0b" });
}

function threatImg(t) {
	return t.type === "creature" ? `icons/svg/${EL_ICON[t.elements?.[0]] ?? "mystery-man"}.svg` : t.type === "animal" ? "icons/svg/pawprint.svg" : "icons/svg/mystery-man.svg";
}

/** Cria as ameaças escolhidas como Atores (pasta Bestiário) ou num compêndio. */
export async function importThreats(list, { pack = null } = {}) {
	const datas = list.map((t) => toThreatData(t, { img: threatImg(t) }));
	// Outros módulos (ex.: o acervo de artes do Terror Medieval) podem trocar retrato e token aqui.
	for (let i = 0; i < datas.length; i++) Hooks.callAll("opDossie.threatData", list[i], datas[i]);
	if (pack) {
		const docs = await Actor.createDocuments(datas, { pack: pack.collection });
		return docs;
	}
	const folder = await bestiaryFolder();
	for (const d of datas) d.folder = folder.id;
	const docs = await Actor.createDocuments(datas);
	ui.notifications.info(T("OPD.bestiary.imported", { n: docs.length }));
	return docs;
}

/** Compêndio do mundo com todo o bestiário (cria ou atualiza). */
export async function buildCompendium() {
	if (!game.user.isGM) return ui.notifications.warn(T("OPD.gmOnly"));
	const label = T("OPD.bestiary.packLabel");
	let pack = game.packs.find((p) => p.metadata.packageType === "world" && p.metadata.label === label);
	if (!pack) pack = await foundry.documents.collections.CompendiumCollection.createCompendium({ label, type: "Actor", name: "opd-bestiario" });
	const existing = new Set((await pack.getIndex({ fields: ["flags"] })).map((e) => e.flags?.[MODULE_ID]?.threatKey).filter(Boolean));
	const missing = THREATS.filter((t) => !existing.has(t.id));
	if (missing.length) await importThreats(missing, { pack });
	ui.notifications.info(T("OPD.bestiary.packDone", { n: missing.length, label }));
	return pack;
}

/** Agentes dos jogadores (para a calculadora de encontro). */
function partyNex() {
	const agents = game.actors.filter((a) => a.type === "agent" && a.hasPlayerOwner);
	return agents.map((a) => ({ name: a.name, nex: Number(a.system?.NEX?.value) || 0 }));
}

export async function bestiary() {
	const rows = THREATS.map((t) => {
		const els = (t.elements ?? []).map((e) => `<i class="dot el-${e}" data-tooltip="${elLabel(e)}"></i>`).join("");
		return `<label class="opd-grim-row opd-best-row el-${t.elements?.[0] ?? "none"}" data-search="${esc(normalize(t.name + " " + (t.elements ?? []).map(elLabel).join(" ")))}" data-el="${(t.elements ?? []).join(" ")}" data-type="${t.type}" data-vd="${t.vd}" data-book="${t.book}">
      <input type="checkbox" name="${t.id}" data-vd="${t.vd}" />
      <span class="opd-circle-num">VD ${t.vd}</span>
      <span class="nm">${esc(t.name)}${t.boss ? ` <i class="fas fa-crown" data-tooltip="${T("OPD.bestiary.boss")}"></i>` : ""}</span>
      <span class="els">${els}</span>
      <span class="meta">${typeLabel(t.type)} · PV ${t.hp} · Def ${t.defense}${t.presence ? ` · PP DT ${t.presence.dt}` : ""}</span>
      <span class="src">${t.book} ${t.page}</span>
    </label>`;
	}).join("");
	const party = partyNex();
	const filters = `<div class="opd-grim-filters">
      <input type="search" name="_q" placeholder="${T("OPD.bestiary.search")}" />
      <select name="_e"><option value="">${T("OPD.grimoire.allElements")}</option>${["blood", "death", "knowledge", "energy", "fear"].map((e) => `<option value="${e}">${elLabel(e)}</option>`).join("")}</select>
      <select name="_t"><option value="">${T("OPD.bestiary.allTypes")}</option>${["creature", "person", "animal"].map((t) => `<option value="${t}">${typeLabel(t)}</option>`).join("")}</select>
      <select name="_b"><option value="">${T("OPD.bestiary.allBooks")}</option><option value="LR">LR</option><option value="SaH">SaH</option><option value="TM">${T("OPD.medieval.bookShort")}</option></select>
    </div>`;
	const enc = `<div class="opd-encounter"><span>${T("OPD.bestiary.party")}: <input type="text" name="_nex" value="${party.map((p) => p.nex).join(", ")}" placeholder="10, 10, 10, 10" /></span>
      <span class="opd-enc-out" data-opd-enc></span></div>`;
	const content = `<div class="opd-dialog opd-grimoire opd-bestiary">${filters}${enc}<div class="opd-grim-list">${rows}</div><p class="opd-hint">${T("OPD.bestiary.hint")}</p></div>`;
	const res = await DialogV2().wait({
		window: { title: T("OPD.bestiary.title"), icon: "fas fa-skull" },
		classes: ["opd-dialog-app", "opd-grimoire-app"],
		position: { width: 700, height: 700 },
		content,
		render: (event, dialog) => {
			const root = dialog.element ?? event?.target?.element;
			const q = root.querySelector("[name=_q]"), e = root.querySelector("[name=_e]"), ty = root.querySelector("[name=_t]"), b = root.querySelector("[name=_b]");
			const nex = root.querySelector("[name=_nex]"), out = root.querySelector("[data-opd-enc]");
			const apply = () => {
				const term = normalize(q.value);
				for (const row of root.querySelectorAll(".opd-best-row")) {
					const show = (!term || row.dataset.search.includes(term)) && (!e.value || row.dataset.el.split(" ").includes(e.value)) && (!ty.value || row.dataset.type === ty.value) && (!b.value || row.dataset.book === b.value);
					row.style.display = show ? "" : "none";
				}
			};
			const calc = () => {
				const total = [...root.querySelectorAll(".opd-best-row input:checked")].reduce((s, i) => s + Number(i.dataset.vd), 0);
				const list = nex.value.split(/[,;\s]+/).map(Number).filter((n) => n > 0);
				const r = encounterDifficulty(total, list);
				out.innerHTML = total ? `VD ${total} × NEX ${r.party}: <strong class="enc-${r.label}">${T(`OPD.bestiary.diff.${r.label}`)}</strong>` : "";
			};
			for (const el of [q]) el.addEventListener("input", apply);
			for (const el of [e, ty, b]) el.addEventListener("change", apply);
			root.addEventListener("change", (ev) => ev.target.matches?.(".opd-best-row input, [name=_nex]") && calc());
			nex.addEventListener("input", calc);
		},
		buttons: [
			{ action: "import", label: T("OPD.bestiary.import"), icon: "fas fa-file-import", default: true, callback: (ev, btn) => ({ ...formObject(btn.form), _action: "import" }) },
			{ action: "place", label: T("OPD.bestiary.place"), icon: "fas fa-map-pin", callback: (ev, btn) => ({ ...formObject(btn.form), _action: "place" }) },
			{ action: "pack", label: T("OPD.bestiary.pack"), icon: "fas fa-box-archive", callback: () => ({ _action: "pack" }) },
		],
		rejectClose: false,
	});
	if (!res || typeof res !== "object") return;
	if (res._action === "pack") return buildCompendium();
	const picked = Object.entries(res).filter(([k, v]) => v === true && !k.startsWith("_")).map(([k]) => findThreat(k)).filter(Boolean);
	if (!picked.length) return;
	const docs = await importThreats(picked);
	if (res._action === "place" && canvas?.scene) await placeTokens(docs);
}

/** Coloca os tokens no centro da vista atual, lado a lado. */
export async function placeTokens(actors) {
	const grid = canvas.grid.size;
	const { x, y } = canvas.stage.pivot;
	const tokens = [];
	let i = 0;
	for (const a of actors) {
		const td = await a.getTokenDocument({ x: Math.round(x + (i % 4) * grid * 2), y: Math.round(y + Math.floor(i / 4) * grid * 2) });
		tokens.push(td.toObject());
		i++;
	}
	await canvas.scene.createEmbeddedDocuments("Token", tokens);
}

/* ---------------- Presença Perturbadora ---------------- */

/** Mensagem com o teste de Vontade e o botão de dano mental. */
export async function disturbingPresence(threat) {
	const base = threat?.system?.disturbingPresence;
	if (!base?.dt) return ui.notifications.warn(T("OPD.presence.none"));
	const delta = EXTENSIONS.presence.reduce((s, fn) => s + (Number(fn(threat)) || 0), 0);
	const pp = { ...base, mentalDamage: adjustPresenceDice(base.mentalDamage, delta) };
	const imm = pp.immuneNex ? T("OPD.presence.immune", { nex: pp.immuneNex }) : "";
	const content = `<div class="opd-chat presence">
      <header><i class="fas fa-eye"></i> ${T("OPD.presence.title", { name: esc(threat.name) })}</header>
      <p>${T("OPD.presence.text", { dt: pp.dt, dmg: esc(pp.mentalDamage) })} ${imm}</p>
      <div class="opd-chat-buttons">
        <button type="button" data-opd-roll="will" data-dt="${pp.dt}"><i class="fas fa-brain"></i> ${T("OPD.presence.roll", { dt: pp.dt })}</button>
        <button type="button" data-opd-mental="${esc(pp.mentalDamage)}" data-nex="${pp.immuneNex ?? 0}"><i class="fas fa-head-side-virus"></i> ${T("OPD.presence.apply")}</button>
      </div>
    </div>`;
	return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: threat }), content, flags: { [MODULE_ID]: { presence: threat.uuid } } });
}

/** Aplica dano mental às fichas selecionadas (ou ao personagem do usuário). Respeita imunidade por NEX. */
export async function applyMental(formula, { immuneNex = 0 } = {}) {
	const actors = canvas?.tokens?.controlled?.map((t) => t.actor).filter(Boolean) ?? [];
	if (!actors.length && game.user.character) actors.push(game.user.character);
	if (!actors.length) return ui.notifications.warn(T("OPD.noActor"));
	const roll = await new Roll(formula).evaluate();
	const lines = [];
	for (const a of actors) {
		if (a.type !== "agent") continue;
		const nex = Number(a.system?.NEX?.value) || 0;
		if (immuneNex && nex >= immuneNex) {
			lines.push(T("OPD.presence.isImmune", { name: esc(a.name) }));
			continue;
		}
		const key = withoutSanity() ? "PD" : "SAN";
		const cur = Number(a.system?.[key]?.value) || 0;
		await a.update({ [`system.${key}.value`]: Math.max(0, cur - roll.total) });
		lines.push(T("OPD.presence.lost", { name: esc(a.name), n: roll.total, key }));
	}
	await roll.toMessage({ flavor: `<div class="opd-chat presence">${lines.join("<br>")}</div>` });
}

export function registerPresence() {
	Hooks.on("renderChatMessageHTML", (msg, html) => {
		for (const btn of html.querySelectorAll("[data-opd-mental]")) {
			btn.addEventListener("click", (ev) => {
				ev.preventDefault();
				applyMental(btn.dataset.opdMental, { immuneNex: Number(btn.dataset.nex) || 0 });
			});
		}
	});
	// Início do combate: uma mensagem de Presença por criatura com PP (só o mestre).
	Hooks.on("combatStart", async (combat) => {
		if (!setting("autoPresence") || !isActiveGM()) return;
		const seen = new Set();
		for (const c of combat.combatants) {
			const a = c.actor;
			if (a?.type !== "threat" || !a.system?.disturbingPresence?.dt) continue;
			const key = a.getFlag(MODULE_ID, "threatKey") ?? a.name;
			if (seen.has(key)) continue;
			seen.add(key);
			await disturbingPresence(a);
		}
	});
}

/* ---------------- Painel do Dossiê na ficha de Ameaça ---------------- */

async function rollExtraSkill(actor, s) {
	const n = Math.abs(s.dice) || 1;
	const keep = s.dice < 0 || n === 0 ? "kl" : "kh";
	const formula = `${s.dice < 0 ? Math.max(2, n) : n}d20${keep}${s.bonus ? ` + ${s.bonus}` : ""}`;
	const roll = await new Roll(formula).evaluate();
	return roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${esc(s.name)} (${diceLabel([s.dice, s.bonus])})` });
}

export function registerThreatPanel() {
	Hooks.on("renderActorSheetV2", (app, html) => {
		const actor = app.document ?? app.actor;
		if (actor?.type !== "threat" || !setting("threatPanel")) return;
		const root = html instanceof HTMLElement ? html : html?.[0];
		if (!root || root.querySelector(".opd-threat-panel")) return;
		const f = actor.flags?.[MODULE_ID] ?? {};
		const sys = actor.system;
		const t = f.threatKey ? findThreat(f.threatKey) : null;
		const pp = sys.disturbingPresence ?? {};
		const extra = (f.extraSkills ?? []).map((s, i) => `<button type="button" class="opd-chip" data-opd-xskill="${i}">${esc(s.name)} ${diceLabel([s.dice, s.bonus])}</button>`).join("");
		const move = Object.entries(f.move ?? {}).map(([k, v]) => `${T(`OPD.bestiary.move.${k}`)} ${v}m`).join(" · ");
		const panel = document.createElement("section");
		panel.className = "opd-threat-panel";
		panel.innerHTML = `
      <div class="opd-tp-row">
        <span class="opd-tp-vd">VD <strong>${sys.attributes?.vd?.value ?? 0}</strong></span>
        ${(sys.elements?.main ? [sys.elements.main, ...String(sys.elements.others || "").split(/,\s*/)] : []).filter(Boolean).map((e) => `<span class="opd-tp-el el-${e}">${elLabel(e)}</span>`).join("")}
        ${t ? `<span class="opd-tp-src">${bookLabel(t.book)} p. ${t.page}</span>` : ""}
        ${f.boss ? `<span class="opd-tp-boss"><i class="fas fa-crown"></i> ${T("OPD.bestiary.boss")}</span>` : ""}
      </div>
      <div class="opd-tp-row">
        ${pp.dt ? `<button type="button" data-opd-pp><i class="fas fa-eye"></i> ${T("OPD.presence.button", { dt: pp.dt, dmg: esc(pp.mentalDamage) })}</button>` : ""}
        ${extra}
        ${move ? `<span class="opd-tp-move">${move}</span>` : ""}
        ${f.immuneConditions ? `<span class="opd-tp-note">${T("OPD.bestiary.immuneConditions")}</span>` : ""}
      </div>`;
		panel.querySelector("[data-opd-pp]")?.addEventListener("click", () => disturbingPresence(actor));
		for (const b of panel.querySelectorAll("[data-opd-xskill]")) b.addEventListener("click", () => rollExtraSkill(actor, f.extraSkills[Number(b.dataset.opdXskill)]));
		const slot = root.querySelector(".opd-tp-slot");
		if (slot) slot.replaceChildren(panel);
		else (root.querySelector(".window-content") ?? root).prepend(panel);
	});
}
