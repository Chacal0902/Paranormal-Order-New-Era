// Dados de apresentação das fichas "documento" (v0.6): Ficha de Agente, Dossiê de Criatura,
// Registro de Aliado. Puro (sem Foundry) para poder testar.

export const ELEMENTS = ["blood", "death", "knowledge", "energy", "fear"];
export const THREAT_ATTRS = [
  { key: "dex", short: "AGI", title: "op.attDex" },
  { key: "str", short: "FOR", title: "op.attStr" },
  { key: "int", short: "INT", title: "op.attInt" },
  { key: "pre", short: "PRE", title: "op.attPre" },
  { key: "vit", short: "VIG", title: "op.attVit" },
];

/** Número de arquivo estável a partir do id do documento (ex.: "OR-7F3A-21C9"). */
export function fileNumber(id = "", prefix = "OR") {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const hex = h.toString(16).toUpperCase().padStart(8, "0");
  return `${prefix}-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

/**
 * Qual documento mostrar para uma ameaça.
 * ally: marcado na ficha, ou token com disposição amistosa (1) sem marcação contrária.
 */
export function sheetMode({ flag, disposition, creatureType } = {}) {
  if (flag === "ally" || flag === "creature" || flag === "person") return flag;
  if (Number(disposition) === 1) return "ally";
  return creatureType === "person" ? "person" : "creature";
}

/** Nível de ameaça em 5 barras a partir do VD (VD 20 ≈ 1 barra, 400+ = 5). */
export function threatLevel(vd = 0) {
  const v = Number(vd) || 0;
  const lvl = v >= 320 ? 5 : v >= 200 ? 4 : v >= 100 ? 3 : v >= 40 ? 2 : v > 0 ? 1 : 0;
  return { level: lvl, bars: [1, 2, 3, 4, 5].map((i) => i <= lvl) };
}

export function pct(value, max) {
  const m = Number(max) || 0;
  if (m <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round(((Number(value) || 0) / m) * 100)));
}

/**
 * Monta o bloco opdDoc usado pelo template templates/threat/header.hbs.
 * @param {object} p
 * @param {string} p.id, p.mode, p.element
 * @param {object} p.system   system da ameaça
 * @param {Function} p.t      (chave, reserva) => texto
 */
export function buildThreatDoc({ id, mode, system = {}, t = (k, d) => d ?? k }) {
  const element = ELEMENTS.includes(system.elements?.main) ? system.elements.main : "none";
  const hp = system.attributes?.hp ?? {};
  const hpPct = pct(hp.value, hp.max);
  const vd = system.attributes?.vd?.value ?? 0;
  const lvl = threatLevel(vd);
  const texts = {
    creature: { title: t("sheet.creatureTitle", "Dossiê de Criatura"), stamp: t("sheet.stampThreat", "Ameaça"), name: t("sheet.identification", "Identificação"), photo: t("sheet.photoCreature", "Registro visual") },
    person: { title: t("sheet.personTitle", "Registro de Indivíduo Hostil"), stamp: t("sheet.stampWanted", "Procurado"), name: t("sheet.subject", "Indivíduo"), photo: t("sheet.photoPerson", "Foto de arquivo") },
    ally: { title: t("sheet.allyTitle", "Registro de Aliado"), stamp: t("sheet.stampAlly", "Aliado"), name: t("sheet.contact", "Nome do contato"), photo: t("sheet.photoAlly", "Foto de identificação") },
  }[mode] ?? null;
  const tx = texts ?? { title: t("sheet.creatureTitle", "Dossiê de Criatura"), stamp: t("sheet.stampThreat", "Ameaça"), name: t("sheet.identification", "Identificação"), photo: t("sheet.photoCreature", "Registro visual") };
  const next = { creature: "person", person: "ally", ally: "creature" }[mode] ?? "person";
  const levelText = [t("sheet.lvl0", "Sem registro"), t("sheet.lvl1", "Baixo"), t("sheet.lvl2", "Moderado"), t("sheet.lvl3", "Alto"), t("sheet.lvl4", "Extremo"), t("sheet.lvl5", "Catastrófico")][lvl.level];
  return {
    mode: texts ? mode : "creature",
    element,
    org: t("sheet.org", "Ordo Realitas · Departamento de Ocorrências Paranormais"),
    title: tx.title,
    stamp: tx.stamp,
    nameLabel: tx.name,
    photoLabel: tx.photo,
    fileLabel: t("sheet.file", "Arquivo nº"),
    fileNo: fileNumber(id, mode === "ally" ? "AL" : "AM"),
    modeLabel: { creature: t("sheet.modeCreature", "Criatura"), person: t("sheet.modePerson", "Pessoa"), ally: t("sheet.modeAlly", "Aliado") }[mode] ?? t("sheet.modeCreature", "Criatura"),
    modeIcon: { creature: "fa-skull", person: "fa-user-secret", ally: "fa-handshake" }[mode] ?? "fa-skull",
    modeHint: t("sheet.modeHint", "Trocar o tipo de documento (Criatura → Pessoa → Aliado)"),
    nextMode: next,
    vdLabel: mode === "ally" ? t("sheet.vdAlly", "Poder (VD)") : t("sheet.vd", "Nível de ameaça (VD)"),
    vdLevel: lvl.level,
    vdBars: lvl.bars,
    vdText: levelText,
    hpPct,
    hpLow: hpPct > 0 && hpPct <= 25,
    hidePresence: mode === "ally" && !Number(system.disturbingPresence?.dt),
    attrs: THREAT_ATTRS.map((a) => ({ ...a, title: t(a.title, a.short), value: system.attributes?.[a.key]?.value ?? 0 })),
  };
}
