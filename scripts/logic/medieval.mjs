/**
 * Regras do suplemento Terror Medieval em funções puras (testáveis em Node).
 * Os números vêm de scripts/data/medieval.mjs.
 */
import { LIGHT, LIGHT_LEVELS, DEATH_DOOR, BRUTAL, REGIONS, STRESS, CAMP, TABLES, MISSIONS, RUNE, PATENT_NAMES, TALISMANS, talismanLimit, tormentStage } from "../data/medieval.mjs";

export { talismanLimit, tormentStage, LIGHT_LEVELS, REGIONS };

/* ---------------- Luz ---------------- */

/** Nível de luz a partir da escuridão da cena do Foundry (0 = claro, 1 = escuro). */
export function lightFromDarkness(darkness) {
	const d = Number(darkness) || 0;
	if (d >= 0.85) return "dark";
	if (d >= 0.55) return "dim";
	if (d >= 0.25) return "fair";
	return "bright";
}

/** Um nível acima/abaixo (fonte de luz). */
export function shiftLight(level, steps = 1) {
	const i = LIGHT_LEVELS.indexOf(level);
	if (i < 0) return level;
	return LIGHT_LEVELS[Math.max(0, Math.min(LIGHT_LEVELS.length - 1, i + steps))];
}

/**
 * Modificadores de luz para um ser.
 * creature: ameaça do tipo criatura. senses: { darkvision, lowLightVision, blindsight }.
 * Devolve { tests, defense, camouflage, presenceDice, stress, conditions }.
 */
export function lightEffects(level, { creature = false, senses = {} } = {}) {
	const L = LIGHT[level];
	const out = { tests: 0, defense: 0, camouflage: null, presenceDice: 0, stress: null, conditions: [] };
	if (!L) return out;
	if (creature) {
		if (!L.creatures) return out;
		out.tests = L.creatures.tests ?? 0;
		out.defense = L.creatures.defense ?? 0;
		out.camouflage = L.creatures.camouflage ?? null;
		out.presenceDice = L.creatures.presenceDice ?? 0;
		return out;
	}
	if (!L.beings) return out;
	if (L.beings.tests) out.tests = L.beings.tests;
	const sees = level === "dark" ? senses.darkvision || senses.blindsight : senses.darkvision || senses.lowLightVision || senses.blindsight;
	if (L.beings.stress && !sees) {
		out.stress = L.beings.stress;
		out.conditions = [...L.beings.conditions];
	}
	return out;
}

/** Ajusta o número de dados da Presença Perturbadora ("4d6" → "5d6"); mínimo 1 dado. */
export function adjustPresenceDice(formula, delta) {
	if (!delta) return formula;
	return String(formula).replace(/^(\d*)d(\d+)/, (m, n, f) => `${Math.max(1, (Number(n) || 1) + delta)}d${f}`);
}

/* ---------------- Portas da Morte ---------------- */

export function creatureDeathDoorDT(vd) {
	return DEATH_DOOR.creatureDT.find((r) => (Number(vd) || 0) <= r.max).dt;
}

/** DT do teste de Vigor nas Portas da Morte. mod: talismãs (Juramento –1, Bíblia +4). crits: –O por crítico recebido. */
export function deathDoorDT({ previous = 0, creature = false, vd = 0, mod = 0 } = {}) {
	const base = creature ? creatureDeathDoorDT(vd) : DEATH_DOOR.baseDT;
	return base + DEATH_DOOR.stepDT * previous + mod;
}

/* ---------------- Combate Brutal ---------------- */

export function lesionKind(type) {
	if (BRUTAL.byDamage.physical.types.includes(type)) return "physical";
	if (BRUTAL.byDamage.paranormal.types.includes(type)) return "paranormal";
	return "other";
}

/** Quantas lesões uma região acumulou pelo dano total nela (1 a cada 20% dos PV máximos). */
export function lesionsFor(damage, maxPV) {
	const step = Math.max(1, Math.ceil((Number(maxPV) || 0) * BRUTAL.threshold));
	return Math.floor((Number(damage) || 0) / step);
}

/** Condições que a região impõe com n lesões (acumulando as anteriores). */
export function regionStatuses(region, count) {
	const r = BRUTAL.regions[region];
	if (!r) return [];
	const out = new Set();
	for (const [n, list] of Object.entries(r.effects)) if (count >= Number(n)) list.forEach((s) => out.add(s));
	if (region === "head" && count >= 2) out.delete("frustrated");
	if (region === "torso" && count >= 4) out.delete("weak");
	return [...out];
}

export function needsTableRoll(region, count) {
	const r = BRUTAL.regions[region];
	return Boolean(r?.tableFrom && count >= r.tableFrom);
}

export function lesionTable(region, d10) {
	return BRUTAL.table[region]?.find((row) => d10 >= row.min && d10 <= row.max) ?? null;
}

export function canDismember(region, count) {
	const r = BRUTAL.regions[region];
	return Boolean(r?.dismemberFrom && count >= r.dismemberFrom);
}

