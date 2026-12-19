/**
 * Quadro Investigativo: estado e operações (funções puras, usadas pela janela, pelo
 * mestre que grava e por todos os clientes que recebem as operações pelo socket).
 */

export const SURFACES = ["cork", "wood", "felt", "dark"];
export const LIGHTS = ["normal", "dark", "transparent"];
export const CARD_KINDS = ["note", "image", "actor", "journal", "item", "clue", "photo", "lock", "text"];
export const COLORS = ["#f6e27a", "#f4a259", "#e56b6f", "#9bc1bc", "#b8e0d2", "#d6c6e1", "#ffffff"];
export const STRING_COLORS = ["#b3141b", "#1f4e9c", "#2e7d32", "#f2b705", "#111111"];
export const MAX_CARDS = 400;

export function emptyBoard(name = "Quadro Investigativo") {
	return { v: 1, name, surface: "cork", light: "normal", cards: [], links: [], view: { x: 0, y: 0, z: 1 }, rev: 0 };
}

let _n = 0;
export function newId(prefix = "c") {
	_n = (_n + 1) % 1e6;
	return `${prefix}${Date.now().toString(36)}${_n.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const str = (v, max = 4000) => String(v ?? "").slice(0, max);

/** Normaliza um card (campos conhecidos, tamanhos e tipos seguros). */
export function sanitizeCard(c = {}) {
	return {
		id: str(c.id || newId("c"), 64),
		kind: CARD_KINDS.includes(c.kind) ? c.kind : "note",
		x: clamp(num(c.x), -20000, 20000),
		y: clamp(num(c.y), -20000, 20000),
		w: clamp(num(c.w, 200), 60, 1200),
		h: clamp(num(c.h, 150), 40, 1200),
		rot: clamp(num(c.rot), -180, 180),
		z: num(c.z),
		title: str(c.title, 200),
		text: str(c.text),
		secret: str(c.secret),
		img: str(c.img, 2000),
		ref: str(c.ref, 300),
		color: str(c.color || COLORS[0], 20),
		pin: c.pin !== false,
		tape: Boolean(c.tape),
		mark: str(c.mark, 20),
		hidden: Boolean(c.hidden),
		lock: c.kind === "lock" ? { hash: str(c.lock?.hash, 64), hint: str(c.lock?.hint, 200), open: Boolean(c.lock?.open) } : undefined,
	};
}

export function sanitizeLink(l = {}) {
	return { id: str(l.id || newId("l"), 64), from: str(l.from, 64), to: str(l.to, 64), color: str(l.color || STRING_COLORS[0], 20), label: str(l.label, 100) };
}

export function sanitizeBoard(b = {}) {
	const out = emptyBoard(str(b.name || "Quadro Investigativo", 120));
	out.surface = SURFACES.includes(b.surface) ? b.surface : "cork";
	out.light = LIGHTS.includes(b.light) ? b.light : "normal";
	out.cards = (Array.isArray(b.cards) ? b.cards : []).slice(0, MAX_CARDS).map(sanitizeCard);
	const ids = new Set(out.cards.map((c) => c.id));
	out.links = (Array.isArray(b.links) ? b.links : []).map(sanitizeLink).filter((l) => ids.has(l.from) && ids.has(l.to) && l.from !== l.to);
	out.view = { x: num(b.view?.x), y: num(b.view?.y), z: clamp(num(b.view?.z, 1), 0.1, 4) };
	out.rev = num(b.rev);
	return out;
}

/** Hash simples (não criptográfico) para o cadeado: evita deixar a senha em texto puro. */
export function hashCode(s) {
	let h = 2166136261;
	for (const ch of String(s ?? "").trim().toLowerCase()) {
		h ^= ch.codePointAt(0);
		h = Math.imul(h, 16777619);
	}
	return (h >>> 0).toString(36);
}

/**
 * Aplica uma operação e devolve um NOVO estado. Operações:
 * add {card} · update {id, patch} · remove {id} · link {link} · unlink {id} ·
 * surface {value} · light {value} · front {id} · replace {state} · clear · unlock {id, code} · rename {name}
 */
export function applyOp(state, op) {
	const s = structuredClone(state ?? emptyBoard());
	if (!op || typeof op !== "object") return s;
	const find = (id) => s.cards.find((c) => c.id === id);
	switch (op.type) {
		case "add": {
			if (s.cards.length >= MAX_CARDS) break;
			const c = sanitizeCard(op.card);
			if (find(c.id)) break;
			c.z = Math.max(0, ...s.cards.map((x) => x.z)) + 1;
			s.cards.push(c);
			break;
		}
		case "update": {
			const c = find(op.id);
			if (!c) break;
			const patch = { ...op.patch };
			delete patch.id;
			Object.assign(c, sanitizeCard({ ...c, ...patch, id: c.id }));
			break;
		}
		case "remove":
			s.cards = s.cards.filter((c) => c.id !== op.id);
			s.links = s.links.filter((l) => l.from !== op.id && l.to !== op.id);
			break;
		case "link": {
			const l = sanitizeLink(op.link);
			if (!find(l.from) || !find(l.to) || l.from === l.to) break;
			if (s.links.some((x) => (x.from === l.from && x.to === l.to) || (x.from === l.to && x.to === l.from))) break;
			s.links.push(l);
			break;
		}
		case "unlink":
			s.links = s.links.filter((l) => l.id !== op.id);
			break;
		case "surface":
			if (SURFACES.includes(op.value)) s.surface = op.value;
			break;
		case "light":
			if (LIGHTS.includes(op.value)) s.light = op.value;
			break;
		case "front": {
			const c = find(op.id);
			if (c) c.z = Math.max(0, ...s.cards.map((x) => x.z)) + 1;
			break;
		}
		case "unlock": {
			const c = find(op.id);
			if (c?.lock && hashCode(op.code) === c.lock.hash) c.lock.open = true;
			break;
		}
		case "rename":
			s.name = str(op.name || s.name, 120);
			break;
		case "replace":
			return { ...sanitizeBoard(op.state), rev: s.rev + 1 };
		case "clear":
			s.cards = [];
			s.links = [];
			break;
		default:
			return s;
	}
	s.rev = (s.rev || 0) + 1;
	return s;
}

/** Operações que um jogador pode mandar (o mestre pode tudo). */
export function playerMayApply(op, state, { canEdit = true } = {}) {
	if (!canEdit) return op?.type === "unlock";
	if (op?.type === "replace" || op?.type === "clear") return false;
	if (op?.type === "update" && op.patch && ("secret" in op.patch || "lock" in op.patch || "hidden" in op.patch)) return false;
	return true;
}

/** Visão do jogador: cards escondidos somem; segredo de cadeado fechado também. */
export function playerView(state) {
	const s = structuredClone(state);
	s.cards = s.cards.filter((c) => !c.hidden).map((c) => (c.kind === "lock" && !c.lock?.open ? { ...c, text: "", secret: "" } : c));
	const ids = new Set(s.cards.map((c) => c.id));
	s.links = s.links.filter((l) => ids.has(l.from) && ids.has(l.to));
	return s;
}

/** Caixa que envolve todos os cards (para enquadrar e minimapa). */
export function bounds(cards = []) {
	if (!cards.length) return { x: 0, y: 0, w: 800, h: 600 };
	const xs = cards.flatMap((c) => [c.x, c.x + c.w]);
	const ys = cards.flatMap((c) => [c.y, c.y + c.h]);
	const x = Math.min(...xs), y = Math.min(...ys);
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Zoom e deslocamento para caber a caixa numa área w×h. */
export function fitView(box, w, h, pad = 40) {
	const z = clamp(Math.min((w - pad * 2) / Math.max(1, box.w), (h - pad * 2) / Math.max(1, box.h)), 0.1, 2);
	return { z, x: w / 2 - (box.x + box.w / 2) * z, y: h / 2 - (box.y + box.h / 2) * z };
}

/** Ponto do alfinete (topo central do card, girado). */
export function pinPoint(c) {
	const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
	const a = ((c.rot || 0) * Math.PI) / 180;
	const dx = 0, dy = -c.h / 2 + 10;
	return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Curva do fio entre dois cards (leve barriga para baixo, como barbante). */
export function stringPath(a, b) {
	const p = pinPoint(a), q = pinPoint(b);
	const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + Math.min(120, Math.hypot(q.x - p.x, q.y - p.y) * 0.15);
	return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
}

/** Exportação: JSON com versão; importação valida e normaliza. */
export function exportBoard(state) {
	return JSON.stringify({ format: "op-dossie-board", ...sanitizeBoard(state) }, null, 2);
}
export function importBoard(json) {
	const data = typeof json === "string" ? JSON.parse(json) : json;
	if (!data || (data.format && data.format !== "op-dossie-board")) throw new Error("Arquivo de quadro inválido.");
	return sanitizeBoard(data);
}
