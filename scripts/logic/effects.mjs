/**
 * Motor de efeitos do Dossiê (no lugar do DAE/MidiQOL, que só rodam em D&D 5e).
 *
 * Efeitos Ativos comuns do Foundry gravam números em flags.op-dossie.*; este
 * arquivo lê essas flags e calcula o que muda em testes, ataques, dano e custos.
 * Funções puras: recebem o "saco" de flags já somado pelo Foundry.
 */

export const DAMAGE_TYPES = [
	"cuttingDamage",
	"impactDamage",
	"piercingDamage",
	"ballisticDamage",
	"bloodDamage",
	"deathDamage",
	"knowledgeDamage",
	"energyDamage",
	"fearDamage",
	"fireDamage",
	"eletricDamage",
	"coldDamage",
	"chemicalDamage",
	"mentalDamage",
];
/**
 * As fichas de Agente do sistema usam chaves diferentes das de Ameaça em 5 perícias.
 * Os efeitos usam a chave "canônica" (a da ameaça); canonSkill converte a do agente.
 */
export const AGENT_SKILL_KEYS = { animalHandling: "animal", athletics: "athleticism", currentEvents: "relevance", insight: "intuition", piloting: "driving" };
const _AGENT_TO_CANON = Object.fromEntries(Object.entries(AGENT_SKILL_KEYS).map(([a, b]) => [b, a]));
export const canonSkill = (k) => _AGENT_TO_CANON[k] ?? k;
export const agentSkill = (k) => AGENT_SKILL_KEYS[k] ?? k;
export const PHYSICAL = ["cuttingDamage", "impactDamage", "piercingDamage", "ballisticDamage"];
export const SKILLS = [
	"acrobatics",
	"animalHandling",
	"arts",
	"athletics",
	"currentEvents",
	"sciences",
	"crime",
	"diplomacy",
	"deception",
	"resilience",
	"stealth",
	"initiative",
	"intimidation",
	"insight",
	"investigation",
	"fighting",
	"medicine",
	"occultism",
	"perception",
	"piloting",
	"aim",
	"profession",
	"reflexes",
	"religion",
	"survival",
	"tactics",
	"technology",
	"will",
	"freeSkill",
];
export const ATTRS = ["dex", "str", "int", "pre", "vit"];

/** Durações especiais (como as do DAE), guardadas em flags.op-dossie.expires do efeito. */
export const SPECIAL_DURATIONS = [
	"turnStart",
	"turnEnd",
	"roundEnd",
	"combatEnd",
	"nextTest",
	"nextAttack",
	"nextDamage",
	"isDamaged",
	"interlude",
];

/**
 * Lista de chaves de efeito, com rótulo e tipo. Usada no editor de efeitos do
 * Dossiê, no autocompletar do DAE (se algum dia carregar) e no GUIA.
 */
export function effectKeys() {
	const k = [];
	const p = "flags.op-dossie";
	k.push({ key: `${p}.dice.all`, label: "Dados extras (+O) em todos os testes", type: "number" });
	for (const s of SKILLS) k.push({ key: `${p}.dice.${s}`, label: `Dados extras em ${s}`, type: "number" });
	for (const a of ATTRS) k.push({ key: `${p}.dice.attr.${a}`, label: `Dados extras em testes de ${a}`, type: "number" });
	k.push({ key: `${p}.bonus.all`, label: "Bônus em todos os testes de perícia", type: "number" });
	for (const s of SKILLS) k.push({ key: `${p}.bonus.${s}`, label: `Bônus em ${s}`, type: "number" });
	k.push({ key: `${p}.attack.bonus`, label: "Bônus em testes de ataque", type: "number" });
	k.push({ key: `${p}.attack.dice`, label: "Dados extras em testes de ataque", type: "number" });
	k.push({ key: `${p}.attack.melee`, label: "Bônus em ataques corpo a corpo", type: "number" });
	k.push({ key: `${p}.attack.ranged`, label: "Bônus em ataques à distância", type: "number" });
	k.push({ key: `${p}.damage.bonus`, label: "Bônus em rolagens de dano", type: "number" });
	k.push({ key: `${p}.damage.dice`, label: "Dados de dano extras (mesmo tipo)", type: "number" });
	k.push({ key: `${p}.damage.formula`, label: "Dano extra (fórmula, ex.: 1d6)", type: "string" });
	k.push({ key: `${p}.crit.margin`, label: "Margem de ameaça (+)", type: "number" });
	k.push({ key: `${p}.crit.mult`, label: "Multiplicador de crítico (+)", type: "number" });
	k.push({ key: `${p}.rd.all`, label: "Resistência a dano (todos)", type: "number" });
	k.push({ key: `${p}.rd.physical`, label: "Resistência a dano físico", type: "number" });
	for (const d of DAMAGE_TYPES) k.push({ key: `${p}.rd.${d}`, label: `Resistência a ${d}`, type: "number" });
	for (const d of DAMAGE_TYPES) k.push({ key: `${p}.immune.${d}`, label: `Imunidade a ${d}`, type: "number" });
	for (const d of DAMAGE_TYPES) k.push({ key: `${p}.vulnerable.${d}`, label: `Vulnerabilidade a ${d}`, type: "number" });
	k.push({ key: `${p}.cost.ritual`, label: "Custo de rituais (±PE)", type: "number" });
	k.push({ key: `${p}.cost.ability`, label: "Custo de habilidades (±PE)", type: "number" });
	k.push({ key: `${p}.dt.ritual`, label: "DT dos seus rituais (±)", type: "number" });
	k.push({ key: `${p}.dt.all`, label: "DT das suas habilidades (±)", type: "number" });
	k.push({ key: `${p}.defense`, label: "Defesa (±)", type: "number" });
	k.push({ key: `${p}.speed`, label: "Deslocamento em metros (±)", type: "number" });
	k.push({ key: `${p}.pv`, label: "PV máximo (±)", type: "number" });
	k.push({ key: `${p}.san`, label: "SAN máxima (±)", type: "number" });
	k.push({ key: `${p}.pe`, label: "PE máximo (±)", type: "number" });
	k.push({ key: `${p}.peLimit`, label: "Limite de PE por rodada (±)", type: "number" });
	return k;
}

