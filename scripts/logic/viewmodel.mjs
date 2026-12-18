// Monta os dados que a ficha nova mostra. Código puro: recebe objetos simples, devolve objetos simples.
import { ritualCost, abilityCost, DEGREE_BONUS, nextNexMilestone, maxCircleForNex } from "./rules.mjs";
import { findRitual } from "./ritual-data.mjs";
import { CONDITION_MAP, expandConditions, conditionCostPlus } from "./conditions.mjs";

export const ATTR_ORDER = ["dex", "str", "int", "pre", "vit"]; // AGI no topo, como no círculo da ficha oficial
export const ATTR_ABBR = { dex: "AGI", str: "FOR", int: "INT", pre: "PRE", vit: "VIG" };
export const ELEMENTS = ["blood", "death", "knowledge", "energy", "fear"];
export const DEGREES = ["untrained", "trained", "veteran", "expert"];
const ABILITY_GROUPS = ["class", "path", "origin", "general", "paranormal", "ability", "complication"];

const descr = (i) => ({ expanded: !!i.isExpanded, description: i.enrichedDescription ?? "" });
const pct = (v, m) => (m > 0 ? Math.max(0, Math.min(100, Math.round((v / m) * 100))) : 0);

function resource(key, res, label, extra = {}) {
  const value = Number(res?.value) || 0;
  const max = Number(res?.max) || 0;
  return { key, label, value, max, pct: pct(value, max), perRound: res?.perRound ?? null, low: max > 0 && value <= max / 2, empty: value <= 0, ...extra };
}

/**
 * @param {object} p
 * @param {object} p.actor        { name, img, system, items:[{id,name,img,type,system,sort}], statuses:[ids] }
 * @param {object} p.settings     { withoutSanity, progressRule (1 NEX, 2 Nível), enforceLimit }
 * @param {function} p.t          tradução (chave → texto)
 * @param {object} [p.spent]      { value } PE/PD gasto nesta rodada
 */
