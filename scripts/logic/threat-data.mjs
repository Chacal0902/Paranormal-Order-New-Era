/**
 * Converte as ameaças dos livros (scripts/data/threats.mjs) em dados de Actor
 * "threat" do sistema Ordem Paranormal. Funções puras: testáveis em Node.
 *
 * Convenção dos dados: um teste "XO+B" vira [X, B]. X negativo (ex.: –2O)
 * significa rolar |X| dados e ficar com o pior.
 */
import { THREATS as BOOK_THREATS } from "../data/threats.mjs";
import { THREATS_MEDIEVAL } from "../data/threats-medieval.mjs";

/** Todas as ameaças: livros oficiais (LR, SaH) + suplemento de fã Terror Medieval (TM). */
export const THREATS = [...BOOK_THREATS, ...THREATS_MEDIEVAL];
export { BOOK_THREATS, THREATS_MEDIEVAL };

export const BOOK_LABEL = { LR: "Livro de Regras", SaH: "Sobrevivendo ao Horror", TM: "Terror Medieval (suplemento de fã)" };
export const bookLabel = (b) => BOOK_LABEL[b] ?? b ?? "";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Habilidade como { name, text } (os dados oficiais só têm o nome). */
export const abilityOf = (a) => (typeof a === "string" ? { name: a, text: "" } : { name: a?.name ?? "", text: a?.text ?? "" });

const ATTRS = ["dex", "str", "int", "pre", "vit"];
const ACT_TO_EXEC = { standard: "default", movement: "movement", full: "complete", free: "free", reaction: "reaction" };
const SYS_SKILL_ATTR = {
	fighting: "str",
	aim: "dex",
	resilience: "vit",
	reflexes: "dex",
	will: "pre",
	initiative: "dex",
	perception: "pre",
	freeSkill: "int",
};
const RANGE = { curto: "short", médio: "medium", longo: "long", extremo: "extreme" };

export const SKILL_NAMES = {
	acrobacia: "acrobatics",
	adestramento: "animalHandling",
	artes: "arts",
	atletismo: "athletics",
	atualidades: "currentEvents",
	ciências: "sciences",
	crime: "crime",
	diplomacia: "diplomacy",
	enganação: "deception",
	fortitude: "resilience",
	furtividade: "stealth",
	iniciativa: "initiative",
	intimidação: "intimidation",
	intuição: "insight",
	investigação: "investigation",
	luta: "fighting",
	medicina: "medicine",
	ocultismo: "occultism",
	percepção: "perception",
	pilotagem: "piloting",
	pontaria: "aim",
	profissão: "profession",
	reflexos: "reflexes",
	religião: "religion",
	sobrevivência: "survival",
	tática: "tactics",
	tecnologia: "technology",
	vontade: "will",
};

