// Busca e conversão dos dados de rituais para os campos do sistema.
import { RITUALS as BOOK_RITUALS } from "../data/rituals.mjs";
import { RITUALS_MEDIEVAL } from "../data/medieval.mjs";

/** Rituais dos livros + os 10 do suplemento Terror Medieval (book "TM"). */
export const RITUALS = [...BOOK_RITUALS, ...RITUALS_MEDIEVAL];

export const normalize = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const INDEX = new Map(RITUALS.map((r) => [normalize(r.name), r]));
export const findRitual = (name) => INDEX.get(normalize(name)) ?? null;

const EXEC = { padrao: "default", livre: "free", movimento: "movement", completa: "complete", reacao: "reaction" };
const RANGE = { pessoal: "personal", toque: "touch", curto: "short", medio: "medium", longo: "long", extremo: "extreme", ilimitado: "unlimited" };

export function toSystemData(r) {
  const n = (s) => normalize(s);
  const exec = EXEC[n(r.execution).split(" ")[0]] ?? "";
  const range = RANGE[n(r.range).split(" ")[0]] ?? "";
  const d = n(r.duration);
  const duration = d.startsWith("instant") ? "instantaneous" : d.startsWith("cena") ? "scene" : d.startsWith("sustentada") ? "sustained" : d.startsWith("permanente") ? "permanent" : d ? "setDuration" : "";
  const t = n(r.target);
  let target = "";
  if (r.area && !r.target) target = "area";
  else if (/pessoa/.test(t)) target = "people";
  else if (/animal/.test(t)) target = "animals";
  else if (/arma/.test(t)) target = "weapons";
  else if (/objeto|acessorio|cadaver/.test(t)) target = "equipment";
  else if (/ser/.test(t)) target = "creatures";
  const qty = (r.target.match(/\d+/) ?? [""])[0];
  const res = n(r.resistance);
  const skillResis = /vontade/.test(res) ? "will" : /fortitude/.test(res) ? "resilience" : /reflexos/.test(res) ? "reflexes" : "";
  const resistance = /anula/.test(res) ? "nullifies" : /desacredita/.test(res) ? "discredits" : /metade/.test(res) ? "reducesByHalf" : /parcial/.test(res) ? "partial" : "";
  return {
    circle: r.circle,
    element: r.elements.length === 1 ? r.elements[0] : "",
    execution: exec,
    range,
    target,
    targetQtd: qty,
    duration,
    skillResis,
    resistance,
    studentForm: !!r.student,
    trueForm: !!r.true,
  };
}

/** Texto curto de referência (o texto completo fica no livro). */
export function referenceHtml(r, t = (k) => k) {
  const book = { SaH: "Sobrevivendo ao Horror", TM: "Terror Medieval (suplemento de fã)" }[r.book] ?? "Livro de Regras";
  const lines = [
    `<p><strong>${r.name}</strong> — ${r.circle}º círculo. <em>${book}${r.page ? `, p. ${r.page}` : ""}</em>.</p>`,
    `<p>Execução: ${r.execution || "—"} · Alcance: ${r.range || "—"} · ${r.target ? `Alvo: ${r.target}` : `Área/Efeito: ${r.area || "—"}`} · Duração: ${r.duration || "—"}${r.resistance ? ` · Resistência: ${r.resistance}` : ""}</p>`,
  ];
  const only = (f) => (f.only ? ` (só ${f.only})` : "") + (f.note ? ` — ${f.note}` : "");
  if (r.student) lines.push(`<p>Discente: +${r.student.extra} PE${r.student.requires ? `, requer ${r.student.requires}º círculo` : ""}${r.student.affinity ? " e afinidade" : ""}${only(r.student)}.</p>`);
  if (r.true) lines.push(`<p>Verdadeiro: +${r.true.extra} PE${r.true.requires ? `, requer ${r.true.requires}º círculo` : ""}${r.true.affinity ? " e afinidade" : ""}${only(r.true)}.</p>`);
  lines.push(`<p><em>Copie aqui o efeito do ritual a partir do livro.</em></p>`);
  return lines.join("");
}
