// Condições do livro de Ordem Paranormal com os efeitos mecânicos que o módulo aplica.
// Textos curtos escritos para o módulo (o texto completo está no compêndio "Livro de Regras" do sistema).
//
// penalties: dados a menos em testes. scope: "all" (todo teste), "skill" (testes de perícia),
//            "attrs" (testes que usam os atributos listados), "skills" (perícias listadas).
// defense: modificador fixo na Defesa. speed: "half" | "zero". costPlus: soma ao custo de PE/PD.
// implies: outras condições que esta inclui. escalate: condição que substitui esta se for aplicada de novo.

const I = (n) => `icons/svg/${n}.svg`;

export const CONDITIONS = [
  // Medo
  { id: "shaken", pt: "Abalado", en: "Shaken", group: "fear", icon: I("terror"), penalties: [{ dice: 1, scope: "all" }], escalate: "frightened", text: "–1d20 em testes. De novo: Apavorado." },
  { id: "frightened", pt: "Apavorado", en: "Frightened", group: "fear", icon: I("terror"), penalties: [{ dice: 2, scope: "skill" }], text: "–2d20 em testes de perícia e foge da fonte do medo." },
  // Mentais
  { id: "broken", pt: "Alquebrado", en: "Broken", group: "mental", icon: I("downgrade"), costPlus: 1, text: "+1 no custo de PE das habilidades e rituais." },
  { id: "stunned", pt: "Atordoado", en: "Stunned", group: "mental", icon: I("daze"), implies: ["flatfooted"], text: "Desprevenido e não pode fazer ações." },
  { id: "confused", pt: "Confuso", en: "Confused", group: "mental", icon: I("stun"), text: "Age ao acaso: role 1d6 no início do turno." },
  { id: "frustrated", pt: "Frustrado", en: "Frustrated", group: "mental", icon: I("downgrade"), penalties: [{ dice: 1, scope: "attrs", attrs: ["int", "pre"] }], escalate: "dispirited", text: "–1d20 em Intelecto e Presença. De novo: Esmorecido." },
  { id: "dispirited", pt: "Esmorecido", en: "Dispirited", group: "mental", icon: I("downgrade"), penalties: [{ dice: 2, scope: "attrs", attrs: ["int", "pre"] }], text: "–2d20 em Intelecto e Presença." },
  { id: "fascinated", pt: "Fascinado", en: "Fascinated", group: "mental", icon: I("eye"), penalties: [{ dice: 2, scope: "skills", skills: ["perception"] }], text: "–2d20 em Percepção, só observa o que o fascinou." },
  { id: "dazed", pt: "Pasmo", en: "Dazed", group: "mental", icon: I("daze"), text: "Não pode fazer ações." },
  { id: "disturbed", pt: "Perturbado", en: "Disturbed", group: "mental", icon: I("hazard"), auto: true, text: "SAN na metade ou menos. Na 1ª vez na cena: efeito de insanidade." },
  { id: "maddening", pt: "Enlouquecendo", en: "Going Mad", group: "mental", icon: I("terror"), auto: true, counter: true, text: "SAN 0. Três turnos assim na cena: fica insano." },
  // Paralisia
  { id: "grappled", pt: "Agarrado", en: "Grappled", group: "paralysis", icon: I("net"), implies: ["flatfooted", "immobile"], text: "Desprevenido, imóvel, –1d20 em ataques, só armas leves." },
  { id: "entangled", pt: "Enredado", en: "Entangled", group: "paralysis", icon: I("net"), implies: ["slowed", "vulnerable"], text: "Lento, vulnerável e –1d20 em ataques." },
  { id: "immobile", pt: "Imóvel", en: "Immobile", group: "paralysis", icon: I("anchor"), speed: "zero", text: "Deslocamento 0." },
  { id: "slowed", pt: "Lento", en: "Slowed", group: "paralysis", icon: I("downgrade"), speed: "half", text: "Deslocamento pela metade, não corre nem faz investida." },
  { id: "paralyzed", pt: "Paralisado", en: "Paralyzed", group: "paralysis", icon: I("paralysis"), implies: ["immobile", "helpless"], text: "Imóvel e indefeso; só ações mentais." },
  { id: "petrified", pt: "Petrificado", en: "Petrified", group: "paralysis", icon: I("statue"), implies: ["unconscious"], text: "Inconsciente e RD 10." },
  // Sentidos
  { id: "blind", pt: "Cego", en: "Blind", group: "senses", icon: I("blind"), implies: ["flatfooted", "slowed"], penalties: [{ dice: 2, scope: "attrs", attrs: ["dex", "str"] }], text: "Desprevenido, lento, –2d20 em Agilidade e Força." },
  { id: "dazzled", pt: "Ofuscado", en: "Dazzled", group: "senses", icon: I("sun"), penalties: [{ dice: 1, scope: "skills", skills: ["perception"] }], text: "–1d20 em ataques e Percepção." },
  { id: "deaf", pt: "Surdo", en: "Deaf", group: "senses", icon: I("deaf"), penalties: [{ dice: 2, scope: "skills", skills: ["initiative"] }], text: "–2d20 em Iniciativa; condição ruim para rituais." },
  // Fadiga
  { id: "weak", pt: "Fraco", en: "Weak", group: "fatigue", icon: I("degen"), penalties: [{ dice: 1, scope: "attrs", attrs: ["dex", "str", "vit"] }], escalate: "debilitated", text: "–1d20 em Agilidade, Força e Vigor. De novo: Debilitado." },
  { id: "debilitated", pt: "Debilitado", en: "Debilitated", group: "fatigue", icon: I("degen"), penalties: [{ dice: 2, scope: "attrs", attrs: ["dex", "str", "vit"] }], escalate: "unconscious", text: "–2d20 em Agilidade, Força e Vigor. De novo: Inconsciente." },
  { id: "fatigued", pt: "Fatigado", en: "Fatigued", group: "fatigue", icon: I("sleep"), implies: ["weak", "vulnerable"], escalate: "exhausted", text: "Fraco e vulnerável. De novo: Exausto." },
  { id: "exhausted", pt: "Exausto", en: "Exhausted", group: "fatigue", icon: I("sleep"), implies: ["debilitated", "slowed", "vulnerable"], escalate: "unconscious", text: "Debilitado, lento e vulnerável. De novo: Inconsciente." },
  // Defesa e estado
  { id: "flatfooted", pt: "Desprevenido", en: "Flat-footed", group: "defense", icon: I("cancel"), defense: -5, penalties: [{ dice: 1, scope: "skills", skills: ["reflexes"] }], text: "–5 na Defesa e –1d20 em Reflexos." },
  { id: "vulnerable", pt: "Vulnerável", en: "Vulnerable", group: "defense", icon: I("hazard"), defense: -2, text: "–2 na Defesa." },
  { id: "helpless", pt: "Indefeso", en: "Helpless", group: "defense", icon: I("cancel"), defense: -10, implies: ["flatfooted"], text: "–10 na Defesa (no lugar de –5), falha em Reflexos, sofre golpe de misericórdia." },
  { id: "prone", pt: "Caído", en: "Prone", group: "defense", icon: I("falling"), text: "–2d20 em ataques corpo a corpo, deslocamento 1,5 m; –5 Defesa corpo a corpo, +5 à distância." },
  { id: "unconscious", pt: "Inconsciente", en: "Unconscious", group: "defense", icon: I("unconscious"), implies: ["helpless"], text: "Indefeso e não faz ações nem reações." },
  { id: "nauseated", pt: "Enjoado", en: "Nauseated", group: "other", icon: I("poison"), text: "Só uma ação padrão ou de movimento por rodada." },
  // Dano contínuo
  { id: "burning", pt: "Em Chamas", en: "Burning", group: "damage", icon: I("fire"), turnStart: { roll: "1d6", type: "fireDamage" }, text: "Início do turno: 1d6 de fogo. Ação padrão para apagar." },
  { id: "bleeding", pt: "Sangrando", en: "Bleeding", group: "damage", icon: I("blood"), turnStart: { test: "resilience", dc: 20, roll: "1d6" }, text: "Início do turno: Vigor DT 20 ou perde 1d6 PV." },
  { id: "poisoned", pt: "Envenenado", en: "Poisoned", group: "damage", icon: I("poison"), text: "Efeito conforme o veneno." },
  { id: "sick", pt: "Doente", en: "Sick", group: "damage", icon: I("biohazard"), text: "Sob efeito de uma doença." },
  { id: "suffocating", pt: "Asfixiado", en: "Suffocating", group: "damage", icon: I("silenced"), text: "Prende a respiração por rodadas = Vigor; depois Fortitude DT 5+5." },
  // Vida
  { id: "injured", pt: "Machucado", en: "Injured", group: "life", icon: I("blood"), auto: true, text: "PV na metade ou menos." },
  { id: "dying", pt: "Morrendo", en: "Dying", group: "life", icon: I("skull"), auto: true, counter: true, text: "PV 0. Três turnos assim na cena: morre. Medicina DT 20 (+5 por vez) estabiliza." },
  { id: "dead", pt: "Morto", en: "Dead", group: "life", icon: I("skull"), text: "Fora de jogo." },
  { id: "invisible", pt: "Invisível", en: "Invisible", group: "other", icon: I("invisible"), text: "Não pode ser visto." },
];

