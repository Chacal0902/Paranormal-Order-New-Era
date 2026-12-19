/**
 * Fluxo de automação do Dossiê (o "MidiQOL" de Ordem Paranormal): regras puras,
 * testáveis no Node. A parte que mexe no Foundry fica em foundry/workflow.mjs.
 */
import { RITUAL_AUTO, DMG } from "../data/ritual-auto.mjs";
import { findRitual, normalize } from "./ritual-data.mjs";

const AUTO_INDEX = new Map(Object.entries(RITUAL_AUTO).map(([k, v]) => [normalize(k), v]));
export const autoFor = (name) => AUTO_INDEX.get(normalize(name)) ?? null;

/** "Fortitude parcial" → { skill: "resilience", mode: "partial" }. */
export function saveMode(resistance = "") {
	const r = normalize(resistance);
	const skill = /vontade/.test(r) ? "will" : /fortitude/.test(r) ? "resilience" : /reflexos/.test(r) ? "reflexes" : null;
	const mode = /anula/.test(r) ? "negate" : /desacredita/.test(r) ? "negate" : /metade/.test(r) ? "half" : /parcial|muda/.test(r) ? "partial" : skill ? "partial" : null;
	return { skill, mode };
}

const FORM_ORDER = ["n", "s", "t"];
const FORM_KEY = { normal: "n", student: "s", true: "t" };

/**
 * Junta a forma pedida com as anteriores (Discente herda do normal; Verdadeiro herda do Discente).
 * Também aceita a forma salva no item (flags.op-dossie.auto) para rituais caseiros.
 */
export function ritualPlan(name, form = "normal", { custom = null, ritual = undefined } = {}) {
	const auto = custom ?? autoFor(name);
	const data = ritual === undefined ? findRitual(name) : ritual;
	const key = FORM_KEY[form] ?? form;
	const plan = {};
	if (auto) {
		for (const f of FORM_ORDER) {
			if (auto[f]) Object.assign(plan, auto[f]);
			if (f === key) break;
		}
	}
	const sm = saveMode(plan.res ?? data?.resistance ?? custom?.resistance ?? "");
	plan.save = plan.noSave ? null : sm.skill ? sm : null;
	plan.known = !!auto;
	plan.name = name;
	plan.form = form;
	plan.sustained = !!data?.sustained;
	plan.areaText = data?.area ?? "";
	if (plan.area === undefined && !plan.self && !plan.chosen) plan.area = parseArea(plan.areaText);
	return plan;
}

/** Converte [[fórmula, tipo]] para partes com a chave de dano do sistema. */
export const damageParts = (list = []) => (list ?? []).map(([f, t]) => ({ formula: String(f), type: DMG[t] ?? t }));

/**
 * O que acontece com um alvo. saved: true (passou), false (falhou), null (sem teste).
 * Devolve { parts, half, cond, set, effect, ignoreRD, none }.
 */
export function outcome(plan, saved) {
	const out = { parts: damageParts(plan.dmg), half: false, cond: [...(plan.cond ?? [])], set: null, effect: plan.failEffect ?? null, ignoreRD: !!plan.ignoreRD, none: false };
	if (saved === true && plan.save) {
		out.effect = null;
		if (plan.saved) {
			out.parts = damageParts(plan.saved.dmg ?? []);
			out.cond = [...(plan.saved.cond ?? [])];
			out.ignoreRD = !!plan.saved.ignoreRD;
		} else if (plan.save.mode === "negate") {
			out.parts = [];
			out.cond = [];
			out.none = true;
		} else if (plan.condOnly) {
			// passar só evita a condição; o dano continua inteiro
			out.cond = [];
		} else {
			out.half = out.parts.length > 0;
			out.cond = [];
		}
	} else if (saved === false && plan.fail) {
		out.set = plan.fail.set ?? null;
		out.cond = [...(plan.fail.cond ?? []), ...out.cond];
	} else if (saved === false && plan.saved && !plan.dmg) {
		// rituais em que só quem passa sofre dano (ex.: Fome Insaciável)
		out.parts = [];
	}
	return out;
}

