/**
 * Criador de Ameaças no estilo C.R.I.S.: formulário com sugestões por VD (medianas das
 * ameaças dos livros), listas de ações/habilidades/perícias, enigma do medo e uma
 * ficha de prévia ao vivo. DOM puro; quem cria o Actor é scripts/foundry/threat-creator.mjs.
 */
import { ATTRS, suggestForVD, validateThreatForm } from "../logic/creator.mjs";
import { DAMAGE_TYPES } from "../logic/effects.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ELEMENTS = [["blood", "Sangue"], ["death", "Morte"], ["knowledge", "Conhecimento"], ["energy", "Energia"], ["fear", "Medo"]];
const TYPES = [["creature", "Criatura"], ["person", "Pessoa"], ["animal", "Animal"]];
const SIZES = [["tiny", "Minúsculo"], ["small", "Pequeno"], ["medium", "Médio"], ["large", "Grande"], ["huge", "Enorme"], ["colossal", "Colossal"]];
const ACTS = [["standard", "Padrão"], ["movement", "Movimento"], ["full", "Completa"], ["free", "Livre"], ["reaction", "Reação"]];
const ATTR_PT = { dex: "AGI", str: "FOR", int: "INT", pre: "PRE", vit: "VIG" };
const DT_PT = {
	cuttingDamage: "Corte", impactDamage: "Impacto", piercingDamage: "Perfuração", ballisticDamage: "Balístico", bloodDamage: "Sangue", deathDamage: "Morte",
	knowledgeDamage: "Conhecimento", energyDamage: "Energia", fearDamage: "Medo", fireDamage: "Fogo", eletricDamage: "Eletricidade", coldDamage: "Frio",
	chemicalDamage: "Químico", mentalDamage: "Mental",
};
const SENSES = [["darkvision", "Visão no escuro"], ["lowLightVision", "Visão na penumbra"], ["blindsight", "Percepção às cegas"], ["smell", "Faro"]];

export function emptyThreatForm() {
	return {
		name: "", vd: 20, type: "creature", size: "medium", elements: [], img: "",
		hp: 30, defense: 15, speed: 9,
		attrs: { dex: 1, str: 1, int: 1, pre: 1, vit: 1 },
		perception: { dice: 1, bonus: 0 }, initiative: { dice: 1, bonus: 0 },
		saves: { resilience: { dice: 1, bonus: 0 }, reflexes: { dice: 1, bonus: 0 }, will: { dice: 1, bonus: 0 } },
		presence: { dt: 0, dmg: "1d6", immuneNex: 0 },
		resist: {}, immune: [], vuln: [], senses: [],
		skills: [], actions: [], abilities: [], riddle: "", pe: 0,
	};
}

/** Aplica as sugestões do VD ao formulário (sem apagar ações já escritas). */
export function applySuggestion(form, vd = form.vd) {
	const s = suggestForVD(Number(vd) || 0);
	const f = structuredClone(form);
	f.vd = Number(vd) || 0;
	f.hp = s.hp;
	f.defense = s.defense;
	const dice = Math.max(1, s.dice);
	f.perception = { dice, bonus: s.save };
	f.initiative = { dice, bonus: s.save };
	f.saves = { resilience: { dice, bonus: s.save }, reflexes: { dice, bonus: s.save }, will: { dice, bonus: s.save } };
	if (f.type === "creature") f.presence = { dt: s.presenceDT, dmg: s.presenceDmg, immuneNex: s.immuneNex };
	if (!f.actions.length) f.actions.push({ act: "standard", name: "Ataque", attack: true, melee: true, n: 1, dice, bonus: s.attack, damage: s.damage, dtype: "cuttingDamage", crit: "20", text: "" });
	else for (const a of f.actions) if (a.attack) Object.assign(a, { dice, bonus: s.attack, damage: s.damage });
	return f;
}

const pairTxt = (p) => `${p?.dice ?? 1}d20${Number(p?.bonus) ? `${p.bonus > 0 ? "+" : ""}${p.bonus}` : ""}`;

