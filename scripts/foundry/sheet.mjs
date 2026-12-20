// Ficha "Dossiê" do Agente: herda tudo da ficha do sistema (rolagens, arrastar itens, efeitos)
// e troca o visual e a organização.
import { MODULE_ID, T, withoutSanity, sysSetting } from "./constants.mjs";
import { buildAgentView, ATTR_ORDER } from "../logic/viewmodel.mjs";
import { fileNumber } from "../logic/sheet-doc.mjs";
import { spentThisRound, useAbility, castRitual, hurtDialog, interludeDialog, resetRound, grimoire, sustainRitual, useBonusDie } from "./resources.mjs";
import { toggleCondition, conditionBoard, conditionPicker } from "./conditions.mjs";
import { workshop } from "./workshop.mjs";
import { bestiary } from "./bestiary.mjs";

const TPL = `modules/${MODULE_ID}/templates/agent`;
const SYS_TPL = "systems/ordemparanormal/templates";

export const TAB_DEFS = [
  { id: "skills", icon: "fas fa-user-secret", label: "OPD.tab.agent" },
  { id: "combat", icon: "fas fa-crosshairs", label: "OPD.tab.combat" },
  { id: "abilities", icon: "fas fa-star", label: "op.tab.abilities" },
  { id: "rituals", icon: "fas fa-book-skull", label: "op.tab.rituals" },
  { id: "inventory", icon: "fas fa-briefcase", label: "op.tab.inventory" },
  { id: "biography", icon: "fas fa-fingerprint", label: "OPD.tab.dossier" },
  { id: "effects", icon: "fas fa-bolt", label: "op.tab.effects" },
];

/** Polígono do círculo de atributos (pentagrama ligando os 5 pontos). */
function attrPolygon(attrs) {
  const order = [0, 2, 4, 1, 3];
  return order.map((i) => `${attrs[i].x},${attrs[i].y}`).join(" ");
}