/** Metade arredondada para baixo (regra do livro). */
export const halve = (n) => Math.floor((Number(n) || 0) / 2);

/** Total de uma rolagem dividido em partes por tipo, já com metade aplicada. */
export function damageByType(rolled = [], { half = false } = {}) {
	const out = {};
	for (const r of rolled) {
		const v = half ? halve(r.total) : Number(r.total) || 0;
		out[r.type] = (out[r.type] ?? 0) + v;
	}
	return out;
}

/* ---------------- Áreas: quem está dentro ---------------- */

const rad = (deg) => (deg * Math.PI) / 180;
const angleDiff = (a, b) => {
	let d = ((a - b) % 360 + 540) % 360 - 180;
	return Math.abs(d);
};

/**
 * Alvos dentro de uma área. Tudo em unidades de cena (pixels), menos distance/width, em metros.
 * area: { t, x, y, direction (graus), distance, angle (cone), width (linha) }
 * tokens: [{ id, x, y, w, h }] com x/y no canto superior esquerdo.
 * grid: { size: px por quadrado, distance: metros por quadrado }
 * Um token conta se o centro de algum quadrado que ele ocupa estiver na área (como o MidiQOL faz).
 */
export function tokensInArea(area, tokens = [], grid = { size: 100, distance: 1.5 }, { exclude = [] } = {}) {
	const px = (m) => (m / grid.distance) * grid.size;
	const R = px(area.distance ?? 0);
	const dir = area.direction ?? 0;
	const half = (area.angle ?? 53.13) / 2;
	const W = px(area.width ?? grid.distance) / 2;
	const eps = 0.5;
	const inside = (cx, cy) => {
		const dx = cx - area.x;
		const dy = cy - area.y;
		const dist = Math.hypot(dx, dy);
		switch (area.t) {
			case "sphere":
			case "circle":
			case "emanation":
				return dist <= R + eps;
			case "cone": {
				if (dist > R + eps) return false;
				if (dist < eps) return true;
				const a = (Math.atan2(dy, dx) * 180) / Math.PI;
				return angleDiff(a, dir) <= half + 0.01;
			}
			case "line":
			case "ray": {
				const ux = Math.cos(rad(dir));
				const uy = Math.sin(rad(dir));
				const along = dx * ux + dy * uy;
				const across = Math.abs(-dx * uy + dy * ux);
				return along >= -eps && along <= R + eps && across <= W + eps;
			}
			case "rect": {
				const w = px(area.width ?? area.distance);
				return dx >= -eps && dy >= -eps && dx <= w + eps && dy <= R + eps;
			}
			default:
				return false;
		}
	};
	const ids = [];
	for (const t of tokens) {
		if (exclude.includes(t.id)) continue;
		const cols = Math.max(1, Math.round((t.w ?? grid.size) / grid.size));
		const rows = Math.max(1, Math.round((t.h ?? grid.size) / grid.size));
		let hit = false;
		for (let i = 0; i < cols && !hit; i++) {
			for (let j = 0; j < rows && !hit; j++) {
				hit = inside(t.x + (i + 0.5) * grid.size, t.y + (j + 0.5) * grid.size);
			}
		}
		if (hit) ids.push(t.id);
	}
	return ids;
}

/** Tipo de área do livro → forma de modelo do Foundry. */
export function templateShape(t) {
	return { sphere: "circle", emanation: "circle", circle: "circle", cone: "cone", line: "ray", ray: "ray", rect: "rect" }[t] ?? "circle";
}

