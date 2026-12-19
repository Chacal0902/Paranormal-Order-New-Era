/**
 * Criação de Agente no estilo do C.R.I.S.: Atributos → Origem → Classe → Toques Finais,
 * com prévia ao vivo (PV, PE, SAN, Defesa e perícias). DOM puro: a janela do Foundry
 * (scripts/foundry/wizard.mjs) passa as origens, classes e trilhas dos compêndios.
 */
import { ATTRS, validateAttributes, attributeIncreases, previewStats, classFreeSkills, CLASS_STATS } from "../logic/creator.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const STEPS = ["attributes", "origin", "class", "finish"];
const ATTR_ICON = { dex: "fa-person-running", str: "fa-hand-fist", int: "fa-brain", pre: "fa-eye", vit: "fa-heart-pulse" };
const ATTR_NAME = { dex: "Agilidade", str: "Força", int: "Intelecto", pre: "Presença", vit: "Vigor" };

export function emptyForm() {
	return { name: "", player: "", nex: 5, attrs: { dex: 1, str: 1, int: 1, pre: 1, vit: 1 }, origin: "", originPicks: {}, cls: "", classPicks: {}, free: [], trilha: "", affinity: "", appearance: "", personality: "", history: "", goal: "", img: "", professionName: "" };
}

/** Perícias da origem resolvidas: chave fixa, escolha (array) ou "any". */
export function originSkills(origin, picks = {}) {
	if (!origin) return [];
	return (origin.skills ?? []).map((s, i) => (typeof s === "string" && s !== "any" ? s : picks[i] || null)).filter(Boolean);
}

export function classSkills(cls, picks = {}) {
	const c = CLASS_STATS[cls];
	if (!c) return [];
	return (c.skills.fixed ?? []).map((s, i) => (Array.isArray(s) ? picks[i] || null : s)).filter(Boolean);
}

/** Valida um passo; devolve lista de erros (vazia = ok). */
export function stepErrors(step, form, ctx = {}) {
	const errors = [];
	if (step === "attributes") {
		const v = validateAttributes(form.attrs, { nex: form.nex });
		errors.push(...v.errors);
		if (v.left > 0) errors.push(`Ainda há ${v.left} ponto(s) para distribuir.`);
	}
	if (step === "origin") {
		const o = ctx.origins?.find((x) => x.id === form.origin);
		if (!o) errors.push("Escolha uma origem.");
		else {
			(o.skills ?? []).forEach((s, i) => {
				if ((Array.isArray(s) || s === "any") && !form.originPicks?.[i]) errors.push("Escolha as perícias da origem.");
			});
			const got = originSkills(o, form.originPicks);
			if (new Set(got).size !== got.length) errors.push("A origem não pode treinar a mesma perícia duas vezes.");
		}
	}
	if (step === "class") {
		if (!CLASS_STATS[form.cls]) errors.push("Escolha uma classe.");
		else {
			const c = CLASS_STATS[form.cls];
			(c.skills.fixed ?? []).forEach((s, i) => {
				if (Array.isArray(s) && !form.classPicks?.[i]) errors.push("Escolha as perícias da classe.");
			});
			const need = freeNeeded(form, ctx);
			if ((form.free ?? []).length > need) errors.push(`Perícias livres demais (${form.free.length}/${need}).`);
			if ((form.free ?? []).length < need && (ctx.skillKeys?.length ?? 99) > trainedList(form, ctx).length) errors.push(`Escolha ${need - form.free.length} perícia(s) livre(s).`);
			if (Number(form.nex) >= 10 && ctx.requireTrilha && !form.trilha) errors.push("Escolha uma trilha (NEX 10% ou mais).");
		}
	}
	if (step === "finish" && !String(form.name ?? "").trim()) errors.push("Dê um nome ao agente.");
	return [...new Set(errors)];
}

