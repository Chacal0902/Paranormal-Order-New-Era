/**
 * Quadro Investigativo: a parte visual (DOM puro, sem Foundry). A janela do Foundry
 * (scripts/foundry/board.mjs) monta esta view e liga as operações ao socket.
 *
 * Ferramentas: mover (V), fio (C), fita (T), marcador (M), lupa (L), lanterna (K),
 * luz negra (B), girar (R), nota nova (N), apagar (Del), desfazer (Ctrl+Z, mestre),
 * duplicar (Ctrl+D), enquadrar (0), minimapa (Shift+M).
 */
import { applyOp, newId, bounds, fitView, stringPath, COLORS, STRING_COLORS, SURFACES, LIGHTS, hashCode, exportBoard, importBoard } from "../logic/board.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TOOLS = [
	["select", "fa-arrow-pointer", "V"],
	["string", "fa-wave-square", "C"],
	["tape", "fa-tape", "T"],
	["mark", "fa-highlighter", "M"],
	["loupe", "fa-magnifying-glass", "L"],
	["flashlight", "fa-lightbulb", "K"],
	["blacklight", "fa-eye", "B"],
];

export function mountBoard(root, opts = {}) {
	const t = opts.t ?? ((k, f) => f);
	const isGM = Boolean(opts.isGM);
	const canEdit = opts.canEdit !== false;
	let state = opts.state ?? applyOp(null, { type: "noop" });
	let view = { ...(opts.view ?? state.view ?? { x: 0, y: 0, z: 1 }) };
	let tool = "select";
	let selected = new Set();
	let selectedLink = null;
	let stringFrom = null;
	let minimap = opts.minimap ?? true;
	const undo = [];
	const listeners = [];

	root.classList.add("opdb-root");
	root.innerHTML = `
  <div class="opdb" tabindex="0">
    <div class="opdb-toolbar">
      <div class="opdb-group">${TOOLS.map(([id, icon, key]) => `<button type="button" data-tool="${id}" title="${esc(t(`board.tool.${id}`, id))} (${key})"><i class="fas ${icon}"></i></button>`).join("")}</div>
      ${canEdit ? `<div class="opdb-group">
        <button type="button" data-add="note" title="${esc(t("board.addNote", "Nota"))} (N)"><i class="fas fa-note-sticky"></i></button>
        <button type="button" data-add="clue" title="${esc(t("board.addClue", "Pista"))}"><i class="fas fa-fingerprint"></i></button>
        <button type="button" data-add="photo" title="${esc(t("board.addPhoto", "Foto (link de imagem)"))}"><i class="fas fa-image"></i></button>
        ${isGM ? `<button type="button" data-add="lock" title="${esc(t("board.addLock", "Maleta com senha"))}"><i class="fas fa-briefcase"></i></button>` : ""}
      </div>` : ""}
      <div class="opdb-group">
        <select data-surface title="${esc(t("board.surface", "Superfície"))}" ${isGM ? "" : "disabled"}>${SURFACES.map((s) => `<option value="${s}">${esc(t(`board.surf.${s}`, s))}</option>`).join("")}</select>
        <select data-light title="${esc(t("board.light", "Iluminação"))}" ${isGM ? "" : "disabled"}>${LIGHTS.map((s) => `<option value="${s}">${esc(t(`board.lightMode.${s}`, s))}</option>`).join("")}</select>
      </div>
      <div class="opdb-group">
        <button type="button" data-zoom="-1" title="Zoom −"><i class="fas fa-magnifying-glass-minus"></i></button>
        <button type="button" data-zoom="1" title="Zoom +"><i class="fas fa-magnifying-glass-plus"></i></button>
        <button type="button" data-fit title="${esc(t("board.fit", "Enquadrar"))} (0)"><i class="fas fa-expand"></i></button>
        <button type="button" data-minimap title="${esc(t("board.minimap", "Minimapa"))} (Shift+M)"><i class="fas fa-map"></i></button>
        ${isGM ? `<button type="button" data-undo title="${esc(t("board.undo", "Desfazer"))} (Ctrl+Z)"><i class="fas fa-rotate-left"></i></button>` : ""}
        <button type="button" data-export title="${esc(t("board.export", "Exportar"))}"><i class="fas fa-file-export"></i></button>
        ${isGM ? `<button type="button" data-import title="${esc(t("board.import", "Importar"))}"><i class="fas fa-file-import"></i></button><input type="file" accept=".json,application/json" data-import-file hidden>` : ""}
      </div>
    </div>
    <div class="opdb-viewport">
      <div class="opdb-world">
        <svg class="opdb-strings" width="1" height="1" overflow="visible"></svg>
        <div class="opdb-cards"></div>
      </div>
      <div class="opdb-flash"></div>
      <div class="opdb-loupe"></div>
      <canvas class="opdb-minimap" width="180" height="130"></canvas>
      <div class="opdb-status"></div>
    </div>
    <aside class="opdb-edit"></aside>
  </div>`;

	const $ = (s) => root.querySelector(s);
	const shell = $(".opdb");
	const vp = $(".opdb-viewport");
	const world = $(".opdb-world");
	const svg = $(".opdb-strings");
	const layer = $(".opdb-cards");
	const flash = $(".opdb-flash");
	const loupe = $(".opdb-loupe");
	const mini = $(".opdb-minimap");
	const status = $(".opdb-status");
	const edit = $(".opdb-edit");

	const on = (el, ev, fn, o) => {
		el.addEventListener(ev, fn, o);
		listeners.push(() => el.removeEventListener(ev, fn, o));
	};

	/* ---------- estado ---------- */

	function emit(op) {
		if (!canEdit && op.type !== "unlock") return;
		if (isGM && op.type !== "unlock") {
			undo.push(state);
			if (undo.length > 60) undo.shift();
		}
		state = applyOp(state, op);
		render();
		opts.onOp?.(op);
	}

	/** Operação vinda de outro cliente. */
	function remote(op) {
		state = applyOp(state, op);
		render();
	}

	function setState(s) {
		state = s;
		render();
	}

	/* ---------- render ---------- */

	const card = (id) => state.cards.find((c) => c.id === id);

	function cardHtml(c) {
		const sel = selected.has(c.id) ? " selected" : "";
		const from = stringFrom === c.id ? " string-from" : "";
		const body =
			c.kind === "lock"
				? c.lock?.open
					? `<div class="opdb-text">${esc(c.text)}</div>`
					: `<div class="opdb-lock"><i class="fas fa-lock"></i><small>${esc(c.lock?.hint ?? "")}</small><form data-unlock="${c.id}"><input type="text" name="code" placeholder="${esc(t("board.code", "senha"))}" autocomplete="off"><button type="submit"><i class="fas fa-key"></i></button></form></div>`
				: `${c.img ? `<img src="${esc(c.img)}" draggable="false" alt="">` : ""}${c.text ? `<div class="opdb-text">${esc(c.text)}</div>` : ""}`;
		return `<div class="opdb-card kind-${c.kind}${sel}${from}${c.tape ? " taped" : ""}${c.hidden ? " gm-hidden" : ""}" data-id="${c.id}"
      style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;transform:rotate(${c.rot}deg);z-index:${c.z};--card:${esc(c.color)};${c.mark ? `--mark:${esc(c.mark)};` : ""}">
      ${c.pin ? `<span class="opdb-pin"></span>` : ""}${c.tape ? `<span class="opdb-tape"></span>` : ""}
      ${c.title ? `<header>${esc(c.title)}</header>` : ""}${body}
      ${c.secret ? `<div class="opdb-secret">${esc(c.secret)}</div>` : ""}
      ${c.ref ? `<i class="fas fa-link opdb-ref" title="${esc(t("board.openRef", "Clique duplo para abrir"))}"></i>` : ""}
      ${canEdit ? `<span class="opdb-resize"></span>` : ""}</div>`;
	}

	function render() {
		shell.dataset.surface = state.surface;
		shell.dataset.light = state.light;
		shell.dataset.tool = tool;
		$("select[data-surface]").value = state.surface;
		$("select[data-light]").value = state.light;
		for (const b of root.querySelectorAll("[data-tool]")) b.classList.toggle("active", b.dataset.tool === tool);
		$("[data-minimap]")?.classList.toggle("active", minimap);
		layer.innerHTML = state.cards.map(cardHtml).join("");
		const byId = new Map(state.cards.map((c) => [c.id, c]));
		svg.innerHTML = state.links
			.map((l) => {
				const a = byId.get(l.from), b = byId.get(l.to);
				if (!a || !b) return "";
				return `<path class="opdb-string${selectedLink === l.id ? " selected" : ""}" data-link="${l.id}" d="${stringPath(a, b)}" stroke="${esc(l.color)}"/>`;
			})
			.join("");
		applyView();
		renderEdit();
		status.textContent = `${state.cards.length} · ${state.links.length} · ${Math.round(view.z * 100)}%`;
	}

	function applyView() {
		world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
		drawMinimap();
	}

	function drawMinimap() {
		mini.style.display = minimap ? "" : "none";
		if (!minimap) return;
		const ctx = mini.getContext?.("2d");
		if (!ctx) return;
		const vw = vp.clientWidth || 800, vh = vp.clientHeight || 600;
		const box = bounds([...state.cards, { x: -view.x / view.z, y: -view.y / view.z, w: vw / view.z, h: vh / view.z }]);
		const s = Math.min(mini.width / Math.max(1, box.w), mini.height / Math.max(1, box.h));
		ctx.clearRect(0, 0, mini.width, mini.height);
		ctx.fillStyle = "rgba(0,0,0,.55)";
		ctx.fillRect(0, 0, mini.width, mini.height);
		for (const c of state.cards) {
			ctx.fillStyle = c.color || "#f6e27a";
			ctx.fillRect((c.x - box.x) * s, (c.y - box.y) * s, Math.max(2, c.w * s), Math.max(2, c.h * s));
		}
		ctx.strokeStyle = "#fff";
		ctx.strokeRect((-view.x / view.z - box.x) * s, (-view.y / view.z - box.y) * s, (vw / view.z) * s, (vh / view.z) * s);
		mini._map = { box, s };
	}

	function renderEdit() {
		const c = selected.size === 1 ? card([...selected][0]) : null;
		// Não apaga o que está sendo digitado quando chega estado de outro cliente.
		if (c && edit.dataset.card === c.id && edit.contains(root.ownerDocument?.activeElement)) return;
		edit.dataset.card = c?.id ?? "";
		if (!c || !canEdit) {
			edit.innerHTML = selectedLink && canEdit ? `<div class="opdb-edit-link"><label>${esc(t("board.stringColor", "Cor do fio"))}</label><div class="opdb-swatches">${STRING_COLORS.map((col) => `<button type="button" data-link-color="${col}" style="background:${col}"></button>`).join("")}</div><button type="button" data-unlink><i class="fas fa-scissors"></i> ${esc(t("board.cut", "Cortar fio"))}</button></div>` : "";
			edit.classList.toggle("open", Boolean(edit.innerHTML));
			return;
		}
		edit.classList.add("open");
		edit.innerHTML = `
      <label>${esc(t("board.cardTitle", "Título"))}<input type="text" data-f="title" value="${esc(c.title)}"></label>
      <label>${esc(t("board.text", "Texto"))}<textarea data-f="text" rows="5">${esc(c.text)}</textarea></label>
      <label>${esc(t("board.image", "Imagem (URL)"))}<input type="text" data-f="img" value="${esc(c.img)}"></label>
      <div class="opdb-swatches">${COLORS.map((col) => `<button type="button" data-color="${col}" style="background:${col}" class="${c.color === col ? "on" : ""}"></button>`).join("")}</div>
      ${isGM ? `<label>${esc(t("board.secret", "Tinta invisível (luz negra)"))}<textarea data-f="secret" rows="2">${esc(c.secret)}</textarea></label>
      <label class="opdb-check"><input type="checkbox" data-f="hidden" ${c.hidden ? "checked" : ""}> ${esc(t("board.hidden", "Escondido dos jogadores"))}</label>
      ${c.kind === "lock" ? `<label>${esc(t("board.lockHint", "Dica da senha"))}<input type="text" data-lock="hint" value="${esc(c.lock?.hint ?? "")}"></label><label>${esc(t("board.lockCode", "Nova senha"))}<input type="text" data-lock="code" value=""></label><label class="opdb-check"><input type="checkbox" data-lock="open" ${c.lock?.open ? "checked" : ""}> ${esc(t("board.lockOpen", "Aberta"))}</label>` : ""}` : ""}
      <div class="opdb-row">
        <button type="button" data-rot="-15" title="↺"><i class="fas fa-rotate-left"></i></button>
        <button type="button" data-rot="15" title="↻"><i class="fas fa-rotate-right"></i></button>
        <button type="button" data-dup title="Ctrl+D"><i class="fas fa-clone"></i></button>
        <button type="button" data-del title="Del"><i class="fas fa-trash"></i></button>
      </div>`;
	}

	/* ---------- coordenadas ---------- */

	function toWorld(clientX, clientY) {
		const r = vp.getBoundingClientRect();
		return { x: (clientX - r.left - view.x) / view.z, y: (clientY - r.top - view.y) / view.z };
	}

	function zoomAt(factor, clientX, clientY) {
		const r = vp.getBoundingClientRect();
		const px = (clientX ?? r.left + r.width / 2) - r.left, py = (clientY ?? r.top + r.height / 2) - r.top;
		const z = Math.min(4, Math.max(0.1, view.z * factor));
		view = { z, x: px - ((px - view.x) / view.z) * z, y: py - ((py - view.y) / view.z) * z };
		applyView();
		status.textContent = `${state.cards.length} · ${state.links.length} · ${Math.round(view.z * 100)}%`;
		opts.onView?.(view);
	}

	function fit() {
		view = fitView(bounds(state.cards), vp.clientWidth || 800, vp.clientHeight || 600);
		applyView();
		opts.onView?.(view);
	}

	/* ---------- criação ---------- */

	function addCard(kind, patch = {}, at = null) {
		const p = at ?? toWorld(vp.getBoundingClientRect().left + (vp.clientWidth || 800) / 2, vp.getBoundingClientRect().top + (vp.clientHeight || 600) / 2);
		const base = { note: { w: 200, h: 150, color: COLORS[0] }, clue: { w: 220, h: 160, color: COLORS[6], title: t("board.clue", "Pista") }, photo: { w: 220, h: 200, color: "#ffffff" }, lock: { w: 220, h: 170, color: "#6b4f2a", title: t("board.case", "Maleta"), lock: { hash: hashCode("1234"), hint: "", open: false } }, image: { w: 240, h: 220, color: "#ffffff" } }[kind] ?? { w: 200, h: 150 };
		const id = newId("c");
		emit({ type: "add", card: { id, kind, x: Math.round(p.x - base.w / 2), y: Math.round(p.y - base.h / 2), rot: Math.round(Math.random() * 6 - 3), ...base, ...patch } });
		selected = new Set([id]);
		render();
		return id;
	}

	function duplicate() {
		for (const id of [...selected]) {
			const c = card(id);
			if (c) emit({ type: "add", card: { ...c, id: newId("c"), x: c.x + 24, y: c.y + 24 } });
		}
	}

	function removeSelected() {
		if (selectedLink) {
			emit({ type: "unlink", id: selectedLink });
			selectedLink = null;
			return;
		}
		for (const id of [...selected]) emit({ type: "remove", id });
		selected.clear();
		render();
	}

	/* ---------- ponteiro ---------- */

	let drag = null;

	on(vp, "pointerdown", (ev) => {
		shell.focus({ preventScroll: true });
		const cardEl = ev.target.closest?.(".opdb-card");
		const linkEl = ev.target.closest?.("[data-link]");
		if (ev.target.closest?.("form[data-unlock]") || ev.target.closest?.(".opdb-minimap")) return;
		if (linkEl && tool === "select") {
			selectedLink = linkEl.dataset.link;
			selected.clear();
			render();
			return;
		}
		if (!cardEl) {
			selected.clear();
			selectedLink = null;
			stringFrom = null;
			drag = { kind: "pan", sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
			vp.setPointerCapture?.(ev.pointerId);
			render();
			return;
		}
		const id = cardEl.dataset.id;
		const c = card(id);
		if (!c) return;
		if (tool === "string" && canEdit) {
			if (!stringFrom) stringFrom = id;
			else if (stringFrom !== id) {
				emit({ type: "link", link: { id: newId("l"), from: stringFrom, to: id, color: STRING_COLORS[0] } });
				stringFrom = null;
			}
			render();
			return;
		}
		if (tool === "tape" && canEdit) return emit({ type: "update", id, patch: { tape: !c.tape, pin: c.tape ? true : c.pin } });
		if (tool === "mark" && canEdit) {
			const order = ["", "#ffeb3b", "#ff5252", "#69f0ae", "#40c4ff"];
			return emit({ type: "update", id, patch: { mark: order[(order.indexOf(c.mark) + 1) % order.length] } });
		}
		if (tool !== "select") return;
		if (ev.shiftKey) selected.has(id) ? selected.delete(id) : selected.add(id);
		else if (!selected.has(id)) selected = new Set([id]);
		selectedLink = null;
		const resize = ev.target.classList.contains("opdb-resize");
		if (!canEdit) return render();
		const start = [...selected].map((sid) => ({ id: sid, x: card(sid).x, y: card(sid).y }));
		drag = { kind: resize ? "resize" : "move", id, sx: ev.clientX, sy: ev.clientY, start, w: c.w, h: c.h, moved: false };
		vp.setPointerCapture?.(ev.pointerId);
		if (c.z < Math.max(...state.cards.map((x) => x.z))) emit({ type: "front", id });
		else render();
	});

	on(vp, "pointermove", (ev) => {
		updateLights(ev);
		if (!drag) return;
		const dx = (ev.clientX - drag.sx) / (drag.kind === "pan" ? 1 : view.z);
		const dy = (ev.clientY - drag.sy) / (drag.kind === "pan" ? 1 : view.z);
		if (drag.kind === "pan") {
			view = { ...view, x: drag.vx + dx, y: drag.vy + dy };
			applyView();
			return;
		}
		drag.moved = drag.moved || Math.abs(dx) + Math.abs(dy) > 2;
		if (drag.kind === "move") {
			for (const s of drag.start) {
				const el = layer.querySelector(`[data-id="${s.id}"]`);
				if (el) {
					el.style.left = `${s.x + dx}px`;
					el.style.top = `${s.y + dy}px`;
				}
			}
		} else {
			const el = layer.querySelector(`[data-id="${drag.id}"]`);
			if (el) {
				el.style.width = `${Math.max(60, drag.w + dx)}px`;
				el.style.height = `${Math.max(40, drag.h + dy)}px`;
			}
		}
	});

	on(vp, "pointerup", (ev) => {
		if (!drag) return;
		const d = drag;
		drag = null;
		if (d.kind === "pan") return opts.onView?.(view);
		if (!d.moved) return;
		const dx = Math.round((ev.clientX - d.sx) / view.z), dy = Math.round((ev.clientY - d.sy) / view.z);
		if (d.kind === "move") for (const s of d.start) emit({ type: "update", id: s.id, patch: { x: s.x + dx, y: s.y + dy } });
		else emit({ type: "update", id: d.id, patch: { w: Math.max(60, d.w + dx), h: Math.max(40, d.h + dy) } });
	});

	on(vp, "dblclick", (ev) => {
		const el = ev.target.closest?.(".opdb-card");
		if (el) {
			const c = card(el.dataset.id);
			if (c?.ref) opts.onOpenRef?.(c.ref, c);
		} else if (canEdit && tool === "select") addCard("note", {}, toWorld(ev.clientX, ev.clientY));
	});

	on(vp, "wheel", (ev) => {
		ev.preventDefault();
		zoomAt(ev.deltaY < 0 ? 1.1 : 1 / 1.1, ev.clientX, ev.clientY);
	}, { passive: false });

	on(mini, "pointerdown", (ev) => {
		const m = mini._map;
		if (!m) return;
		const r = mini.getBoundingClientRect();
		const wx = m.box.x + (ev.clientX - r.left) / m.s, wy = m.box.y + (ev.clientY - r.top) / m.s;
		view = { ...view, x: (vp.clientWidth || 800) / 2 - wx * view.z, y: (vp.clientHeight || 600) / 2 - wy * view.z };
		applyView();
	});

	/* ---------- lanterna, luz negra e lupa ---------- */

	function updateLights(ev) {
		const r = vp.getBoundingClientRect();
		const x = ev.clientX - r.left, y = ev.clientY - r.top;
		shell.style.setProperty("--mx", `${x}px`);
		shell.style.setProperty("--my", `${y}px`);
		if (tool === "blacklight") {
			for (const el of layer.querySelectorAll(".opdb-card")) {
				const b = el.getBoundingClientRect();
				const near = Math.hypot(b.left + b.width / 2 - ev.clientX, b.top + b.height / 2 - ev.clientY) < 150 + Math.max(b.width, b.height) / 2;
				el.classList.toggle("revealed", near);
			}
		}
		if (tool === "loupe") {
			const under = document.elementFromPoint?.(ev.clientX, ev.clientY)?.closest?.(".opdb-card");
			loupe.style.left = `${x - 90}px`;
			loupe.style.top = `${y - 90}px`;
			loupe.innerHTML = "";
			if (under) {
				const b = under.getBoundingClientRect();
				const clone = under.cloneNode(true);
				const k = 2.2;
				clone.style.left = `${90 - (ev.clientX - b.left) * k}px`;
				clone.style.top = `${90 - (ev.clientY - b.top) * k}px`;
				clone.style.transform = `scale(${k * view.z})`;
				clone.style.transformOrigin = "0 0";
				clone.style.width = `${under.offsetWidth}px`;
				clone.style.height = `${under.offsetHeight}px`;
				loupe.append(clone);
			}
		}
	}

	/* ---------- barra, editor e atalhos ---------- */

	on(root, "click", (ev) => {
		const b = ev.target.closest?.("button");
		if (!b || !root.contains(b)) return;
		if (b.dataset.tool) {
			tool = b.dataset.tool;
			stringFrom = null;
			if (tool !== "blacklight") layer.querySelectorAll(".revealed").forEach((e) => e.classList.remove("revealed"));
			loupe.innerHTML = "";
			render();
		} else if (b.dataset.add) {
			if (b.dataset.add === "photo") {
				const url = opts.promptImage ? null : globalThis.prompt?.(t("board.imageUrl", "Endereço da imagem"), "");
				if (opts.promptImage) opts.promptImage((u) => u && addCard("photo", { img: u }));
				else if (url) addCard("photo", { img: url });
			} else addCard(b.dataset.add);
		} else if (b.dataset.zoom) zoomAt(Number(b.dataset.zoom) > 0 ? 1.2 : 1 / 1.2);
		else if ("fit" in b.dataset) fit();
		else if ("minimap" in b.dataset) {
			minimap = !minimap;
			render();
		} else if ("undo" in b.dataset) doUndo();
		else if ("export" in b.dataset) opts.onExport ? opts.onExport(exportBoard(state)) : download(exportBoard(state));
		else if ("import" in b.dataset) $("[data-import-file]")?.click();
		else if (b.dataset.color) emit({ type: "update", id: [...selected][0], patch: { color: b.dataset.color } });
		else if (b.dataset.rot) for (const id of selected) emit({ type: "update", id, patch: { rot: ((card(id)?.rot ?? 0) + Number(b.dataset.rot)) % 180 } });
		else if ("dup" in b.dataset) duplicate();
		else if ("del" in b.dataset) removeSelected();
		else if (b.dataset.linkColor && selectedLink) {
			const l = state.links.find((x) => x.id === selectedLink);
			if (l) {
				emit({ type: "unlink", id: l.id });
				emit({ type: "link", link: { ...l, color: b.dataset.linkColor } });
			}
		} else if ("unlink" in b.dataset) removeSelected();
	});

	on(root, "change", async (ev) => {
		const el = ev.target;
		if (el.matches("select[data-surface]")) emit({ type: "surface", value: el.value });
		else if (el.matches("select[data-light]")) emit({ type: "light", value: el.value });
		else if (el.matches("[data-f]")) {
			const id = [...selected][0];
			emit({ type: "update", id, patch: { [el.dataset.f]: el.type === "checkbox" ? el.checked : el.value } });
		} else if (el.matches("[data-lock]")) {
			const c = card([...selected][0]);
			if (!c) return;
			const lock = { ...c.lock };
			if (el.dataset.lock === "code") {
				if (!el.value) return;
				lock.hash = hashCode(el.value);
				lock.open = false;
			} else if (el.dataset.lock === "open") lock.open = el.checked;
			else lock.hint = el.value;
			emit({ type: "update", id: c.id, patch: { lock } });
		} else if (el.matches("[data-import-file]") && el.files?.[0]) {
			try {
				const st = importBoard(await el.files[0].text());
				emit({ type: "replace", state: st });
			} catch (e) {
				opts.onError?.(e.message);
			}
			el.value = "";
		}
	});

	on(root, "submit", (ev) => {
		const f = ev.target.closest?.("form[data-unlock]");
		if (!f) return;
		ev.preventDefault();
		const code = f.querySelector("[name=code]")?.value ?? "";
		const c = card(f.dataset.unlock);
		const ok = c?.lock && hashCode(code) === c.lock.hash;
		if (ok) emit({ type: "unlock", id: c.id, code });
		else {
			f.classList.remove("shake");
			void f.offsetWidth;
			f.classList.add("shake");
		}
	});

	on(shell, "keydown", (ev) => {
		if (ev.target.matches?.("input, textarea, select")) return;
		const k = ev.key.toLowerCase();
		if ((ev.ctrlKey || ev.metaKey) && k === "z") {
			ev.preventDefault();
			return doUndo();
		}
		if ((ev.ctrlKey || ev.metaKey) && k === "d") {
			ev.preventDefault();
			return duplicate();
		}
		if (k === "delete" || k === "backspace") return canEdit && removeSelected();
		if (k === "escape") {
			selected.clear();
			stringFrom = null;
			tool = "select";
			return render();
		}
		if (k === "0") return fit();
		if (k === "m" && ev.shiftKey) {
			minimap = !minimap;
			return render();
		}
		if (k === "n" && canEdit) return addCard("note");
		if (k === "r" && canEdit) {
			for (const id of selected) emit({ type: "update", id, patch: { rot: ((card(id)?.rot ?? 0) + 15) % 180 } });
			return;
		}
		const map = { v: "select", c: "string", t: "tape", m: "mark", l: "loupe", k: "flashlight", b: "blacklight" };
		if (map[k]) {
			tool = map[k];
			stringFrom = null;
			loupe.innerHTML = "";
			render();
		}
	});

	function doUndo() {
		if (!isGM || !undo.length) return;
		const prev = undo.pop();
		state = applyOp(state, { type: "replace", state: prev });
		render();
		opts.onOp?.({ type: "replace", state: prev });
	}

	/* ---------- soltar arquivos e documentos ---------- */

	on(vp, "dragover", (ev) => {
		if (canEdit) ev.preventDefault();
	});
	on(vp, "drop", async (ev) => {
		if (!canEdit) return;
		ev.preventDefault();
		const at = toWorld(ev.clientX, ev.clientY);
		const file = ev.dataTransfer?.files?.[0];
		if (file && /^image\//.test(file.type)) {
			const url = opts.onUpload ? await opts.onUpload(file) : await readDataUrl(file);
			if (url) addCard("image", { img: url, title: file.name.replace(/\.[^.]+$/, "") }, at);
			return;
		}
		const raw = ev.dataTransfer?.getData?.("text/plain");
		if (!raw) return;
		const resolved = opts.onDropData ? await opts.onDropData(raw) : null;
		if (resolved) addCard(resolved.kind ?? "note", resolved, at);
		else if (/^https?:\/\/\S+\.(png|jpe?g|webp|gif|svg)/i.test(raw)) addCard("photo", { img: raw.trim() }, at);
		else addCard("note", { text: raw.slice(0, 2000) }, at);
	});

	function readDataUrl(file) {
		if (file.size > 1.5e6) {
			opts.onError?.(t("board.tooBig", "Imagem grande demais (máx. 1,5 MB sem upload)."));
			return null;
		}
		return new Promise((res) => {
			const r = new FileReader();
			r.onload = () => res(r.result);
			r.onerror = () => res(null);
			r.readAsDataURL(file);
		});
	}

	function download(json) {
		const a = document.createElement("a");
		a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
		a.download = `${(state.name || "quadro").replace(/[^\w-]+/g, "_")}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	render();
	if (!opts.view && state.cards.length) requestAnimationFrame?.(() => fit());

	return {
		get state() {
			return state;
		},
		get view() {
			return view;
		},
		get selected() {
			return [...selected];
		},
		emit,
		remote,
		setState,
		setTool(x) {
			tool = x;
			render();
		},
		addCard,
		fit,
		select(ids) {
			selected = new Set(ids);
			render();
		},
		destroy() {
			listeners.forEach((f) => f());
			root.innerHTML = "";
		},
	};
}