export function buildAgentView({ actor, settings = {}, t = (k) => k, spent = { value: 0 }, flags = {} }) {
  const loc = (prefix, v) => { if (!v) return ""; const k = `${prefix}.${v}`; const r = t(k); return r === k ? v : r; };
  const sys = actor.system ?? {};
  const withoutSanity = !!settings.withoutSanity;
  const costKey = withoutSanity ? "PD" : "PE";
  const statuses = new Set(actor.statuses ?? []);
  const active = expandConditions(statuses);
  const broken = conditionCostPlus(statuses) > 0;
  const items = actor.items ?? [];
  const byType = (type) => items.filter((i) => i.type === type).sort((a, b) => (a.sort || 0) - (b.sort || 0));

  // Recursos
  const resources = [resource("PV", sys.PV, t("op.PV"), { short: "PV", nonLethal: sys.PV?.nonLethal || 0 })];
  if (withoutSanity) resources.push(resource("PD", sys.PD, t("op.PD"), { short: "PD" }));
  else {
    resources.push(resource("SAN", sys.SAN, t("op.San"), { short: "SAN" }));
    resources.push(resource("PE", sys.PE, t("op.PE"), { short: "PE" }));
  }
  const costRes = sys[costKey] ?? {};
  const perRound = Number(costRes.perRound) || 0;
  const spentNow = Number(spent?.value) || 0;

  // Atributos (círculo)
  const attributes = ATTR_ORDER.map((key, i) => {
    const angle = -90 + i * 72;
    const rad = (angle * Math.PI) / 180;
    return {
      key,
      abbr: ATTR_ABBR[key],
      label: t(`op.att${key[0].toUpperCase()}${key.slice(1)}`),
      value: Number(sys.attributes?.[key]?.value) || 0,
      x: Math.round(50 + 38 * Math.cos(rad)),
      y: Math.round(50 + 38 * Math.sin(rad)),
    };
  });

  // Perícias
  const skills = Object.entries(sys.skills ?? {}).map(([key, s]) => {
    const degree = s.degree?.label || "untrained";
    const degreeValue = Number(s.degree?.value ?? DEGREE_BONUS[degree] ?? 0);
    const total = degreeValue + (Number(s.value) || 0) + (Number(s.mod) || 0);
    const attr = s.attr?.[0] ?? "dex";
    return {
      key,
      label: key === "freeSkill" ? s.name || t("op.skill.freeSkill") : s.label?.replace(/[+*]$/, "") || t(`op.skill.${key}`),
      attr,
      attrAbbr: ATTR_ABBR[attr] ?? attr,
      attrDice: Number(sys.attributes?.[attr]?.value) || 0,
      degree,
      degreeShort: { untrained: "—", trained: "T", veteran: "V", expert: "E" }[degree] ?? degree[0]?.toUpperCase(),
      degreeLabel: t(`OPD.degree.${degree}`),
      total,
      totalSigned: total >= 0 ? `+${total}` : `${total}`,
      trained: degree !== "untrained",
      needsTraining: !!s.conditions?.trained,
      load: !!s.conditions?.load,
      mod: s.mod ?? 0,
      isFree: key === "freeSkill",
      name: s.name ?? "",
    };
  }).sort((a, b) => (a.isFree - b.isFree) || a.label.localeCompare(b.label, "pt-BR"));
  const trainedCount = skills.filter((s) => s.trained).length;

  // Inventário
  const physical = (i) => ({
    id: i.id, name: i.name, img: i.img, type: i.type, ...descr(i),
    quantity: i.system?.quantity ?? 1,
    weight: i.system?.weight ?? 0,
    category: i.system?.category ?? 0,
    categoryRoman: ["0", "I", "II", "III", "IV"][i.system?.category ?? 0] ?? i.system?.category,
    equipped: i.system?.using?.state !== false,
    damage: i.type === "armament" ? [i.system?.formulas?.damage?.formula, i.system?.formulas?.damage?.bonus].filter((x) => x && x !== "0").join("+") : null,
    critical: i.type === "armament" ? i.system?.critical || null : null,
    defense: i.type === "protection" ? i.system?.defense ?? 0 : null,
    canAttack: i.type === "armament" && !!i.system?.formulas?.attack?.skill,
    upgrades: (i.flags?.["op-dossie"]?.upgrades ?? []).length,
  });
  const inventory = [
    { type: "armament", label: t("TYPES.Item.armament"), icon: "fa-gun", items: byType("armament").map(physical) },
    { type: "protection", label: t("TYPES.Item.protection"), icon: "fa-shield-halved", items: byType("protection").map(physical) },
    { type: "generalEquipment", label: t("TYPES.Item.generalEquipment"), icon: "fa-toolbox", items: byType("generalEquipment").map(physical) },
  ];
  const spaces = sys.spaces ?? {};
  const load = { value: spaces.value ?? 0, max: spaces.max ?? 0, pct: pct(spaces.value ?? 0, spaces.max ?? 0), over: !!spaces.over };

  // Patente (limites de itens por categoria)
  const patent = sys.patent ?? {};
  const catCount = [1, 2, 3, 4].map((c) => items.filter((i) => ["armament", "protection", "generalEquipment"].includes(i.type) && Number(i.system?.category) === c).length);
  const itemLimits = [1, 2, 3, 4].map((c, idx) => ({ cat: ["I", "II", "III", "IV"][idx], used: catCount[idx], max: patent[`itemLimit${c}`] ?? null, over: patent[`itemLimit${c}`] != null && catCount[idx] > patent[`itemLimit${c}`] }));

  // Rituais
  const rituals = [1, 2, 3, 4].map((circle) => ({
    circle,
    label: t("OPD.circle", { n: circle }),
    cost: ritualCost({ circle, broken }),
    items: byType("ritual").filter((r) => Number(r.system?.circle) === circle).map((r) => ({
      id: r.id, name: r.name, img: r.img, ...descr(r),
      element: ELEMENTS.includes(r.system?.element) ? r.system.element : "none",
      elementLabel: r.system?.element ? t(`op.elementChoices.${r.system.element}`) : "",
      execution: loc("op.executionChoices", r.system?.execution),
      range: loc("op.rangeChoices", r.system?.range),
      duration: loc("op.durationChoices", r.system?.duration),
      resistance: [loc("op.skill", r.system?.skillResis), loc("op.resistanceChoices", r.system?.resistance)].filter(Boolean).join(" "),
      sustained: r.system?.duration === "sustained",
      isSustaining: flags.sustained?.itemId === r.id,
      book: (() => { const d = findRitual(r.flags?.["op-dossie"]?.ritualKey ?? r.name); return d ? `${d.book} ${d.page ?? ""}`.trim() : ""; })(),
      cost: ritualCost({ circle, broken }),
      hasStudent: !!r.system?.studentForm,
      hasTrue: !!r.system?.trueForm,
    })),
  })).filter((g) => g.items.length);
  const otherRituals = byType("ritual").filter((r) => ![1, 2, 3, 4].includes(Number(r.system?.circle)));

  // Habilidades
  const abilities = ABILITY_GROUPS.map((g) => ({
    group: g,
    label: t(`op.abilitiesAbv.${g}`),
    items: byType("ability").filter((a) => (a.system?.abilityType || "ability") === g).map((a) => {
      const base = Number(a.system?.cost) || 0;
      return {
        id: a.id, name: a.name, img: a.img, ...descr(a),
        cost: abilityCost({ cost: base, broken }),
        hasCost: base > 0,
        activation: a.system?.activation || "",
        activationLabel: a.system?.activation ? t(`op.executionChoices.${a.system.activation}`) : "",
        passive: a.system?.activation === "passive",
        prereq: a.system?.preRequisite || "",
      };
    }),
  })).filter((g) => g.items.length);

  // Detalhes (origem, classe, trilha)
  const pick = (type) => {
    const i = byType(type)[0];
    return i ? { id: i.id, name: i.name, img: i.img } : null;
  };

  // Condições ativas (diretas primeiro, depois as incluídas)
  const conditions = [...active].map((id) => ({ id, label: CONDITION_MAP[id].pt, icon: CONDITION_MAP[id].icon, text: CONDITION_MAP[id].text, implied: !statuses.has(id), group: CONDITION_MAP[id].group }))
    .sort((a, b) => a.implied - b.implied);

  const nex = Number(sys.NEX?.value) || 0;
  return {
    name: actor.name,
    img: actor.img,
    withoutSanity,
    costKey,
    progress: {
      rule: settings.progressRule ?? 1,
      nex,
      nexPct: Math.min(100, Math.round((nex / 99) * 100)),
      next: nextNexMilestone(nex),
      nivel: sys.nivel?.value ?? 1,
      stage: sys.stage?.value ?? 1,
    },
    details: { origin: pick("origin"), class: pick("class"), path: pick("path") },
    resources,
    effort: { key: costKey, perRound, spent: spentNow, left: Math.max(0, perRound - spentNow), pctSpent: pct(spentNow, perRound) },
    attributes,
    defense: { value: sys.defense?.value ?? 10, dodge: sys.defense?.dodge ?? 10, block: (Number(sys.skills?.resilience?.degree?.value) || 0) + (Number(sys.skills?.resilience?.mod) || 0) },
    speed: sys.desloc?.value ?? 9,
    ritualDT: sys.ritual?.DT ?? 0,
    skills,
    trainedCount,
    inventory,
    load,
    patent: { name: patent.name || "", points: patent.prestigePoints ?? 0, credit: patent.creditLimit || "" },
    itemLimits,
    rituals,
    otherRituals: otherRituals.map((r) => ({ id: r.id, name: r.name, img: r.img })),
    ritualCount: byType("ritual").length,
    abilities,
    abilityCount: byType("ability").length,
    conditions,
    broken,
    sustained: flags.sustained ?? null,
    affinity: flags.affinity ?? "",
    maxCircle: maxCircleForNex(nex),
    bonusDice: { exercise: flags.bonusDice?.exercise ?? 0, read: flags.bonusDice?.read ?? 0, exerciseMax: Number(sys.attributes?.vit?.value) || 0, readMax: Number(sys.attributes?.int?.value) || 0 },
    flags: { dying: active.has("dying"), maddening: active.has("maddening"), injured: active.has("injured"), disturbed: active.has("disturbed") },
  };
}
