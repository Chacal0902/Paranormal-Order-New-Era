// Gasto de PE/PD, uso de habilidades, conjuração de rituais, dano rápido e interlúdio.
import { MODULE_ID, T, setting, withoutSanity, esc } from "./constants.mjs";
import { ritualCost, abilityCost, checkSpend, applyRecovery, defaultFormExtra, maxCircleForNex, concentrationDT, formAllowed, elementMatchup, interludeGains } from "../logic/rules.mjs";
import { findRitual, toSystemData, referenceHtml, normalize, RITUALS } from "../logic/ritual-data.mjs";
import { conditionCostPlus } from "../logic/conditions.mjs";
import { restMultipliers } from "./settings.mjs";
import { runWorkflow, endSustained } from "./workflow.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;
const formObject = (form) => new foundry.applications.ux.FormDataExtended(form).object;

export const costKey = () => (withoutSanity() ? "PD" : "PE");
export const isBroken = (actor) => conditionCostPlus(actor.statuses ?? new Set()) > 0;

/** Chave da rodada atual: muda a cada rodada de combate. Fora de combate não acumula. */
export function roundKey() {
  const c = game.combat;
  return c?.started ? `${c.id}:${c.round}` : null;
}

export function spentThisRound(actor) {
  const key = roundKey();
  if (!key) return 0;
  const f = actor.getFlag(MODULE_ID, "spent");
  return f?.key === key ? Number(f.value) || 0 : 0;
}

/**
 * Tenta gastar PE/PD. Mostra aviso ou bloqueia conforme a configuração.
 * @returns {Promise<boolean>} true se gastou (ou se o gasto automático está desligado)
 */
export async function spendEffort(actor, cost, { label = "" } = {}) {
  if (!cost || !setting("spendResources")) return true;
  const key = costKey();
  const res = actor.system[key];
  const mode = setting("effortLimit");
  const already = spentThisRound(actor);
  const check = checkSpend({ cost, current: res?.value, perRound: res?.perRound, spentThisRound: already, enforceLimit: mode !== "off" });
  if (!check.ok) {
    if (check.reason === "insufficient") {
      ui.notifications.warn(T("OPD.notEnough", { key, cost, current: res?.value ?? 0 }));
      return false;
    }
    if (mode === "block" && !game.user.isGM) {
      ui.notifications.warn(T("OPD.overLimit", { key, cost, left: check.limitLeft }));
      return false;
    }
    const go = await DialogV2().confirm({
      window: { title: T("OPD.overLimitTitle") },
      content: `<p>${T("OPD.overLimitAsk", { key, cost, left: check.limitLeft, name: esc(label) })}</p>`,
      rejectClose: false,
    });
    if (!go) return false;
  }
  const rk = roundKey();
  await actor.update({
    [`system.${key}.value`]: res.value - cost,
    [`flags.${MODULE_ID}.spent`]: { key: rk, value: (rk ? already : 0) + cost },
  });
  return true;
}

export async function resetRound(actor) {
  await actor.unsetFlag(MODULE_ID, "spent");
}