/** Livres = classe + Intelecto, mais uma para cada perícia fixa da classe que já veio da origem. */
export function freeNeeded(form, ctx = {}) {
	const c = CLASS_STATS[form.cls];
	if (!c) return 0;
	const o = ctx.origins?.find((x) => x.id === form.origin);
	const fromOrigin = new Set(originSkills(o, form.originPicks));
	const dupes = (c.skills.fixed ?? []).filter((x) => (Array.isArray(x) ? false : fromOrigin.has(x))).length;
	return classFreeSkills(form.cls, form.attrs?.int) + dupes;
}

export function trainedList(form, ctx = {}) {
	const o = ctx.origins?.find((x) => x.id === form.origin);
	return [...new Set([...originSkills(o, form.originPicks), ...classSkills(form.cls, form.classPicks), ...(form.free ?? [])])];
}

export function mountWizard(root, opts = {}) {
	const t = opts.t ?? ((k, f) => f);
	const origins = opts.origins ?? [];
	const classes = opts.classes ?? Object.entries(CLASS_STATS).map(([key, c]) => ({ key, name: c.name, trilhas: [] }));
	const labels = opts.skillLabels ?? {};
	const skillKeys = opts.skillKeys ?? Object.keys(labels);
	const affinities = opts.affinities ?? [];
	const ctx = { origins, skillKeys, requireTrilha: opts.requireTrilha ?? false };
	const form = { ...emptyForm(), ...(opts.initial ?? {}) };
	let step = 0;
	let originFilter = "";
	let busy = false;
	const L = (k) => labels[k] ?? k;

	root.classList.add("opdw-root");

	function render() {
		const cur = STEPS[step];
		const errs = stepErrors(cur, form, ctx);
		root.innerHTML = `
    <div class="opdw">
      <ol class="opdw-steps">${STEPS.map((s, i) => `<li class="${i === step ? "active" : ""} ${i < step ? "done" : ""}" data-goto="${i}"><span>${i + 1}</span>${esc(t(`wizard.step.${s}`, { attributes: "Atributos", origin: "Origem", class: "Classe", finish: "Toques Finais" }[s]))}</li>`).join("")}</ol>
      <div class="opdw-main">
        <section class="opdw-body" data-step="${cur}">${body(cur)}</section>
        <aside class="opdw-preview">${preview()}</aside>
      </div>
      <footer class="opdw-foot">
        <div class="opdw-errors">${errs.map((e) => `<span><i class="fas fa-triangle-exclamation"></i> ${esc(e)}</span>`).join("")}</div>
        <button type="button" data-cancel>${esc(t("cancel", "Cancelar"))}</button>
        ${step > 0 ? `<button type="button" data-prev><i class="fas fa-arrow-left"></i> ${esc(t("wizard.prev", "Voltar"))}</button>` : ""}
        ${step < STEPS.length - 1 ? `<button type="button" data-next ${errs.length ? "disabled" : ""}>${esc(t("wizard.next", "Próximo"))} <i class="fas fa-arrow-right"></i></button>` : `<button type="button" class="opdw-create" data-finish ${errs.length || busy ? "disabled" : ""}><i class="fas fa-id-card"></i> ${esc(t("wizard.create", "Criar agente"))}</button>`}
      </footer>
    </div>`;
	}

	function body(cur) {
		if (cur === "attributes") {
			const v = validateAttributes(form.attrs, { nex: form.nex });
			const cap = attributeIncreases(form.nex) ? 5 : 3;
			return `
      <h2>${esc(t("wizard.attrTitle", "Distribua seus atributos"))}</h2>
      <p class="opdw-hint">${esc(t("wizard.attrHint", "Todos começam em 1. Você tem 4 pontos; pode reduzir um atributo para 0 para ganhar mais 1. Máximo 3 na criação; +1 em NEX 20%, 50%, 80% e 95%."))}</p>
      <div class="opdw-nex"><label>NEX <input type="number" name="nex" min="0" max="99" step="5" value="${esc(form.nex)}"> %</label>
        <span class="opdw-points ${v.left < 0 ? "bad" : v.left === 0 ? "ok" : ""}">${esc(t("wizard.points", "Pontos"))}: <b>${v.left}</b> / ${v.budget}</span></div>
      <div class="opdw-attrs">${ATTRS.map(
				(a) => `<div class="opdw-attr" data-attr="${a}">
          <i class="fas ${ATTR_ICON[a]}"></i><span class="opdw-attr-name">${esc(t(`attr.${a}`, ATTR_NAME[a]))}</span>
          <div class="opdw-attr-ctl"><button type="button" data-dec="${a}" ${form.attrs[a] <= 0 ? "disabled" : ""}>−</button><b>${form.attrs[a]}</b><button type="button" data-inc="${a}" ${form.attrs[a] >= cap ? "disabled" : ""}>+</button></div>
        </div>`,
			).join("")}</div>`;
		}
		if (cur === "origin") {
			const f = originFilter.toLowerCase();
			const groups = {};
			for (const o of origins.filter((o) => !f || o.name.toLowerCase().includes(f))) (groups[o.source || ""] ??= []).push(o);
			const sel = origins.find((o) => o.id === form.origin);
			return `
      <h2>${esc(t("wizard.originTitle", "Escolha sua origem"))}</h2>
      <input type="search" class="opdw-search" data-filter placeholder="${esc(t("search", "Buscar"))}…" value="${esc(originFilter)}">
      <div class="opdw-split">
        <div class="opdw-list">${Object.entries(groups)
					.map(([g, list]) => `${g ? `<h4>${esc(g)}</h4>` : ""}${list.map((o) => `<button type="button" class="opdw-pick ${o.id === form.origin ? "on" : ""}" data-origin="${esc(o.id)}">${esc(o.name)}</button>`).join("")}`)
					.join("") || `<p class="opdw-hint">${esc(t("wizard.noOrigins", "Nenhuma origem encontrada."))}</p>`}</div>
        <div class="opdw-detail">${sel ? originDetail(sel) : `<p class="opdw-hint">${esc(t("wizard.pickOrigin", "Clique numa origem para ver os detalhes."))}</p>`}</div>
      </div>`;
		}
		if (cur === "class") {
			const c = classes.find((x) => x.key === form.cls);
			return `
      <h2>${esc(t("wizard.classTitle", "Escolha sua classe"))}</h2>
      <div class="opdw-classes">${classes
				.map((x) => {
					const s = CLASS_STATS[x.key];
					return `<button type="button" class="opdw-class ${x.key === form.cls ? "on" : ""}" data-cls="${x.key}">
            <b>${esc(x.name)}</b>
            ${s ? `<small>PV ${s.hpInitial}+Vig · PE ${s.peInitial}+Pre · SAN ${s.sanInitial}</small>` : ""}
          </button>`;
				})
				.join("")}</div>
      ${c ? classDetail(c) : ""}`;
		}
		const affinityRow = affinities.length
			? `<label>${esc(t("wizard.affinity", "Afinidade"))}<select name="affinity"><option value="">—</option>${affinities.map(([k, n]) => `<option value="${esc(k)}" ${form.affinity === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`
			: "";
		return `
      <h2>${esc(t("wizard.finishTitle", "Toques finais"))}</h2>
      <div class="opdw-finish">
        <div class="opdw-portrait" data-img title="${esc(t("wizard.pickImg", "Escolher imagem"))}">${form.img ? `<img src="${esc(form.img)}" alt="">` : `<i class="fas fa-user-secret"></i>`}</div>
        <div class="opdw-fields">
          <label>${esc(t("wizard.name", "Nome do agente"))}<input type="text" name="name" value="${esc(form.name)}" maxlength="80"></label>
          <label>${esc(t("wizard.player", "Jogador"))}<input type="text" name="player" value="${esc(form.player)}" maxlength="80"></label>
          ${affinityRow}
          ${trainedList(form, ctx).includes("profession") ? `<label>${esc(t("wizard.profession", "Profissão"))}<input type="text" name="professionName" value="${esc(form.professionName)}"></label>` : ""}
        </div>
      </div>
      <label class="opdw-area">${esc(t("wizard.appearance", "Aparência"))}<textarea name="appearance" rows="2">${esc(form.appearance)}</textarea></label>
      <label class="opdw-area">${esc(t("wizard.personality", "Personalidade"))}<textarea name="personality" rows="2">${esc(form.personality)}</textarea></label>
      <label class="opdw-area">${esc(t("wizard.history", "Histórico"))}<textarea name="history" rows="3">${esc(form.history)}</textarea></label>
      <label class="opdw-area">${esc(t("wizard.goal", "Objetivo"))}<textarea name="goal" rows="2">${esc(form.goal)}</textarea></label>`;
	}

	function skillSelect(name, options, value, taken) {
		return `<select data-${name}><option value="">—</option>${options
			.map((k) => `<option value="${esc(k)}" ${k === value ? "selected" : ""} ${taken.has(k) && k !== value ? "disabled" : ""}>${esc(L(k))}</option>`)
			.join("")}</select>`;
	}

	function originDetail(o) {
		const taken = new Set(originSkills(o, form.originPicks));
		const rows = (o.skills ?? [])
			.map((s, i) => {
				if (typeof s === "string" && s !== "any") return `<li><i class="fas fa-check"></i> ${esc(L(s))}</li>`;
				const opts = s === "any" ? skillKeys : s;
				return `<li>${skillSelect(`opick="${i}"`, opts, form.originPicks[i], taken)}</li>`;
			})
			.join("");
		return `<h3>${esc(o.name)}</h3>${o.source ? `<p class="opdw-src">${esc(o.source)}</p>` : ""}
      <h4>${esc(t("wizard.trained", "Perícias treinadas"))}</h4><ul class="opdw-skills">${rows || `<li class="opdw-hint">—</li>`}</ul>
      ${o.power ? `<h4>${esc(o.power.name)}${o.power.cost ? ` (${esc(o.power.cost)} PE)` : ""}</h4><p>${esc(o.power.text)}</p>` : ""}
      ${o.desc ? `<div class="opdw-desc">${o.desc}</div>` : ""}`;
	}

	function classDetail(c) {
		const s = CLASS_STATS[c.key];
		const o = origins.find((x) => x.id === form.origin);
		const fromOrigin = new Set(originSkills(o, form.originPicks));
		const fixed = (s.skills.fixed ?? [])
			.map((x, i) => (Array.isArray(x) ? `<li>${skillSelect(`cpick="${i}"`, x, form.classPicks[i], fromOrigin)}</li>` : `<li><i class="fas fa-check"></i> ${esc(L(x))}${fromOrigin.has(x) ? ` <em class="opdw-warn">${esc(t("wizard.dupe", "(já vem da origem: troque por uma livre)"))}</em>` : ""}</li>`))
			.join("");
		const need = freeNeeded(form, ctx);
		const base = new Set([...fromOrigin, ...classSkills(c.key, form.classPicks)]);
		const free = skillKeys
			.filter((k) => !base.has(k))
			.map((k) => `<label class="opdw-chip ${form.free.includes(k) ? "on" : ""}"><input type="checkbox" data-free="${esc(k)}" ${form.free.includes(k) ? "checked" : ""} ${!form.free.includes(k) && form.free.length >= need ? "disabled" : ""}> ${esc(L(k))}</label>`)
			.join("");
		const tri = (c.trilhas ?? [])
			.map((x) => `<button type="button" class="opdw-pick ${form.trilha === x.id ? "on" : ""}" data-trilha="${esc(x.id)}" title="${esc(x.source ?? "")}">${esc(x.name)}${x.source ? ` <small>${esc(x.source)}</small>` : ""}</button>`)
			.join("");
		const curTri = (c.trilhas ?? []).find((x) => x.id === form.trilha);
		return `<div class="opdw-split">
      <div>
        <h4>${esc(t("wizard.classSkills", "Perícias da classe"))}</h4><ul class="opdw-skills">${fixed || `<li class="opdw-hint">—</li>`}</ul>
        <h4>${esc(t("wizard.freeSkills", "Perícias livres"))} (${form.free.length}/${need})</h4><div class="opdw-chips">${free}</div>
      </div>
      <div>
        <h4>${esc(t("wizard.trilha", "Trilha"))} ${Number(form.nex) < 10 ? `<small class="opdw-hint">${esc(t("wizard.trilhaNex", "(a partir de NEX 10%)"))}</small>` : ""}</h4>
        <div class="opdw-list">${tri || `<p class="opdw-hint">—</p>`}</div>
        ${curTri?.desc ? `<div class="opdw-desc">${curTri.desc}</div>` : ""}
        ${c.desc ? `<details class="opdw-desc"><summary>${esc(c.name)}</summary>${c.desc}</details>` : ""}
      </div>
    </div>`;
	}

	function preview() {
		const p = form.cls ? previewStats(form.cls, form.attrs, form.nex) : null;
		const trained = trainedList(form, ctx);
		const o = origins.find((x) => x.id === form.origin);
		const c = classes.find((x) => x.key === form.cls);
		const tri = c?.trilhas?.find((x) => x.id === form.trilha);
		return `<div class="opdw-card">
      <div class="opdw-card-head">${form.img ? `<img src="${esc(form.img)}" alt="">` : `<i class="fas fa-user-secret"></i>`}<div><b>${esc(form.name || t("wizard.unnamed", "Agente sem nome"))}</b><small>${esc([c?.name, tri?.name, o?.name].filter(Boolean).join(" · ") || "—")}</small></div></div>
      <div class="opdw-stats">
        <span class="pv"><small>PV</small>${p ? p.pv : "—"}</span>
        <span class="pe"><small>PE</small>${p ? p.pe : "—"}</span>
        <span class="san"><small>SAN</small>${p ? p.san : "—"}</span>
        <span><small>${esc(t("wizard.defense", "Defesa"))}</small>${10 + (Number(form.attrs.dex) || 0)}</span>
        <span><small>NEX</small>${esc(form.nex)}%</span>
      </div>
      <div class="opdw-attrline">${ATTRS.map((a) => `<span title="${esc(t(`attr.${a}`, ATTR_NAME[a]))}">${esc(t(`attr.${a}`, ATTR_NAME[a]).slice(0, 3).toUpperCase())} <b>${form.attrs[a]}</b></span>`).join("")}</div>
      <h5>${esc(t("wizard.trained", "Perícias treinadas"))}</h5>
      <div class="opdw-trained">${trained.map((k) => `<span>${esc(L(k))}</span>`).join("") || "—"}</div>
    </div>`;
	}

	function rerenderPreview() {
		const p = root.querySelector(".opdw-preview");
		if (p) p.innerHTML = preview();
		const foot = root.querySelector(".opdw-foot");
		if (foot) {
			const errs = stepErrors(STEPS[step], form, ctx);
			foot.querySelector(".opdw-errors").innerHTML = errs.map((e) => `<span><i class="fas fa-triangle-exclamation"></i> ${esc(e)}</span>`).join("");
			const b = foot.querySelector("[data-next],[data-finish]");
			if (b) b.disabled = errs.length > 0 || busy;
		}
	}

	function onClick(ev) {
		const b = ev.target.closest("button,[data-img],[data-goto]");
		if (!b || !root.contains(b) || b.disabled) return;
		const d = b.dataset;
		if (d.inc) form.attrs[d.inc] = Number(form.attrs[d.inc]) + 1;
		else if (d.dec) form.attrs[d.dec] = Math.max(0, Number(form.attrs[d.dec]) - 1);
		else if (d.origin) {
			if (form.origin !== d.origin) form.originPicks = {};
			form.origin = d.origin;
			pruneFree();
		} else if (d.cls) {
			if (form.cls !== d.cls) {
				form.classPicks = {};
				form.free = [];
				form.trilha = "";
			}
			form.cls = d.cls;
		} else if (d.trilha) form.trilha = form.trilha === d.trilha ? "" : d.trilha;
		else if ("next" in d) step = Math.min(STEPS.length - 1, step + 1);
		else if ("prev" in d) step = Math.max(0, step - 1);
		else if (d.goto != null) {
			const g = Number(d.goto);
			if (g <= step || STEPS.slice(0, g).every((s) => !stepErrors(s, form, ctx).length)) step = g;
		} else if ("cancel" in d) return opts.onCancel?.();
		else if ("img" in d) return opts.pickImage?.((url) => {
			form.img = url || "";
			render();
		});
		else if ("finish" in d) return finish();
		else return;
		render();
	}

	function pruneFree() {
		const o = origins.find((x) => x.id === form.origin);
		const base = new Set([...originSkills(o, form.originPicks), ...classSkills(form.cls, form.classPicks)]);
		form.free = form.free.filter((k) => !base.has(k));
	}

	function onChange(ev) {
		const el = ev.target;
		const d = el.dataset ?? {};
		if (d.opick != null) {
			form.originPicks = { ...form.originPicks, [d.opick]: el.value };
			pruneFree();
		} else if (d.cpick != null) {
			form.classPicks = { ...form.classPicks, [d.cpick]: el.value };
			pruneFree();
		} else if (d.free) {
			form.free = el.checked ? [...new Set([...form.free, d.free])] : form.free.filter((k) => k !== d.free);
		} else if (el.name === "nex") {
			form.nex = Math.max(0, Math.min(99, Number(el.value) || 0));
		} else if (el.name === "affinity") form.affinity = el.value;
		else return;
		render();
	}

	function onInput(ev) {
		const el = ev.target;
		if ("filter" in (el.dataset ?? {})) {
			originFilter = el.value;
			const pos = el.selectionStart;
			render();
			const n = root.querySelector("[data-filter]");
			n?.focus();
			n?.setSelectionRange?.(pos, pos);
			return;
		}
		if (["name", "player", "appearance", "personality", "history", "goal", "professionName"].includes(el.name)) {
			form[el.name] = el.value;
			rerenderPreview();
		}
	}

	async function finish() {
		for (const s of STEPS) {
			const e = stepErrors(s, form, ctx);
			if (e.length) {
				step = STEPS.indexOf(s);
				return render();
			}
		}
		busy = true;
		render();
		try {
			await opts.onFinish?.(result());
		} finally {
			busy = false;
			if (root.isConnected) render();
		}
	}

	/** Formulário pronto para buildAgentData (com nomes e perícias resolvidas). */
	function result() {
		const o = origins.find((x) => x.id === form.origin);
		const c = classes.find((x) => x.key === form.cls);
		const tri = c?.trilhas?.find((x) => x.id === form.trilha);
		return { ...structuredClone(form), skills: trainedList(form, ctx), originName: o?.name ?? "", clsName: c?.name ?? "", trilhaName: tri?.name ?? "", originRef: o, classRef: c, trilhaRef: tri };
	}

	root.addEventListener("click", onClick);
	root.addEventListener("change", onChange);
	root.addEventListener("input", onInput);
	render();

	return {
		get form() {
			return form;
		},
		get step() {
			return step;
		},
		goto(i) {
			step = Math.max(0, Math.min(STEPS.length - 1, i));
			render();
		},
		result,
		render,
		destroy() {
			root.removeEventListener("click", onClick);
			root.removeEventListener("change", onChange);
			root.removeEventListener("input", onInput);
			root.innerHTML = "";
		},
	};
}
