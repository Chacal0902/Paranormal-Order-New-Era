/**
 * Oficina: modificações e maldições de itens (Livro de Regras, cap. 3 e 6).
 * Os efeitos são resumos mecânicos escritos para o módulo, com a página do livro.
 *
 * item: efeito só na própria arma (lido na hora do ataque/dano).
 * actor: efeito no portador enquanto o item estiver equipado (Efeito Ativo transferido).
 * text: lembrete curto quando a regra não é automática.
 */
const P = "flags.op-dossie";

export const MODIFICATIONS = [
	// Armas corpo a corpo e de disparo (LR p. 61)
	{ id: "certeira", name: "Certeira", kind: "melee", page: 61, item: { attack: 2 } },
	{ id: "cruel", name: "Cruel", kind: "melee", page: 61, item: { damage: 2 } },
	{ id: "discreta", name: "Discreta", kind: "weapon", page: 61, text: "+5 para ocultar; espaço –1." },
	{ id: "perigosa", name: "Perigosa", kind: "melee", page: 61, item: { margin: 2 } },
	{ id: "tatica", name: "Tática", kind: "weapon", page: 61, text: "Sacar como ação livre." },
	// Armas de fogo
	{ id: "alongada", name: "Alongada", kind: "firearm", page: 61, item: { attack: 2 } },
	{ id: "calibre-grosso", name: "Calibre Grosso", kind: "firearm", page: 61, item: { damageDice: 1 } },
	{ id: "compensador", name: "Compensador", kind: "firearm", page: 61, text: "Anula a penalidade de rajadas." },
	{ id: "ferrolho-automatico", name: "Ferrolho Automático", kind: "firearm", page: 61, item: { automatic: true } },
	{ id: "mira-laser", name: "Mira Laser", kind: "firearm", page: 61, item: { margin: 2 } },
	{ id: "mira-telescopica", name: "Mira Telescópica", kind: "firearm", page: 61, text: "Alcance maior (arma e Ataque Furtivo)." },
	{ id: "silenciador", name: "Silenciador", kind: "firearm", page: 61, text: "–OO na penalidade de Furtividade após atacar." },
	{ id: "visao-de-calor", name: "Visão de Calor", kind: "firearm", page: 61, text: "Ignora camuflagem." },
	// Munições
	{ id: "dum-dum", name: "Dum Dum", kind: "ammo", page: 61, item: { mult: 1 } },
	{ id: "explosiva", name: "Explosiva", kind: "ammo", page: 61, item: { damageExtra: "2d6" } },
	// Proteções (LR p. 62)
	{ id: "antibombas", name: "Antibombas", kind: "protection", page: 62, actor: { "bonus.areaSave": 5 }, text: "+5 em resistência contra efeitos de área." },
	{ id: "blindada", name: "Blindada", kind: "protection", page: 62, actor: { "rd.physical": 3 }, text: "RD física vai a 5; espaço +1." },
	{ id: "discreta-protecao", name: "Discreta", kind: "protection", page: 62, text: "+5 para ocultar; espaço –1." },
	{ id: "reforcada", name: "Reforçada", kind: "protection", page: 62, actor: { defense: 2 }, text: "Defesa +2; espaço +1." },
];