export const CONDITION_MAP = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));

/** Expande condições incluídas (Fatigado → Fraco + Vulnerável, etc.) sem repetir. */
export function expandConditions(ids) {
  const out = new Set();
  const visit = (id) => {
    if (out.has(id)) return;
    const c = CONDITION_MAP[id];
    if (!c) return;
    out.add(id);
    for (const sub of c.implies ?? []) visit(sub);
  };
  for (const id of ids) visit(id);
  // Indefeso substitui o –5 de Desprevenido (não soma).
  return out;
}

/** Total de dados a menos para um teste. */
export function conditionPenalty(ids, { type = "skill", attribute = null, skill = null } = {}) {
  const all = expandConditions(ids);
  let dice = 0;
  const sources = [];
  for (const id of all) {
    const c = CONDITION_MAP[id];
    for (const p of c.penalties ?? []) {
      let hit = false;
      if (p.scope === "all") hit = true;
      else if (p.scope === "skill") hit = type === "skill";
      else if (p.scope === "attrs") hit = !!attribute && p.attrs.includes(attribute);
      else if (p.scope === "skills") hit = !!skill && p.skills.includes(skill);
      if (hit) {
        dice += p.dice;
        sources.push(c.pt);
      }
    }
  }
  return { dice, sources };
}

/** Modificador de Defesa somado (Indefeso troca o –5 de Desprevenido por –10). */
export function conditionDefense(ids) {
  const all = expandConditions(ids);
  let total = 0;
  for (const id of all) total += CONDITION_MAP[id].defense ?? 0;
  if (all.has("helpless") && all.has("flatfooted")) total -= CONDITION_MAP.flatfooted.defense; // remove o –5
  return total;
}

export function conditionSpeed(ids) {
  const all = expandConditions(ids);
  if ([...all].some((id) => CONDITION_MAP[id].speed === "zero")) return "zero";
  if ([...all].some((id) => CONDITION_MAP[id].speed === "half")) return "half";
  return null;
}

export function conditionCostPlus(ids) {
  const all = expandConditions(ids);
  let n = 0;
  for (const id of all) n += CONDITION_MAP[id].costPlus ?? 0;
  return n;
}

/** Ao aplicar uma condição que já existe, devolve a que a substitui (ou null). */
export function escalation(id, current) {
  const c = CONDITION_MAP[id];
  if (!c?.escalate) return null;
  return current.has(id) ? c.escalate : null;
}

/** Deslocamento ajustado (arredonda para baixo em incrementos de 1,5 m). */
export function adjustSpeed(meters, mode) {
  if (mode === "zero") return 0;
  if (mode === "half") return Math.floor(meters / 2 / 1.5) * 1.5;
  return meters;
}