/** Bloco de estatísticas (prévia). */
export function statblockHtml(f) {
	const el = ELEMENTS.filter(([k]) => f.elements.includes(k)).map(([, n]) => n).join(", ");
	const res = Object.entries(f.resist ?? {}).filter(([, v]) => Number(v)).map(([k, v]) => `${DT_PT[k] ?? k} ${v}`).join(", ");
	return `<div class="opdt-sb">
    <div class="opdt-sb-head">${f.img ? `<img src="${esc(f.img)}" alt="">` : ""}<div><h3>${esc(f.name || "Ameaça sem nome")}</h3>
      <small>${esc([TYPES.find((x) => x[0] === f.type)?.[1], SIZES.find((x) => x[0] === f.size)?.[1], el].filter(Boolean).join(" · "))} · VD ${esc(f.vd)}</small></div></div>
    ${f.type === "creature" && Number(f.presence?.dt) ? `<p><b>Presença Perturbadora</b> DT ${esc(f.presence.dt)} (${esc(f.presence.dmg)} mental${Number(f.presence.immuneNex) ? `, NEX ${esc(f.presence.immuneNex)}% imune` : ""})</p>` : ""}
    <p><b>Percepção</b> ${pairTxt(f.perception)} · <b>Iniciativa</b> ${pairTxt(f.initiative)}${f.senses.length ? ` · ${esc(f.senses.map((s) => SENSES.find((x) => x[0] === s)?.[1] ?? s).join(", "))}` : ""}</p>
    <p><b>Defesa</b> ${esc(f.defense)} · <b>Fortitude</b> ${pairTxt(f.saves.resilience)} · <b>Reflexos</b> ${pairTxt(f.saves.reflexes)} · <b>Vontade</b> ${pairTxt(f.saves.will)}</p>
    <p><b>PV</b> ${esc(f.hp)}${res ? ` · <b>Resistências</b> ${esc(res)}` : ""}${f.immune.length ? ` · <b>Imunidades</b> ${esc(f.immune.map((x) => DT_PT[x] ?? x).join(", "))}` : ""}${f.vuln.length ? ` · <b>Vulnerabilidades</b> ${esc(f.vuln.map((x) => DT_PT[x] ?? x).join(", "))}` : ""}</p>
    <p><b>Deslocamento</b> ${esc(f.speed)}m${Number(f.pe) ? ` · <b>PE</b> ${esc(f.pe)}` : ""}</p>
    <p class="opdt-attrs">${ATTRS.map((a) => `<span>${ATTR_PT[a]} <b>${esc(f.attrs[a])}</b></span>`).join("")}</p>
    ${f.skills.filter((s) => s.name).length ? `<p><b>Perícias</b> ${esc(f.skills.filter((s) => s.name).map((s) => `${s.name} ${pairTxt(s)}`).join(", "))}</p>` : ""}
    ${f.abilities.filter((a) => a.name).map((a) => `<p><b><i>${esc(a.name)}.</i></b> ${esc(a.text)}</p>`).join("")}
    ${f.actions.filter((a) => a.name).length ? `<h4>Ações</h4>` : ""}
    ${f.actions
			.filter((a) => a.name)
			.map((a) => `<p><b>${esc(ACTS.find((x) => x[0] === a.act)?.[1] ?? a.act)} – ${esc(a.name)}.</b> ${a.attack ? `Teste ${pairTxt(a)}${Number(a.n) > 1 ? ` (${a.n}×)` : ""}, Dano ${esc(a.damage)} ${esc(DT_PT[a.dtype] ?? a.dtype)}${a.crit && a.crit !== "20" ? ` (crítico ${esc(a.crit)})` : ""}. ` : ""}${esc(a.text)}</p>`)
			.join("")}
    ${f.riddle ? `<h4>Enigma de Medo</h4><p>${esc(f.riddle)}</p>` : ""}
  </div>`;
}