export function normalize(s) {
	return String(s ?? "")
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

export function findThreat(nameOrId) {
	const n = normalize(nameOrId);
	return THREATS.find((t) => t.id === nameOrId || normalize(t.name) === n) ?? null;
}

/** Texto "XO+B" a partir de [X, B]. */
export function diceLabel(pair) {
	if (!pair) return "—";
	const [d, b] = pair;
	const dice = `${d < 0 ? "–" : ""}${Math.abs(d) === 1 ? "" : Math.abs(d)}O`;
	return b ? `${dice}${b > 0 ? "+" : ""}${b}` : dice;
}

/** Escolhe o atributo cujo valor dá o mesmo número de dados do livro. */
export function attrForDice(attrs, dice, preferred) {
	const want = dice < 0 ? 0 : dice;
	const order = [preferred, ...ATTRS.filter((a) => a !== preferred)];
	const hit = order.find((a) => (attrs[a] ?? 0) === want || (want === 0 && (attrs[a] ?? 0) < 1));
	return { attr: hit ?? preferred, exact: Boolean(hit) };
}

function skillEntry(attrs, key, pair, label) {
	const base = SYS_SKILL_ATTR[key];
	if (!pair) return { entry: { value: 0, attr: [base], degree: { label: "untrained", value: 0, override: null } }, dice: null };
	const { attr, exact } = attrForDice(attrs, pair[0], base);
	const entry = { value: 0, attr: [attr], degree: { label: pair[1] ? "trained" : "untrained", value: pair[1], override: pair[1] } };
	if (label) entry.name = label;
	return { entry, dice: exact ? null : pair[0] };
}

/** Cálculo do valor de VD a partir de NEX (Marcado, SaH: VD = 4 × NEX). */
export function markedVD(nex) {
	return 4 * (Number(nex) || 0);
}

/**
 * Dificuldade de um combate (LR, cap. 7): soma do VD das ameaças contra a soma
 * do NEX dos agentes. ~metade = fácil, ~igual = equilibrado, ~1,5× = difícil;
 * abaixo da metade ou acima de 1,5× o livro recomenda evitar.
 */
export function encounterDifficulty(totalVD, nexList = []) {
	const party = nexList.reduce((s, n) => s + (Number(n) || 0), 0);
	if (!party) return { ratio: 0, label: "unknown", party };
	const ratio = totalVD / party;
	let label;
	if (ratio < 0.4) label = "trivial";
	else if (ratio < 0.75) label = "easy";
	else if (ratio <= 1.25) label = "balanced";
	else if (ratio <= 1.6) label = "hard";
	else label = "deadly";
	return { ratio: Math.round(ratio * 100) / 100, label, party };
}

export function referenceHtml(t, extra = "", text = "") {
	const book = bookLabel(t.book);
	const body = text ? `<p>${esc(text)}</p>` : `<p><em>Copie aqui o texto do livro.</em></p>`;
	return `<p><strong>${book}, p. ${t.page}</strong>${extra ? ` — ${esc(extra)}` : ""}</p>${body}`;
}

/** Descrição geral da ameaça: espólios, fases e notas do Dossiê. */
export function threatDescription(t) {
	const parts = [referenceHtml(t)];
	if (t.loot?.length) parts.push(`<h3>Espólios</h3><ul>${t.loot.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
	if (t.phases?.length) parts.push(`<h3>Fases</h3><ul>${t.phases.map((p) => `<li><strong>${esc(p.name)}</strong> (${esc(p.trigger ?? "")})${p.hp ? ` — PV ${p.hp}` : ""}${p.text ? `: ${esc(p.text)}` : ""}</li>`).join("")}</ul>`);
	if (t.pe) parts.push(`<p>Pontos de Esforço: <strong>${t.pe}</strong></p>`);
	return parts.join("");
}

/** Monta { name, type, system, items, flags } prontos para Actor.create. */
export function toThreatData(t, { img = "icons/svg/mystery-man.svg" } = {}) {
	const attrs = Object.fromEntries(ATTRS.map((a) => [a, t.attrs?.[a] ?? 0]));
	const skills = {};
	const dice = {};
	const set = (key, pair, label) => {
		const { entry, dice: d } = skillEntry(attrs, key, pair, label);
		skills[key] = entry;
		if (d != null) dice[key] = d;
	};
	set("perception", t.perception);
	set("initiative", t.initiative);
	set("resilience", t.saves?.resilience);
	set("reflexes", t.saves?.reflexes);
	set("will", t.saves?.will);

	const attacks = (t.actions ?? []).flatMap((a) => a.attacks.map((k) => ({ ...k, act: a.act, actName: a.name })));
	const melee = attacks.find((k) => k.melee);
	const ranged = attacks.find((k) => !k.melee);
	set("fighting", melee?.test ?? null);
	set("aim", ranged?.test ?? null);

	// Perícias extras: a primeira cabe em freeSkill, as demais vão para flags.
	const extra = [];
	let free = null;
	for (const [name, pair] of t.skills ?? []) {
		const key = SKILL_NAMES[normalize(name).replace(/ /g, "")] ?? SKILL_NAMES[name.toLowerCase()];
		if (key && skills[key] && !skills[key].degree.override && ["fighting", "aim", "perception", "initiative"].includes(key)) {
			set(key, pair);
			continue;
		}
		if (!free) free = [name, pair];
		else extra.push({ name, dice: pair[0], bonus: pair[1] });
	}
	{
		const { entry, dice: d } = skillEntry(attrs, "freeSkill", free?.[1] ?? null, free?.[0] ?? "");
		entry.name = free?.[0] ?? "";
		skills.freeSkill = entry;
		if (d != null) dice.freeSkill = d;
	}

	const resistances = {};
	for (const k of [
		"cuttingDamage",
		"impactDamage",
		"piercingDamage",
		"ballisticDamage",
		"fireDamage",
		"eletricDamage",
		"coldDamage",
		"chemicalDamage",
		"mentalDamage",
		"bloodDamage",
		"deathDamage",
		"knowledgeDamage",
		"energyDamage",
	]) {
		resistances[k] = {
			value: t.resist?.[k] ?? 0,
			vulnerable: (t.vuln ?? []).includes(k),
			immune: (t.immune ?? []).includes(k) || (t.immune ?? []).includes("all"),
		};
	}

	const [main, ...others] = t.elements ?? [];
	const loc = (k) => ({ standard: "Padrão", movement: "Movimento", full: "Completa", free: "Livre", reaction: "Reação" })[k] ?? k;

	const system = {
		attributes: {
			hp: { value: t.hp ?? 1, max: t.hp ?? 1 },
			dex: { value: attrs.dex },
			int: { value: attrs.int },
			pre: { value: attrs.pre },
			str: { value: attrs.str },
			vit: { value: attrs.vit },
			movement: { walk: t.speed ?? 0, unit: "m", squares: Math.round((t.speed ?? 0) / 1.5) },
			vd: { value: t.vd ?? 0 },
		},
		skills,
		elements: { main: main ?? "", others: others.join(", ") },
		size: t.size ?? "medium",
		disturbingPresence: t.presence
			? { dt: t.presence.dt, mentalDamage: t.presence.dmg, immuneNex: t.presence.immuneNex ?? 0 }
			: { dt: 0, mentalDamage: "", immuneNex: 0 },
		defense: { value: t.defense ?? 0, skillResistances: [], damageResistances: "" },
		details: {
			description: threatDescription(t),
			fearRiddle: t.riddle || t.riddleText ? referenceHtml(t, "Enigma de Medo", t.riddleText ?? "") : "",
			creatureType: t.type ?? "creature",
		},
		temporary: {
			abilities: "",
			senses: "",
			defense: { skillResistances: "", damageResistances: "" },
			vulnerabilities: "",
			actions: "",
			characteristics: "",
		},
		resistances,
		traits: {
			smell: (t.senses ?? []).includes("smell"),
			acceleratedHealing: (t.abilities ?? []).map(abilityOf).some((a) => /regenera|recupera/i.test(a.name)),
			incorporeal: false,
			blindsight: (t.senses ?? []).includes("blindsight"),
			lowLightVision: (t.senses ?? []).includes("lowLightVision"),
			darkvision: (t.senses ?? []).includes("darkvision"),
		},
	};
	if (t.immuneText) system.temporary.defense.damageResistances = `Imunidades: ${t.immuneText}`;

	const items = [];
	for (const k of attacks) {
		const skill = k.melee ? "fighting" : "aim";
		const { attr } = attrForDice(attrs, k.test[0], k.melee ? "str" : "dex");
		const skillBonus = skills[skill]?.degree?.override ?? 0;
		const atkBonus = k.test[1] - skillBonus;
		const parts = k.extra ? [[k.extra[0], k.extra[1]]] : [];
		items.push({
			name: k.name,
			type: "armament",
			img: k.melee ? "icons/svg/sword.svg" : "icons/svg/target.svg",
			system: {
				description: referenceHtml(t, `${loc(k.act)}: ${k.actName}`, (t.actions ?? []).find((a) => a.name === k.actName)?.text ?? ""),
				weight: 0,
				category: 0,
				using: { state: true, class: "fas" },
				quantity: 1,
				types: { rangeType: { name: k.melee ? "melee" : "ranged", subRangeType: "" }, ammunitionType: "", gripType: "" },
				critical: k.crit ?? "20",
				range: k.melee ? "Corpo a Corpo" : RANGE[k.range] ? k.range[0].toUpperCase() + k.range.slice(1) : "À distância",
				formulas: {
					attack: { formula: "", attr, skill, bonus: atkBonus ? String(atkBonus) : "" },
					damage: { formula: k.damage, attr: "", bonus: "", type: k.dtype ?? "", parts },
					extraFormula: "",
				},
				conditions: {},
				actionType: k.act ?? "standard",
				numberOfAttacks: k.n ?? 1,
				rangeCategory: RANGE[k.range] ?? "",
			},
			flags: { "op-dossie": { book: t.book, page: t.page, test: k.test } },
		});
	}
	for (const raw of t.abilities ?? []) {
		const { name, text } = abilityOf(raw);
		items.push({
			name,
			type: "ability",
			img: "icons/svg/aura.svg",
			system: { abilityType: "", preRequisite: "", description: referenceHtml(t, "", text), activation: "passive", cost: 0, costType: "PE" },
			flags: { "op-dossie": { book: t.book, page: t.page } },
		});
	}
	for (const a of t.actions ?? []) {
		if (a.attacks.length) continue;
		items.push({
			name: a.name,
			type: "ability",
			img: "icons/svg/lightning.svg",
			system: {
				abilityType: "",
				preRequisite: "",
				description: referenceHtml(t, loc(a.act), a.text ?? ""),
				activation: ACT_TO_EXEC[a.act] ?? "",
				cost: 0,
				costType: "PE",
			},
			flags: { "op-dossie": { book: t.book, page: t.page, act: a.act } },
		});
	}

	return {
		name: t.name,
		type: "threat",
		img,
		system,
		items,
		flags: {
			"op-dossie": {
				threatKey: t.id,
				book: t.book,
				page: t.page,
				bookDice: dice,
				extraSkills: extra,
				move: t.move ?? {},
				immuneConditions: Boolean(t.immuneConditions),
				boss: Boolean(t.boss),
				pe: t.pe ?? null,
				phases: t.phases ?? [],
				tormented: t.tormented ?? null,
				complexHazard: t.complexHazard ?? null,
				variantOf: t.variantOf ?? null,
			},
		},
		prototypeToken: {
			name: t.name,
			actorLink: false,
			disposition: -1,
			width: { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 3, colossal: 4 }[t.size] ?? 1,
			height: { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 3, colossal: 4 }[t.size] ?? 1,
		},
	};
}

/** Filtro usado pelo Bestiário. */
export function filterThreats({ q = "", element = "", type = "", vdMin = 0, vdMax = 9999, book = "" } = {}) {
	const n = normalize(q);
	return THREATS.filter(
		(t) =>
			(!n || normalize(t.name).includes(n)) &&
			(!element || (t.elements ?? []).includes(element)) &&
			(!type || t.type === type) &&
			(!book || t.book === book) &&
			t.vd >= vdMin &&
			t.vd <= vdMax
	);
}
