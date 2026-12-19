/**
 * Criação no estilo C.R.I.S.: assistente de agente (Atributos → Origem → Classe →
 * Toques Finais) e criador de ameaças com sugestões por VD. Funções puras.
 */
import { THREATS, SKILL_NAMES, normalize, toThreatData } from "./threat-data.mjs";
import { agentSkill } from "./effects.mjs";

export const ATTRS = ["dex", "str", "int", "pre", "vit"];
export const ATTR_LABEL = { dex: "Agilidade", str: "Força", int: "Intelecto", pre: "Presença", vit: "Vigor" };

/** Estatísticas das classes (as mesmas dos itens de classe do compêndio do sistema). */
export const CLASS_STATS = {
	combatente: { name: "Combatente", hpInitial: 20, hpPerLevel: 4, peInitial: 2, pePerLevel: 2, sanInitial: 12, sanPerLevel: 3, skills: { fixed: [["fighting", "aim"], ["resilience", "reflexes"]], free: 1 } },
	especialista: { name: "Especialista", hpInitial: 16, hpPerLevel: 3, peInitial: 3, pePerLevel: 3, sanInitial: 16, sanPerLevel: 4, skills: { fixed: [], free: 7 } },
	ocultista: { name: "Ocultista", hpInitial: 12, hpPerLevel: 2, peInitial: 4, pePerLevel: 4, sanInitial: 20, sanPerLevel: 5, skills: { fixed: ["occultism", "will"], free: 3 } },
	sobrevivente: { name: "Sobrevivente", hpInitial: 8, hpPerLevel: 2, peInitial: 2, pePerLevel: 1, sanInitial: 8, sanPerLevel: 2, isSurvivor: true, skills: { fixed: [], free: 1 } },
};

export const SKILL_LIST = Object.values(SKILL_NAMES).filter((v, i, a) => a.indexOf(v) === i);

/* ---------------- Atributos ---------------- */

/** NEX em que se ganha +1 atributo (LR): 20, 50, 80, 95. */
export function attributeIncreases(nex = 5) {
	return [20, 50, 80, 95].filter((n) => (Number(nex) || 0) >= n).length;
}

/**
 * Regra do LR: todos começam em 1, 4 pontos para distribuir, pode baixar UM atributo
 * para 0 e ganhar +1 ponto; máximo 3 na criação. Aumentos por NEX somam depois (máx. 5).
 * bonus: { pre: 1, vit: 1 } (opção do Terror Medieval).
 */
export function validateAttributes(attrs, { nex = 5, bonus = {} } = {}) {
	const errors = [];
	const base = {};
	for (const a of ATTRS) base[a] = (Number(attrs?.[a]) || 0) - (Number(bonus[a]) || 0);
	const zeros = ATTRS.filter((a) => base[a] === 0).length;
	const inc = attributeIncreases(nex);
	const spent = ATTRS.reduce((s, a) => s + (base[a] - 1), 0);
	const budget = 4 + (zeros ? 1 : 0) + inc;
	if (zeros > 1) errors.push("Só um atributo pode ficar em 0.");
	for (const a of ATTRS) {
		if (base[a] < 0) errors.push(`${ATTR_LABEL[a]} abaixo de 0.`);
		const cap = inc ? 5 : 3;
		if (base[a] > cap) errors.push(`${ATTR_LABEL[a]} acima de ${cap}.`);
	}
	if (spent > budget) errors.push(`Pontos demais: ${spent}/${budget}.`);
	return { ok: !errors.length, errors, spent, budget, left: budget - spent };
}

/* ---------------- Origem e classe ---------------- */

