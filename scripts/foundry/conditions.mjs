// Condições como status do token, penalidades nos testes, Defesa/Deslocamento e condições automáticas.
import { MODULE_ID, T, setting, withoutSanity, esc } from "./constants.mjs";
import { CONDITIONS, CONDITION_MAP, conditionPenalty, conditionDefense, conditionSpeed, adjustSpeed, escalation, expandConditions } from "../logic/conditions.mjs";
import { dicePool, thresholdStatuses } from "../logic/rules.mjs";
import { testAdjust } from "./automation.mjs";

const isActiveGM = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);

export function registerStatusEffects() {
  CONFIG.statusEffects = CONDITIONS.map((c) => ({
    id: c.id,
    name: `OPD.cond.${c.id}`,
    img: c.icon,
    description: c.text,
    flags: { [MODULE_ID]: { group: c.group } },
  }));
  CONFIG.specialStatusEffects.DEFEATED = "dead";
  CONFIG.specialStatusEffects.BLIND = "blind";
  CONFIG.specialStatusEffects.INVISIBLE = "invisible";
}

/** Defesa e deslocamento ajustados pelas condições, sem gravar nada no ator. */
export function patchDerivedData() {
  const Cls = CONFIG.Actor.documentClass;
  const original = Cls.prototype.prepareDerivedData;
  Cls.prototype.prepareDerivedData = function (...args) {
    original.apply(this, args);
    try {
      const sys = this.system;
      const bag = this.flags?.[MODULE_ID] ?? {};
      // Chaves de efeito do Dossiê (Defesa e deslocamento). Só agentes: na ficha de ameaça
      // esses números são campos editáveis e o bônus acabaria gravado.
      const isAgent = this.type === "agent";
      const effDef = isAgent ? Number(bag.defense) || 0 : 0;
      const effSpeed = isAgent ? Number(bag.speed) || 0 : 0;
      if (effDef && sys.defense) {
        sys.defense.value += effDef;
        if (sys.defense.dodge !== undefined) sys.defense.dodge += effDef;
      }
      if (effSpeed) {
        if (sys.desloc) sys.desloc.value += effSpeed;
      }
      if (this.type !== "agent" || !this.statuses?.size || !setting("conditions")) return;
      const def = conditionDefense(this.statuses);
      if (def && sys.defense) {
        sys.defense.value += def;
        sys.defense.dodge += def;
        sys.defense.conditionMod = def;
      }
      const speed = conditionSpeed(this.statuses);
      if (speed && sys.desloc) sys.desloc.value = adjustSpeed(sys.desloc.value, speed);
    } catch (e) {
      console.error(`${MODULE_ID} | condições no prepareDerivedData`, e);
    }
  };
}

/**
 * Ajuste dos testes de perícia e atributo:
 * - penalidade das condições (regra do livro: tira d20);
 * - dados extras e bônus de Efeitos Ativos (flags.op-dossie.dice/bonus);
 * - quantidade de dados do livro para ameaças importadas do Bestiário.
 */
export function registerRollPenalties({ conditions = true } = {}) {
  Hooks.on("op.postRollConfiguration", (rolls, config) => {
    const actor = config?.subject;
    if (!actor) return;
    const names = config.hookNames ?? [];
    const type = names.includes("skill") ? "skill" : names.includes("AttributeCheck") ? "attribute" : null;
    if (!type) return;
    for (const roll of rolls) {
      const die = roll.d20;
      if (!die) continue;
      const attribute = roll.data?.attributeId ?? config.attributeId;
      const skill = type === "skill" ? config.skill : null;
      let dice = 0, sources = [];
      if (conditions && setting("conditionPenalties") && actor.statuses?.size) {
        ({ dice, sources } = conditionPenalty(actor.statuses, { type, attribute, skill }));
      }
      const adj = setting("automation") ? testAdjust(actor, { skill, attribute }) : { dice: 0, bonus: 0, override: null };
      if (!dice && !adj.dice && adj.override == null && !adj.bonus) continue;
      const adv = roll.options.advantageMode ?? 0;
      const base = adj.override != null ? (adj.override < 0 ? 0 : adj.override) : Number(roll.attribute?.value ?? actor.system?.attributes?.[attribute]?.value ?? 1);
      const pool = dicePool(base, { penalty: dice, bonus: adv + adj.dice });
      die.number = pool.number;
      die.modifiers = die.modifiers.filter((m) => !["kh", "kl"].includes(m));
      if (pool.keep) die.modifiers.push(pool.keep);
      if (adj.bonus) {
        const { OperatorTerm, NumericTerm } = foundry.dice.terms;
        roll.terms.push(new OperatorTerm({ operator: adj.bonus > 0 ? "+" : "-" }), new NumericTerm({ number: Math.abs(adj.bonus) }));
      }
      roll.resetFormula();
      if (dice) roll.options.opdPenalty = { dice, sources: [...new Set(sources)] };
      if (adj.dice || adj.bonus) roll.options.opdBonus = { dice: adj.dice, bonus: adj.bonus };
    }
  });

  // Mostra no chat de onde veio a penalidade.
  Hooks.on("preCreateChatMessage", (msg, data) => {
    const p = msg.rolls?.find((r) => r.options?.opdPenalty)?.options?.opdPenalty;
    const b = msg.rolls?.find((r) => r.options?.opdBonus)?.options?.opdBonus;
    if (!p && !b) return;
    let note = p ? `<span class="opd-penalty-note">−${p.dice}d20: ${p.sources.map(esc).join(", ")}</span>` : "";
    if (b) note += ` <span class="opd-bonus-note">${T("OPD.auto.effects")}: ${b.dice ? `${b.dice > 0 ? "+" : ""}${b.dice}d20 ` : ""}${b.bonus ? `${b.bonus > 0 ? "+" : ""}${b.bonus}` : ""}</span>`;
    msg.updateSource({ flavor: `${msg.flavor ?? ""} ${note}` });
  });
}

