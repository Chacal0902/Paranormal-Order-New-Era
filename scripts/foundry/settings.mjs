import { MODULE_ID } from "./constants.mjs";
import { DEFAULT_REST_MULT } from "../logic/rules.mjs";
import { registerShieldSettings } from "./shield.mjs";
import { registerMedievalSettings } from "./medieval.mjs";
import { registerWorkflowSettings } from "./workflow.mjs";

export function registerSettings() {
  const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });
  reg("defaultSheet", { name: "OPD.settings.defaultSheet", hint: "OPD.settings.defaultSheetHint", type: Boolean, default: true, requiresReload: true });
  reg("defaultThreatSheet", { name: "OPD.settings.defaultThreatSheet", hint: "OPD.settings.defaultThreatSheetHint", type: Boolean, default: true, requiresReload: true });
  reg("sheetFx", { name: "OPD.settings.sheetFx", hint: "OPD.settings.sheetFxHint", type: Boolean, default: true, scope: "client" });
  reg("spendResources", { name: "OPD.settings.spend", hint: "OPD.settings.spendHint", type: Boolean, default: true });
  reg("effortLimit", {
    name: "OPD.settings.limit", hint: "OPD.settings.limitHint", type: String, default: "warn",
    choices: { off: "OPD.settings.limitOff", warn: "OPD.settings.limitWarn", block: "OPD.settings.limitBlock" },
  });
  reg("conditions", { name: "OPD.settings.conditions", hint: "OPD.settings.conditionsHint", type: Boolean, default: true, requiresReload: true });
  reg("conditionPenalties", { name: "OPD.settings.penalties", hint: "OPD.settings.penaltiesHint", type: Boolean, default: true });
  reg("autoThresholds", { name: "OPD.settings.thresholds", hint: "OPD.settings.thresholdsHint", type: Boolean, default: true });
  reg("turnReminders", { name: "OPD.settings.reminders", hint: "OPD.settings.remindersHint", type: Boolean, default: true });
  reg("automation", { name: "OPD.settings.automation", hint: "OPD.settings.automationHint", type: Boolean, default: true });
  reg("autoPresence", { name: "OPD.settings.autoPresence", hint: "OPD.settings.autoPresenceHint", type: Boolean, default: true });
  reg("threatPanel", { name: "OPD.settings.threatPanel", hint: "OPD.settings.threatPanelHint", type: Boolean, default: true });
  reg("argon", { name: "OPD.settings.argon", hint: "OPD.settings.argonHint", type: Boolean, default: true, requiresReload: true });
  reg("restMult", {
    name: "OPD.settings.restMult", hint: "OPD.settings.restMultHint", type: String,
    default: `${DEFAULT_REST_MULT.poor}/${DEFAULT_REST_MULT.normal}/${DEFAULT_REST_MULT.comfortable}/${DEFAULT_REST_MULT.luxury}`,
  });
  registerWorkflowSettings();
  registerMedievalSettings();
  registerShieldSettings();
}

export function restMultipliers() {
  const raw = String(game.settings.get(MODULE_ID, "restMult") || "");
  const parts = raw.split("/").map((n) => Number(n.replace(",", ".")));
  const keys = ["poor", "normal", "comfortable", "luxury"];
  const out = { ...DEFAULT_REST_MULT };
  keys.forEach((k, i) => { if (Number.isFinite(parts[i]) && parts[i] >= 0) out[k] = parts[i]; });
  return out;
}
