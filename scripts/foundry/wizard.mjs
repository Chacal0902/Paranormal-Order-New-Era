/**
 * Criação de Agente (estilo C.R.I.S.) no Foundry: carrega origens, classes e trilhas dos
 * compêndios do sistema (e do Terror Medieval, se ligado), monta a view do assistente e
 * cria o Actor com os itens de classe, origem e trilha embutidos.
 */
import { MODULE_ID, SYSTEM_ID, L } from "./constants.mjs";
import { openWindow, getWindow } from "./window.mjs";
import { mountWizard } from "../ui/wizard-view.mjs";
import { buildAgentData, classKey, parseOriginSkills, SKILL_LIST } from "../logic/creator.mjs";
import { agentSkill } from "../logic/effects.mjs";
import { ORIGINS as TM_ORIGINS, TRILHAS as TM_TRILHAS, PREGENS } from "../data/medieval.mjs";
import { originItem, pathItem, catalogItem, CATALOG } from "../logic/medieval-items.mjs";
import { med } from "./medieval.mjs";

const AFFINITY = [["blood", "Sangue"], ["death", "Morte"], ["knowledge", "Conhecimento"], ["energy", "Energia"]];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function skillLabels() {
	const out = {};
	for (const k of SKILL_LIST) {
		if (k === "profession") out[k] = L("wizard.profession", "Profissão");
		else {
			const key = `op.skill.${agentSkill(k)}`;
			out[k] = game.i18n.has(key) ? game.i18n.localize(key) : k;
		}
	}
	return out;
}

async function packDocs(name) {
	const pack = game.packs.get(`${SYSTEM_ID}.${name}`);
	if (!pack) return { docs: [], folders: new Map() };
	const docs = await pack.getDocuments();
	const folders = new Map((pack.folders?.contents ?? [...(pack.folders ?? [])]).map((f) => [f.id, f]));
	return { docs, folders };
}

const folderOf = (doc, folders) => folders.get(doc.folder?.id ?? doc.folder) ?? null;
const parentOf = (f, folders) => (f ? folders.get(f.folder?.id ?? f.folder) ?? null : null);

/** Origens, classes e trilhas disponíveis (sistema + Terror Medieval). */
export async function loadCreationData({ medieval = med("") } = {}) {
	const [o, c, p] = await Promise.all([packDocs("origins"), packDocs("classes"), packDocs("paths")]);
	const origins = o.docs
		.map((d) => ({ id: d.uuid, uuid: d.uuid, name: d.name, source: folderOf(d, o.folders)?.name ?? "", skills: parseOriginSkills(d.system?.description), desc: d.system?.description ?? "" }))
		.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
	const classes = ["combatente", "especialista", "ocultista", "sobrevivente"].map((key) => {
		const d = c.docs.find((x) => classKey(x.name) === key);
		return { key, name: d?.name ?? key[0].toUpperCase() + key.slice(1), uuid: d?.uuid ?? null, desc: d?.system?.description ?? "", trilhas: [] };
	});
	for (const d of p.docs) {
		const f = folderOf(d, p.folders);
		const key = classKey(f?.name ?? "");
		const cls = classes.find((x) => x.key === key);
		if (cls) cls.trilhas.push({ id: d.uuid, uuid: d.uuid, name: d.name, source: parentOf(f, p.folders)?.name ?? "", desc: d.system?.description ?? "" });
	}
	if (medieval) {
		const src = L("medieval.bookShort", "Terror Medieval");
		origins.push(...TM_ORIGINS.map((x) => ({ id: `tm:${x.id}`, tm: x, name: x.name, source: src, skills: x.skills, power: x.power })));
		for (const t of TM_TRILHAS) {
			const cls = classes.find((x) => x.key === t.class);
			cls?.trilhas.push({ id: `tm:${t.id}`, tm: t, name: t.name, source: src, desc: pathItem(t).system.description });
		}
	}
	for (const cls of classes) cls.trilhas.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
	return { origins, classes };
}

async function docData(uuid) {
	const d = uuid ? await fromUuid(uuid) : null;
	if (!d) return null;
	const data = d.toObject();
	delete data._id;
	data.folder = null;
	foundry.utils.setProperty(data, "_stats.compendiumSource", d.uuid);
	return data;
}

