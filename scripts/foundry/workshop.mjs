// Oficina: aplica modificações e maldições a armas, proteções e acessórios.
import { MODULE_ID, T, esc } from "./constants.mjs";
import { upgradesFor, actorChanges, itemKind, findUpgrade } from "../logic/workshop.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formObject = (form) => new foundry.applications.ux.FormDataExtended(form).object;
const elLabel = (e) => T(`op.elementChoices.${e}`);

export async function workshop(item) {
	if (!item?.isOwner) return ui.notifications.warn(T("OPD.notOwner"));
	const list = upgradesFor(item);
	if (!list.length) return ui.notifications.warn(T("OPD.workshop.none"));
	const current = new Set(item.getFlag(MODULE_ID, "upgrades") ?? []);
	const row = (u) => `<label class="opd-grim-row ${u.el ? `el-${u.el}` : ""}">
      <input type="checkbox" name="${u.id}" ${current.has(u.id) ? "checked" : ""} />
      <span class="nm">${esc(u.name)}</span>
      <span class="els">${u.el ? `<i class="dot el-${u.el}" data-tooltip="${elLabel(u.el)}"></i>` : ""}</span>
      <span class="meta">${esc(u.text ?? summary(u))}</span>
      <span class="src">LR ${u.page}</span>
    </label>`;
	const mods = list.filter((u) => u.type === "mod");
	const curses = list.filter((u) => u.type === "curse");
	const content = `<div class="opd-dialog opd-grimoire opd-workshop">
      <p class="opd-hint">${T("OPD.workshop.hint", { kind: T(`OPD.workshop.kind.${itemKind(item)}`) })}</p>
      ${mods.length ? `<h4>${T("OPD.workshop.mods")}</h4><div class="opd-grim-list">${mods.map(row).join("")}</div>` : ""}
      ${curses.length ? `<h4>${T("OPD.workshop.curses")}</h4><div class="opd-grim-list">${curses.map(row).join("")}</div>` : ""}
    </div>`;
	const res = await DialogV2().wait({
		window: { title: T("OPD.workshop.title", { name: item.name }), icon: "fas fa-screwdriver-wrench" },
		classes: ["opd-dialog-app", "opd-grimoire-app"],
		position: { width: 600 },
		content,
		buttons: [
			{ action: "ok", label: T("OPD.apply"), icon: "fas fa-check", default: true, callback: (ev, btn) => formObject(btn.form) },
			{ action: "cancel", label: T("Cancel") },
		],
		rejectClose: false,
	});
	if (!res || res === "cancel") return;
	const ids = list.filter((u) => res[u.id]).map((u) => u.id);
	await applyUpgrades(item, ids);
}

function summary(u) {
	const i = u.item ?? {};
	const parts = [];
	if (i.attack) parts.push(`+${i.attack} ataque`);
	if (i.damage) parts.push(`+${i.damage} dano`);
	if (i.damageDice) parts.push(`+${i.damageDice} dado de dano`);
	if (i.margin) parts.push(`+${i.margin} margem`);
	if (i.mult) parts.push(`+${i.mult} multiplicador`);
	if (i.damageExtra) parts.push(`+${i.damageExtra}`);
	return parts.join(", ");
}

/** Grava as upgrades: flag no item, categoria, Efeito Ativo transferido (para o portador). */
export async function applyUpgrades(item, ids) {
	const before = item.getFlag(MODULE_ID, "upgrades") ?? [];
	const baseCat = item.getFlag(MODULE_ID, "baseCategory") ?? (Number(item.system?.category) || 0);
	const heavy = /pesad/i.test(item.name);
	const changes = ids.flatMap((id) => actorChanges(id, { heavy }));
	const update = {
		[`flags.${MODULE_ID}.upgrades`]: ids,
		[`flags.${MODULE_ID}.baseCategory`]: baseCat,
	};
	if (item.system?.category !== undefined) {
		const cat = baseCat + ids.length;
		update["system.category"] = typeof item.system.category === "string" ? String(cat) : cat;
	}
	const auto = ids.filter((id) => findUpgrade(id)?.item?.automatic);
	if (auto.length && item.system?.conditions) update["system.conditions.automatic"] = true;
	await item.update(update);
	const existing = item.effects.find((e) => e.getFlag(MODULE_ID, "workshop"));
	if (changes.length) {
		const data = {
			name: T("OPD.workshop.effect", { name: item.name }),
			img: "icons/svg/upgrade.svg",
			transfer: true,
			changes,
			flags: { [MODULE_ID]: { workshop: true } },
			description: ids.map((id) => findUpgrade(id)?.name).join(", "),
		};
		if (existing) await existing.update(data);
		else await item.createEmbeddedDocuments("ActiveEffect", [data]);
	} else if (existing) await existing.delete();
	const names = ids.map((id) => findUpgrade(id)?.name).filter(Boolean);
	ui.notifications.info(names.length ? T("OPD.workshop.done", { name: item.name, list: names.join(", ") }) : T("OPD.workshop.cleared", { name: item.name }));
	return { before, after: ids };
}

/** Botão "Oficina" no cabeçalho das fichas de item que aceitam upgrades. */
export function registerWorkshopButton() {
	Hooks.on("renderItemSheetV2", (app, html) => {
		const item = app.document ?? app.item;
		if (!item || !upgradesFor(item).length || !item.isOwner) return;
		const root = html instanceof HTMLElement ? html : html?.[0];
		const header = root?.querySelector(".window-header");
		if (!header || header.querySelector(".opd-workshop-btn")) return;
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "header-control icon fa-solid fa-screwdriver-wrench opd-workshop-btn";
		btn.dataset.tooltip = T("OPD.workshop.open");
		btn.addEventListener("click", () => workshop(item));
		header.querySelector(".window-title")?.after(btn);
	});
}
