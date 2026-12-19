/**
 * Quadro Investigativo no Foundry: cada quadro é um JournalEntry (pasta "Quadros
 * Investigativos") com o estado em flags.op-dossie.board. O mestre ativo é quem grava:
 * jogadores mandam operações pelo socket, o mestre confere (playerMayApply), aplica,
 * grava e devolve o estado novo para todos. Jogadores veem playerView (sem cards
 * escondidos nem o conteúdo de maletas fechadas).
 */
import { MODULE_ID, L, isActiveGM, esc } from "./constants.mjs";
import { openWindow, getWindow } from "./window.mjs";
import { onSocket, emitSocket } from "./socket.mjs";
import { applyOp, emptyBoard, sanitizeBoard, playerMayApply, playerView, importBoard } from "../logic/board.mjs";
import { mountBoard } from "../ui/board-view.mjs";

const FLAG = "board";
const FOLDER = () => L("board.folder", "Quadros Investigativos");
const DialogV2 = () => foundry.applications.api.DialogV2;
const saveTimers = new Map();
const pending = new Map(); // estado do mestre ainda não gravado, por quadro

const t = (k, f) => L(k, f);
const winKey = (id) => `board-${id}`;

export function isBoard(j) {
	return Boolean(j?.getFlag?.(MODULE_ID, FLAG));
}

export function listBoards() {
	return (game.journal?.contents ?? []).filter((j) => isBoard(j) && j.testUserPermission(game.user, "OBSERVER"));
}

function stateOf(j) {
	return pending.get(j.id) ?? sanitizeBoard(j.getFlag(MODULE_ID, FLAG) ?? {});
}

function canEdit(j, user = game.user) {
	if (user.isGM) return true;
	return j.getFlag(MODULE_ID, "playersEdit") !== false && j.testUserPermission(user, "OBSERVER");
}

async function folder() {
	const name = FOLDER();
	return game.folders.find((f) => f.type === "JournalEntry" && f.name === name) ?? Folder.create({ name, type: "JournalEntry", color: "#7a1f1f" });
}

export async function createBoard(name = null, { open = true, state = null } = {}) {
	if (!game.user.isGM) return ui.notifications.warn(L("board.gmOnly", "Só o mestre cria quadros."));
	const f = await folder();
	const nm = name || L("board.newName", "Quadro Investigativo");
	const s = state ? sanitizeBoard({ ...state, name: nm }) : emptyBoard(nm);
	const j = await JournalEntry.create({
		name: nm,
		folder: f.id,
		ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
		flags: { [MODULE_ID]: { [FLAG]: s, playersEdit: true } },
	});
	if (open) openBoard(j);
	return j;
}

/** Grava (com atraso, para juntar arrastos) e avisa os outros clientes. */
function commit(j, s) {
	pending.set(j.id, s);
	emitSocket("board", { action: "state", id: j.id, state: s });
	clearTimeout(saveTimers.get(j.id));
	saveTimers.set(
		j.id,
		setTimeout(async () => {
			const cur = pending.get(j.id);
			pending.delete(j.id);
			saveTimers.delete(j.id);
			try {
				await j.update({ [`flags.${MODULE_ID}.${FLAG}`]: cur }, { render: false, opdBoard: true });
			} catch (e) {
				console.error(`${MODULE_ID} | quadro`, e);
			}
		}, 700),
	);
}

/** O mestre ativo aplica uma operação (sua ou de um jogador). */
function gmApply(j, op, user) {
	const s0 = stateOf(j);
	if (!user.isGM && !playerMayApply(op, s0, { canEdit: canEdit(j, user) })) return;
	const s = applyOp(s0, op);
	commit(j, s);
	if (op?.type === "unlock") {
		const c = s.cards.find((x) => x.id === op.id);
		if (c?.lock?.open && !s0.cards.find((x) => x.id === op.id)?.lock?.open) Hooks.callAll("opDossie.boardUnlock", j, c, user);
	}
	const w = getWindow(winKey(j.id));
	if (w?.mounted?.setState && user.id !== game.user.id) w.mounted.setState(s);
}

/** Operação vinda de fora da janela (ex.: Escudo do Mestre mandando uma pista). */
export function pushOp(jOrId, op) {
	const j = typeof jOrId === "string" ? game.journal.get(jOrId) : jOrId;
	if (!j) return;
	if (isActiveGM()) {
		gmApply(j, op, game.user);
		getWindow(winKey(j.id))?.mounted?.setState?.(viewFor(stateOf(j)));
	} else emitSocket("board", { action: "op", id: j.id, op });
}

function viewFor(s) {
	return game.user.isGM ? s : playerView(s);
}