/** Aplica ou tira uma condição; se já existir e tiver evolução (Fraco → Debilitado), evolui. */
export async function toggleCondition(actor, id, { escalate = false } = {}) {
  if (escalate) {
    const next = escalation(id, actor.statuses);
    if (next) {
      await actor.toggleStatusEffect(id, { active: false });
      return actor.toggleStatusEffect(next, { active: true });
    }
  }
  return actor.toggleStatusEffect(id);
}

/** Lista das condições agrupadas para o painel da ficha. */
export function conditionBoard(actor) {
  const direct = actor.statuses ?? new Set();
  const all = expandConditions(direct);
  const groups = {};
  for (const c of CONDITIONS) {
    groups[c.group] ??= { key: c.group, label: T(`OPD.group.${c.group}`), items: [] };
    groups[c.group].items.push({ id: c.id, label: T(`OPD.cond.${c.id}`), icon: c.icon, text: c.text, active: direct.has(c.id), implied: !direct.has(c.id) && all.has(c.id) });
  }
  return Object.values(groups);
}

/** Machucado / Morrendo / Perturbado / Enlouquecendo conforme PV e SAN. */
export function registerThresholds() {
  Hooks.on("updateActor", async (actor, changes) => {
    if (!setting("autoThresholds") || !isActiveGM()) return;
    const touched = ["PV", "SAN", "attributes"].some((k) => foundry.utils.hasProperty(changes, `system.${k}`));
    if (!touched) return;
    await syncThresholds(actor);
  });
}