export function mountThreatCreator(root, opts = {}) {
	const t = opts.t ?? ((k, fb) => fb);
	let form = { ...emptyThreatForm(), ...structuredClone(opts.initial ?? {}) };
	let busy = false;
	root.classList.add("opdt-root");

	const num = (name, v, attrs = "") => `<input type="number" name="${name}" value="${esc(v)}" ${attrs}>`;
	const sel = (name, list, v) => `<select name="${name}">${list.map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
	const pair = (name, p) => `<span class="opdt-pair">${num(`${name}.dice`, p?.dice ?? 1, 'min="-5" max="10"')}d20 + ${num(`${name}.bonus`, p?.bonus ?? 0)}</span>`;

	function render() {
		const v = validateThreatForm(form);
		root.innerHTML = `<div class="opdt">
      <form class="opdt-form" autocomplete="off">
        <fieldset><legend>${esc(t("threat.basics", "Básico"))}</legend>
          <div class="opdt-grid">
            <label class="wide">${esc(t("threat.name", "Nome"))}<input type="text" name="name" value="${esc(form.name)}" maxlength="80"></label>
            <label>VD<span class="opdt-row">${num("vd", form.vd, 'min="0" max="500" step="5"')}<button type="button" data-suggest title="${esc(t("threat.suggestHint", "Preenche PV, Defesa, testes, presença e ataque com a mediana dos livros para esse VD"))}"><i class="fas fa-wand-magic-sparkles"></i> ${esc(t("threat.suggest", "Sugerir"))}</button></span></label>
            <label>${esc(t("threat.type", "Tipo"))}${sel("type", TYPES, form.type)}</label>
            <label>${esc(t("threat.size", "Tamanho"))}${sel("size", SIZES, form.size)}</label>
            <label class="wide">${esc(t("threat.elements", "Elementos"))}<span class="opdt-chips">${ELEMENTS.map(([k, n]) => `<label class="opdt-chip el-${k} ${form.elements.includes(k) ? "on" : ""}"><input type="checkbox" data-list="elements" value="${k}" ${form.elements.includes(k) ? "checked" : ""}>${esc(n)}</label>`).join("")}</span></label>
            <label class="wide">${esc(t("threat.img", "Imagem"))}<span class="opdt-row"><input type="text" name="img" value="${esc(form.img)}">${opts.pickImage ? `<button type="button" data-img><i class="fas fa-folder-open"></i></button>` : ""}</span></label>
          </div>
        </fieldset>
        <fieldset><legend>${esc(t("threat.defenses", "Defesas"))}</legend>
          <div class="opdt-grid">
            <label>PV${num("hp", form.hp, 'min="1"')}</label>
            <label>${esc(t("threat.defense", "Defesa"))}${num("defense", form.defense)}</label>
            <label>${esc(t("threat.speed", "Deslocamento (m)"))}${num("speed", form.speed, 'min="0" step="1.5"')}</label>
            <label>PE${num("pe", form.pe || 0, 'min="0"')}</label>
            <label>${esc(t("threat.resilience", "Fortitude"))}${pair("saves.resilience", form.saves.resilience)}</label>
            <label>${esc(t("threat.reflexes", "Reflexos"))}${pair("saves.reflexes", form.saves.reflexes)}</label>
            <label>${esc(t("threat.will", "Vontade"))}${pair("saves.will", form.saves.will)}</label>
          </div>
          <details ${Object.keys(form.resist).length || form.immune.length || form.vuln.length ? "open" : ""}><summary>${esc(t("threat.resists", "Resistências, imunidades e vulnerabilidades"))}</summary>
            <table class="opdt-dmg"><tr><th></th><th>RD</th><th>${esc(t("threat.immune", "Imune"))}</th><th>${esc(t("threat.vuln", "Vulnerável"))}</th></tr>
            ${DAMAGE_TYPES.map((d) => `<tr><td>${esc(DT_PT[d] ?? d)}</td><td><input type="number" min="0" data-resist="${d}" value="${esc(form.resist[d] ?? "")}"></td><td><input type="checkbox" data-list="immune" value="${d}" ${form.immune.includes(d) ? "checked" : ""}></td><td><input type="checkbox" data-list="vuln" value="${d}" ${form.vuln.includes(d) ? "checked" : ""}></td></tr>`).join("")}</table>
          </details>
        </fieldset>
        <fieldset><legend>${esc(t("threat.attrs", "Atributos e perícias"))}</legend>
          <div class="opdt-grid attrs">${ATTRS.map((a) => `<label>${ATTR_PT[a]}${num(`attrs.${a}`, form.attrs[a], 'min="0" max="20"')}</label>`).join("")}</div>
          <div class="opdt-grid">
            <label>${esc(t("threat.perception", "Percepção"))}${pair("perception", form.perception)}</label>
            <label>${esc(t("threat.initiative", "Iniciativa"))}${pair("initiative", form.initiative)}</label>
            <label class="wide">${esc(t("threat.senses", "Sentidos"))}<span class="opdt-chips">${SENSES.map(([k, n]) => `<label class="opdt-chip ${form.senses.includes(k) ? "on" : ""}"><input type="checkbox" data-list="senses" value="${k}" ${form.senses.includes(k) ? "checked" : ""}>${esc(n)}</label>`).join("")}</span></label>
          </div>
          ${listBlock("skills", t("threat.skills", "Outras perícias"), form.skills, (s, i) => `<input type="text" data-row="skills.${i}.name" value="${esc(s.name)}" placeholder="${esc(t("threat.skillName", "Perícia"))}"><span class="opdt-pair"><input type="number" data-row="skills.${i}.dice" value="${esc(s.dice ?? 1)}">d20 + <input type="number" data-row="skills.${i}.bonus" value="${esc(s.bonus ?? 0)}"></span>`)}
        </fieldset>
        <fieldset class="${form.type === "creature" ? "" : "opdt-off"}"><legend>${esc(t("threat.presence", "Presença Perturbadora"))}</legend>
          <div class="opdt-grid">
            <label>DT${num("presence.dt", form.presence.dt, 'min="0"')}</label>
            <label>${esc(t("threat.mentalDmg", "Dano mental"))}<input type="text" name="presence.dmg" value="${esc(form.presence.dmg)}"></label>
            <label>${esc(t("threat.immuneNex", "NEX imune"))}${num("presence.immuneNex", form.presence.immuneNex, 'min="0" max="99" step="5"')}</label>
          </div>
        </fieldset>
        <fieldset><legend>${esc(t("threat.actions", "Ações"))}</legend>
          ${listBlock("actions", "", form.actions, (a, i) => `
            <div class="opdt-action">
              <span class="opdt-row"><select data-row="actions.${i}.act">${ACTS.map(([k, n]) => `<option value="${k}" ${k === a.act ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
              <input type="text" data-row="actions.${i}.name" value="${esc(a.name)}" placeholder="${esc(t("threat.actionName", "Nome da ação"))}">
              <label class="opdt-inline"><input type="checkbox" data-row="actions.${i}.attack" ${a.attack ? "checked" : ""}> ${esc(t("threat.isAttack", "Ataque"))}</label></span>
              ${a.attack ? `<span class="opdt-row">
                <select data-row="actions.${i}.melee"><option value="1" ${a.melee !== false ? "selected" : ""}>${esc(t("threat.melee", "Corpo a corpo"))}</option><option value="0" ${a.melee === false ? "selected" : ""}>${esc(t("threat.ranged", "À distância"))}</option></select>
                <span class="opdt-pair"><input type="number" data-row="actions.${i}.dice" value="${esc(a.dice ?? 1)}">d20 + <input type="number" data-row="actions.${i}.bonus" value="${esc(a.bonus ?? 0)}"></span>
                × <input type="number" class="tiny" min="1" max="10" data-row="actions.${i}.n" value="${esc(a.n ?? 1)}">
                <input type="text" class="dmg ${/^\d+d\d+([+-]\d+)?$|^\d+$/.test(String(a.damage ?? "").replace(/\s/g, "")) ? "" : "bad"}" data-row="actions.${i}.damage" value="${esc(a.damage)}" placeholder="2d8+4">
                <select data-row="actions.${i}.dtype">${DAMAGE_TYPES.map((d) => `<option value="${d}" ${d === a.dtype ? "selected" : ""}>${esc(DT_PT[d] ?? d)}</option>`).join("")}</select>
                ${esc(t("threat.crit", "Crít."))} <input type="text" class="tiny" data-row="actions.${i}.crit" value="${esc(a.crit ?? "20")}">
              </span>` : ""}
              <textarea data-row="actions.${i}.text" rows="2" placeholder="${esc(t("threat.actionText", "Efeito"))}">${esc(a.text)}</textarea>
            </div>`)}
        </fieldset>
        <fieldset><legend>${esc(t("threat.abilities", "Habilidades"))}</legend>
          ${listBlock("abilities", "", form.abilities, (a, i) => `<div class="opdt-action"><input type="text" data-row="abilities.${i}.name" value="${esc(a.name)}" placeholder="${esc(t("threat.abilityName", "Nome"))}"><textarea data-row="abilities.${i}.text" rows="2">${esc(a.text)}</textarea></div>`)}
        </fieldset>
        <fieldset><legend>${esc(t("threat.riddle", "Enigma de Medo"))}</legend>
          <textarea name="riddle" rows="3" placeholder="${esc(t("threat.riddleHint", "O que é preciso descobrir ou fazer para vencer a criatura de verdade."))}">${esc(form.riddle)}</textarea>
        </fieldset>
      </form>
      <aside class="opdt-preview">${statblockHtml(form)}</aside>
      <footer class="opdt-foot">
        <div class="opdt-errors">${v.errors.map((e) => `<span><i class="fas fa-triangle-exclamation"></i> ${esc(e)}</span>`).join("")}</div>
        ${opts.onImport ? `<button type="button" data-load><i class="fas fa-book-skull"></i> ${esc(t("threat.fromBook", "Partir de uma ameaça"))}</button>` : ""}
        <button type="button" data-cancel>${esc(t("cancel", "Cancelar"))}</button>
        <button type="button" class="opdt-create" data-create ${v.ok && !busy ? "" : "disabled"}><i class="fas fa-skull"></i> ${esc(opts.editing ? t("threat.save", "Salvar ameaça") : t("threat.create", "Criar ameaça"))}</button>
      </footer>
    </div>`;
	}

	function listBlock(key, title, list, row) {
		return `<div class="opdt-list" data-listkey="${key}">${title ? `<h4>${esc(title)}</h4>` : ""}
      ${list.map((x, i) => `<div class="opdt-item">${row(x, i)}<span class="opdt-item-ctl"><button type="button" data-up="${key}.${i}" title="↑">↑</button><button type="button" data-del="${key}.${i}" title="${esc(t("delete", "Apagar"))}"><i class="fas fa-trash"></i></button></span></div>`).join("")}
      <button type="button" data-addrow="${key}"><i class="fas fa-plus"></i> ${esc(t("add", "Adicionar"))}</button></div>`;
	}

	const setPath = (obj, path, val) => {
		const parts = path.split(".");
		let o = obj;
		for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]] ??= {};
		o[parts.at(-1)] = val;
	};
	const NUMERIC = /(^|\.)(vd|hp|defense|speed|pe|dice|bonus|dt|immuneNex|n|dex|str|int|pre|vit)$/;

	function readInput(el) {
		const path = el.name || el.dataset.row;
		if (!path) return false;
		let val = el.type === "checkbox" ? el.checked : el.value;
		if (/\.melee$/.test(path)) val = el.value === "1";
		else if (el.type !== "checkbox" && NUMERIC.test(path)) val = el.value === "" ? 0 : Number(el.value);
		setPath(form, path, val);
		return true;
	}

	function refreshPreview() {
		root.querySelector(".opdt-preview").innerHTML = statblockHtml(form);
		const v = validateThreatForm(form);
		root.querySelector(".opdt-errors").innerHTML = v.errors.map((e) => `<span><i class="fas fa-triangle-exclamation"></i> ${esc(e)}</span>`).join("");
		root.querySelector("[data-create]").disabled = !v.ok || busy;
	}

	function onInput(ev) {
		const el = ev.target;
		if (el.dataset.resist) {
			const n = Number(el.value) || 0;
			if (n) form.resist[el.dataset.resist] = n;
			else delete form.resist[el.dataset.resist];
		} else if (el.dataset.list) {
			return; // tratado no change
		} else if (!readInput(el)) return;
		if (el.matches?.("input.dmg")) el.classList.toggle("bad", !/^\d+d\d+([+-]\d+)?$|^\d+$/.test(String(el.value).replace(/\s/g, "")));
		refreshPreview();
	}

	function onChange(ev) {
		const el = ev.target;
		if (el.dataset.list) {
			const k = el.dataset.list;
			form[k] = el.checked ? [...new Set([...form[k], el.value])] : form[k].filter((x) => x !== el.value);
			return render();
		}
		if (el.tagName === "SELECT" || el.type === "checkbox") {
			readInput(el);
			render();
		}
	}

	function onClick(ev) {
		const b = ev.target.closest("button");
		if (!b || !root.contains(b) || b.disabled) return;
		const d = b.dataset;
		if ("suggest" in d) form = applySuggestion(form);
		else if (d.addrow) {
			const blank = { skills: { name: "", dice: 1, bonus: 0 }, actions: { act: "standard", name: "", attack: false, melee: true, n: 1, dice: 1, bonus: 0, damage: "1d6", dtype: "cuttingDamage", crit: "20", text: "" }, abilities: { name: "", text: "" } }[d.addrow];
			form[d.addrow].push(structuredClone(blank));
		} else if (d.del) {
			const [k, i] = d.del.split(".");
			form[k].splice(Number(i), 1);
		} else if (d.up) {
			const [k, i] = d.up.split(".");
			const n = Number(i);
			if (n > 0) [form[k][n - 1], form[k][n]] = [form[k][n], form[k][n - 1]];
		} else if ("img" in d) return opts.pickImage?.((u) => {
			form.img = u || "";
			render();
		});
		else if ("cancel" in d) return opts.onCancel?.();
		else if ("load" in d) return opts.onImport?.((f) => {
			if (f) form = { ...emptyThreatForm(), ...f };
			render();
		});
		else if ("create" in d) return create();
		else return;
		render();
	}

	async function create() {
		if (!validateThreatForm(form).ok) return;
		busy = true;
		render();
		try {
			await opts.onCreate?.(structuredClone(form));
		} finally {
			busy = false;
			if (root.isConnected) render();
		}
	}

	root.addEventListener("input", onInput);
	root.addEventListener("change", onChange);
	root.addEventListener("click", onClick);
	root.addEventListener("submit", (e) => e.preventDefault());
	render();
	return {
		get form() {
			return form;
		},
		setForm(f) {
			form = { ...emptyThreatForm(), ...structuredClone(f) };
			render();
		},
		render,
		destroy() {
			root.removeEventListener("input", onInput);
			root.removeEventListener("change", onChange);
			root.removeEventListener("click", onClick);
			root.innerHTML = "";
		},
	};
}