export function registerBoardSocket() {
	onSocket("board", (msg) => {
		const j = game.journal.get(msg.id);
		if (!j) return;
		if (msg.action === "op" && isActiveGM()) {
			const user = game.users.get(msg.from);
			if (user) gmApply(j, msg.op, user);
		} else if (msg.action === "state") {
			const w = getWindow(winKey(j.id));
			if (!game.user.isGM || !isActiveGM()) w?.mounted?.setState?.(viewFor(sanitizeBoard(msg.state)));
			if (game.user.isGM && !isActiveGM()) pending.delete(j.id);
		}
	});
	// Alguém abriu o quadro fora do socket (ex.: recarregou): manter a janela coerente.
	Hooks.on("updateJournalEntry", (j, change, options) => {
		if (options?.opdBoard || !foundry.utils.hasProperty(change, `flags.${MODULE_ID}.${FLAG}`)) return;
		const w = getWindow(winKey(j.id));
		if (w?.mounted?.setState && !pending.has(j.id)) w.mounted.setState(viewFor(stateOf(j)));
	});
}

async function upload(file) {
	const big = file.size > 1.5e6;
	if (game.user.can?.("FILES_UPLOAD")) {
		try {
			const FP = foundry.applications.apps.FilePicker.implementation;
			const dir = `worlds/${game.world.id}/op-dossie-board`;
			await FP.createDirectory("data", dir).catch(() => {});
			const named = new File([file], `${Date.now().toString(36)}-${file.name.replace(/[^\w.-]+/g, "_")}`, { type: file.type });
			const res = await FP.upload("data", dir, named, {}, { notify: false });
			if (res?.path) return res.path;
		} catch (e) {
			console.warn(`${MODULE_ID} | upload do quadro falhou, usando imagem embutida`, e);
		}
	}
	if (big) {
		ui.notifications.warn(L("board.tooBig", "Imagem grande demais (máx. 1,5 MB sem upload)."));
		return null;
	}
	return new Promise((res) => {
		const r = new FileReader();
		r.onload = () => res(r.result);
		r.onerror = () => res(null);
		r.readAsDataURL(file);
	});
}

/** Documento arrastado do Foundry (ator, diário, item, cena) vira card com link. */
async function dropData(raw) {
	let data;
	try {
		data = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!data?.uuid) return null;
	const doc = await fromUuid(data.uuid).catch(() => null);
	if (!doc) return null;
	const kind = { Actor: "actor", JournalEntry: "journal", JournalEntryPage: "journal", Item: "item" }[doc.documentName] ?? "note";
	const text = doc.documentName === "Actor" ? [doc.system?.class, doc.system?.NEX?.value != null ? `NEX ${doc.system.NEX.value}%` : ""].filter(Boolean).join(" · ") : "";
	return { kind, title: doc.name, img: doc.img ?? doc.thumbnail ?? doc.src ?? "", ref: doc.uuid, text, color: "#ffffff" };
}

async function openRef(uuid) {
	const doc = await fromUuid(uuid).catch(() => null);
	if (!doc) return ui.notifications.warn(L("board.refGone", "O documento ligado a este card não existe mais."));
	if (!doc.testUserPermission?.(game.user, "LIMITED")) return ui.notifications.warn(L("board.noPerm", "Você não tem permissão para abrir isso."));
	doc.sheet?.render(true);
}

function pickImage(cb) {
	const FP = foundry.applications.apps.FilePicker.implementation;
	new FP({ type: "image", callback: (p) => cb(p) }).render(true);
}

export function openBoard(jOrId) {
	const j = typeof jOrId === "string" ? game.journal.get(jOrId) : jOrId;
	if (!j || !isBoard(j)) return ui.notifications.warn(L("board.notFound", "Quadro não encontrado."));
	if (!j.testUserPermission(game.user, "OBSERVER")) return ui.notifications.warn(L("board.noPerm", "Você não tem permissão para abrir isso."));
	const edit = canEdit(j);
	return openWindow({
		key: winKey(j.id),
		id: winKey(j.id),
		title: `${L("board.title", "Quadro Investigativo")}: ${j.name}`,
		icon: "fas fa-thumbtack",
		width: Math.min(1280, window.innerWidth - 80),
		height: Math.min(860, window.innerHeight - 80),
		classes: ["opd-board-window"],
		mount: (el) =>
			mountBoard(el, {
				state: viewFor(stateOf(j)),
				isGM: game.user.isGM,
				canEdit: edit,
				t,
				onOp: (op) => {
					if (isActiveGM()) gmApply(j, op, game.user);
					else emitSocket("board", { action: "op", id: j.id, op });
				},
				onOpenRef: openRef,
				onUpload: upload,
				onDropData: dropData,
				promptImage: game.user.can?.("FILES_BROWSE") ? pickImage : null,
				onError: (m) => ui.notifications.error(m),
				onExport: (json) => foundry.utils.saveDataToFile(json, "application/json", `${j.name.replace(/[^\w-]+/g, "_")}.json`),
			}),
	});
}

