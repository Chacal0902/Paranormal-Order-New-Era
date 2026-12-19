/**
 * Janela simples em ApplicationV2 para as ferramentas do Dossiê (quadro, criação de
 * agente, criador de ameaças, Escudo do Mestre). O conteúdo é montado por uma função
 * DOM pura (scripts/ui/*), que pode ser testada fora do Foundry.
 */
import { MODULE_ID } from "./constants.mjs";

let _Cls = null;
const open = new Map();

function cls() {
	if (_Cls) return _Cls;
	const { ApplicationV2 } = foundry.applications.api;
	_Cls = class OpdWindow extends ApplicationV2 {
		static DEFAULT_OPTIONS = {
			classes: ["opd-window"],
			window: { resizable: true },
			position: { width: 900, height: 640 },
		};
		constructor(cfg, options = {}) {
			super(options);
			this.cfg = cfg;
			this.mounted = null;
		}
		get title() {
			return this.cfg.title ?? "Dossiê";
		}
		async _renderHTML() {
			const el = document.createElement("div");
			el.className = `opd-window-body ${this.cfg.bodyClass ?? ""}`;
			return el;
		}
		_replaceHTML(result, content) {
			if (this.mounted) return; // a view cuida das próprias atualizações
			content.replaceChildren(result);
			this.mounted = this.cfg.mount(result, this) ?? {};
		}
		async _preClose(options) {
			await super._preClose?.(options);
			try {
				this.mounted?.destroy?.();
			} catch (e) {
				console.error(`${MODULE_ID} |`, e);
			}
			this.cfg.onClose?.(this);
			open.delete(this.cfg.key);
		}
	};
	return _Cls;
}

/** Abre (ou traz para frente) a janela com essa chave. */
export function openWindow(cfg) {
	const key = cfg.key ?? cfg.id;
	const prev = open.get(key);
	if (prev?.rendered) {
		prev.bringToFront?.();
		return prev;
	}
	const Cls = cls();
	const app = new Cls({ ...cfg, key }, {
		id: `opd-${String(cfg.id ?? key).replace(/[^\w-]/g, "-")}`,
		position: { width: cfg.width ?? 900, height: cfg.height ?? 640 },
		window: { title: cfg.title, icon: cfg.icon, resizable: true },
		classes: ["opd-window", ...(cfg.classes ?? [])],
	});
	open.set(key, app);
	app.render({ force: true });
	return app;
}

export function getWindow(key) {
	return open.get(key) ?? null;
}