/** Cria o Actor a partir do resultado do assistente. */
export async function createAgentFromForm(form, { render = true, folder = null } = {}) {
	const data = buildAgentData(form);
	if (folder) data.folder = folder;
	const items = [];
	const cls = await docData(form.classRef?.uuid);
	if (cls) items.push(cls);
	const o = form.originRef;
	if (o?.tm) items.push(originItem(o.tm));
	else if (o?.uuid) {
		const od = await docData(o.uuid);
		if (od) items.push(od);
	}
	const tr = form.trilhaRef;
	if (tr?.tm) {
		items.push(pathItem(tr.tm));
		// Poderes da trilha medieval até o NEX atual viram habilidades.
		const list = CATALOG.powers.list.filter((p) => p.trilha?.id === tr.tm.id && p.nex && p.nex <= Number(form.nex));
		for (const p of list) items.push(catalogItem("powers", p));
		const w = CATALOG.weapons.list.find((x) => x.id === tr.tm.weapon);
		if (w) items.push(catalogItem("weapons", w));
	} else if (tr?.uuid) {
		const td = await docData(tr.uuid);
		if (td) items.push(td);
	}
	if (o?.tm?.power) items.push({ name: o.tm.power.name, type: "ability", img: "icons/svg/upgrade.svg", system: { description: `<p>${esc(o.tm.power.text)}</p>`, cost: Number(o.tm.power.cost) || 0 }, flags: { [MODULE_ID]: { book: "TM" } } });
	data.items = items.filter(Boolean);
	if (form.affinity) data.flags[MODULE_ID].affinity = form.affinity;
	const actor = await Actor.create(data);
	if (actor && render) actor.sheet?.render(true);
	return actor;
}

export async function agentWizard(initial = null) {
	const key = "wizard";
	if (getWindow(key)?.rendered) return getWindow(key).bringToFront?.();
	if (!game.user.isGM && !game.user.can?.("ACTOR_CREATE")) return ui.notifications.warn(L("wizard.noPerm", "Você não tem permissão para criar personagens."));
	const medieval = med("");
	const { origins, classes } = await loadCreationData({ medieval });
	const labels = skillLabels();
	return openWindow({
		key,
		id: key,
		title: L("wizard.title", "Criar Agente"),
		icon: "fas fa-id-card",
		width: 980,
		height: 720,
		classes: ["opd-wizard-window"],
		mount: (el, app) =>
			mountWizard(el, {
				t: (k, f) => L(k, f),
				origins,
				classes,
				skillLabels: labels,
				skillKeys: SKILL_LIST,
				affinities: medieval ? AFFINITY : [],
				initial,
				pickImage: (cb) => new foundry.applications.apps.FilePicker.implementation({ type: "image", callback: cb }).render(true),
				onCancel: () => app.close(),
				onFinish: async (form) => {
					const actor = await createAgentFromForm(form);
					if (actor) {
						ui.notifications.info(L("wizard.done", "Agente {name} criado.", { name: actor.name }));
						app.close();
					}
				},
			}),
	});
}

/** Fichas prontas do Terror Medieval (NEX 65%). */
export async function createPregen(p) {
	const { origins, classes } = await loadCreationData({ medieval: true });
	const cls = classes.find((c) => c.key === p.class);
	const origin = origins.find((o) => o.id === `tm:${p.origin}`);
	const trilha = cls?.trilhas.find((x) => x.id === `tm:${p.trilha}`);
	const skills = (origin?.skills ?? []).map((s) => (Array.isArray(s) ? s[0] : s)).filter((s) => s !== "any");
	const form = {
		name: p.name,
		nex: p.nex,
		attrs: p.attrs,
		cls: p.class,
		clsName: cls?.name,
		classRef: cls,
		originName: origin?.name,
		originRef: origin,
		trilhaName: trilha?.name,
		trilhaRef: trilha,
		skills,
		affinity: p.affinity,
		history: `${p.role}. Ficha pronta do Terror Medieval (suplemento de fã), p. ${p.page}. Patente: ${p.patent}.`,
	};
	return createAgentFromForm(form, { render: false });
}

export async function createPregens(list = PREGENS) {
	if (!game.user.isGM) return;
	const out = [];
	for (const p of list) out.push(await createPregen(p));
	ui.notifications.info(L("wizard.pregensDone", "{n} fichas prontas criadas.", { n: out.filter(Boolean).length }));
	return out;
}
