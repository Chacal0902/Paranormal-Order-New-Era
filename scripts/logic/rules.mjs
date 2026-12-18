// Regras de Ordem Paranormal em código puro (sem Foundry), para poder testar no Node.

export const RITUAL_CIRCLE_COST = Object.freeze({ 1: 1, 2: 3, 3: 6, 4: 10 });

/** Custo base de um ritual pelo círculo (círculos fora de 1 a 4 custam 0). */
export function ritualBaseCost(circle) {
  return RITUAL_CIRCLE_COST[Number(circle)] ?? 0;
}

/**
 * Acréscimo padrão das formas Discente e Verdadeira quando o ritual não informa o próprio valor.
 * Padrão do livro na maioria dos rituais: a forma custa o mesmo que o círculo exigido por ela
 * (Discente = círculo + 1, Verdadeiro = círculo + 2).
 */
export function defaultFormExtra(circle, form) {
  const c = Number(circle);
  if (!RITUAL_CIRCLE_COST[c]) return 0;
  const step = form === "student" ? 1 : form === "true" ? 2 : 0;
  if (!step) return 0;
  const target = Math.min(4, c + step);
  return RITUAL_CIRCLE_COST[target] - RITUAL_CIRCLE_COST[c];
}

/**
 * Custo final de um ritual.
 * @param {object} o
 * @param {number} o.circle
 * @param {"normal"|"student"|"true"} [o.form]
 * @param {number|null} [o.formExtra]  acréscimo informado no item (null = usar o padrão)
 * @param {number} [o.extra]           acréscimos livres (poderes, ampliar, etc.)
 * @param {boolean} [o.broken]         condição Alquebrado (+1)
 */
export function ritualCost({ circle, form = "normal", formExtra = null, extra = 0, broken = false }) {
  let cost = ritualBaseCost(circle);
  if (form !== "normal") cost += formExtra == null || formExtra === "" ? defaultFormExtra(circle, form) : Number(formExtra) || 0;
  cost += Number(extra) || 0;
  if (broken && cost > 0) cost += 1;
  return Math.max(0, cost);
}

/** Custo de uma habilidade/poder (Alquebrado soma +1 se o custo for maior que zero). */
export function abilityCost({ cost = 0, extra = 0, broken = false }) {
  let c = (Number(cost) || 0) + (Number(extra) || 0);
  if (broken && c > 0) c += 1;
  return Math.max(0, c);
}

/**
 * Verifica um gasto de PE/PD.
 * @returns {{ok:boolean, reason:null|"insufficient"|"limit", remaining:number, limitLeft:number}}
 */
export function checkSpend({ cost, current, perRound, spentThisRound = 0, enforceLimit = true }) {
  const remaining = (Number(current) || 0) - cost;
  const limitLeft = Math.max(0, (Number(perRound) || 0) - (Number(spentThisRound) || 0));
  if (remaining < 0) return { ok: false, reason: "insufficient", remaining, limitLeft };
  if (enforceLimit && perRound > 0 && cost > limitLeft) return { ok: false, reason: "limit", remaining, limitLeft };
  return { ok: true, reason: null, remaining, limitLeft };
}

/**
 * Quantos d20 rolar. Penalidades e desvantagens tiram dados; se sobrar 0 ou menos,
 * rola 2d20 (+1 por ponto abaixo de zero) e fica com o pior.
 */
export function dicePool(attribute, { penalty = 0, bonus = 0 } = {}) {
  const eff = (Number(attribute) || 0) + (Number(bonus) || 0) - (Number(penalty) || 0);
  if (eff >= 1) return { number: eff, keep: eff > 1 ? "kh" : null, effective: eff };
  return { number: 2 - eff, keep: "kl", effective: eff };
}

export const REST_QUALITY = Object.freeze(["poor", "normal", "comfortable", "luxury"]);
export const DEFAULT_REST_MULT = Object.freeze({ poor: 0.5, normal: 1, comfortable: 2, luxury: 3 });

/**
 * Recuperação de uma ação de interlúdio.
 * Dormir recupera PV e PE (ou PD); Relaxar recupera SAN (ou PD na regra sem sanidade).
 * A base é o limite de PE por rodada (NEX/5), multiplicado pela condição de descanso.
 */
export function restRecovery({ action, perRound, quality = "normal", mult = DEFAULT_REST_MULT, withoutSanity = false, bonus = 0 }) {
  const m = mult[quality] ?? 1;
  const base = Math.max(1, Math.floor((Number(perRound) || 1) * m)) + (Number(bonus) || 0);
  const out = {};
  if (action === "sleep") {
    out.PV = base;
    out[withoutSanity ? "PD" : "PE"] = base;
  } else if (action === "relax") {
    if (withoutSanity) out.PD = base;
    else out.SAN = base;
  }
  return out;
}