function chatCard({ actor, title, icon = "fa-bolt", lines = [], cls = "" }) {
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="opd-chat ${cls}"><header><i class="fas ${icon}"></i> ${title}</header>${lines.map((l) => `<p>${l}</p>`).join("")}</div>`,
  });
}

/** Usa uma habilidade: gasta o custo (com Alquebrado) e manda o card do sistema. */
export async function useAbility(actor, item) {
  const cost = abilityCost({ cost: item.system?.cost, broken: isBroken(actor) });
  if (cost > 0) {
    const ok = await spendEffort(actor, cost, { label: item.name });
    if (!ok) return;
  }
  await item.roll?.();
  if (cost > 0) await chatCard({ actor, title: T("OPD.spentCard", { name: esc(item.name), cost, key: costKey() }), cls: "spend" });
  // Habilidade com automação própria ou efeitos "aplicar no alvo": segue o fluxo
  const auto = item.getFlag?.(MODULE_ID, "auto");
  const effs = [...(item.effects ?? [])].some((e) => e.getFlag?.(MODULE_ID, "applyTo"));
  if ((auto && Object.keys(auto).length) || effs) await runWorkflow(actor, item, { form: "normal" });
}

/** Proteção equipada → condição de conjuração (leve = ruim, pesada = terrível). */
export function armorCondition(actor) {
  const prot = actor.items.filter((i) => i.type === "protection" && i.system?.using?.state !== false);
  const names = prot.map((i) => normalize(i.name));
  if (names.some((n) => n.includes("pesad"))) return "terrible";
  if (names.some((n) => n.includes("leve"))) return "bad";
  return "normal";
}

export function actorMaxCircle(actor) {
  const cls = normalize(actor.itemTypes?.class?.[0]?.name ?? actor.system?.class ?? "");
  const isOccultist = cls.includes("ocultista") || cls === "occultist";
  return { isOccultist, max: isOccultist ? maxCircleForNex(actor.system?.NEX?.value) : 4 };
}

/** Abre o diálogo de conjuração e gasta o custo escolhido. */
export async function castRitual(actor, item) {
  const circle = Number(item.system?.circle) || 1;
  const broken = isBroken(actor);
  const data = findRitual(item.flags?.[MODULE_ID]?.ritualKey ?? item.name);
  const flags = item.flags?.[MODULE_ID] ?? {};
  const elements = data?.elements ?? [item.system?.element].filter(Boolean);
  const affinity = actor.getFlag(MODULE_ID, "affinity") ?? null;
  const { isOccultist, max } = actorMaxCircle(actor);
  const forms = [{ key: "normal", label: T("OPD.form.normal"), extra: 0, ok: true }];
  const addForm = (key, has, dataForm) => {
    if (!has && !dataForm) return;
    const extra = flags[`${key}Extra`] ?? dataForm?.extra ?? defaultFormExtra(circle, key);
    const allowed = formAllowed(dataForm ?? { extra }, { maxCircle: max, affinity, elements });
    const req = [dataForm?.requires ? T("OPD.reqCircle", { n: dataForm.requires }) : "", dataForm?.affinity ? T("OPD.reqAffinity") : ""].filter(Boolean).join(" + ");
    forms.push({ key, label: T(`OPD.form.${key}`), extra, ok: allowed.ok || !isOccultist, why: allowed.ok ? "" : T(`OPD.formBlock.${allowed.reason}`), req });
  };
  addForm("student", item.system?.studentForm, data?.student);
  addForm("true", item.system?.trueForm, data?.true);
  const key = costKey();
  const left = Math.max(0, (actor.system[key]?.perRound || 0) - spentThisRound(actor));
  const armor = armorCondition(actor);
  const tooHigh = isOccultist && circle > max;

  const radios = forms.map((f, i) => `
    <label class="opd-form-choice ${f.ok ? "" : "blocked"}" ${f.why ? `data-tooltip="${esc(f.why)}"` : ""}>
      <input type="radio" name="form" value="${f.key}" ${i === 0 ? "checked" : ""} />
      <span class="lbl">${f.label}${f.req ? ` <small>${esc(f.req)}</small>` : ""}${f.ok ? "" : ` <small class="warn">${esc(f.why)}</small>`}</span>
      <span class="cost">${ritualCost({ circle, form: f.key, formExtra: f.extra, broken })} ${key}</span>
      ${f.key !== "normal" ? `<input class="extra" type="number" name="extra_${f.key}" value="${f.extra}" data-tooltip="${T("OPD.formExtraHint")}" />` : ""}
    </label>`).join("");
  const conds = ["normal", "bad", "terrible"].map((c) => `<option value="${c}" ${c === armor ? "selected" : ""}>${T(`OPD.castCond.${c}`)}</option>`).join("");

  const content = `<div class="opd-dialog opd-cast">
    <p class="opd-cast-head"><strong>${esc(item.name)}</strong> · ${T("OPD.circle", { n: circle })}${data ? ` · <em>${data.book} p. ${data.page ?? "?"}</em>` : ""}${broken ? ` · <span class="warn">${T("OPD.cond.broken")} +1</span>` : ""}</p>
    ${tooHigh ? `<p class="warn">${T("OPD.circleTooHigh", { max })}</p>` : ""}
    ${data ? `<p class="opd-hint">${esc([data.execution, data.range, data.target || data.area, data.duration, data.resistance].filter(Boolean).join(" · "))}</p>` : ""}
    ${radios}
    <label class="opd-row">${T("OPD.extraCost")} <input type="number" name="extra" value="0" /></label>
    <label class="opd-row">${T("OPD.castCondition")} <select name="cond">${conds}</select></label>
    <p class="opd-hint">${T("OPD.castHint", { key, left, have: actor.system[key]?.value ?? 0 })}</p>
  </div>`;

  const res = await DialogV2().wait({
    window: { title: T("OPD.castTitle", { name: item.name }), icon: "fas fa-wand-sparkles" },
    classes: ["opd-dialog-app"],
    position: { width: 460 },
    content,
    buttons: [
      { action: "cast", label: T("OPD.cast"), icon: "fas fa-wand-sparkles", default: true, callback: (ev, btn) => formObject(btn.form) },
      { action: "cancel", label: T("Cancel") },
    ],
    rejectClose: false,
  });
  if (!res || res === "cancel") return;
  const form = res.form ?? "normal";
  const chosen = forms.find((f) => f.key === form);
  if (chosen && !chosen.ok) return ui.notifications.warn(chosen.why);
  const formExtra = form === "normal" ? 0 : Number(res[`extra_${form}`]) || 0;
  const cost = ritualCost({ circle, form, formExtra, extra: Number(res.extra) || 0, broken });
  const ok = await spendEffort(actor, cost, { label: item.name });
  if (!ok) return;
  await item.roll?.();
  const dt = concentrationDT(cost, res.cond);
  const sustained = data?.sustained || item.system?.duration === "sustained";
  if (sustained) await actor.setFlag(MODULE_ID, "sustained", { itemId: item.id, name: item.name });
  const lines = [`${chosen?.label ?? ""} · <strong>${cost} ${key}</strong> · ${T("OPD.ritualDT")} ${actor.system.ritual?.DT ?? "—"}`];
  if (dt) lines.push(T("OPD.concentration", { dt, cond: T(`OPD.castCond.${res.cond}`) }) + ` <a class="opd-chat-btn" data-opd-roll="will" data-dt="${dt}" data-actor="${actor.uuid}">${T("OPD.rollWill")}</a>`);
  if (sustained) lines.push(T("OPD.sustainedStart"));
  const target = [...(game.user?.targets ?? [])][0]?.actor;
  const tEl = target?.system?.elements?.main;
  const mu = elementMatchup(elements[0], tEl);
  if (mu) lines.push(T(mu < 0 ? "OPD.elementWeak" : "OPD.elementStrong", { name: esc(target.name) }));
  await chatCard({ actor, icon: "fa-wand-sparkles", cls: `ritual el-${elements[0] || "none"}`, title: T("OPD.castCard", { name: esc(item.name) }), lines });
  // Fluxo de automação: alvos/área, testes contra a DT, dano, condições e efeitos
  try {
    await runWorkflow(actor, item, { form });
  } catch (e) {
    console.error(`${MODULE_ID} | fluxo do ritual`, e);
  }
}

/** Manter ritual sustentado (1 PE no início do turno) ou encerrar. */
export async function sustainRitual(actor, keep) {
  const s = actor.getFlag(MODULE_ID, "sustained");
  if (!s) return;
  if (!keep) {
    await actor.unsetFlag(MODULE_ID, "sustained");
    await endSustained(actor, s.itemId);
    return chatCard({ actor, icon: "fa-hand", title: T("OPD.sustainEnd", { name: esc(s.name) }) });
  }
  const ok = await spendEffort(actor, 1, { label: s.name });
  if (!ok) {
    await actor.unsetFlag(MODULE_ID, "sustained");
    await endSustained(actor, s.itemId);
    return chatCard({ actor, icon: "fa-hand", title: T("OPD.sustainEnd", { name: esc(s.name) }) });
  }
  return chatCard({ actor, icon: "fa-wand-sparkles", cls: "spend", title: T("OPD.sustainKeep", { name: esc(s.name), key: costKey() }) });
}

/** Grimório: escolher rituais dos livros e adicionar à ficha já preenchidos. */
export async function grimoire(actor) {
  const { max, isOccultist } = actorMaxCircle(actor);
  const known = new Set(actor.items.filter((i) => i.type === "ritual").map((i) => normalize(i.name)));
  const elLabel = (e) => T(`op.elementChoices.${e}`);
  const rows = RITUALS.slice().sort((a, b) => a.circle - b.circle || a.name.localeCompare(b.name, "pt-BR")).map((r) => {
    const have = known.has(normalize(r.name));
    const over = isOccultist && r.circle > max;
    return `<label class="opd-grim-row el-${r.elements[0]} ${have ? "have" : ""} ${over ? "over" : ""}" data-search="${esc(normalize(r.name + " " + r.elements.map(elLabel).join(" ")))}" data-circle="${r.circle}" data-el="${r.elements.join(" ")}">
      <input type="checkbox" name="${esc(r.name)}" ${have ? "disabled" : ""} />
      <span class="opd-circle-num">${r.circle}º</span>
      <span class="nm">${esc(r.name)}</span>
      <span class="els">${r.elements.map((e) => `<i class="dot el-${e}" data-tooltip="${elLabel(e)}"></i>`).join("")}</span>
      <span class="meta">${esc([r.execution, r.range, r.duration].filter(Boolean).join(" · "))}</span>
      <span class="src">${r.book} ${r.page ?? ""}</span>
    </label>`;
  }).join("");
  const filters = `<div class="opd-grim-filters">
      <input type="search" name="_q" placeholder="${T("OPD.grimoire.search")}" />
      <select name="_c"><option value="">${T("OPD.grimoire.allCircles")}</option>${[1, 2, 3, 4].map((c) => `<option value="${c}">${c}º</option>`).join("")}</select>
      <select name="_e"><option value="">${T("OPD.grimoire.allElements")}</option>${["blood", "death", "knowledge", "energy", "fear"].map((e) => `<option value="${e}">${elLabel(e)}</option>`).join("")}</select>
    </div>`;
  const content = `<div class="opd-dialog opd-grimoire">${filters}${isOccultist ? `<p class="opd-hint">${T("OPD.grimoire.maxCircle", { max })}</p>` : ""}<div class="opd-grim-list">${rows}</div></div>`;
  const res = await DialogV2().wait({
    window: { title: T("OPD.grimoire.title"), icon: "fas fa-book-skull" },
    classes: ["opd-dialog-app", "opd-grimoire-app"],
    position: { width: 640, height: 640 },
    content,
    render: (event, dialog) => {
      const root = dialog.element ?? event?.target?.element;
      const q = root.querySelector("[name=_q]"), c = root.querySelector("[name=_c]"), e = root.querySelector("[name=_e]");
      const apply = () => {
        const term = normalize(q.value);
        for (const row of root.querySelectorAll(".opd-grim-row")) {
          const show = (!term || row.dataset.search.includes(term)) && (!c.value || row.dataset.circle === c.value) && (!e.value || row.dataset.el.split(" ").includes(e.value));
          row.style.display = show ? "" : "none";
        }
      };
      q.addEventListener("input", apply); c.addEventListener("change", apply); e.addEventListener("change", apply);
    },
    buttons: [
      { action: "add", label: T("OPD.grimoire.add"), icon: "fas fa-plus", default: true, callback: (ev, btn) => formObject(btn.form) },
      { action: "cancel", label: T("Cancel") },
    ],
    rejectClose: false,
  });
  if (!res || res === "cancel") return;
  const picked = Object.entries(res).filter(([k, v]) => v === true && !k.startsWith("_")).map(([k]) => findRitual(k)).filter(Boolean);
  if (!picked.length) return;
  const docs = picked.map((r) => ({
    name: r.name,
    type: "ritual",
    img: `icons/svg/${{ blood: "blood", death: "skull", knowledge: "eye", energy: "lightning", fear: "terror" }[r.elements[0]] ?? "book"}.svg`,
    system: { ...toSystemData(r), description: referenceHtml(r) },
    flags: { [MODULE_ID]: { ritualKey: r.name, studentExtra: r.student?.extra, trueExtra: r.true?.extra } },
  }));
  await actor.createEmbeddedDocuments("Item", docs);
  ui.notifications.info(T("OPD.grimoire.added", { n: docs.length }));
}

/** Diálogo rápido: sofrer dano (PV com RD do sistema), dano mental (SAN) ou perder PE. */
export async function hurtDialog(actor) {
  const types = Object.entries(CONFIG.op?.dropdownDamageType ?? {}).map(([k, v]) => `<option value="${k}">${T(v)}</option>`).join("");
  const san = !withoutSanity();
  const content = `<div class="opd-dialog opd-hurt">
    <label class="opd-row">${T("OPD.hurt.amount")} <input type="text" name="amount" value="" placeholder="2d6+3" autofocus /></label>
    <label class="opd-row">${T("OPD.hurt.target")}
      <select name="target">
        <option value="PV">${T("op.PV")}</option>
        ${san ? `<option value="SAN">${T("op.San")} (${T("OPD.hurt.mental")})</option>` : ""}
        <option value="${costKey()}">${T(san ? "op.PE" : "op.PD")}</option>
        <option value="heal">${T("OPD.hurt.heal")}</option>
      </select>
    </label>
    <label class="opd-row">${T("OPD.hurt.type")} <select name="damageType"><option value="">—</option>${types}</select></label>
    <label class="opd-check"><input type="checkbox" name="nonLethal" /> ${T("OPD.hurt.nonLethal")}</label>
  </div>`;
  const data = await DialogV2().wait({
    window: { title: T("OPD.hurt.title"), icon: "fas fa-heart-crack" },
    classes: ["opd-dialog-app"],
    content,
    buttons: [
      { action: "ok", label: T("OPD.apply"), default: true, callback: (ev, btn) => formObject(btn.form) },
      { action: "cancel", label: T("Cancel") },
    ],
    rejectClose: false,
  });
  if (!data || data === "cancel" || !String(data.amount ?? "").trim()) return;
  const roll = await new Roll(String(data.amount)).evaluate();
  const amount = Math.max(0, Math.floor(roll.total));
  if (data.target === "PV") {
    const r = await actor.applyDamage(amount, { damageType: data.damageType || undefined, nonLethal: !!data.nonLethal });
    return chatCard({ actor, icon: "fa-heart-crack", cls: "hurt", title: T("OPD.hurt.cardPV", { name: esc(actor.name), amount: r.finalDamage, blocked: r.blocked }), lines: [roll.formula !== String(amount) ? `${roll.formula} = ${amount}` : ""] });
  }
  if (data.target === "heal") {
    const res = actor.system.PV;
    await actor.update({ "system.PV.value": Math.min(res.max, res.value + amount) });
    return chatCard({ actor, icon: "fa-heart", cls: "heal", title: T("OPD.hurt.cardHeal", { name: esc(actor.name), amount }) });
  }
  const res = actor.system[data.target];
  if (!res) return;
  await actor.update({ [`system.${data.target}.value`]: Math.max(0, res.value - amount) });
  return chatCard({ actor, icon: data.target === "SAN" ? "fa-brain" : "fa-bolt", cls: "hurt", title: T("OPD.hurt.cardRes", { name: esc(actor.name), amount, key: data.target }) });
}

const REST_ACTIONS = ["sleep", "relax", "eat", "exercise", "read", "review", "maintain"];
const DISHES = ["favorite", "nutritious", "energetic", "quick"];

/** Janela de interlúdio (LR p. 92–93): até duas ações, prato da refeição, relaxar em grupo. */
export async function interludeDialog(actor) {
  const key = costKey();
  const perRound = actor.system[key]?.perRound || 1;
  const mult = restMultipliers();
  const opts = REST_ACTIONS.map((a) => `<option value="${a}">${T(`OPD.interlude.${a}`)}</option>`).join("");
  const quals = ["poor", "normal", "comfortable", "luxury"].map((q) => `<option value="${q}" ${q === "normal" ? "selected" : ""}>${T(`OPD.rest.${q}`)} (×${mult[q]})</option>`).join("");
  const dishes = `<option value="">—</option>` + DISHES.map((d) => `<option value="${d}">${T(`OPD.dish.${d}`)}</option>`).join("");
  const content = `<div class="opd-dialog opd-interlude">
    <p class="opd-hint">${T("OPD.interlude.hint", { n: perRound })}</p>
    <label class="opd-row">${T("OPD.interlude.action1")} <select name="a1">${opts}</select></label>
    <label class="opd-row">${T("OPD.interlude.action2")} <select name="a2"><option value="">—</option>${opts}</select></label>
    <label class="opd-row">${T("OPD.interlude.quality")} <select name="quality">${quals}</select></label>
    <label class="opd-row">${T("OPD.interlude.dish")} <select name="dish">${dishes}</select></label>
    <label class="opd-row">${T("OPD.interlude.group")} <input type="number" name="group" value="1" min="1" /></label>
    <label class="opd-row">${T("OPD.interlude.bonus")} <input type="number" name="bonus" value="0" /></label>
    <p class="opd-hint">${T("OPD.interlude.dishHint")}</p>
  </div>`;
  const data = await DialogV2().wait({
    window: { title: T("OPD.interlude.title"), icon: "fas fa-mug-hot" },
    classes: ["opd-dialog-app"],
    position: { width: 440 },
    content,
    buttons: [
      { action: "ok", label: T("OPD.interlude.do"), icon: "fas fa-mug-hot", default: true, callback: (ev, btn) => formObject(btn.form) },
      { action: "cancel", label: T("Cancel") },
    ],
    rejectClose: false,
  });
  if (!data || data === "cancel") return;
  return runInterlude(actor, [data.a1, data.a2].filter(Boolean), { quality: data.quality, bonus: Number(data.bonus) || 0, dish: data.dish || null, relaxGroup: Number(data.group) || 1 });
}

export async function runInterlude(actor, actions, { quality = "normal", bonus = 0, dish = null, relaxGroup = 1 } = {}) {
  const key = costKey();
  const perRound = actor.system[key]?.perRound || 1;
  const mult = restMultipliers();
  const acts = [...new Set(actions)].slice(0, 2);
  try { await (await import("./automation.mjs")).expireOn(actor, "interlude", { local: true }); } catch (e) { console.warn(e); }
  const { gains, extras } = interludeGains({ actions: acts, perRound, quality, mult, withoutSanity: withoutSanity(), dish, relaxGroup, bonus });
  const sys = foundry.utils.deepClone(actor.system);
  const r = applyRecovery(sys, gains);
  const update = { ...r.update };
  const lines = [];
  for (const a of acts) {
    if (a === "sleep" || a === "relax") {
      const keys = a === "sleep" ? ["PV", key] : [withoutSanity() ? "PD" : "SAN"];
      const txt = keys.filter((k) => k in r.gained).map((k) => `+${r.gained[k]} ${k}`).join(", ");
      lines.push(`<strong>${T(`OPD.interlude.${a}`)}</strong>: ${txt || T("OPD.interlude.full")}`);
    } else if (a === "exercise" || a === "read") {
      const attr = a === "exercise" ? "vit" : "int";
      const cap = Number(actor.system.attributes?.[attr]?.value) || 0;
      const bank = foundry.utils.deepClone(actor.getFlag(MODULE_ID, "bonusDice") ?? {});
      const before = bank[a] ?? 0;
      bank[a] = Math.min(cap, before + 1);
      update[`flags.${MODULE_ID}.bonusDice`] = bank;
      lines.push(`<strong>${T(`OPD.interlude.${a}`)}</strong>: ${T(`OPD.interlude.${a}Gain`, { n: bank[a], max: cap })}`);
    } else if (a === "review" && extras.reviewBonus) {
      lines.push(`<strong>${T("OPD.interlude.review")}</strong>: ${T("OPD.interlude.reviewText")} (+5, ${T("OPD.dish.quick")})`);
    } else {
      lines.push(`<strong>${T(`OPD.interlude.${a}`)}</strong>: ${T(`OPD.interlude.${a}Text`)}`);
    }
  }
  if (dish) lines.push(`<em>${T(`OPD.dish.${dish}`)}</em>`);
  if (Object.keys(update).length) await actor.update(update);
  await actor.unsetFlag(MODULE_ID, "spent");
  await actor.unsetFlag(MODULE_ID, "counters");
  return chatCard({ actor, icon: "fa-mug-hot", cls: "rest", title: T("OPD.interlude.card", { name: esc(actor.name), quality: T(`OPD.rest.${quality}`) }), lines });
}

/** Gasta um bônus de +1d6 guardado (Exercitar-se ou Ler) e rola o dado. */
export async function useBonusDie(actor, kind) {
  const bank = foundry.utils.deepClone(actor.getFlag(MODULE_ID, "bonusDice") ?? {});
  if (!bank[kind]) return;
  bank[kind] -= 1;
  await actor.setFlag(MODULE_ID, "bonusDice", bank);
  const roll = await new Roll("1d6").evaluate();
  return chatCard({ actor, icon: "fa-dice-six", cls: "spend", title: T(`OPD.bonusUsed.${kind}`, { name: esc(actor.name), n: roll.total }) });
}