/** Lista de quadros (com criar, renomear, liberar edição e importar para o mestre). */
export async function boardsDialog() {
	const boards = listBoards();
	const gm = game.user.isGM;
	const rows = boards
		.map(
			(j) => `<li class="opd-board-row" data-id="${j.id}">
        <a data-open><i class="fas fa-thumbtack"></i> ${esc(j.name)}</a>
        <span class="opd-muted">${stateOf(j).cards.length} ${esc(L("board.cards", "cards"))}</span>
        ${gm ? `<label class="opd-check"><input type="checkbox" data-edit ${j.getFlag(MODULE_ID, "playersEdit") !== false ? "checked" : ""}> ${esc(L("board.playersEdit", "Jogadores editam"))}</label>` : ""}
      </li>`,
		)
		.join("");
	const content = `<div class="opd-boards">
    <ul class="opd-board-list">${rows || `<li class="opd-muted">${esc(L("board.none", "Nenhum quadro ainda."))}</li>`}</ul>
    ${gm ? `<div class="opd-row"><input type="text" name="name" placeholder="${esc(L("board.newName", "Quadro Investigativo"))}"><input type="file" name="file" accept=".json" hidden></div>` : ""}
  </div>`;
	const buttons = [{ action: "close", label: L("close", "Fechar"), icon: "fas fa-times" }];
	if (gm) {
		buttons.unshift(
			{ action: "import", label: L("board.import", "Importar"), icon: "fas fa-file-import" },
			{ action: "create", label: L("board.create", "Novo quadro"), icon: "fas fa-plus", default: true },
		);
	}
	const res = await DialogV2().wait({
		window: { title: L("board.title", "Quadro Investigativo"), icon: "fas fa-thumbtack" },
		content,
		buttons: buttons.map((b) => ({ ...b, callback: (ev, btn, dlg) => ({ action: b.action, name: (dlg.element ?? dlg).querySelector?.("[name=name]")?.value }) })),
		render: (ev, dlg) => {
			const root = dlg.element ?? dlg;
			root.querySelectorAll("[data-open]").forEach((a) =>
				a.addEventListener("click", () => {
					openBoard(a.closest("[data-id]").dataset.id);
					dlg.close();
				}),
			);
			root.querySelectorAll("[data-edit]").forEach((c) =>
				c.addEventListener("change", () => game.journal.get(c.closest("[data-id]").dataset.id)?.setFlag(MODULE_ID, "playersEdit", c.checked)),
			);
		},
		rejectClose: false,
	});
	if (res?.action === "create") return createBoard(res.name);
	if (res?.action === "import") return importDialog();
	return null;
}

function importDialog() {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = ".json,application/json";
	input.addEventListener("change", async () => {
		const file = input.files?.[0];
		if (!file) return;
		try {
			const s = importBoard(await file.text());
			await createBoard(s.name, { state: s });
		} catch (e) {
			ui.notifications.error(`${L("board.importFail", "Não deu para importar")}: ${e.message}`);
		}
	});
	input.click();
}

/** Abrir quadro a partir do diário: botão no cabeçalho da folha e clique no diretório. */
export function registerBoardHooks() {
	registerBoardSocket();
	Hooks.on("renderJournalEntrySheet", (app, html) => {
		const j = app.document;
		if (!isBoard(j)) return;
		const root = html instanceof HTMLElement ? html : html?.[0];
		if (!root || root.querySelector(".opd-open-board")) return;
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "opd-open-board";
		btn.innerHTML = `<i class="fas fa-thumbtack"></i> ${esc(L("board.open", "Abrir quadro"))}`;
		btn.addEventListener("click", () => openBoard(j));
		(root.querySelector(".window-content") ?? root).prepend(btn);
	});
	Hooks.on("renderJournalDirectory", (app, html) => {
		const root = html instanceof HTMLElement ? html : html?.[0];
		if (!root || root.querySelector(".opd-boards-btn")) return;
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "opd-boards-btn";
		btn.innerHTML = `<i class="fas fa-thumbtack"></i> ${esc(L("board.title", "Quadro Investigativo"))}`;
		btn.addEventListener("click", () => boardsDialog());
		(root.querySelector(".header-actions, .directory-header .action-buttons") ?? root.querySelector(".directory-header") ?? root).append(btn);
	});
}
