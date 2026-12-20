import fs from "node:fs";
import path from "node:path";
import { CONDITIONS } from "../scripts/logic/conditions.mjs";
import { ptExtra as ptExtra04, en as enV04a } from "./lang-v04.mjs";
import { ptExtra as ptExtra05, en as enV05 } from "./lang-v05.mjs";
import { ptExtra as ptExtra06, en as enV06 } from "./lang-v06.mjs";
const ptExtra = { ...ptExtra04, ...ptExtra05, ...ptExtra06 };
const enV04 = { ...enV04a, ...enV05, ...enV06 };

/** Lê as chamadas L("chave", "texto") e t("chave", "texto") de scripts/ (textos v0.4+). */
function extractL() {
  const files = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith(".mjs")) files.push(p); } };
  walk("scripts");
  const re = /\b(?:L|t)\(\s*([`"])([\w.]+)\1\s*,\s*("(?:[^"\\]|\\.)*")/g;
  const out = {};
  for (const f of files) {
    const s = fs.readFileSync(f, "utf8");
    let m;
    while ((m = re.exec(s))) if (!/^(op|OPD)\./.test(m[2]) && m[2] !== "chave") out[m[2]] ??= JSON.parse(m[3]);
  }
  return out;
}
const setFlat = (obj, key, val, overwrite = false) => {
  const ks = key.split(".");
  let o = obj;
  for (const k of ks.slice(0, -1)) {
    if (typeof o[k] !== "object" || o[k] === null) o[k] = {};
    o = o[k];
  }
  if (overwrite || o[ks.at(-1)] === undefined) o[ks.at(-1)] = val;
};
const pt = {
  sheetName: "Dossiê (Ordem Paranormal)", confidential: "Confidencial", fileTag: "Ordo Realitas · Arquivo de Agente",
  add: "Adicionar", adjustHint: "Clique: ±1 · Shift: ±5", apply: "Aplicar", attack: "Atacar", attributes: "Atributos",
  attrHint: "Clique na sigla para testar o atributo. O valor é a quantidade de d20.",
  block: "Bloqueio", blockHint: "RD extra com Fortitude", card: "Card", cast: "Conjurar",
  castCard: "Conjurou {name}", castHint: "Você tem {have} {key}. Ainda pode gastar {left} {key} nesta rodada.",
  castTitle: "Conjurar: {name}", cat: "Cat.", circle: "{n}º círculo", circleWord: "Círculo",
  conditions: "Condições", conditionsHint: "clique para ligar/desligar · Shift+clique evolui (Fraco → Debilitado)",
  credit: "Crédito", def: "Def", diceHint: "Atributo e quantidade de d20 do teste",
  disturbedCard: "{name} está Perturbado", disturbedText: "Primeira vez na cena: role na tabela de Efeitos de Insanidade.",
  dodge: "Esquiva", dodgeHint: "Defesa + Reflexos", effortHint: "Quanto ainda pode gastar nesta rodada de combate",
  effortLeft: "{key} na rodada", effortLimit: "Limite de {key}", emptyGroup: "Nada aqui. Arraste do compêndio ou clique em Adicionar.",
  equipped: "Equipado (conta na carga)", extraCost: "Custo extra (poderes, ampliações)",
  formExtraHint: "Acréscimo desta forma; ajuste conforme o texto do ritual", known: "Rituais conhecidos", load: "Carga",
  modHint: "Modificador extra", noAbilities: "Nenhum poder ou habilidade. Arraste do compêndio.", noActor: "Selecione um token ou defina seu personagem.",
  noRituals: "Nenhum ritual conhecido.", noWeapons: "Nenhuma arma no inventário.",
  notEnough: "{key} insuficiente: custa {cost}, você tem {current}.", notOwner: "Você não controla este personagem.",
  onlyTrained: "Só treinadas", otherRituals: "Rituais sem círculo", overLimit: "Passa do limite: custa {cost} {key}, restam {left} nesta rodada.",
  overLimitAsk: "<strong>{name}</strong> custa {cost} {key}, mas só restam {left} {key} no limite desta rodada. Gastar mesmo assim?",
  overLimitTitle: "Limite de gasto por rodada", overload: "sobrecarregado", quantity: "Quantidade",
  resetRound: "Zerar o gasto desta rodada", ritualDT: "DT de ritual", sendCard: "Mandar para o chat",
  skillLegend: "T Treinado (+5) · V Veterano (+10) · E Expert (+15) · * só treinado · + penalidade de carga",
  spaceAbbr: "esp.", speed: "Desloc.", spentCard: "{name}: gastou {cost} {key}", trained: "treinadas", use: "Usar",
  tab: { agent: "Agente", combat: "Combate", dossier: "Dossiê" },
  degree: { untrained: "Destreinado", trained: "Treinado (+5)", veteran: "Veterano (+10)", expert: "Expert (+15)" },
  form: { normal: "Normal", student: "Discente", true: "Verdadeiro" },
  group: { fear: "Medo", mental: "Mentais", paralysis: "Paralisia", senses: "Sentidos", fatigue: "Fadiga", defense: "Defesa e estado", damage: "Dano contínuo", life: "Vida", other: "Outras" },
  rest: { poor: "Precária", normal: "Normal", comfortable: "Confortável", luxury: "Luxuosa" },
  hurt: { title: "Dano e cura rápidos", amount: "Valor ou fórmula", target: "Onde", type: "Tipo de dano (RD)", mental: "dano mental", heal: "Curar PV", nonLethal: "Dano não letal",
    cardPV: "{name} sofreu {amount} de dano ({blocked} bloqueado pela RD)", cardHeal: "{name} recuperou {amount} PV", cardRes: "{name} perdeu {amount} {key}" },
  interlude: { title: "Interlúdio", hint: "Escolha até duas ações. Dormir e Relaxar recuperam {n} × multiplicador da condição de descanso.",
    action1: "1ª ação", action2: "2ª ação", quality: "Condição de descanso", bonus: "Bônus extra", do: "Descansar",
    card: "Interlúdio de {name} ({quality})", full: "já estava no máximo",
    sleep: "Dormir", relax: "Relaxar", eat: "Alimentar-se", exercise: "Exercitar-se", read: "Ler", review: "Revisar caso", maintain: "Manutenção",
    eatText: "faça a refeição e aplique o benefício do prato.", exerciseText: "aplique o benefício de exercício do livro.", readText: "aplique o benefício de leitura do livro.",
    reviewText: "role Investigação para revisar as pistas.", maintainText: "cuide do equipamento conforme o livro." },
  turn: { title: "Início do turno de {name}", dying: "Morrendo: {n}º turno na cena (3 = morte).", maddening: "Enlouquecendo: {n}º turno na cena (3 = insanidade).",
    dyingFinal: "{name} morreu.", maddeningFinal: "{name} enlouqueceu e virou NPC.", burning: "Em chamas: sofreu {n} de dano de fogo.",
    bleeding: "Sangrando: teste de Vigor DT 20 ou perde 1d6 PV.", rollVigor: "Rolar Vigor", confused: "Confuso (1d6 = {n}): {what}" },
  confused: { 1: "move-se numa direção aleatória (1d8).", 2: "não age, balbucia.", 3: "não age, balbucia.", 4: "ataca o ser mais próximo.", 5: "ataca o ser mais próximo.", 6: "a condição termina." },
  settings: {
    defaultSheet: "Usar a ficha Dossiê como padrão", defaultSheetHint: "Agentes novos e existentes abrem na ficha nova. Dá para trocar por ator no botão de configurar ficha.",
    spend: "Gastar PE/PD automaticamente", spendHint: "Usar habilidade ou conjurar ritual desconta o custo da ficha.",
    limit: "Limite de PE/PD por rodada", limitHint: "O que fazer quando um gasto passa do limite da rodada (NEX/5).",
    limitOff: "Ignorar", limitWarn: "Avisar e perguntar", limitBlock: "Bloquear (o mestre ainda pode)",
    conditions: "Condições do livro no token", conditionsHint: "Troca os ícones de status pelas condições de Ordem Paranormal, com efeitos na Defesa e no deslocamento.",
    penalties: "Penalidade de dados das condições", penaltiesHint: "Abalado, Fraco, Frustrado etc. tiram d20 dos testes automaticamente.",
    thresholds: "Condições automáticas por PV e SAN", thresholdsHint: "Machucado, Morrendo, Perturbado e Enlouquecendo entram e saem sozinhas.",
    reminders: "Lembretes de início de turno", remindersHint: "Contagem de Morrendo/Enlouquecendo, dano de Em Chamas, teste de Sangrando, rolagem de Confuso.",
    restMult: "Multiplicadores de descanso", restMultHint: "Precária/Normal/Confortável/Luxuosa, separados por barra. Ajuste conforme o livro da sua mesa.",
  },
};
const en = JSON.parse(JSON.stringify(pt));
Object.assign(en, {
  sheetName: "Dossier (Ordem Paranormal)", confidential: "Classified", fileTag: "Ordo Realitas · Agent File", add: "Add", adjustHint: "Click: ±1 · Shift: ±5", apply: "Apply", attack: "Attack", attributes: "Attributes",
  attrHint: "Click the abbreviation to test the attribute. The value is the number of d20s.", block: "Block", blockHint: "Extra DR from Fortitude", cast: "Cast",
  castCard: "Cast {name}", castHint: "You have {have} {key}. You can still spend {left} {key} this round.", castTitle: "Cast: {name}", circle: "Circle {n}", circleWord: "Circle",
  conditions: "Conditions", conditionsHint: "click to toggle · Shift+click escalates (Weak → Debilitated)", credit: "Credit", diceHint: "Attribute and d20 count",
  disturbedCard: "{name} is Disturbed", disturbedText: "First time this scene: roll on the Insanity Effects table.", dodge: "Dodge", dodgeHint: "Defense + Reflexes",
  effortHint: "How much you can still spend this combat round", effortLeft: "{key} this round", effortLimit: "{key} limit", emptyGroup: "Nothing here. Drag from a compendium or click Add.",
  equipped: "Equipped (counts toward load)", extraCost: "Extra cost (powers, amplifications)", formExtraHint: "Extra cost of this form; adjust to the ritual text", known: "Known rituals", load: "Load",
  modHint: "Extra modifier", noAbilities: "No powers or abilities. Drag from a compendium.", noActor: "Select a token or set your character.", noRituals: "No known rituals.", noWeapons: "No weapons in inventory.",
  notEnough: "Not enough {key}: costs {cost}, you have {current}.", notOwner: "You don't control this character.", onlyTrained: "Trained only", otherRituals: "Rituals without circle",
  overLimit: "Over the limit: costs {cost} {key}, {left} left this round.", overLimitAsk: "<strong>{name}</strong> costs {cost} {key}, but only {left} {key} remain in this round's limit. Spend anyway?",
  overLimitTitle: "Per-round spending limit", overload: "overloaded", quantity: "Quantity", resetRound: "Reset this round's spending", ritualDT: "Ritual DC", sendCard: "Send to chat",
  skillLegend: "T Trained (+5) · V Veteran (+10) · E Expert (+15) · * trained only · + load penalty", spaceAbbr: "sp.", speed: "Speed", spentCard: "{name}: spent {cost} {key}", trained: "trained", use: "Use",
  tab: { agent: "Agent", combat: "Combat", dossier: "Dossier" },
  degree: { untrained: "Untrained", trained: "Trained (+5)", veteran: "Veteran (+10)", expert: "Expert (+15)" },
  form: { normal: "Normal", student: "Student", true: "True" },
  group: { fear: "Fear", mental: "Mental", paralysis: "Paralysis", senses: "Senses", fatigue: "Fatigue", defense: "Defense & state", damage: "Ongoing damage", life: "Life", other: "Other" },
  rest: { poor: "Poor", normal: "Normal", comfortable: "Comfortable", luxury: "Luxury" },
  hurt: { title: "Quick damage & healing", amount: "Value or formula", target: "Where", type: "Damage type (DR)", mental: "mental damage", heal: "Heal HP", nonLethal: "Non-lethal damage",
    cardPV: "{name} took {amount} damage ({blocked} blocked by DR)", cardHeal: "{name} recovered {amount} HP", cardRes: "{name} lost {amount} {key}" },
  interlude: { title: "Interlude", hint: "Pick up to two actions. Sleep and Relax recover {n} × the rest condition multiplier.", action1: "1st action", action2: "2nd action", quality: "Rest condition", bonus: "Extra bonus", do: "Rest",
    card: "{name}'s interlude ({quality})", full: "already at maximum", sleep: "Sleep", relax: "Relax", eat: "Eat", exercise: "Exercise", read: "Read", review: "Review case", maintain: "Maintenance",
    eatText: "have the meal and apply its benefit.", exerciseText: "apply the book's exercise benefit.", readText: "apply the book's reading benefit.", reviewText: "roll Investigation to review the clues.", maintainText: "maintain your gear as per the book." },
  turn: { title: "Start of {name}'s turn", dying: "Dying: turn {n} this scene (3 = death).", maddening: "Going mad: turn {n} this scene (3 = insanity).", dyingFinal: "{name} died.", maddeningFinal: "{name} went insane and became an NPC.",
    burning: "Burning: took {n} fire damage.", bleeding: "Bleeding: Fortitude DC 20 or lose 1d6 HP.", rollVigor: "Roll Fortitude", confused: "Confused (1d6 = {n}): {what}" },
  confused: { 1: "moves in a random direction (1d8).", 2: "can't act, babbles.", 3: "can't act, babbles.", 4: "attacks the nearest being.", 5: "attacks the nearest being.", 6: "the condition ends." },
  settings: {
    defaultSheet: "Use the Dossier sheet by default", defaultSheetHint: "Agents open in the new sheet. You can switch per actor in the sheet configuration.",
    spend: "Spend PE/PD automatically", spendHint: "Using an ability or casting a ritual deducts its cost.", limit: "Per-round PE/PD limit", limitHint: "What to do when a cost exceeds the round limit (NEX/5).",
    limitOff: "Ignore", limitWarn: "Warn and ask", limitBlock: "Block (the GM still can)", conditions: "Book conditions on tokens", conditionsHint: "Replaces status icons with Ordem Paranormal conditions, with Defense and speed effects.",
    penalties: "Condition dice penalties", penaltiesHint: "Shaken, Weak, Frustrated etc. remove d20s from tests automatically.", thresholds: "Automatic HP/SAN conditions", thresholdsHint: "Injured, Dying, Disturbed and Going Mad are applied and removed on their own.",
    reminders: "Start-of-turn reminders", remindersHint: "Dying/Going Mad counters, Burning damage, Bleeding test, Confused roll.", restMult: "Rest multipliers", restMultHint: "Poor/Normal/Comfortable/Luxury, separated by slashes. Adjust to your table's book.",
  },
});

Object.assign(pt, {
  reqCircle: "requer {n}º círculo", reqAffinity: "afinidade", addBlank: "Em branco",
  formBlock: { circle: "Seu NEX ainda não alcança o círculo exigido.", affinity: "Exige afinidade com o elemento do ritual.", none: "" },
  circleTooHigh: "Atenção: pelo seu NEX você conjura até o {max}º círculo.",
  castCondition: "Condição de conjuração", castCond: { normal: "Normal", bad: "Ruim (DT 15 + custo)", terrible: "Terrível (DT 20 + custo)" },
  concentration: "Concentração ({cond}): teste de Vontade DT {dt}. Se falhar, o ritual não funciona e os PE são perdidos.", rollWill: "Rolar Vontade",
  sustainedStart: "Ritual sustentado: gaste 1 PE no início de cada turno para manter (só um por vez).",
  sustainKeep: "Manteve {name} (−1 {key})", sustainEnd: "{name} terminou", sustainKeepBtn: "Manter (1 PE)", sustainEndBtn: "Encerrar",
  sustaining: "Sustentando {name}", sustainedTag: "sustentado",
  elementWeak: "{name} é do elemento oprimido: −2d20 (–OO) na resistência.", elementStrong: "{name} é do mesmo elemento: +2d20 (+OO) na resistência.",
  affinity: "Afinidade", affinityHint: "Elemento de afinidade (NEX 50%). Libera formas que exigem afinidade.",
  grimoire: { open: "Grimório", title: "Grimório da Ordem", search: "Buscar ritual ou elemento…", allCircles: "Todos os círculos", allElements: "Todos os elementos", add: "Adicionar à ficha", added: "{n} ritual(is) adicionados.", maxCircle: "Pelo seu NEX você conjura até o {max}º círculo (rituais acima aparecem esmaecidos)." },
  dish: { favorite: "Prato Favorito (+2 SAN ao Relaxar)", nutritious: "Prato Nutritivo (Dormir: PV ×+1)", energetic: "Prato Energético (Dormir: PE ×+1)", quick: "Prato Rápido (+5 no Revisar caso)" },
  bonusUsed: { exercise: "{name} usou o bônus de exercício: +{n} no teste (Agi, For ou Vig)", read: "{name} usou o bônus de leitura: +{n} no teste (Int ou Pre)" },
  bonusHint: { exercise: "Clique para rolar +1d6 num teste de Agilidade, Força ou Vigor", read: "Clique para rolar +1d6 num teste de Intelecto ou Presença" },
});
Object.assign(pt.interlude, { dish: "Refeição (Alimentar-se)", group: "Quantos relaxaram juntos", dishHint: "Relaxar em grupo: +1 SAN para cada personagem que relaxou no mesmo interlúdio. Dormir e Relaxar só uma vez por interlúdio.",
  exerciseGain: "+1d6 guardado para testes de Agi/For/Vig ({n} de {max}).", readGain: "+1d6 guardado para testes de Int/Pre ({n} de {max})." });
Object.assign(pt.turn, { sustained: "Sustentando {name}: gaste 1 PE para manter." });

Object.assign(en, {
  reqCircle: "requires circle {n}", reqAffinity: "affinity", addBlank: "Blank",
  formBlock: { circle: "Your NEX doesn't reach the required circle yet.", affinity: "Requires affinity with the ritual's element.", none: "" },
  circleTooHigh: "Heads up: your NEX lets you cast up to circle {max}.",
  castCondition: "Casting condition", castCond: { normal: "Normal", bad: "Bad (DC 15 + cost)", terrible: "Terrible (DC 20 + cost)" },
  concentration: "Concentration ({cond}): Will test DC {dt}. On a failure the ritual fails and the PE are lost.", rollWill: "Roll Will",
  sustainedStart: "Sustained ritual: spend 1 PE at the start of each turn to keep it (only one at a time).",
  sustainKeep: "Kept {name} (−1 {key})", sustainEnd: "{name} ended", sustainKeepBtn: "Keep (1 PE)", sustainEndBtn: "End",
  sustaining: "Sustaining {name}", sustainedTag: "sustained",
  elementWeak: "{name} is of the oppressed element: −2d20 on the resistance test.", elementStrong: "{name} is of the same element: +2d20 on the resistance test.",
  affinity: "Affinity", affinityHint: "Affinity element (NEX 50%). Unlocks forms that require affinity.",
  grimoire: { open: "Grimoire", title: "Order Grimoire", search: "Search ritual or element…", allCircles: "All circles", allElements: "All elements", add: "Add to sheet", added: "{n} ritual(s) added.", maxCircle: "Your NEX lets you cast up to circle {max} (higher ones are dimmed)." },
  dish: { favorite: "Favorite Dish (+2 SAN on Relax)", nutritious: "Nutritious Dish (Sleep: HP ×+1)", energetic: "Energetic Dish (Sleep: PE ×+1)", quick: "Quick Dish (+5 on Review case)" },
  bonusUsed: { exercise: "{name} used the exercise bonus: +{n} on the test (Agi, Str or Vig)", read: "{name} used the reading bonus: +{n} on the test (Int or Pre)" },
  bonusHint: { exercise: "Click to roll +1d6 for an Agility, Strength or Vigor test", read: "Click to roll +1d6 for an Intellect or Presence test" },
});
Object.assign(en.interlude, { dish: "Meal (Eat)", group: "How many relaxed together", dishHint: "Group relax: +1 SAN per character who relaxed in the same interlude. Sleep and Relax only once per interlude.",
  exerciseGain: "+1d6 banked for Agi/Str/Vig tests ({n} of {max}).", readGain: "+1d6 banked for Int/Pre tests ({n} of {max})." });
Object.assign(en.turn, { sustained: "Sustaining {name}: spend 1 PE to keep it." });

// ---- v0.3: Bestiário, automação, Oficina e Argon ----
const v3pt = {
  gmOnly: "Só o mestre pode fazer isso.",
  auto: { spendTitle: "{name}: ativar maldição?", durations: "Dossiê: encerrar o efeito quando…", effects: "efeitos",
    immune: "imune (dano anulado)", vulnerable: "vulnerável (dano dobrado)", rd: "RD extra aplicada",
    exp: { turnStart: "começar o próximo turno", turnEnd: "terminar o turno", roundEnd: "acabar a rodada", combatEnd: "o combate terminar", nextTest: "fizer o próximo teste", nextAttack: "fizer o próximo ataque", nextDamage: "rolar o próximo dano", isDamaged: "sofrer dano", interlude: "chegar o interlúdio" } },
  bestiary: { title: "Bestiário", folder: "Bestiário (Dossiê)", search: "Buscar ameaça ou elemento…", allTypes: "Todos os tipos", allBooks: "Todos os livros",
    type: { creature: "Criatura", person: "Pessoa", animal: "Animal" }, boss: "Chefe / entidade",
    party: "NEX dos agentes", hint: "Marque as ameaças para ver a dificuldade do encontro (soma de VD × soma de NEX, regra do Livro de Regras). As fichas trazem números, ataques e nomes das habilidades; o texto completo fica no livro, na página indicada.",
    import: "Importar", place: "Importar e pôr na cena", pack: "Gerar compêndio completo", imported: "{n} ameaça(s) importada(s) para a pasta Bestiário.",
    packLabel: "Bestiário Ordem Paranormal (Dossiê)", packDone: "{n} ameaça(s) adicionada(s) ao compêndio {label}.",
    immuneConditions: "Imune a condições (ver imunidades)", move: { fly: "Voo", climb: "Escalada", swim: "Natação", burrow: "Escavação" },
    diff: { trivial: "fácil demais", easy: "fácil", balanced: "equilibrado", hard: "difícil", deadly: "mortal", unknown: "informe o NEX" } },
  presence: { title: "Presença Perturbadora: {name}", text: "Quem vê a criatura pela primeira vez faz um teste de Vontade (DT {dt}). Se falhar, sofre {dmg} de dano mental.", immune: "Agentes com NEX {nex}%+ são imunes.",
    roll: "Vontade DT {dt}", apply: "Aplicar dano mental aos selecionados", none: "Esta ameaça não tem Presença Perturbadora.",
    isImmune: "{name} é imune (NEX).", lost: "{name} perdeu {n} {key}.", button: "Presença DT {dt} · {dmg}", short: "Presença Perturbadora" },
  workshop: { open: "Oficina (modificações e maldições)", title: "Oficina: {name}", none: "Este item não aceita modificações nem maldições.",
    hint: "Item do tipo {kind}. Cada modificação ou maldição aumenta a categoria em I. Bônus marcados entram sozinhos no ataque, no dano e na ficha.",
    mods: "Modificações", curses: "Maldições", effect: "Oficina: {name}", done: "{name}: {list}.", cleared: "{name}: sem modificações.", applied: "Modificações e maldições aplicadas",
    kind: { melee: "arma corpo a corpo", firearm: "arma de fogo", ammo: "munição", protection: "proteção", accessory: "acessório", other: "outro" } },
  argon: { tests: "Testes", saves: "Resistências", skills: "Perícias", standard: "Ação padrão", movement: "Ação de movimento", full: "Ação completa",
    reaction: "Reação", free: "Ação livre", rituals: "Rituais", abilities: "Habilidades e poderes", round: "na rodada",
    damage: "Dano", critical: "Crítico", range: "Alcance", skill: "Perícia", element: "Elemento", duration: "Duração",
    dyingHint: "Morrendo: o contador avança no início de cada turno (3 = morte). Estabilize com Medicina ou cure PV.",
    reactionHint: "Esquiva e Bloqueio aparecem sozinhos quando você é atacado (reação do sistema)." },
};
Object.assign(pt, v3pt);
Object.assign(pt.settings, {
  automation: "Automação Dossiê (efeitos, ataques e dano)", automationHint: "Lê os Efeitos Ativos com chaves flags.op-dossie.* (dados e bônus em testes, ataque, dano, crítico, RD, imunidade, vulnerabilidade), aplica a Oficina nos ataques e as durações especiais. Faz em Ordem Paranormal o papel do MidiQOL e do DAE, que só funcionam em D&D 5e.",
  autoPresence: "Presença Perturbadora no início do combate", autoPresenceHint: "Quando o combate começa, manda no chat o teste de Vontade e o botão de dano mental de cada criatura com Presença Perturbadora.",
  threatPanel: "Painel do Dossiê na ficha de Ameaça", threatPanelHint: "Mostra VD, elementos, página do livro, botão de Presença e perícias extras no topo da ficha de Ameaça.",
  argon: "Argon - Combat HUD: adaptador Ordem Paranormal", argonHint: "Se o Argon estiver ativo, usa o HUD de Ordem Paranormal do Dossiê (PV/SAN/PE, ações do livro, rituais com custo, condições).",
});
const v3en = {
  gmOnly: "Only the GM can do that.",
  auto: { spendTitle: "{name}: activate curse?", durations: "Dossier: end this effect when…", effects: "effects",
    immune: "immune (damage negated)", vulnerable: "vulnerable (damage doubled)", rd: "extra DR applied",
    exp: { turnStart: "the next turn starts", turnEnd: "the turn ends", roundEnd: "the round ends", combatEnd: "combat ends", nextTest: "making the next test", nextAttack: "making the next attack", nextDamage: "rolling the next damage", isDamaged: "taking damage", interlude: "the interlude comes" } },
  bestiary: { title: "Bestiary", folder: "Bestiary (Dossier)", search: "Search threat or element…", allTypes: "All types", allBooks: "All books",
    type: { creature: "Creature", person: "Person", animal: "Animal" }, boss: "Boss / entity",
    party: "Agents' NEX", hint: "Tick threats to see the encounter difficulty (total CR × total NEX, core rulebook rule). Sheets carry numbers, attacks and ability names; the full text is in the book, on the page shown.",
    import: "Import", place: "Import and place on scene", pack: "Build full compendium", imported: "{n} threat(s) imported to the Bestiary folder.",
    packLabel: "Ordem Paranormal Bestiary (Dossier)", packDone: "{n} threat(s) added to the {label} compendium.",
    immuneConditions: "Immune to conditions (see immunities)", move: { fly: "Fly", climb: "Climb", swim: "Swim", burrow: "Burrow" },
    diff: { trivial: "too easy", easy: "easy", balanced: "balanced", hard: "hard", deadly: "deadly", unknown: "enter NEX" } },
  presence: { title: "Disturbing Presence: {name}", text: "Anyone seeing the creature for the first time rolls Will (DC {dt}). On a failure they take {dmg} mental damage.", immune: "Agents with NEX {nex}%+ are immune.",
    roll: "Will DC {dt}", apply: "Apply mental damage to selected", none: "This threat has no Disturbing Presence.",
    isImmune: "{name} is immune (NEX).", lost: "{name} lost {n} {key}.", button: "Presence DC {dt} · {dmg}", short: "Disturbing Presence" },
  workshop: { open: "Workshop (modifications and curses)", title: "Workshop: {name}", none: "This item takes no modifications or curses.",
    hint: "Item type: {kind}. Each modification or curse raises the category by I. Checked bonuses apply on their own to attack, damage and the sheet.",
    mods: "Modifications", curses: "Curses", effect: "Workshop: {name}", done: "{name}: {list}.", cleared: "{name}: no modifications.", applied: "Modifications and curses applied",
    kind: { melee: "melee weapon", firearm: "firearm", ammo: "ammunition", protection: "protection", accessory: "accessory", other: "other" } },
  argon: { tests: "Tests", saves: "Saves", skills: "Skills", standard: "Standard action", movement: "Move action", full: "Full action",
    reaction: "Reaction", free: "Free action", rituals: "Rituals", abilities: "Abilities & powers", round: "this round",
    damage: "Damage", critical: "Critical", range: "Range", skill: "Skill", element: "Element", duration: "Duration",
    dyingHint: "Dying: the counter rises at the start of each turn (3 = death). Stabilize with Medicine or heal HP.",
    reactionHint: "Dodge and Block show up on their own when you are attacked (system reaction)." },
};
Object.assign(en, v3en);
Object.assign(en.settings, {
  automation: "Dossier automation (effects, attacks and damage)", automationHint: "Reads Active Effects with flags.op-dossie.* keys (dice and bonuses on tests, attack, damage, critical, DR, immunity, vulnerability), applies Workshop upgrades to attacks and special durations. Does in Ordem Paranormal what MidiQOL and DAE do, since those only run on D&D 5e.",
  autoPresence: "Disturbing Presence at combat start", autoPresenceHint: "When combat starts, posts the Will test and mental damage button for each creature with Disturbing Presence.",
  threatPanel: "Dossier panel on Threat sheets", threatPanelHint: "Shows CR, elements, book page, Presence button and extra skills at the top of the Threat sheet.",
  argon: "Argon - Combat HUD: Ordem Paranormal adapter", argonHint: "If Argon is active, use the Dossier's Ordem Paranormal HUD (HP/SAN/PE, book actions, rituals with cost, conditions).",
});

pt.cond = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.pt]));
en.cond = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.en]));
const fromCode = extractL();
for (const [k, v] of Object.entries({ ...fromCode, ...ptExtra })) setFlat(pt, k, v);
for (const [k, v] of Object.entries(enV04)) setFlat(en, k, v, true);
const missingEn = Object.keys({ ...fromCode, ...ptExtra }).filter((k) => !(k in enV04));
if (missingEn.length) console.warn("Sem tradução inglesa:", missingEn.join(", "));
fs.writeFileSync("lang/pt-BR.json", JSON.stringify({ OPD: pt }, null, 2));
fs.writeFileSync("lang/en.json", JSON.stringify({ OPD: en }, null, 2));
