/**
 * Criador de Ameaças (estilo C.R.I.S.): janela com o formulário, sugestões por VD,
 * prévia da ficha e criação do Actor "threat" igual às do bestiário (com Presença
 * Perturbadora, ações, enigma do medo e automação do Dossiê).
 */
import { MODULE_ID, L, esc } from "./constants.mjs";
import { openWindow } from "./window.mjs";
import { mountThreatCreator, formFromThreat } from "../ui/threat-view.mjs";
import { threatActorFromForm } from "../logic/creator.mjs";
import { THREATS, bookLabel } from "../logic/threat-data.mjs";

const DialogV2 = () => foundry.applications.api.DialogV2;

async function homebrewFolder() {
	const name = L("threat.folder", "Ameaças Criadas");
	return game.folders.find((f) => f.type === "Actor" && f.name === name) ?? Folder.create({ name, type: "Actor", color: "#5b1a6e" });
}

/** Escolher uma ameaça dos livros (ou do mundo) como ponto de partida. */
async function pickBase(cb) {
	const homebrew = game.actors.filter((a) => a.getFlag(MODULE_ID, "homebrew") && a.getFlag(MODULE_ID, "source"));
	const options = [
		...homebrew.map((a) => `<option value="actor:${a.id}">★ ${esc(a.name)}</option>`),
		...[...THREATS].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((t) => `<option value="book:${esc(t.id)}">${esc(t.name)} — VD ${t.vd} (${esc(bookLabel(t.book))})</option>`),
	].join("");
	const res = await DialogV2().wait({
		window: { title: L("threat.fromBook", "Partir de uma ameaça"), icon: "fas fa-book-skull" },
		content: `<div class="opd-pickbase"><input type="search" placeholder="${esc(L("search", "Buscar"))}…" data-q><select name="base" size="14">${options}</select></div>`,
		buttons: [
			{ action: "ok", label: L("ok", "Usar"), icon: "fas fa-check", default: true, callback: (ev, btn, dlg) => (dlg.element ?? dlg).querySelector("[name=base]")?.value },
			{ action: "cancel", label: L("cancel", "Cancelar") },
		],
		render: (ev, dlg) => {
			const root = dlg.element ?? dlg;
			const q = root.querySelector("[data-q]");
			const sel = root.querySelector("[name=base]");
			q?.addEventListener("input", () => {
				const s = q.value.toLowerCase();
				for (const o of sel.options) o.hidden = s && !o.textContent.toLowerCase().includes(s);
			});
		},
		rejectClose: false,
	});
	if (!res || res === "cancel") return cb(null);
	const [kind, id] = String(res).split(":");
	if (kind === "actor") {
		const src = game.actors.get(id)?.getFlag(MODULE_ID, "form");
		return cb(src ? { ...src, name: `${src.name} (cópia)` } : null);
	}
	const def = THREATS.find((t) => t.id === id);
	cb(def ? formFromThreat(def) : null);
}

export async function threatCreator(actor = null) {
	if (!game.user.isGM) return ui.notifications.warn(L("gmOnly", "Só o mestre pode fazer isso."));
	const editing = actor?.getFlag?.(MODULE_ID, "form") ? actor : null;
	return openWindow({
		key: editing ? `threat-${editing.id}` : "threat-creator",
		id: editing ? `threat-${editing.id}` : "threat-creator",
		title: editing ? `${L("threat.edit", "Editar ameaça")}: ${editing.name}` : L("threat.title", "Criar Ameaça"),
		icon: "fas fa-skull",
		width: 1100,
		height: 760,
		classes: ["opd-threat-window"],
		mount: (el, app) =>
			mountThreatCreator(el, {
				t: (k, f) => L(k, f),
				initial: editing ? editing.getFlag(MODULE_ID, "form") : null,
				editing: Boolean(editing),
				pickImage: (cb) => new foundry.applications.apps.FilePicker.implementation({ type: "image", callback: cb }).render(true),
				onImport: pickBase,
				onCancel: () => app.close(),
				onCreate: async (form) => {
					const data = threatActorFromForm(form, { img: form.img || "icons/svg/mystery-man.svg" });
					data.flags[MODULE_ID].form = form;
					if (form.img) foundry.utils.setProperty(data, "prototypeToken.texture.src", form.img);
					let doc;
					if (editing) {
						// Recria os itens e atualiza os dados, mantendo o mesmo Actor (tokens continuam ligados).
						await editing.deleteEmbeddedDocuments("Item", editing.items.map((i) => i.id));
						const { items, ...rest } = data;
						delete rest.folder;
						await editing.update(rest);
						await editing.createEmbeddedDocuments("Item", items ?? []);
						doc = editing;
					} else {
						data.folder = (await homebrewFolder()).id;
						doc = await Actor.create(data);
					}
					if (doc) {
						ui.notifications.info(L("threat.done", "Ameaça {name} pronta.", { name: doc.name }));
						doc.sheet?.render(true);
						app.close();
					}
				},
			}),
	});
}

/** Botão "Editar no criador" na ficha de ameaças feitas aqui. */
export function registerThreatCreatorHooks() {
	Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
		const a = app.document;
		if (!game.user.isGM || a?.documentName !== "Actor" || a.type !== "threat" || !a.getFlag(MODULE_ID, "form")) return;
		controls.push({ icon: "fas fa-pen-ruler", label: L("threat.edit", "Editar ameaça"), action: "opdEditThreat", onClick: () => threatCreator(a) });
	});
}