export const CURSES = [
	// Armas (LR p. 145–146)
	{ id: "antielemento", name: "Antielemento", el: "knowledge", kind: "weapon", page: 145, cost: 2, item: { onSpend: "4d8" }, text: "2 PE: +4d8 contra o elemento escolhido." },
	{ id: "ritualistica", name: "Ritualística", el: "knowledge", kind: "weapon", page: 145, text: "Guarda um ritual para descarregar no ataque." },
	{ id: "senciente", name: "Senciente", el: "knowledge", kind: "weapon", page: 146, cost: 2, text: "Movimento + 2 PE: a arma luta sozinha." },
	{ id: "empuxo", name: "Empuxo", el: "energy", kind: "weapon", page: 146, text: "Arremessável (curto), +1 dado arremessada, volta à mão." },
	{ id: "energetica", name: "Energética", el: "energy", kind: "weapon", page: 146, cost: 2, item: { onSpendAttack: 5, onSpendType: "energyDamage", onSpendIgnoreRD: true }, text: "2 PE por ataque: +5 no ataque, ignora RD, dano vira Energia." },
	{ id: "vibrante", name: "Vibrante", el: "energy", kind: "weapon", page: 146, text: "Ganha Ataque Extra (ou –1 PE nele)." },
	{ id: "consumidora", name: "Consumidora", el: "death", kind: "weapon", page: 146, cost: 2, item: { onHitStatus: "slowed" }, text: "Alvo atingido fica lento; 2 PE: imóvel por 1 rodada." },
	{ id: "erosiva", name: "Erosiva", el: "death", kind: "weapon", page: 146, item: { damageExtra: "1d8", damageExtraType: "deathDamage" }, text: "+1d8 Morte; 2 PE: 2d4 Morte por 2 rodadas." },
	{ id: "repulsora", name: "Repulsora", el: "death", kind: "weapon", page: 146, text: "Aura que repele ataques (ver livro)." },
	{ id: "lancinante", name: "Lancinante", el: "blood", kind: "weapon", page: 146, item: { damageExtra: "1d8", damageExtraType: "bloodDamage", extraCrits: true }, text: "+1d8 Sangue, multiplicado no crítico." },
	{ id: "predadora", name: "Predadora", el: "blood", kind: "weapon", page: 146, item: { marginDouble: true }, text: "Ignora camuflagem/cobertura parcial; margem de ameaça dobra." },
	{ id: "sanguinaria", name: "Sanguinária", el: "blood", kind: "weapon", page: 146, item: { onHitStatus: "bleeding" }, text: "Alvo atingido fica sangrando (acumula)." },
	// Proteções (LR p. 146–147)
	{ id: "abascanta", name: "Abascanta", el: "knowledge", kind: "protection", page: 146, actor: { "bonus.ritualSave": 5 }, text: "+5 em resistência contra rituais; reflete 1 por cena." },
	{ id: "profetica", name: "Profética", el: "knowledge", kind: "protection", page: 146, actor: { "rd.knowledgeDamage": 10 }, text: "RD Conhecimento 10; 2 PE: rerrolar resistência." },
	{ id: "sombria", name: "Sombria", el: "knowledge", kind: "protection", page: 147, actor: { "bonus.stealth": 5 }, text: "+5 Furtividade sem penalidade de carga." },
	{ id: "cinetica", name: "Cinética", el: "energy", kind: "protection", page: 147, actor: { defense: 2, "rd.physical": 2 }, heavyRD: 5, text: "Defesa +2 e RD 2 (5 se pesada)." },
	{ id: "lepida", name: "Lépida", el: "energy", kind: "protection", page: 147, actor: { "bonus.athletics": 10, speed: 3 }, text: "+10 Atletismo e +3m." },
	{ id: "voltaica", name: "Voltaica", el: "energy", kind: "protection", page: 147, actor: { "rd.energyDamage": 10 }, text: "RD Energia 10; arcos de Energia (2 PE)." },
	{ id: "letargica", name: "Letárgica", el: "death", kind: "protection", page: 147, actor: { defense: 2 }, text: "Defesa +2; chance de ignorar dano extra de críticos." },
	{ id: "repulsiva", name: "Repulsiva", el: "death", kind: "protection", page: 147, actor: { "rd.deathDamage": 10 }, text: "RD Morte 10; camada de Lodo (2 PE)." },
	{ id: "regenerativa", name: "Regenerativa", el: "blood", kind: "protection", page: 147, actor: { "rd.bloodDamage": 10 }, text: "RD Sangue 10; movimento + 1 PE: cura 1d12." },
	{ id: "sadica", name: "Sádica", el: "blood", kind: "protection", page: 147, text: "+1 ataque e dano a cada 10 de dano sofrido desde seu último turno." },
	// Acessórios (LR p. 147)
	{ id: "carisma", name: "Carisma", el: "knowledge", kind: "accessory", page: 147, actor: { "attr.pre": 1 }, text: "+1 Presença (sem PE extra)." },
	{ id: "conjuracao", name: "Conjuração", el: "knowledge", kind: "accessory", page: 147, text: "Guarda um ritual de 1º círculo; –1 PE se você já o conhece." },
	{ id: "reflexao", name: "Reflexão", el: "knowledge", kind: "accessory", page: 147, text: "Reflete um ritual por rodada (PE = custo)." },
	{ id: "sagacidade", name: "Sagacidade", el: "knowledge", kind: "accessory", page: 147, actor: { "attr.int": 1 }, text: "+1 Intelecto (sem perícias extras)." },
	{ id: "defesa", name: "Defesa", el: "energy", kind: "accessory", page: 147, actor: { defense: 5 }, text: "+5 Defesa." },
	{ id: "destreza", name: "Destreza", el: "energy", kind: "accessory", page: 147, actor: { "attr.dex": 1 }, text: "+1 Agilidade." },
	{ id: "potencia", name: "Potência", el: "energy", kind: "accessory", page: 147, actor: { "dt.all": 1 }, text: "+1 na DT de habilidades, poderes e rituais." },
	{ id: "esforco-adicional", name: "Esforço Adicional", el: "death", kind: "accessory", page: 147, actor: { pe: 5 }, text: "+5 PE (após um dia de uso)." },
	{ id: "disposicao", name: "Disposição", el: "blood", kind: "accessory", page: 147, actor: { "attr.vit": 1 }, text: "+1 Vigor." },
	{ id: "pujanca", name: "Pujança", el: "blood", kind: "accessory", page: 147, actor: { "attr.str": 1 }, text: "+1 Força." },
	{ id: "vitalidade", name: "Vitalidade", el: "blood", kind: "accessory", page: 147, actor: { pv: 15 }, text: "+15 PV (após um dia de uso)." },
];

