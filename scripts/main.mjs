// Ordem Paranormal: Dossiê — módulo de melhorias para o sistema Ordem Paranormal (Foundry VTT).
import { MODULE_ID, SYSTEM_ID, T, setting } from "./foundry/constants.mjs";
import { registerSettings } from "./foundry/settings.mjs";
import { createAgentSheet } from "./foundry/sheet.mjs";
import { registerStatusEffects, patchDerivedData, registerRollPenalties, registerThresholds, registerTurnHooks, toggleCondition, conditionPicker, syncThresholds } from "./foundry/conditions.mjs";
import { spendEffort, useAbility, castRitual, hurtDialog, interludeDialog, runInterlude, grimoire, sustainRitual, useBonusDie } from "./foundry/resources.mjs";
import { RITUALS } from "./data/rituals.mjs";
import * as rules from "./logic/rules.mjs";
import { CONDITIONS } from "./logic/conditions.mjs";
import { registerAttackWrappers, registerDamagePipeline, registerDurations, registerEffectEditor, quickEffect } from "./foundry/automation.mjs";
import { bestiary, importThreats, buildCompendium, disturbingPresence, applyMental, registerPresence, registerThreatPanel } from "./foundry/bestiary.mjs";
import { workshop, applyUpgrades, registerWorkshopButton } from "./foundry/workshop.mjs";
import { registerArgon } from "./integrations/argon.mjs";
import { THREATS, toThreatData, encounterDifficulty } from "./logic/threat-data.mjs";
import { effectKeys } from "./logic/effects.mjs";
import { ALL_UPGRADES } from "./logic/workshop.mjs";

function findSystemSheet() {
  const entries = Object.values(CONFIG.Actor.sheetClasses?.agent ?? {});
  return (entries.find((e) => e.id === `${SYSTEM_ID}.OrdemActorSheet`) ?? entries.find((e) => e.id?.startsWith(`${SYSTEM_ID}.`)))?.cls ?? null;
}

Hooks.once("init", () => {
  if (game.system.id !== SYSTEM_ID) return;
  registerSettings();

  const Base = findSystemSheet();
  if (Base) {
    const Sheet = createAgentSheet(Base);
    foundry.documents.collections.Actors.registerSheet(MODULE_ID, Sheet, {
      types: ["agent"],
      makeDefault: setting("defaultSheet"),
      label: "OPD.sheetName",
    });
    game.modules.get(MODULE_ID).sheetClass = Sheet;
  } else {
    console.error(`${MODULE_ID} | ficha do sistema não encontrada; a ficha Dossiê não foi registrada.`);
  }

  const cond = setting("conditions");
  if (cond) {
    registerStatusEffects();
    registerThresholds();
    registerTurnHooks();
  }
  patchDerivedData();
  registerRollPenalties({ conditions: cond });
  // Automação (o "MidiQOL/DAE" do Dossiê), Bestiário, Oficina e Argon.
  registerAttackWrappers();
  registerDamagePipeline();
  registerDurations();
  registerEffectEditor();
  registerPresence();
  registerThreatPanel();
  registerWorkshopButton();
  registerArgon();

  foundry.applications.handlebars.loadTemplates([
    `modules/${MODULE_ID}/templates/agent/header.hbs`,
    `modules/${MODULE_ID}/templates/agent/tabs.hbs`,
    `modules/${MODULE_ID}/templates/agent/skills.hbs`,
    `modules/${MODULE_ID}/templates/agent/combat.hbs`,
    `modules/${MODULE_ID}/templates/agent/abilities.hbs`,
    `modules/${MODULE_ID}/templates/agent/rituals.hbs`,
    `modules/${MODULE_ID}/templates/agent/inventory.hbs`,
  ]);
});

Hooks.once("ready", () => {
  if (game.system.id !== SYSTEM_ID) return;
  // API para macros: game.modules.get("op-dossie").api
  const pickActor = () => canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  game.modules.get(MODULE_ID).api = {
    rules,
    conditions: CONDITIONS,
    spendEffort,
    useAbility,
    castRitual,
    grimoire,
    sustainRitual,
    useBonusDie,
    rituals: RITUALS,
    toggleCondition,
    syncThresholds,
    runInterlude,
    hurt: (actor = pickActor()) => actor && hurtDialog(actor),
    interlude: (actor = pickActor()) => actor && interludeDialog(actor),
    conditionsDialog: (actor = pickActor()) => actor && conditionPicker(actor),
    bestiary,
    threats: THREATS,
    toThreatData,
    importThreats,
    buildCompendium,
    encounterDifficulty,
    presence: (actor = pickActor()) => actor && disturbingPresence(actor),
    applyMental,
    workshop,
    applyUpgrades,
    upgrades: ALL_UPGRADES,
    effectKeys,
    quickEffect,
  };
});

// Botão do Bestiário no diretório de Atores (só mestre).
Hooks.on("renderActorDirectory", (app, html) => {
  if (game.system.id !== SYSTEM_ID || !game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".opd-bestiary-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "opd-bestiary-btn";
  btn.innerHTML = `<i class="fas fa-skull"></i> ${T("OPD.bestiary.title")}`;
  btn.addEventListener("click", () => bestiary());
  const target = root.querySelector(".header-actions, .directory-header .action-buttons") ?? root.querySelector(".directory-header") ?? root;
  target.append(btn);
});

// Interlúdio em grupo pelo chat: /interludio
Hooks.on("chatMessage", (log, text) => {
  if (game.system.id !== SYSTEM_ID) return;
  if (!/^\/interl[uú]dio\b/i.test(text.trim())) return;
  const actor = canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!actor) ui.notifications.warn(T("OPD.noActor"));
  else interludeDialog(actor);
  return false;
});