/** Lê "esfera com 6m de raio", "cone de 9m", "linha de 30m" do texto de área dos livros. */
export function parseArea(text = "") {
	const s = normalize(text);
	const m = s.match(/(\d+(?:[.,]\d+)?)\s*m/);
	const d = m ? Number(m[1].replace(",", ".")) : null;
	if (!d) return null;
	const t = /cone/.test(s) ? "cone" : /linha/.test(s) ? "line" : /cubo|quadrado/.test(s) ? "rect" : /emana/.test(s) ? "emanation" : "sphere";
	return { t, d };
}

/* ---------------- Ataques ---------------- */

/** Alvos atingidos num resultado de ataque do sistema (inclui rajadas). */
export function hitTargets(hitResult) {
	if (!hitResult) return [];
	const list = hitResult.attackResults?.length ? hitResult.attackResults : [hitResult];
	return list.filter((a) => a && a.hit && a.actorUuid).map((a) => ({ uuid: a.actorUuid, critical: !!a.isCritical }));
}

/* ---------------- Macros por etapa (o "onUse" do MidiQOL) ---------------- */

export const STAGES = ["preAttack", "postAttack", "preDamage", "postDamage", "preSave", "postSave", "postApply", "cast", "sustainEnd"];

/** Lista de macros de um item: flags.op-dossie.onUse = [{ stage, macro }] ou texto "postDamage|Nome; cast|Outro". */
export function macrosFor(onUse, stage) {
	let list = onUse;
	if (typeof onUse === "string") {
		list = onUse.split(/[;\n]/).map((p) => p.trim()).filter(Boolean).map((p) => {
			const [st, ...rest] = p.split("|");
			return rest.length ? { stage: st.trim(), macro: rest.join("|").trim() } : { stage: "postApply", macro: st.trim() };
		});
	}
	return (Array.isArray(list) ? list : []).filter((m) => m && m.macro && (m.stage ?? "postApply") === stage).map((m) => m.macro);
}

/* ---------------- Efeitos "DAE": expressões @ ---------------- */

/** Troca @caminho por valores do conjurador (ex.: @attributes.pre.value, @ritual.DT, @nex). */
export function evalExpression(value, data = {}) {
	if (typeof value !== "string" || !value.includes("@")) return value;
	const get = (path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), data);
	const replaced = value.replace(/@([\w.]+)/g, (m, p) => {
		const v = get(p);
		return v == null ? "0" : String(v);
	});
	if (/^[\d\s+\-*/().]+$/.test(replaced)) {
		try {
			// só números e operadores: seguro calcular
			// eslint-disable-next-line no-new-func
			const n = Function(`"use strict";return (${replaced})`)();
			if (Number.isFinite(n)) return String(Math.floor(n));
		} catch {
			/* mantém o texto */
		}
	}
	return replaced;
}

/** Efeito ativo pronto para criar (formato do Foundry) a partir de { name, changes, rounds, scene, sustained }. */
export function effectData(spec, { origin = null, img = "icons/svg/aura.svg", data = {}, sustainedBy = null } = {}) {
	if (!spec) return null;
	const e = {
		name: spec.name ?? "Efeito",
		img: spec.img ?? img,
		origin,
		changes: (spec.changes ?? []).map(([key, value, mode = 2]) => ({ key, mode, value: String(evalExpression(String(value), data)) })),
		flags: { "op-dossie": { workflow: true } },
	};
	if (spec.rounds) e.duration = { rounds: spec.rounds };
	if (spec.scene) e.flags["op-dossie"].expires = ["combatEnd"];
	if (sustainedBy) e.flags["op-dossie"].sustainedBy = sustainedBy;
	return e;
}

/* ---------------- Card-resumo ---------------- */

/** Linhas do card-resumo, uma por alvo. */
export function summaryRows(results = []) {
	return results.map((r) => ({
		name: r.name,
		save: r.save == null ? "" : `${r.save.total} vs ${r.save.dt} ${r.save.success ? "✔" : "✘"}`,
		damage: r.damage ?? 0,
		half: !!r.half,
		conds: r.conds ?? [],
		note: r.note ?? "",
	}));
}