/** Ataque mirado: ajustes do atacante (cabeça: –5 equivalente à +5 Defesa e +1 margem). */
export function aimMods(region) {
	const r = BRUTAL.regions[region];
	return r ? { attack: -(r.defense || 0), margin: r.margin || 0 } : { attack: 0, margin: 0 };
}

/**
 * Registra dano numa região e diz o que aconteceu.
 * state: { head: {dmg, lesions}, ... }. Devolve { state, region, newLesions, count, statuses, kind, table, dismember }.
 */
export function addRegionDamage(state = {}, { region, amount, maxPV, type }) {
	const next = structuredClone(state ?? {});
	const cur = next[region] ?? { dmg: 0, lesions: 0 };
	cur.dmg += Math.max(0, Number(amount) || 0);
	const total = lesionsFor(cur.dmg, maxPV);
	const newLesions = Math.max(0, total - cur.lesions);
	cur.lesions = Math.max(cur.lesions, total);
	next[region] = cur;
	return {
		state: next,
		region,
		newLesions,
		count: cur.lesions,
		statuses: newLesions ? regionStatuses(region, cur.lesions) : [],
		kind: lesionKind(type),
		paranormal: lesionKind(type) === "paranormal" ? BRUTAL.paranormal[type] ?? null : null,
		table: newLesions && needsTableRoll(region, cur.lesions),
		dismember: canDismember(region, cur.lesions),
	};
}

export function creatureLesionDT(previous = 0) {
	return BRUTAL.creatureSave.baseDT + BRUTAL.creatureSave.step * previous;
}

export function treatmentDT(roundsSince = 0) {
	return BRUTAL.treatment.baseDT + BRUTAL.treatment.perRound * Math.max(0, roundsSince);
}

/* ---------------- Estresse ---------------- */

export function mindTestDT(previous = 0, nex = 0, mod = 0) {
	const m = STRESS.mindTest;
	let dt = m.baseDT + m.step * previous + mod;
	for (const n of m.nexDiscounts) if ((Number(nex) || 0) >= n) dt -= 1;
	return dt;
}

/** Estado pelo Estresse acumulado e o Limite de Insanidade (= SAN máxima). */
export function stressState(stress, limit) {
	const s = Number(stress) || 0;
	const l = Math.max(1, Number(limit) || 1);
	return { disturbed: s >= l * STRESS.disturbedAt, atLimit: s >= l, dead: s >= l * STRESS.deathAt, ratio: s / l };
}

/**
 * Converte uma mudança de SAN em Estresse. oldSan/newSan: valores de SAN; max: SAN máxima.
 * Perder SAN aumenta Estresse; recuperar SAN reduz. Devolve { stress, san } (SAN espelha o Estresse até o limite).
 */
export function applySanChange({ stress = 0, oldSan, newSan, max, resist = 0 }) {
	const delta = (Number(oldSan) || 0) - (Number(newSan) || 0);
	let s = Number(stress) || 0;
	if (delta > 0) s += Math.max(0, delta - resist);
	else s = Math.max(0, s + delta);
	return { stress: s, san: Math.max(0, (Number(max) || 0) - s) };
}

export const afflictionByRoll = (d4) => STRESS.afflictions.find((a) => a.roll === d4) ?? STRESS.afflictions[0];
export const virtueByRoll = (d4) => STRESS.virtues.find((a) => a.roll === d4) ?? STRESS.virtues[0];

export function afflictionSaveDT(limitPE, previous = 0) {
	return 10 + (Number(limitPE) || 0) - STRESS.afflictionSave.stepDown * previous;
}

/* ---------------- Acampamento ---------------- */

export function provisionsNeeded(meal, partySize = CAMP.baseParty) {
	const m = CAMP.meals[meal];
	if (!m) return 0;
	if (meal === "fast") return 0;
	return Math.max(0, m.provisions + (partySize - CAMP.baseParty));
}

export function campPoints(meal, partySize = CAMP.baseParty, extra = 0) {
	return (CAMP.meals[meal]?.pa ?? 0) * partySize + extra;
}

/** Recuperação de um agente pela refeição. limit = limite de PE por rodada. */
export function mealRecovery(meal, limit) {
	const m = CAMP.meals[meal];
	if (!m) return { pv: 0, pe: 0, stress: 0 };
	const l = Number(limit) || 0;
	const stress = m.stress === "+limit" ? l : Math.round((Number(m.stress) || 0) * l);
	return { pv: Math.floor(m.pv * l), pe: Math.floor(m.pe * l), stress };
}

/** Chance de emboscada após n emboscadas na missão (50%, depois metade cada vez). */
export function ambushChance(previous = 0) {
	return CAMP.ambush.chance / 2 ** previous;
}

/** Ações de acampamento disponíveis para o agente. agent: { class, trilha }. */
export function campActionsFor({ cls = "", trilha = "" } = {}) {
	const c = normalizeId(cls);
	const t = normalizeId(trilha);
	return CAMP.actions.filter((a) => {
		if (!a.req) return true;
		if (a.req.class) return c.includes(a.req.class);
		if (a.req.trilha) return a.req.trilha.some((x) => t.includes(x));
		return false;
	});
}