/** Aplica uma recuperação sem passar do máximo. Devolve o update e quanto subiu de verdade. */
export function applyRecovery(system, gains) {
  const update = {};
  const gained = {};
  for (const [key, amount] of Object.entries(gains)) {
    const res = system[key];
    if (!res) continue;
    const next = Math.min(Number(res.max) || 0, (Number(res.value) || 0) + amount);
    gained[key] = Math.max(0, next - (Number(res.value) || 0));
    update[`system.${key}.value`] = Math.max(Number(res.value) || 0, next);
  }
  return { update, gained };
}

/**
 * Condições automáticas por limites de PV e SAN.
 * PV ≤ metade: Machucado; PV 0: Morrendo. SAN ≤ metade: Perturbado; SAN 0: Enlouquecendo.
 */
export function thresholdStatuses({ PV, SAN, withoutSanity = false }) {
  const s = new Set();
  if (PV && PV.max > 0) {
    if (PV.value <= 0) s.add("dying");
    if (PV.value <= PV.max / 2) s.add("injured");
  }
  if (!withoutSanity && SAN && SAN.max > 0) {
    if (SAN.value <= 0) s.add("maddening");
    if (SAN.value <= SAN.max / 2) s.add("disturbed");
  }
  return s;
}

export const DEGREE_BONUS = Object.freeze({ untrained: 0, trained: 5, veteran: 10, expert: 15, master: 20, alfa: 25, gama: 30, delta: 35 });

/** Próximo marco de NEX (para o painel de progressão). */
export function nextNexMilestone(nex) {
  const marks = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99];
  return marks.find((m) => m > (Number(nex) || 0)) ?? null;
}


/** Maior círculo que um ocultista conjura pelo NEX (LR: 2º em 25%, 3º em 55%, 4º em 85%). */
export function maxCircleForNex(nex) {
  const n = Number(nex) || 0;
  if (n >= 85) return 4;
  if (n >= 55) return 3;
  if (n >= 25) return 2;
  return 1;
}

/** DT do teste de Vontade para conjurar em condição ruim (15 + custo) ou terrível (20 + custo). */
export function concentrationDT(cost, condition) {
  if (condition === "bad") return 15 + cost;
  if (condition === "terrible") return 20 + cost;
  return null;
}

/** Se uma forma avançada pode ser usada (círculo exigido e afinidade). */
export function formAllowed(form, { maxCircle = 4, affinity = null, elements = [] } = {}) {
  if (!form) return { ok: false, reason: "none" };
  if (form.requires && form.requires > maxCircle) return { ok: false, reason: "circle" };
  if (form.affinity && (!affinity || !elements.includes(affinity))) return { ok: false, reason: "affinity" };
  return { ok: true, reason: null };
}

/** Elemento opressor (LR): Sangue > Conhecimento > Energia > Morte > Sangue. Medo é neutro. */
export const ELEMENT_BEATS = Object.freeze({ blood: "knowledge", knowledge: "energy", energy: "death", death: "blood" });
export function elementMatchup(ritualElement, creatureElement) {
  if (!ritualElement || !creatureElement || ritualElement === "fear" || creatureElement === "fear") return 0;
  if (ELEMENT_BEATS[ritualElement] === creatureElement) return -2; // criatura sofre –2d20 (–OO) na resistência
  if (ritualElement === creatureElement) return 2; // criatura recebe +OO
  return 0;
}

/**
 * Interlúdio completo (LR p. 92–93).
 * pratos: favorite (+2 SAN no Relaxar), nutritious (+1 multiplicador de PV no Dormir),
 * energetic (+1 multiplicador de PE no Dormir), quick (+5 no Revisar caso).
 * relaxGroup: quantos personagens relaxaram juntos (cada um dá +1 SAN a todos).
 */
export function interludeGains({ actions = [], perRound = 1, quality = "normal", mult = DEFAULT_REST_MULT, withoutSanity = false, dish = null, relaxGroup = 1, bonus = 0 }) {
  const m = mult[quality] ?? 1;
  const step = mult.normal ?? 1; // "aumenta em uma vez": soma mais um passo do multiplicador normal
  const lim = Number(perRound) || 1;
  const amount = (factor) => Math.max(1, Math.floor(lim * factor)) + (Number(bonus) || 0);
  const gains = {};
  const add = (k, v) => (gains[k] = (gains[k] ?? 0) + v);
  const uniq = [...new Set(actions)];
  if (uniq.includes("sleep")) {
    add("PV", amount(m + (dish === "nutritious" ? step : 0)));
    add(withoutSanity ? "PD" : "PE", amount(m + (dish === "energetic" ? step : 0)));
  }
  if (uniq.includes("relax")) {
    let san = amount(m) + Math.max(0, (Number(relaxGroup) || 1) - 1) + (dish === "favorite" ? 2 : 0);
    add(withoutSanity ? "PD" : "SAN", san);
  }
  const extras = {};
  if (uniq.includes("exercise")) extras.exercise = 1;
  if (uniq.includes("read")) extras.read = 1;
  if (uniq.includes("review") && dish === "quick") extras.reviewBonus = 5;
  return { gains, extras };
}