/** Lê "Perícias treinadas. X e Y." do HTML de uma origem do compêndio. */
export function parseOriginSkills(html) {
	const text = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
	const m = text.match(/Per[ií]cias(?: treinadas)?\s*\.\s*([^.]+)\./i);
	if (!m) return [];
	return m[1]
		.split(/,| e /)
		.map((s) => s.trim())
		.filter(Boolean)
		.map((part) => {
			const opts = part.split(/ ou /).map((x) => SKILL_NAMES[normalize(x).replace(/ /g, "")] ?? SKILL_NAMES[x.toLowerCase().trim()] ?? null).filter(Boolean);
			if (!opts.length) return null;
			return opts.length > 1 ? opts : opts[0];
		})
		.filter(Boolean);
}

export function classKey(name) {
	const n = normalize(name);
	return Object.keys(CLASS_STATS).find((k) => n.includes(k)) ?? null;
}

/** Quantas perícias livres a classe dá (com Intelecto). */
export function classFreeSkills(cls, int = 1) {
	const c = CLASS_STATS[classKey(cls) ?? cls];
	return c ? Math.max(0, c.skills.free + (Number(int) || 0)) : 0;
}

/** Progresso (nível) pelo NEX, como o sistema: floor(NEX/5), 99% = 20. */
export function progressOf(nex) {
	const n = Number(nex) || 0;
	return n < 99 ? Math.floor(n / 5) : 20;
}

/** Prévia de PV/PE/SAN (o sistema recalcula sozinho a partir do item de classe). */
export function previewStats(cls, attrs, nex = 5) {
	const c = CLASS_STATS[classKey(cls) ?? cls];
	if (!c) return { pv: 0, pe: 0, san: 0, perRound: 0 };
	const lv = Math.max(0, progressOf(nex) - 1);
	const vig = Number(attrs?.vit) || 0;
	const pre = Number(attrs?.pre) || 0;
	return {
		pv: c.hpInitial + vig + lv * (c.hpPerLevel + (c.isSurvivor ? 0 : vig)),
		pe: c.peInitial + pre + lv * (c.pePerLevel + (c.isSurvivor ? 0 : pre)),
		san: c.sanInitial + lv * c.sanPerLevel,
		perRound: c.isSurvivor ? 1 : Math.max(1, progressOf(nex)),
	};
}

/** Junta perícias treinadas sem repetir; devolve o mapa de graus para system.skills. */
export function trainedSkills(lists = []) {
	const set = new Set();
	for (const l of lists) for (const s of l ?? []) if (s && SKILL_LIST.includes(s)) set.add(s);
	return [...set];
}

/**
 * Dados do Actor "agent" (sem itens). form: { name, player, nex, attrs, cls, origin, trilha,
 * skills[], appearance, personality, history, goal, img }.
 */
