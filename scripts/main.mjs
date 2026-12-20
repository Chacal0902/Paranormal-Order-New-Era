// Ordem Paranormal: Dossiê — módulo de melhorias para o sistema Ordem Paranormal (Foundry VTT).
import { MODULE_ID, SYSTEM_ID, T, setting } from "./foundry/constants.mjs";
import { registerSettings } from "./foundry/settings.mjs";
import { createAgentSheet } from "./foundry/sheet.mjs";
import { createThreatSheet, registerSheetArt } from "./foundry/threat-sheet.mjs";
import { registerStatusEffects, patchDerivedData, registerRollPenalties, registerThresholds, registerTurnHooks, toggleCondition, conditionPicker, syncThresholds } from "./foundry/conditions.mjs";
import { spendEffort, useAbility, castRitual, hurtDialog, interludeDialog, runInterlude, grimoire, sustainRitual, useBonusDie } from "./foundry/resources.mjs";
import { RITUALS } from "./data/rituals.mjs";
import * as rules from "./logic/rules.mjs";
import { CONDITIONS } from "./logic/conditions.mjs";
import { registerAttackWrappers, registerDamagePipeline, registerDurations, registerEffectEditor, quickEffect } from "./foundry/automation.mjs";
import { bestiary, importThreats, buildCompendium, disturbingPresence, applyMental, registerPresence, registerThreatPanel } from "./foundry/bestiary.mjs";
import { workshop, applyUpgrades, registerWorkshopButton } from "./foundry/workshop.mjs";
import { registerArgon } from "./integrations/argon.mjs";
import { registerExtras } from "./integrations/extras.mjs";
import { THREATS, toThreatData, encounterDifficulty } from "./logic/threat-data.mjs";
import { effectKeys } from "./logic/effects.mjs";
import { ALL_UPGRADES } from "./logic/workshop.mjs";
import { registerSocket } from "./foundry/socket.mjs";
import { registerBoardHooks, openBoard, boardsDialog, createBoard } from "./foundry/board.mjs";
import { agentWizard, createPregens, createAgentFromForm } from "./foundry/wizard.mjs";
import { threatCreator, registerThreatCreatorHooks } from "./foundry/threat-creator.mjs";
import { shield, registerShieldHooks } from "./foundry/shield.mjs";
import * as medieval from "./foundry/medieval.mjs";
import * as medievalRules from "./logic/medieval.mjs";
import * as medievalData from "./data/medieval.mjs";
import { CATALOG, catalogItem } from "./logic/medieval-items.mjs";
import { L } from "./foundry/constants.mjs";
import { registerWorkflow, runWorkflow, placeArea, requestSave, automationConfig, endSustained, transferItemEffects } from "./foundry/workflow.mjs";
import * as workflowRules from "./logic/workflow.mjs";
import { RITUAL_AUTO } from "./data/ritual-auto.mjs";

// O Foundry guarda os registerSheet feitos durante o init numa fila e só preenche
// CONFIG.Actor.sheetClasses depois (DocumentSheetConfig.initializeSheets). Por isso
// capturamos as classes no momento em que o sistema as registra.
const systemSheets = {};
(function captureSystemSheets() {
  const Actors = globalThis.foundry?.documents?.collections?.Actors;
  if (!Actors?.registerSheet || Actors.registerSheet.__opdWrapped) return;
  const original = Actors.registerSheet;
  const wrapped = function (scope, cls, opts = {}) {
    if (scope === SYSTEM_ID && cls) for (const t of opts.types ?? []) systemSheets[t] ??= cls;
    return original.call(this, scope, cls, opts);
  };
  wrapped.__opdWrapped = true;
  Actors.registerSheet = wrapped;
})();

function findSystemSheet(type, name) {
  if (systemSheets[type]) return systemSheets[type];
  const entries = Object.values(CONFIG.Actor.sheetClasses?.[type] ?? {});
  return (entries.find((e) => e.id === `${SYSTEM_ID}.${name}`) ?? entries.find((e) => e.id?.startsWith(`${SYSTEM_ID}.`)))?.cls ?? null;
}

Hooks.once("init", () => {
  if (game.system.id !== SYSTEM_ID) return;
  registerSettings();

  const Base = findSystemSheet("agent", "OrdemActorSheet");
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
  const ThreatBase = findSystemSheet("threat", "OrdemThreatSheet");
  if (ThreatBase) {
    const ThreatSheet = createThreatSheet(ThreatBase);
    foundry.documents.collections.Actors.registerSheet(MODULE_ID, ThreatSheet, {
      types: ["threat"],
      makeDefault: setting("defaultThreatSheet"),
      label: "OPD.threatSheetName",
    });
    game.modules.get(MODULE_ID).threatSheetClass = ThreatSheet;
  }
  registerSheetArt();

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
  // v0.4: Terror Medieval, quadro investigativo, criação estilo C.R.I.S. e Escudo do Mestre.
  medieval.registerMedieval();
  registerExtras();
  registerBoardHooks();
  registerThreatCreatorHooks();
  registerShieldHooks();
  // v0.5: fluxo de automação (o "MidiQOL" do Dossiê)
  registerWorkflow();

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
  registerSocket();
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
    // v0.4
    wizard: agentWizard,
    createAgentFromForm,
    createPregens,
    threatCreator,
    shield,
    board: openBoard,
    boards: boardsDialog,
    createBoard,
    // v0.5: fluxo de automação
    workflow: {
      run: runWorkflow,
      placeArea,
      requestSave,
      config: automationConfig,
      endSustained,
      transferItemEffects,
      rules: workflowRules,
      rituals: RITUAL_AUTO,
    },
    medieval: {
      ...medieval,
      rules: medievalRules,
      data: medievalData,
      catalog: CATALOG,
      catalogItem,
    },
  };
});

// Botões no diretório de Atores: Criar Agente e Quadro (todos); Bestiário, Criar Ameaça e Escudo (mestre).
Hooks.on("renderActorDirectory", (app, html) => {
  if (game.system.id !== SYSTEM_ID) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".opd-dir-tools")) return;
  const bar = document.createElement("div");
  bar.className = "opd-dir-tools";
  const add = (cls, icon, label, fn) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = cls;
    btn.innerHTML = `<i class="fas ${icon}"></i> ${label}`;
    btn.addEventListener("click", fn);
    bar.append(btn);
  };
  if (game.user.isGM || game.user.can?.("ACTOR_CREATE")) add("opd-wizard-btn", "fa-id-card", L("wizard.title", "Criar Agente"), () => agentWizard());
  if (game.user.isGM) {
    add("opd-threat-btn", "fa-skull-crossbones", L("threat.title", "Criar Ameaça"), () => threatCreator());
    add("opd-bestiary-btn", "fa-skull", T("OPD.bestiary.title"), () => bestiary());
    add("opd-shield-btn", "fa-shield-halved", L("shield.title", "Escudo do Mestre"), () => shield());
  }
  add("opd-boards-btn", "fa-thumbtack", L("board.title", "Quadro Investigativo"), () => boardsDialog());
  const target = root.querySelector(".directory-header") ?? root;
  target.append(bar);
});

// Atalhos no chat: /escudo, /quadro, /agente
Hooks.on("chatMessage", (log, text) => {
  if (game.system.id !== SYSTEM_ID) return;
  const m = text.trim().match(/^\/(escudo|quadro|agente|ameaca|ameaça)\b/i);
  if (!m) return;
  const k = m[1].toLowerCase();
  if (k === "escudo") shield();
  else if (k === "quadro") boardsDialog();
  else if (k === "agente") agentWizard();
  else threatCreator();
  return false;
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