export async function syncThresholds(actor) {
  let want;
  if (actor.type === "agent") want = thresholdStatuses({ PV: actor.system.PV, SAN: actor.system.SAN, withoutSanity: withoutSanity() });
  else if (actor.type === "threat") want = thresholdStatuses({ PV: actor.system.attributes?.hp, withoutSanity: true });
  else return;
  // Terror Medieval: Portas da Morte substitui Morrendo e o Estresse substitui Enlouquecendo.
  const medOn = (k) => { try { return setting("medieval") && setting(k); } catch { return false; } };
  if (actor.type === "agent" && medOn("medDeathDoor")) want.delete("dying");
  if (actor.type === "threat" && medOn("medDeathDoorThreats")) want.delete("dying");
  if (actor.type === "agent" && medOn("medStress")) want.delete("maddening");
  const auto = CONDITIONS.filter((c) => c.auto).map((c) => c.id);
  const sanityOn = actor.type === "agent" && !withoutSanity();
  for (const id of auto) {
    if (!sanityOn && (id === "disturbed" || id === "maddening")) continue;
    const has = actor.statuses.has(id);
    const should = want.has(id);
    if (has !== should) await actor.toggleStatusEffect(id, { active: should });
    if (!has && should && id === "disturbed") {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="opd-chat mad"><header><i class="fas fa-brain"></i> ${T("OPD.disturbedCard", { name: esc(actor.name) })}</header><p>${T("OPD.disturbedText")}</p></div>`,
      });
    }
  }
}

/** Início de turno: contadores de Morrendo/Enlouquecendo e lembretes de Em Chamas/Sangrando. */
export function registerTurnHooks() {
  Hooks.on("combatTurnChange", async (combat, prior, current) => {
    if (!setting("turnReminders") || !isActiveGM()) return;
    const actor = combat.combatants.get(current?.combatantId)?.actor;
    if (!actor || (!actor.statuses?.size && !actor.getFlag(MODULE_ID, "sustained"))) return;
    const counters = foundry.utils.deepClone(actor.getFlag(MODULE_ID, "counters") ?? {});
    const scene = combat.id;
    if (counters.scene !== scene) { counters.scene = scene; counters.dying = 0; counters.maddening = 0; }
    const lines = [];
    for (const id of ["dying", "maddening"]) {
      if (!actor.statuses.has(id)) continue;
      counters[id] = (counters[id] ?? 0) + 1;
      lines.push(T(`OPD.turn.${id}`, { n: counters[id] }));
      if (counters[id] >= 3) {
        lines.push(`<strong class="opd-fatal">${T(`OPD.turn.${id}Final`, { name: esc(actor.name) })}</strong>`);
        if (id === "dying") await actor.toggleStatusEffect("dead", { active: true, overlay: true });
      }
    }
    await actor.setFlag(MODULE_ID, "counters", counters);
    if (actor.statuses.has("burning")) {
      const r = await new Roll("1d6").evaluate();
      const res = await actor.applyDamage(r.total, { damageType: "fireDamage" });
      lines.push(T("OPD.turn.burning", { n: res?.finalDamage ?? r.total }));
    }
    if (actor.statuses.has("bleeding")) lines.push(`${T("OPD.turn.bleeding")} <a class="opd-chat-btn" data-opd-roll="resilience" data-actor="${actor.uuid}">${T("OPD.turn.rollVigor")}</a>`);
    const sus = actor.getFlag(MODULE_ID, "sustained");
    if (sus) lines.push(`${T("OPD.turn.sustained", { name: esc(sus.name) })} <a class="opd-chat-btn" data-opd-sustain="keep" data-actor="${actor.uuid}">${T("OPD.sustainKeepBtn")}</a> <a class="opd-chat-btn" data-opd-sustain="end" data-actor="${actor.uuid}">${T("OPD.sustainEndBtn")}</a>`);
    if (actor.statuses.has("confused")) {
      const r = await new Roll("1d6").evaluate();
      lines.push(T("OPD.turn.confused", { n: r.total, what: T(`OPD.confused.${r.total}`) }));
    }
    if (!lines.length) return;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="opd-chat turn"><header><i class="fas fa-hourglass-start"></i> ${T("OPD.turn.title", { name: esc(actor.name) })}</header>${lines.map((l) => `<p>${l}</p>`).join("")}</div>`,
    });
  });

  // Botões dos cards (rolar Vigor do Sangrando).
  Hooks.on("renderChatMessageHTML", (msg, html) => {
    for (const a of html.querySelectorAll("[data-opd-roll]")) {
      a.addEventListener("click", async (ev) => {
        ev.preventDefault();
        const actor = a.dataset.actor ? await fromUuid(a.dataset.actor) : (canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character);
        if (!actor) return ui.notifications.warn(T("OPD.noActor"));
        if (!actor.isOwner) return ui.notifications.warn(T("OPD.notOwner"));
        const dt = Number(a.dataset.dt) || undefined;
        actor.rollSkill({ skill: a.dataset.opdRoll, event: ev, ...(dt ? { target: dt } : {}) });
      });
    }
    for (const a of html.querySelectorAll("[data-opd-sustain]")) {
      a.addEventListener("click", async (ev) => {
        ev.preventDefault();
        const actor = await fromUuid(a.dataset.actor);
        if (!actor?.isOwner) return ui.notifications.warn(T("OPD.notOwner"));
        const { sustainRitual } = await import("./resources.mjs");
        sustainRitual(actor, a.dataset.opdSustain === "keep");
      });
    }
  });

  // Novo combate zera os contadores e o gasto por rodada.
  Hooks.on("deleteCombat", async (combat) => {
    if (!isActiveGM()) return;
    for (const c of combat.combatants) {
      const a = c.actor;
      if (a?.getFlag(MODULE_ID, "counters")) await a.unsetFlag(MODULE_ID, "counters");
    }
  });
}

/** Janela para escolher condições (para quando a ficha não está aberta ou para o mestre). */
export async function conditionPicker(actor) {
  const board = conditionBoard(actor);
  const content = `<div class="opd-dialog opd-picker">${board.map((g) => `<h4>${g.label}</h4><div class="chips">${g.items.map((c) => `<label class="opd-cond-chip ${g.key} ${c.active ? "active" : ""}" data-tooltip="${esc(c.text)}"><input type="checkbox" name="${c.id}" ${c.active ? "checked" : ""} /><img src="${c.icon}" alt="" />${c.label}</label>`).join("")}</div>`).join("")}</div>`;
  const data = await foundry.applications.api.DialogV2.wait({
    window: { title: T("OPD.conditions"), icon: "fas fa-skull-crossbones" },
    classes: ["opd-dialog-app"],
    position: { width: 560 },
    content,
    buttons: [
      { action: "ok", label: T("OPD.apply"), default: true, callback: (ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object },
      { action: "cancel", label: T("Cancel") },
    ],
    rejectClose: false,
  });
  if (!data || data === "cancel") return;
  for (const c of CONDITIONS) {
    const want = !!data[c.id];
    if (want !== actor.statuses.has(c.id)) await actor.toggleStatusEffect(c.id, { active: want });
  }
}

export { CONDITION_MAP };