export function createAgentSheet(Base) {
  return class DossierAgentSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["opd", "opd-agent", "opd-paper"],
      position: { width: 860, height: 920 },
      actions: {
        opdAdjust: DossierAgentSheet.#adjust,
        opdUseAbility: DossierAgentSheet.#useAbility,
        opdCastRitual: DossierAgentSheet.#castRitual,
        opdAttack: DossierAgentSheet.#attack,
        opdToggleCondition: DossierAgentSheet.#toggleCondition,
        opdConditions: DossierAgentSheet.#conditions,
        opdRest: DossierAgentSheet.#rest,
        opdHurt: DossierAgentSheet.#hurt,
        opdResetRound: DossierAgentSheet.#resetRound,
        opdFilterSkills: DossierAgentSheet.#filterSkills,
        opdGrimoire: DossierAgentSheet.#grimoire,
        opdSustainEnd: DossierAgentSheet.#sustainEnd,
        opdUseBonus: DossierAgentSheet.#useBonus,
        opdWorkshop: DossierAgentSheet.#workshop,
        opdBestiary: DossierAgentSheet.#bestiary,
      },
    };

    static PARTS = {
      agent: { id: "agent", template: `${TPL}/header.hbs` },
      tabs: { id: "tabs", template: `${TPL}/tabs.hbs` },
      skills: { id: "skills", template: `${TPL}/skills.hbs`, scrollable: [""] },
      combat: { id: "combat", template: `${TPL}/combat.hbs`, scrollable: [""] },
      abilities: { id: "abilities", template: `${TPL}/abilities.hbs`, scrollable: [""] },
      rituals: { id: "rituals", template: `${TPL}/rituals.hbs`, scrollable: [""] },
      inventory: { id: "inventory", template: `${TPL}/inventory.hbs`, scrollable: [""] },
      biography: { id: "biography", template: `${SYS_TPL}/actor/parts/actor-biography.hbs`, scrollable: [""] },
      effects: { id: "effects", template: `${SYS_TPL}/shared/effects.hbs`, scrollable: [""] },
    };

    static TABS = { primary: { tabs: TAB_DEFS.map(({ id, label }) => ({ id, label })), initial: "skills" } };

    #onlyTrained = false;

    _configureRenderOptions(options) {
      super._configureRenderOptions(options);
      options.parts = ["agent", "tabs"];
      if (this.document.limited) return;
      options.parts.push(...TAB_DEFS.map((t) => t.id));
    }

    _getTabs(parts) {
      const group = "primary";
      if (!this.tabGroups[group]) this.tabGroups[group] = "skills";
      const tabs = {};
      for (const def of TAB_DEFS) {
        if (!parts.includes(def.id)) continue;
        tabs[def.id] = { ...def, group, cssClass: this.tabGroups[group] === def.id ? "active" : "" };
      }
      return tabs;
    }

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      const actor = this.document;
      const opd = buildAgentView({
        actor: { name: actor.name, img: actor.img, system: actor.system, items: [...actor.items], statuses: [...(actor.statuses ?? [])] },
        settings: { withoutSanity: withoutSanity(), progressRule: Number(sysSetting("globalProgressRules") ?? 1) },
        t: (k, d) => (d ? game.i18n.format(k, d) : game.i18n.localize(k)),
        spent: { value: spentThisRound(actor) },
        flags: actor.flags?.[MODULE_ID] ?? {},
      });
      context.opd = opd;
      context.opdDetails = ["origin", "class", "path"].map((type) => ({ type, item: opd.details[type], label: T(`TYPES.Item.${type}`) }));
      context.opdPolygon = attrPolygon(opd.attributes);
      context.opdDegrees = [
        { key: "untrained", short: "—" }, { key: "trained", short: "T" }, { key: "veteran", short: "V" }, { key: "expert", short: "E" },
      ];
      context.opdWeapons = opd.inventory.find((g) => g.type === "armament")?.items ?? [];
      context.opdConditionGroups = conditionBoard(actor);
      context.opdElements = ["blood", "death", "knowledge", "energy", "fear"].map((k) => ({ key: k, label: T(`op.elementChoices.${k}`), selected: opd.affinity === k }));
      context.tabs = this._getTabs(options.parts);
      context.opdFileNo = fileNumber(actor.id, "AG");
      return context;
    }

    async _preparePartContext(partId, context, options) {
      context = await super._preparePartContext(partId, context, options);
      context.tab = context.tabs?.[partId];
      return context;
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      this.element.classList.toggle("opd-only-trained", this.#onlyTrained);
      // Ctrl/Shift nos botões de ajuste mudam de 5 em 5.
    }

    /* ---------------- Ações ---------------- */

    static async #adjust(event, target) {
      const key = target.dataset.key;
      const step = (event.shiftKey || event.ctrlKey ? 5 : 1) * Number(target.dataset.delta || 0);
      const res = this.document.system[key];
      if (!res) return;
      const value = Math.max(key === "PV" ? -999 : 0, Math.min(res.max ?? Infinity, (res.value ?? 0) + step));
      await this.document.update({ [`system.${key}.value`]: value });
    }

    #item(target) {
      const id = target.closest("[data-item-id]")?.dataset.itemId;
      return id ? this.document.items.get(id) : null;
    }

    static async #useAbility(event, target) {
      const item = this.#item(target);
      if (item) await useAbility(this.document, item);
    }

    static async #castRitual(event, target) {
      const item = this.#item(target);
      if (item) await castRitual(this.document, item);
    }

    static async #attack(event, target) {
      const item = this.#item(target);
      if (!item) return;
      if (typeof item.rollAttack === "function") {
        try { return await item.rollAttack({ event }); } catch (e) { console.warn(MODULE_ID, e); }
      }
      return item.roll?.();
    }

    static async #toggleCondition(event, target) {
      await toggleCondition(this.document, target.dataset.condition, { escalate: event.shiftKey });
    }

    static async #conditions() {
      await conditionPicker(this.document);
    }

    static async #rest() {
      await interludeDialog(this.document);
    }

    static async #hurt() {
      await hurtDialog(this.document);
    }

    static async #resetRound() {
      await resetRound(this.document);
    }

    static async #workshop(event, target) {
      const id = target.closest("[data-item-id]")?.dataset.itemId;
      const item = this.document.items.get(id);
      if (item) await workshop(item);
    }

    static async #bestiary() {
      await bestiary();
    }

    static async #grimoire() {
      await grimoire(this.document);
    }

    static async #sustainEnd() {
      await sustainRitual(this.document, false);
    }

    static async #useBonus(event, target) {
      await useBonusDie(this.document, target.dataset.kind);
    }

    static #filterSkills() {
      this.#onlyTrained = !this.#onlyTrained;
      this.element.classList.toggle("opd-only-trained", this.#onlyTrained);
    }
  };
}

export { ATTR_ORDER };