export function buildAgentData(form) {
	const skills = {};
	for (const s of form.skills ?? []) {
		// Profissão não existe na ficha de agente: vira a perícia livre.
		if (s === "profession") skills.freeSkill = { name: form.professionName || "Profissão", degree: { label: "trained", value: 5 }, conditions: { trained: true, open: true } };
		else skills[agentSkill(s)] = { degree: { label: "trained", value: 5 } };
	}
	const bio = [
		form.player ? `<p><strong>Jogador:</strong> ${esc(form.player)}</p>` : "",
		form.appearance ? `<h3>Aparência</h3><p>${esc(form.appearance)}</p>` : "",
		form.personality ? `<h3>Personalidade</h3><p>${esc(form.personality)}</p>` : "",
		form.history ? `<h3>Histórico</h3><p>${esc(form.history)}</p>` : "",
	].join("");
	return {
		name: form.name || "Novo Agente",
		type: "agent",
		img: form.img || "icons/svg/mystery-man.svg",
		system: {
			NEX: { value: Number(form.nex) || 5 },
			class: form.clsName ?? form.cls ?? "",
			origin: form.originName ?? form.origin ?? "",
			trilha: form.trilhaName ?? form.trilha ?? "",
			attributes: Object.fromEntries(ATTRS.map((a) => [a, { value: Number(form.attrs?.[a]) || 0 }])),
			skills,
			biography: bio,
			goals: form.goal ? `<p>${esc(form.goal)}</p>` : "",
		},
		flags: { "op-dossie": { createdWith: "wizard", player: form.player ?? "", affinity: form.affinity ?? "" } },
	};
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------------- Criador de ameaças ---------------- */

const median = (arr) => {
	const a = arr.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
	if (!a.length) return 0;
	const m = Math.floor(a.length / 2);
	return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
};
const avgDice = (f) => {
	let total = 0;
	String(f ?? "").replace(/(\d*)d(\d+)|([+-]\d+)/g, (m, n, d, k) => {
		if (d) total += (Number(n) || 1) * (Number(d) + 1) / 2;
		else if (k) total += Number(k);
		return m;
	});
	return total;
};

/** Tabela VD → medianas das ameaças dos livros (para sugerir números ao criar). */
export function vdTable(list = THREATS) {
	const buckets = new Map();
	for (const t of list) {
		const key = Math.max(20, Math.round((t.vd || 0) / 20) * 20);
		if (!buckets.has(key)) buckets.set(key, []);
		buckets.get(key).push(t);
	}
	const raw = [...buckets.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([vd, ts]) => {
			const atks = ts.flatMap((t) => (t.actions ?? []).flatMap((a) => a.attacks ?? []));
			return {
				vd,
				n: ts.length,
				hp: median(ts.map((t) => t.hp)),
				defense: median(ts.map((t) => t.defense)),
				attack: median(atks.map((k) => k.test?.[1] ?? 0)),
				dice: median(atks.map((k) => Math.abs(k.test?.[0] ?? 1))),
				damage: median(atks.map((k) => avgDice(k.damage) * (k.n || 1))),
				save: median(ts.map((t) => t.saves?.resilience?.[1] ?? 0)),
				presenceDT: median(ts.filter((t) => t.presence?.dt).map((t) => t.presence.dt)),
				rd: median(ts.map((t) => Math.max(0, ...Object.values(t.resist ?? {}).map(Number)))),
			};
		});
	// Suaviza (média de 3 vizinhos) e mantém crescente: poucas ameaças por faixa geram ruído.
	const keys = ["hp", "defense", "attack", "dice", "damage", "save", "presenceDT", "rd"];
	return raw.map((row, i) => {
		const out = { ...row };
		for (const k of keys) {
			const win = raw.slice(Math.max(0, i - 1), i + 2).map((r) => r[k]);
			out[k] = Math.round(win.reduce((a, b) => a + b, 0) / win.length);
		}
		return out;
	}).map((row, i, arr) => {
		if (i) for (const k of keys) row[k] = Math.max(row[k], arr[i - 1][k]);
		return row;
	});
}

let _table = null;
/** Sugestão para um VD (interpola entre as faixas da tabela). */
export function suggestForVD(vd, table = (_table ??= vdTable())) {
	const v = Math.max(1, Number(vd) || 1);
	let lo = table[0];
	let hi = table.at(-1);
	for (const row of table) {
		if (row.vd <= v) lo = row;
		if (row.vd >= v) {
			hi = row;
			break;
		}
	}
	const f = hi.vd === lo.vd ? 0 : (v - lo.vd) / (hi.vd - lo.vd);
	const mix = (k) => Math.round(lo[k] + (hi[k] - lo[k]) * f);
	const dmg = mix("damage");
	return {
		vd: v,
		hp: mix("hp"),
		defense: mix("defense"),
		attack: mix("attack"),
		dice: Math.max(1, mix("dice")),
		damageAvg: dmg,
		damage: damageFormula(dmg),
		save: mix("save"),
		presenceDT: mix("presenceDT") || 15,
		presenceDmg: `${Math.max(1, Math.round(v / 40))}d6`,
		immuneNex: Math.min(99, Math.max(5, Math.round(v / 4 / 5) * 5 + 10)),
		rd: mix("rd"),
	};
}

/** Fórmula com média próxima do valor pedido (dados d6/d8/d10/d12 + fixo). */
export function damageFormula(avg) {
	const a = Math.max(1, Number(avg) || 1);
	const die = a > 60 ? 12 : a > 30 ? 10 : a > 12 ? 8 : 6;
	const n = Math.max(1, Math.floor((a * 0.7) / ((die + 1) / 2)));
	const rest = Math.round(a - n * ((die + 1) / 2));
	return `${n}d${die}${rest > 0 ? `+${rest}` : rest < 0 ? `${rest}` : ""}`;
}

/**
 * Converte o formulário do criador numa definição igual às do bestiário e depois
 * nos dados do Actor "threat" (toThreatData). form segue o formato da UI.
 */
export function threatFromForm(form) {
	const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
	const attrs = Object.fromEntries(ATTRS.map((a) => [a, n(form.attrs?.[a], 1)]));
	const pair = (p, attr) => [n(p?.dice, attrs[attr] || 1), n(p?.bonus, 0)];
	const def = {
		id: form.id || `homebrew-${normalize(form.name || "ameaca").replace(/ /g, "-")}`,
		name: form.name || "Ameaça",
		book: "HB",
		page: 0,
		vd: n(form.vd, 20),
		type: form.type || "creature",
		size: form.size || "medium",
		elements: (form.elements ?? []).filter(Boolean),
		presence: form.type === "creature" && n(form.presence?.dt) ? { dt: n(form.presence.dt), dmg: form.presence.dmg || "1d6", immuneNex: n(form.presence.immuneNex) } : null,
		defense: n(form.defense, 10),
		hp: Math.max(1, n(form.hp, 10)),
		attrs,
		perception: pair(form.perception, "pre"),
		initiative: pair(form.initiative, "dex"),
		saves: { resilience: pair(form.saves?.resilience, "vit"), reflexes: pair(form.saves?.reflexes, "dex"), will: pair(form.saves?.will, "pre") },
		skills: (form.skills ?? []).filter((s) => s?.name).map((s) => [s.name, [n(s.dice, 1), n(s.bonus)]]),
		speed: n(form.speed, 9),
		move: {},
		resist: form.resist ?? {},
		immune: form.immune ?? [],
		vuln: form.vuln ?? [],
		senses: form.senses ?? [],
		abilities: (form.abilities ?? []).filter((a) => a?.name).map((a) => ({ name: a.name, text: a.text ?? "" })),
		actions: (form.actions ?? [])
			.filter((a) => a?.name)
			.map((a) => ({
				act: a.act || "standard",
				name: a.name,
				text: a.text ?? "",
				attacks: a.attack ? [{ name: a.name, melee: a.melee !== false, range: a.range ?? "", n: n(a.n, 1), test: [n(a.dice, 1), n(a.bonus)], damage: a.damage || "1d6", dtype: a.dtype || "impactDamage", crit: a.crit || "20" }] : [],
			})),
		riddleText: form.riddle ?? "",
		pe: n(form.pe) || undefined,
	};
	return def;
}

/** Atalho: formulário → dados do Actor. */
export function threatActorFromForm(form, opts) {
	const def = threatFromForm(form);
	const data = toThreatData(def, opts);
	data.flags["op-dossie"].homebrew = true;
	data.flags["op-dossie"].source = def;
	return data;
}

/** Valida campos essenciais do formulário de ameaça. */
export function validateThreatForm(form) {
	const errors = [];
	if (!String(form.name ?? "").trim()) errors.push("Dê um nome.");
	if (!(Number(form.hp) > 0)) errors.push("PV precisa ser maior que 0.");
	if (!(Number(form.vd) >= 0)) errors.push("VD inválido.");
	for (const a of form.actions ?? []) if (a?.attack && !/^\d+d\d+([+-]\d+)?$|^\d+$/.test(String(a.damage ?? "").replace(/\s/g, ""))) errors.push(`Dano inválido em ${a.name || "ação"}.`);
	return { ok: !errors.length, errors };
}