/** Converte uma definição de ameaça do bestiário (THREATS) no formulário, para "partir de uma ameaça". */
export function formFromThreat(def) {
	const p = (x) => ({ dice: x?.[0] ?? 1, bonus: x?.[1] ?? 0 });
	return {
		name: `${def.name} (cópia)`, vd: def.vd, type: def.type, size: def.size, elements: [...(def.elements ?? [])], img: "",
		hp: def.hp, defense: def.defense, speed: def.speed ?? 9, pe: def.pe ?? 0,
		attrs: { ...def.attrs },
		perception: p(def.perception), initiative: p(def.initiative),
		saves: { resilience: p(def.saves?.resilience), reflexes: p(def.saves?.reflexes), will: p(def.saves?.will) },
		presence: def.presence ? { dt: def.presence.dt, dmg: def.presence.dmg, immuneNex: def.presence.immuneNex ?? 0 } : { dt: 0, dmg: "1d6", immuneNex: 0 },
		resist: { ...(def.resist ?? {}) }, immune: [...(def.immune ?? [])], vuln: [...(def.vuln ?? [])], senses: [...(def.senses ?? [])],
		skills: (def.skills ?? []).map(([name, [dice, bonus]]) => ({ name, dice, bonus })),
		abilities: (def.abilities ?? []).map((a) => (typeof a === "string" ? { name: a, text: "" } : { name: a.name, text: a.text ?? "" })),
		actions: (def.actions ?? []).flatMap((a) =>
			a.attacks?.length
				? a.attacks.map((x) => ({ act: a.act, name: x.name || a.name, attack: true, melee: x.melee !== false, n: x.n ?? 1, dice: x.test?.[0] ?? 1, bonus: x.test?.[1] ?? 0, damage: x.damage, dtype: x.dtype, crit: String(x.crit ?? "20"), text: a.text ?? "" }))
				: [{ act: a.act, name: a.name, attack: false, text: a.text ?? "" }],
		),
		riddle: def.riddleText ?? "",
	};
}
