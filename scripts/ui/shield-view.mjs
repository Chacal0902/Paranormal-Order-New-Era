/**
 * Escudo do Mestre (estilo C.R.I.S.): Agentes, Combate, Investigação, Relatórios, Dados
 * e Anotações numa janela só. DOM puro: recebe os dados prontos e devolve ações por
 * callbacks (scripts/foundry/shield.mjs liga isso ao Foundry).
 */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const TABS = [
	["agents", "fa-users", "Agentes"],
	["combat", "fa-swords", "Combate"],
	["investigation", "fa-magnifying-glass", "Investigação"],
	["reports", "fa-file-signature", "Relatórios"],
	["dice", "fa-dice-d20", "Dados"],
	["notes", "fa-book-open", "Anotações"],
];
const NOTE_TABS = [["general", "Geral"], ["future", "Futuras"], ["past", "Anteriores"]];
const pct = (v, m) => (m > 0 ? Math.max(0, Math.min(100, Math.round((v / m) * 100))) : 0);
const FORMULA = /^[\d\s+\-*/()dkhlx!<>=.]+$/i;

export function validFormula(f) {
	const s = String(f ?? "").trim();
	return Boolean(s) && FORMULA.test(s) && /\d/.test(s) && s.length <= 80;
}

/** Pontos de prestígio sugeridos pelo resultado da missão (LR: 0 a 40, ajuste do mestre). */
export function reportPrestige(outcome) {
	return { success: 20, partial: 10, fail: 0 }[outcome] ?? 0;
}

export function reportHtml(r, agents = []) {
	const names = agents.filter((a) => r.agents?.includes(a.id)).map((a) => a.name);
	const OUT = { success: "Sucesso", partial: "Sucesso parcial", fail: "Fracasso" };
	return `<h2>${esc(r.title || "Relatório de missão")}</h2>
<p><strong>Data:</strong> ${esc(r.date || "")} · <strong>Resultado:</strong> ${esc(OUT[r.outcome] ?? "")}</p>
<p><strong>Agentes:</strong> ${esc(names.join(", ") || "—")}</p>
${r.summary ? `<h3>Resumo</h3><p>${esc(r.summary).replace(/\n/g, "<br>")}</p>` : ""}
${r.threats ? `<h3>Ameaças enfrentadas</h3><p>${esc(r.threats).replace(/\n/g, "<br>")}</p>` : ""}
${r.casualties ? `<h3>Baixas</h3><p>${esc(r.casualties).replace(/\n/g, "<br>")}</p>` : ""}
${Number(r.prestige) ? `<p><strong>Pontos de prestígio:</strong> ${esc(r.prestige)} por agente</p>` : ""}`;
}

