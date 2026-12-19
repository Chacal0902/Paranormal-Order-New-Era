/**
 * Catálogo do Arsenal Medieval: transforma os dados do suplemento em Itens do sistema
 * (generalEquipment, armament, ability, origin, path). Funções puras.
 */
import { ITEMS, ARTIFACTS, TALISMANS, SIGNATURE_WEAPONS, MANUAL_ITEMS, COLLECTIVE_POWERS, TRILHAS, ORIGINS } from "../data/medieval.mjs";

const MOD = "op-dossie";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ref = (page) => `<p><strong>Terror Medieval (suplemento de fã), p. ${page}</strong></p>`;
const EL = { blood: "Sangue", death: "Morte", knowledge: "Conhecimento", energy: "Energia", fear: "Medo" };
const SKILL_PT = { medicine: "Medicina", religion: "Religião", survival: "Sobrevivência", diplomacy: "Diplomacia", deception: "Enganação", occultism: "Ocultismo", intimidation: "Intimidação", tactics: "Tática", fighting: "Luta", aim: "Pontaria", resilience: "Fortitude", insight: "Intuição", perception: "Percepção", will: "Vontade", crime: "Crime", arts: "Artes", any: "à escolha" };

/** Chaves de efeito do Dossiê → mudanças de Efeito Ativo (modo ADD). */
export function toChanges(map = {}) {
	const SYS = { pv: "system.PV.bonus", pe: "system.PE.bonus", san: "system.SAN.bonus" };
	return Object.entries(map).map(([k, v]) => ({ key: SYS[k] ?? `flags.${MOD}.${k}`, mode: 2, value: String(v) }));
}

const trilhaPowers = TRILHAS.flatMap((t) => t.powers.map((p) => ({ ...p, trilha: t, page: t.page })));
const extras = TRILHAS.filter((t) => t.extras).flatMap((t) => t.extras.list.map((x) => ({ ...x, trilha: t, label: t.extras.label, page: t.page })));

export const CATALOG = {
	items: { label: "Itens", list: ITEMS.map((i) => ({ ...i, meta: `cat. ${i.cat} · ${i.space} esp.` })) },
	artifacts: { label: "Artefatos", list: ARTIFACTS.map((i) => ({ ...i, meta: `${EL[i.el]} · cat. ${i.cat}` })) },
	talismans: { label: "Talismãs", list: TALISMANS.map((i) => ({ ...i, meta: `cat. ${i.cat}${i.req ? ` · ${i.req}` : ""}` })) },
	weapons: { label: "Armas de trilha", list: SIGNATURE_WEAPONS.map((w) => ({ ...w, page: TRILHAS.find((t) => t.weapon === w.id)?.page, meta: `cat. ${w.cat}${w.damage ? ` · ${w.damage}` : ""}` })) },
	manual: { label: "Itens manuais", list: MANUAL_ITEMS.map((i) => ({ ...i, meta: `cat. ${i.cat} · ${[i.c.cdc && `${i.c.cdc} CDC`, i.c.cdm && `${i.c.cdm} CDM`, i.c.cr && `${i.c.cr} CR ${i.c.el}`, i.c.other].filter(Boolean).join(", ")}` })) },
	trilhas: { label: "Trilhas", list: TRILHAS.map((t) => ({ ...t, kind: "path", meta: t.class, text: t.powers.map((p) => `${p.nex}% ${p.name}`).join(" · ") })) },
	powers: { label: "Poderes de trilha", list: [...trilhaPowers.map((p) => ({ ...p, meta: `${p.trilha.name} · NEX ${p.nex}%` })), ...extras.map((x) => ({ ...x, meta: `${x.trilha.name} · ${x.label}${x.cost ? ` · ${x.cost}` : ""}` }))] },
	origins: { label: "Origens", list: ORIGINS.map((o) => ({ ...o, kind: "origin", meta: o.power.name, text: o.power.text })) },
	collective: { label: "Poderes coletivos", list: COLLECTIVE_POWERS.map((p) => ({ ...p, meta: p.req || "—" })) },
};

function equipment(e, extra = {}) {
	return {
		name: e.name,
		type: "generalEquipment",
		img: extra.img ?? "icons/svg/item-bag.svg",
		system: { description: `${ref(e.page)}<p>${esc(e.text)}</p>`, weight: Number(e.space) || 0, category: Number(e.cat) || 0, using: { state: extra.equipped ?? true, class: "fas" }, quantity: 1 },
		flags: { [MOD]: { book: "TM", page: e.page, ...(extra.flags ?? {}) } },
		...(extra.effects ? { effects: extra.effects } : {}),
	};
}