export const ALL_UPGRADES = [...MODIFICATIONS.map((m) => ({ ...m, type: "mod" })), ...CURSES.map((c) => ({ ...c, type: "curse" }))];

export function findUpgrade(id) {
	return ALL_UPGRADES.find((u) => u.id === id) ?? null;
}

/** Que tipo de item é: arma de fogo, corpo a corpo, munição, proteção, acessório. */
export function itemKind(item) {
	const s = item?.system ?? {};
	if (item?.type === "protection") return "protection";
	if (item?.type === "armament") {
		const prof = String(s.proficiency ?? "").toLowerCase();
		const ranged = s.types?.rangeType?.name === "ranged";
		const ammo = String(s.types?.ammunitionType ?? "");
		if (ranged && (ammo || /fogo|fire|tatic|pesad/.test(prof))) return "firearm";
		return "melee";
	}
	if (item?.type === "generalEquipment") {
		if (/muni/i.test(item.name)) return "ammo";
		return "accessory";
	}
	return "other";
}

/** Upgrades que cabem num item. */
export function upgradesFor(item) {
	const k = itemKind(item);
	return ALL_UPGRADES.filter((u) => {
		if (u.kind === k) return true;
		if (u.kind === "weapon") return k === "melee" || k === "firearm";
		return false;
	});
}

/** Soma os efeitos "item" das upgrades aplicadas. */
export function itemBonuses(ids = []) {
	const out = { attack: 0, damage: 0, damageDice: 0, margin: 0, mult: 0, extras: [], automatic: false, marginDouble: false, onHitStatus: [], spend: [] };
	for (const id of ids) {
		const u = findUpgrade(id);
		if (!u?.item) continue;
		const i = u.item;
		out.attack += i.attack ?? 0;
		out.damage += i.damage ?? 0;
		out.damageDice += i.damageDice ?? 0;
		out.margin += i.margin ?? 0;
		out.mult += i.mult ?? 0;
		if (i.damageExtra) out.extras.push({ formula: i.damageExtra, type: i.damageExtraType ?? null, crit: !!i.extraCrits, source: u.name });
		if (i.automatic) out.automatic = true;
		if (i.marginDouble) out.marginDouble = true;
		if (i.onHitStatus) out.onHitStatus.push(i.onHitStatus);
		if (u.cost) out.spend.push({ id: u.id, name: u.name, cost: u.cost, attack: i.onSpendAttack ?? 0, damage: i.onSpend ?? null, type: i.onSpendType ?? null, ignoreRD: !!i.onSpendIgnoreRD });
	}
	return out;
}

/** Margem de ameaça "dobrada" (Predadora): 19 → 18, 18 → 16 etc. (amplitude dobra). */
export function doubleMargin(margin) {
	const width = 21 - margin;
	return Math.max(2, 21 - width * 2);
}

/** Mudanças de Efeito Ativo (actor) de uma upgrade. heavy: proteção pesada (Cinética). */
export function actorChanges(id, { heavy = false } = {}) {
	const u = findUpgrade(id);
	if (!u?.actor) return [];
	const ADD = 2;
	return Object.entries(u.actor).map(([k, v]) => {
		let value = v;
		if (u.id === "cinetica" && k === "rd.physical" && heavy) value = u.heavyRD;
		if (k.startsWith("attr.")) return { key: `system.attributes.${k.slice(5)}.value`, mode: ADD, value: String(value) };
		const sys = { defense: "system.defense.value", speed: "system.desloc.value", pv: "system.PV.bonus", pe: "system.PE.bonus", san: "system.SAN.bonus" }[k];
		if (sys) return { key: sys, mode: ADD, value: String(value) };
		return { key: `${P}.${k}`, mode: ADD, value: String(value) };
	});
}

/** Categoria extra: +1 por modificação; maldições também contam (+1 cada). */
export function categoryIncrease(ids = []) {
	return ids.length;
}