/** Valida o gasto de PA do grupo. picks: [{ actionId, agent }]. */
export function validateCamp(picks = [], budget = 0) {
	const byId = Object.fromEntries(CAMP.actions.map((a) => [a.id, a]));
	const seen = new Set();
	let spent = 0;
	const errors = [];
	for (const p of picks) {
		const a = byId[p.actionId];
		if (!a) {
			errors.push(`ação desconhecida: ${p.actionId}`);
			continue;
		}
		const key = `${p.agent}:${p.actionId}`;
		if (seen.has(key)) errors.push(`${p.agent} repetiu ${a.name}`);
		seen.add(key);
		spent += a.pa;
	}
	if (spent > budget) errors.push(`PA insuficientes: ${spent}/${budget}`);
	return { spent, left: budget - spent, ok: !errors.length, errors };
}

/* ---------------- Tabelas e missões ---------------- */

/** Resultado de uma tabela d100 ([máximo, valor]). 00 = 100. */
export function rollOn(table, d100) {
	const n = Number(d100) === 0 ? 100 : Number(d100);
	const rows = table.rows ?? table;
	return (rows.find(([max]) => n <= max) ?? rows.at(-1))[1];
}

/** VD alvo do encontro pela dificuldade e soma de NEX do grupo. */
export function encounterTarget(difficulty, nexList = []) {
	const sum = nexList.reduce((s, n) => s + (Number(n) || 0), 0);
	const f = TABLES.threatsIII.rows.find(([, v]) => v.id === difficulty)?.[1]?.factor ?? 1;
	return Math.round(sum * f);
}

/**
 * Gera uma área aleatória. rand(): número d100 (1–100). Devolve um objeto descritivo.
 */
export function generateArea(rand, { nexList = [], terrainRolls = 2, weatherRolls = 1 } = {}) {
	const region = rollOn(TABLES.region, rand());
	const env = rollOn(TABLES.environment, rand());
	const terrain = [];
	for (let i = 0; i < terrainRolls; i++) terrain.push(rollOn(TABLES.terrain, rand()));
	const weather = [];
	for (let i = 0; i < weatherRolls; i++) weather.push(rollOn(TABLES.weather, rand()));
	const qty = rollOn(TABLES.threatsI, rand());
	const kinds = [];
	for (let i = 0; i < qty.count; i++) kinds.push(rollOn(TABLES.threatsII, rand()));
	const difficulty = rollOn(TABLES.threatsIII, rand());
	const hazards = kinds.filter((k) => k === "hazard").map(() => rollOn(TABLES.hazard, rand()));
	const rewardHere = qty.reward || kinds.includes("reward");
	const reward = rewardHere ? { category: rollOn(TABLES.reward, rand()), locked: rand() > 50 } : null;
	const membrane = rollOn(TABLES.membrane, rand());
	const entity = rollOn(TABLES.entity, rand());
	return {
		region,
		open: env.open,
		light: env.light,
		terrain,
		weather,
		threats: { count: qty.count, label: qty.label ?? null, complex: Boolean(qty.complex), kinds, difficulty: difficulty.id, targetVD: encounterTarget(difficulty.id, nexList) },
		hazards,
		reward,
		membrane,
		entity,
	};
}

/** Rola a tabela de encontros de uma missão; reroll segue até achar criaturas (máx. 5). */
export function rollMission(missionId, rand) {
	const m = MISSIONS.find((x) => x.id === missionId);
	if (!m) return null;
	const out = { mission: m.name, rolls: [], threats: [], traps: [] };
	for (let i = 0; i < 5; i++) {
		const n = rand();
		const row = m.table.find(([max]) => n <= max) ?? m.table.at(-1);
		const [, label, threats, extra = {}] = row;
		out.rolls.push({ n, label });
		for (const [id, qty] of threats) out.threats.push({ id, qty });
		if (extra.trap) out.traps.push({ name: extra.trap, ritual: extra.ritual ?? null });
		if (!extra.reroll || threats.length) break;
	}
	return out;
}

export function runeStats(circle, boosted = false) {
	return boosted ? RUNE.max : RUNE[circle] ?? RUNE[1];
}

export function patentName(name, enabled = true) {
	if (!enabled) return name;
	return PATENT_NAMES.map[name] ?? name;
}

/* ---------------- Talismãs ---------------- */

export function findTalisman(idOrName) {
	const n = normalizeId(idOrName);
	return TALISMANS.find((t) => t.id === idOrName || normalizeId(t.name) === n) ?? null;
}

/** Pode equipar mais um? equipped: quantos já estão equipados. */
export function canEquipTalisman(equipped, nex) {
	return equipped < talismanLimit(nex);
}

/* ---------------- util ---------------- */

export function normalizeId(s) {
	return String(s ?? "")
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

/** Gerador d100 determinístico (testes e prévia). */
export function seededD100(seed = 1) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return ((s >>> 0) % 100) + 1;
	};
}
