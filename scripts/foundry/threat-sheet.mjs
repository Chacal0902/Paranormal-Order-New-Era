// Ficha "Dossiê de Criatura" (v0.6): herda a ficha de Ameaça do sistema (rolagens, ataques,
// habilidades, enigmas, efeitos) e troca só o cabeçalho por um documento da Ordo.
// Também cuida das classes de corpo que ligam a arte opcional das fichas.
import { MODULE_ID, L, setting } from "./constants.mjs";
import { buildThreatDoc, sheetMode } from "../logic/sheet-doc.mjs";

const TPL = `modules/${MODULE_ID}/templates/threat`;
export const ART_MODULE = "op-dossie-arquivos";

export function createThreatSheet(Base) {
  return class DossierThreatSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["opd-creature"],
      position: { width: 760, height: 880 },
      actions: { opdSheetMode: DossierThreatSheet.#cycleMode },
    };

    static PARTS = { ...Base.PARTS, threat: { ...(Base.PARTS?.threat ?? {}), id: "sheet", template: `${TPL}/header.hbs`, scrollable: [""] } };

    get opdMode() {
      const a = this.document;
      return sheetMode({ flag: a.flags?.[MODULE_ID]?.sheetMode, disposition: a.prototypeToken?.disposition, creatureType: a.system?.details?.creatureType });
    }

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      context.opdDoc = buildThreatDoc({ id: this.document.id, mode: this.opdMode, system: this.document.system, t: (k, d) => L(k, d) });
      return context;
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      const mode = this.opdMode;
      for (const m of ["creature", "person", "ally"]) this.element.classList.toggle(`opd-mode-${m}`, m === mode);
      const el = context.opdDoc?.element ?? "none";
      this.element.dataset.opdElement = el;
    }

    static async #cycleMode() {
      if (!this.document.isOwner) return;
      const next = buildThreatDoc({ id: this.document.id, mode: this.opdMode, system: this.document.system }).nextMode;
      await this.document.setFlag(MODULE_ID, "sheetMode", next);
    }
  };
}

/** Classes no <body>: opd-art (pacote de arte ativo) e opd-nofx (sem manchas/animações). */
export function registerSheetArt() {
  Hooks.once("ready", () => {
    if (!globalThis.document?.body) return;
    document.body.classList.toggle("opd-art", !!game.modules.get(ART_MODULE)?.active);
    try { document.body.classList.toggle("opd-nofx", !setting("sheetFx")); } catch { /* sem setting */ }
  });
}