function ability(name, text, page, { cost = 0, req = "" } = {}) {
	return {
		name,
		type: "ability",
		img: "icons/svg/upgrade.svg",
		system: { description: `${ref(page)}<p>${esc(text)}</p>`, abilityType: "", preRequisite: req, activation: cost ? "default" : "passive", cost: Number(cost) || 0, costType: "PE" },
		flags: { [MOD]: { book: "TM", page } },
	};
}

/** Item do sistema a partir de uma entrada do catálogo. */
export function catalogItem(section, e) {
	if (!e) return null;
	switch (section) {
		case "items":
		case "manual":
			return equipment(e, { flags: e.light ? { light: e.light } : {} });
		case "artifacts":
			return equipment(e, { img: "icons/svg/eye.svg", flags: { element: e.el, cost: e.cost ?? 0 } });
		case "talismans": {
			const changes = toChanges(e.actor ?? {});
			if (e.pvPercent) changes.push({ key: `flags.${MOD}.pvPercent`, mode: 2, value: String(e.pvPercent) });
			return equipment(e, {
				img: "icons/svg/item-bag.svg",
				equipped: false,
				flags: { talisman: e.id },
				effects: changes.length ? [{ name: e.name, img: "icons/svg/aura.svg", transfer: true, disabled: true, changes, description: e.text }] : undefined,
			});
		}
		case "weapons": {
			if (e.type === "item") return equipment(e, { img: "icons/svg/book.svg", flags: { signature: e.id, element: e.el ?? "" } });
			const melee = e.type === "melee";
			return {
				name: e.name,
				type: "armament",
				img: melee ? "icons/svg/sword.svg" : "icons/svg/target.svg",
				system: {
					description: `${ref(e.page ?? 48)}<p>${esc(e.text)}</p>`,
					weight: e.space,
					category: e.cat,
					using: { state: true, class: "fas" },
					quantity: 1,
					types: { rangeType: { name: melee ? "melee" : "ranged", subRangeType: "" }, ammunitionType: melee ? "" : "Balas longas", gripType: "" },
					critical: e.crit ?? "20",
					range: melee ? "Corpo a Corpo" : "Médio",
					formulas: {
						attack: { formula: "", attr: melee ? "str" : "dex", skill: melee ? "fighting" : "aim", bonus: "" },
						damage: { formula: e.damage ?? "1d6", attr: "", bonus: "", type: e.dtype ?? "", parts: [] },
						extraFormula: "",
					},
					conditions: {},
				},
				flags: { [MOD]: { book: "TM", signature: e.id, upgrades: [...(e.mods ?? []), ...(e.curses ?? [])] } },
			};
		}
		case "powers":
			return ability(e.name, e.text, e.page, { cost: typeof e.cost === "number" ? e.cost : 0, req: `${e.trilha.name}${e.nex ? ` NEX ${e.nex}%` : ""}` });
		case "collective":
			return ability(e.name, e.text, e.page, { req: `Poder coletivo${e.req ? `; ${e.req}` : ""}` });
		case "origins":
			return originItem(e);
		case "trilhas":
			return pathItem(e);
		default:
			return null;
	}
}

export function originItem(o) {
	const skills = o.skills.map((s) => (Array.isArray(s) ? s.map((x) => SKILL_PT[x] ?? x).join(" ou ") : SKILL_PT[s] ?? s)).join(" e ");
	return {
		name: o.name,
		type: "origin",
		img: "icons/svg/village.svg",
		system: { description: `${ref(o.page)}<p><strong>Perícias treinadas.</strong> ${esc(skills)}.</p><p><strong>${esc(o.power.name)}.</strong> ${esc(o.power.text)}</p>` },
		flags: { [MOD]: { book: "TM", origin: o.id, skills: o.skills } },
	};
}

export function pathItem(t) {
	return {
		name: t.name,
		type: "path",
		img: "icons/svg/direction.svg",
		system: { description: `${ref(t.page)}${t.special ? `<p><em>${esc(t.special)}</em></p>` : ""}${t.powers.map((p) => `<p><strong>NEX ${p.nex}% – ${esc(p.name)}.</strong> ${esc(p.text)}</p>`).join("")}` },
		flags: { [MOD]: { book: "TM", trilha: t.id, class: t.class } },
	};
}