export function mountShield(root, opts = {}) {
	const t = opts.t ?? ((k, f) => f);
	let data = structuredClone(opts.data ?? {});
	let tab = opts.tab ?? "agents";
	let noteTab = "general";
	let report = { title: "", date: opts.today ?? "", outcome: "success", agents: (data.agents ?? []).map((a) => a.id), summary: "", threats: "", casualties: "", prestige: reportPrestige("success") };
	let noteTimer = null;
	root.classList.add("opds-root");

	function render() {
		root.innerHTML = `<div class="opds">
      <nav class="opds-tabs">${TABS.map(([k, icon, n]) => `<button type="button" data-tab="${k}" class="${k === tab ? "on" : ""}"><i class="fas ${icon}"></i> ${esc(t(`shield.tab.${k}`, n))}</button>`).join("")}</nav>
      <section class="opds-body" data-tab-body="${tab}">${body()}</section>
    </div>`;
	}

	function bar(cls, v, m, label) {
		return `<div class="opds-bar ${cls}" title="${esc(label)} ${v}/${m}"><i style="width:${pct(v, m)}%"></i><span>${esc(label)} ${esc(v)}/${esc(m)}</span></div>`;
	}

	function body() {
		const d = data;
		if (tab === "agents") {
			const list = d.agents ?? [];
			if (!list.length) return `<p class="opds-empty">${esc(t("shield.noAgents", "Nenhum agente de jogador no mundo."))}</p>`;
			return `<div class="opds-agents">${list
				.map(
					(a) => `<article class="opds-agent ${a.dying ? "dying" : ""}" data-id="${esc(a.id)}">
          <header><img src="${esc(a.img)}" alt=""><div><b data-open="${esc(a.id)}">${esc(a.name)}</b><small>${esc([a.cls, a.nex != null ? `NEX ${a.nex}%` : "", a.player].filter(Boolean).join(" · "))}</small></div>
            <span class="opds-def" title="${esc(t("shield.defense", "Defesa"))}"><i class="fas fa-shield-halved"></i> ${esc(a.defense ?? "—")}</span></header>
          ${bar("pv", a.pv?.value ?? 0, a.pv?.max ?? 0, "PV")}
          ${a.san ? bar("san", a.san.value, a.san.max, a.stress != null ? `SAN (${t("shield.stress", "Estresse")} ${a.stress})` : "SAN") : ""}
          ${a.pe ? bar("pe", a.pe.value, a.pe.max, "PE") : ""}
          ${a.pd ? bar("pd", a.pd.value, a.pd.max, "PD") : ""}
          <div class="opds-adjust">${["pv", "san", "pe"].filter((r) => a[r]).map((r) => `<span><small>${r.toUpperCase()}</small><button type="button" data-adj="${esc(a.id)}:${r}:-1">−</button><button type="button" data-adj="${esc(a.id)}:${r}:1">+</button></span>`).join("")}</div>
          ${a.conditions?.length ? `<div class="opds-conds">${a.conditions.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
          <footer><span>${esc(t("shield.passive", "Percepção"))} ${esc(a.perception ?? "—")}</span><span>${esc(t("shield.will", "Vontade"))} ${esc(a.will ?? "—")}</span></footer>
        </article>`,
				)
				.join("")}</div>`;
		}
		if (tab === "combat") {
			const c = d.combat;
			const head = `<div class="opds-row">
        ${c ? `<b>${esc(t("shield.round", "Rodada"))} ${esc(c.round)}</b>
        <button type="button" data-combat="prev"><i class="fas fa-backward-step"></i></button>
        <button type="button" data-combat="next"><i class="fas fa-forward-step"></i> ${esc(t("shield.next", "Próximo turno"))}</button>
        <button type="button" data-combat="rollNPC"><i class="fas fa-dice"></i> ${esc(t("shield.rollNPC", "Iniciativa das ameaças"))}</button>
        <button type="button" data-combat="add"><i class="fas fa-plus"></i> ${esc(t("shield.addSelected", "Adicionar tokens selecionados"))}</button>
        <button type="button" data-combat="end" class="danger"><i class="fas fa-flag-checkered"></i> ${esc(t("shield.end", "Encerrar"))}</button>`
					: `<button type="button" data-combat="start"><i class="fas fa-swords"></i> ${esc(t("shield.start", "Iniciar combate com os tokens selecionados"))}</button>`}
      </div>`;
			if (!c) return head;
			return `${head}<ol class="opds-init">${(c.combatants ?? [])
				.map(
					(x) => `<li class="${x.current ? "current" : ""} ${x.defeated ? "defeated" : ""} ${x.type}" data-cid="${esc(x.id)}">
          <span class="opds-ini">${x.initiative ?? "—"}</span><img src="${esc(x.img)}" alt=""><b>${esc(x.name)}</b>
          ${x.hp ? bar(x.type === "threat" ? "pv threat" : "pv", x.hp.value, x.hp.max, "PV") : "<span></span>"}
          <span class="opds-cbtn">
            <button type="button" data-cmb="ping:${esc(x.id)}" title="${esc(t("shield.ping", "Mostrar"))}"><i class="fas fa-location-crosshairs"></i></button>
            <button type="button" data-cmb="defeat:${esc(x.id)}" title="${esc(t("shield.defeat", "Derrotado"))}"><i class="fas fa-skull"></i></button>
            <button type="button" data-cmb="remove:${esc(x.id)}" title="${esc(t("remove", "Remover"))}"><i class="fas fa-xmark"></i></button>
          </span></li>`,
				)
				.join("")}</ol>`;
		}
		if (tab === "investigation") {
			const boards = d.boards ?? [];
			const clues = d.clues ?? [];
			return `<div class="opds-cols">
        <div><h3><i class="fas fa-thumbtack"></i> ${esc(t("board.title", "Quadro Investigativo"))}</h3>
          <ul class="opds-links">${boards.map((b) => `<li><a data-board="${esc(b.id)}">${esc(b.name)}</a> <small>${esc(b.cards)} cards</small></li>`).join("") || `<li class="opds-empty">—</li>`}</ul>
          <button type="button" data-newboard><i class="fas fa-plus"></i> ${esc(t("board.create", "Novo quadro"))}</button></div>
        <div><h3><i class="fas fa-fingerprint"></i> ${esc(t("shield.clues", "Pistas"))}</h3>
          <ul class="opds-clues">${clues
						.map((c, i) => `<li class="${c.found ? "found" : ""}"><label><input type="checkbox" data-clue-found="${i}" ${c.found ? "checked" : ""}> <b>${esc(c.title)}</b></label>${c.dt ? ` <small>DT ${esc(c.dt)}${c.skill ? ` ${esc(c.skill)}` : ""}</small>` : ""}<p>${esc(c.text)}</p>
              <span><button type="button" data-clue-board="${i}" title="${esc(t("shield.toBoard", "Mandar para o quadro"))}"><i class="fas fa-thumbtack"></i></button><button type="button" data-clue-del="${i}"><i class="fas fa-trash"></i></button></span></li>`)
						.join("") || `<li class="opds-empty">${esc(t("shield.noClues", "Anote aqui as pistas da missão."))}</li>`}</ul>
          <div class="opds-clue-new"><input type="text" data-clue-title placeholder="${esc(t("shield.clueTitle", "Pista"))}"><input type="number" data-clue-dt placeholder="DT" min="0"><input type="text" data-clue-skill placeholder="${esc(t("shield.clueSkill", "Perícia"))}"><textarea data-clue-text rows="2" placeholder="${esc(t("shield.clueText", "O que os agentes descobrem"))}"></textarea><button type="button" data-clue-add><i class="fas fa-plus"></i> ${esc(t("add", "Adicionar"))}</button></div>
        </div></div>`;
		}
		if (tab === "reports") {
			const agents = d.agents ?? [];
			return `<form class="opds-report" autocomplete="off">
        <div class="opds-grid"><label>${esc(t("shield.missionName", "Missão"))}<input type="text" name="title" value="${esc(report.title)}"></label>
        <label>${esc(t("shield.date", "Data"))}<input type="text" name="date" value="${esc(report.date)}"></label>
        <label>${esc(t("shield.outcome", "Resultado"))}<select name="outcome">${[["success", "Sucesso"], ["partial", "Sucesso parcial"], ["fail", "Fracasso"]].map(([k, n]) => `<option value="${k}" ${report.outcome === k ? "selected" : ""}>${esc(t(`shield.out.${k}`, n))}</option>`).join("")}</select></label>
        <label>${esc(t("shield.prestige", "Prestígio por agente"))}<input type="number" name="prestige" value="${esc(report.prestige)}" min="0" max="100"></label></div>
        <fieldset><legend>${esc(t("shield.tab.agents", "Agentes"))}</legend>${agents.map((a) => `<label class="opds-chip"><input type="checkbox" data-ragent="${esc(a.id)}" ${report.agents.includes(a.id) ? "checked" : ""}> ${esc(a.name)}</label>`).join("") || "—"}</fieldset>
        <label>${esc(t("shield.summary", "Resumo"))}<textarea name="summary" rows="5">${esc(report.summary)}</textarea></label>
        <label>${esc(t("shield.threats", "Ameaças enfrentadas"))}<textarea name="threats" rows="2">${esc(report.threats)}</textarea></label>
        <label>${esc(t("shield.casualties", "Baixas"))}<textarea name="casualties" rows="2">${esc(report.casualties)}</textarea></label>
        <div class="opds-row"><button type="button" data-report><i class="fas fa-file-signature"></i> ${esc(t("shield.saveReport", "Salvar relatório e dar prestígio"))}</button></div>
        <h4>${esc(t("shield.pastReports", "Relatórios anteriores"))}</h4>
        <ul class="opds-links">${(d.reports ?? []).map((r) => `<li><a data-journal="${esc(r.id)}">${esc(r.name)}</a></li>`).join("") || `<li class="opds-empty">—</li>`}</ul>
      </form>`;
		}
		if (tab === "dice") {
			const dice = d.dice ?? [];
			return `<div class="opds-dice">${dice
				.map((x, i) => `<div class="opds-die"><button type="button" data-roll="${i}"><i class="fas fa-dice-d20"></i> <b>${esc(x.name)}</b><small>${esc(x.formula)}</small></button><button type="button" data-die-del="${i}" title="${esc(t("delete", "Apagar"))}"><i class="fas fa-trash"></i></button></div>`)
				.join("")}</div>
        <div class="opds-row"><input type="text" data-die-name placeholder="${esc(t("shield.dieName", "Nome (ex.: Dano do Zumbi)"))}"><input type="text" data-die-formula placeholder="2d20kh+5"><label class="opds-chip"><input type="checkbox" data-die-blind checked> ${esc(t("shield.blind", "Só para o mestre"))}</label><button type="button" data-die-add><i class="fas fa-plus"></i> ${esc(t("add", "Adicionar"))}</button></div>
        <p class="opds-hint">${esc(t("shield.diceHint", "Fórmulas do Foundry: 3d20kh+5 (maior de 3 dados), 2d20kl (menor), 4d6+2."))}</p>`;
		}
		const notes = d.notes ?? {};
		return `<nav class="opds-subtabs">${NOTE_TABS.map(([k, n]) => `<button type="button" data-note-tab="${k}" class="${k === noteTab ? "on" : ""}">${esc(t(`shield.note.${k}`, n))}</button>`).join("")}</nav>
      <textarea class="opds-notes" data-notes="${noteTab}" placeholder="${esc(t("shield.notesHint", "Só o mestre vê. Salva sozinho."))}">${esc(notes[noteTab] ?? "")}</textarea>
      <small class="opds-saved" hidden>${esc(t("shield.saved", "Salvo"))}</small>`;
	}

	function onClick(ev) {
		const b = ev.target.closest("button,a,[data-open]");
		if (!b || !root.contains(b)) return;
		const d = b.dataset;
		if (d.tab) {
			tab = d.tab;
			return render();
		}
		if (d.open) return opts.onOpen?.(d.open);
		if (d.adj) {
			const [id, res, delta] = d.adj.split(":");
			return opts.onAdjust?.(id, res, Number(delta) * (ev.shiftKey ? 5 : 1));
		}
		if (d.combat) return opts.onCombat?.(d.combat);
		if (d.cmb) {
			const [action, id] = d.cmb.split(":");
			return opts.onCombat?.(action, id);
		}
		if (d.board) return opts.onBoard?.(d.board);
		if ("newboard" in d) return opts.onBoard?.(null);
		if (d.journal) return opts.onJournal?.(d.journal);
		if ("clueAdd" in d) {
			const title = root.querySelector("[data-clue-title]").value.trim();
			if (!title) return;
			const clue = { title, text: root.querySelector("[data-clue-text]").value.trim(), dt: Number(root.querySelector("[data-clue-dt]").value) || 0, skill: root.querySelector("[data-clue-skill]").value.trim(), found: false };
			data.clues = [...(data.clues ?? []), clue];
			opts.onSave?.({ clues: data.clues });
			return render();
		}
		if (d.clueDel != null) {
			data.clues = data.clues.filter((_, i) => i !== Number(d.clueDel));
			opts.onSave?.({ clues: data.clues });
			return render();
		}
		if (d.clueBoard != null) return opts.onClueToBoard?.(data.clues[Number(d.clueBoard)]);
		if ("report" in d) {
			if (!report.title.trim()) return opts.onError?.(t("shield.needTitle", "Dê um nome à missão."));
			const r = structuredClone(report);
			return Promise.resolve(opts.onReport?.(r, reportHtml(r, data.agents ?? []))).then(() => {
				report = { ...report, title: "", summary: "", threats: "", casualties: "" };
				render();
			});
		}
		if (d.roll != null) {
			const x = data.dice?.[Number(d.roll)];
			return x && opts.onRoll?.(x);
		}
		if (d.dieDel != null) {
			data.dice = data.dice.filter((_, i) => i !== Number(d.dieDel));
			opts.onSave?.({ dice: data.dice });
			return render();
		}
		if ("dieAdd" in d) {
			const name = root.querySelector("[data-die-name]").value.trim();
			const formula = root.querySelector("[data-die-formula]").value.trim();
			if (!name || !validFormula(formula)) return opts.onError?.(t("shield.badFormula", "Fórmula inválida."));
			data.dice = [...(data.dice ?? []), { name, formula, blind: root.querySelector("[data-die-blind]").checked }];
			opts.onSave?.({ dice: data.dice });
			return render();
		}
		if (d.noteTab) {
			noteTab = d.noteTab;
			return render();
		}
	}

	function onChange(ev) {
		const el = ev.target;
		if (el.dataset.clueFound != null) {
			data.clues[Number(el.dataset.clueFound)].found = el.checked;
			opts.onSave?.({ clues: data.clues });
			return render();
		}
		if (el.dataset.ragent) {
			report.agents = el.checked ? [...new Set([...report.agents, el.dataset.ragent])] : report.agents.filter((x) => x !== el.dataset.ragent);
			return;
		}
		if (el.closest(".opds-report") && el.name) {
			report[el.name] = el.type === "number" ? Number(el.value) || 0 : el.value;
			if (el.name === "outcome") {
				report.prestige = reportPrestige(el.value);
				render();
			}
		}
	}

	function onInput(ev) {
		const el = ev.target;
		if (el.dataset.notes) {
			data.notes = { ...(data.notes ?? {}), [el.dataset.notes]: el.value };
			clearTimeout(noteTimer);
			noteTimer = setTimeout(() => {
				opts.onSave?.({ notes: data.notes });
				const s = root.querySelector(".opds-saved");
				if (s) s.hidden = false;
			}, 600);
		} else if (el.closest(".opds-report") && el.name && el.tagName !== "SELECT") report[el.name] = el.type === "number" ? Number(el.value) || 0 : el.value;
	}

	root.addEventListener("click", onClick);
	root.addEventListener("change", onChange);
	root.addEventListener("input", onInput);
	render();
	return {
		get tab() {
			return tab;
		},
		get data() {
			return data;
		},
		setTab(k) {
			tab = k;
			render();
		},
		/** Dados novos do Foundry; não redesenha a aba de anotações enquanto se digita. */
		update(next) {
			const typing = root.querySelector("textarea:focus, input:focus");
			data = { ...data, ...structuredClone(next) };
			if (typing && (tab === "notes" || tab === "reports" || tab === "investigation" || tab === "dice")) return;
			render();
		},
		destroy() {
			clearTimeout(noteTimer);
			if (noteTimer && data.notes) opts.onSave?.({ notes: data.notes });
			root.removeEventListener("click", onClick);
			root.removeEventListener("change", onChange);
			root.removeEventListener("input", onInput);
			root.innerHTML = "";
		},
	};
}