const num = (v) => Number(v) || 0;

/** Dados extras e bônus para um teste. */
export function testMods(bag = {}, { skill, attribute } = {}) {
	const dice = num(bag.dice?.all) + (skill ? num(bag.dice?.[skill]) : 0) + (attribute ? num(bag.dice?.attr?.[attribute]) : 0);
	const bonus = skill ? num(bag.bonus?.all) + num(bag.bonus?.[skill]) : 0;
	return { dice, bonus };
}

/** Modificadores de um ataque. */
export function attackMods(bag = {}, { melee = true, skill } = {}) {
	const t = testMods(bag, { skill });
	return {
		dice: num(bag.attack?.dice) + t.dice,
		bonus: num(bag.attack?.bonus) + num(melee ? bag.attack?.melee : bag.attack?.ranged) + t.bonus,
		margin: num(bag.crit?.margin),
		mult: num(bag.crit?.mult),
	};
}

/** Soma de margem de ameaça a um texto de crítico do sistema ("19/x3"). */
export function adjustCritical(critical = "20", { margin = 0, mult = 0 } = {}) {
	let m = 20;
	let x = 2;
	for (const part of String(critical || "20").split("/")) {
		const p = part.trim();
		if (!p) continue;
		if (p.includes("x")) x = Number(p.replace("x", "")) || 2;
		else m = Number(p) || 20;
	}
	m = Math.max(2, m - (Number(margin) || 0));
	x = x + (Number(mult) || 0);
	return `${m}/x${x}`;
}

/** Fórmula de dano com dados extras do mesmo tipo e bônus fixo. */
export function adjustDamageFormula(formula = "", { dice = 0, bonus = 0, extra = "" } = {}) {
	let f = String(formula || "").trim();
	if (dice) {
		f = f.replace(/^(\d*)d(\d+)/, (m, n, d) => `${(Number(n) || 1) + dice}d${d}`);
	}
	if (bonus) f = `${f}${bonus > 0 ? "+" : ""}${bonus}`;
	if (extra) f = `${f}+${extra}`;
	return f;
}

/**
 * Dano recebido depois de imunidade, vulnerabilidade e RD extra.
 * threatRes: system.resistances de uma ameaça (vulnerable/immune), se houver.
 */
export function incomingDamage(amount, type, { bag = {}, threatRes = null, immuneAll = false } = {}) {
	let a = Math.max(0, Number(amount) || 0);
	const notes = [];
	const imm = immuneAll || num(bag.immune?.[type]) > 0 || threatRes?.[type]?.immune === true;
	if (type && imm) return { amount: 0, extraRD: 0, notes: ["immune"] };
	const vul = type && (num(bag.vulnerable?.[type]) > 0 || threatRes?.[type]?.vulnerable === true);
	if (vul) {
		a *= 2;
		notes.push("vulnerable");
	}
	let extraRD = num(bag.rd?.all);
	if (type) {
		extraRD += num(bag.rd?.[type]);
		if (PHYSICAL.includes(type)) extraRD += num(bag.rd?.physical);
	}
	if (extraRD) notes.push("rd");
	return { amount: a, extraRD, notes };
}

/** Lê o saco de flags do ator (depois que o Foundry aplicou os efeitos). */
export function bagOf(actor) {
	return actor?.flags?.["op-dossie"] ?? {};
}

/** Efeitos que devem acabar num gatilho de duração especial. */
export function expiringEffects(effects = [], trigger) {
	return effects.filter((e) => {
		const ex = e.flags?.["op-dossie"]?.expires;
		const list = Array.isArray(ex) ? ex : ex ? [ex] : [];
		return list.includes(trigger);
	});
}
