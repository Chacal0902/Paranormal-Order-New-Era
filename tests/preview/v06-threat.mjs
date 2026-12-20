// Prévia do Dossiê de Criatura / Indivíduo / Aliado fora do Foundry (Handlebars + CSS do sistema e do módulo).
// Uso: HBS_PATH=... SYS_LANG=... SYS_DIR=... node tests/preview/v06-threat.mjs  → tests/preview/v06-threat-<modo>.html
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { buildThreatDoc } from "../../scripts/logic/sheet-doc.mjs";

const require = createRequire(import.meta.url);
const Handlebars = require(process.env.HBS_PATH || "handlebars");
const ROOT = path.resolve(new URL("../..", import.meta.url).pathname);
const SYS = process.env.SYS_DIR || "/home/user/src/op-system";
const flat = (o, p = "", out = {}) => { for (const [k, v] of Object.entries(o)) typeof v === "object" ? flat(v, p + k + ".", out) : (out[p + k] = v); return out; };
const dict = { ...flat(JSON.parse(fs.readFileSync(process.env.SYS_LANG || `${SYS}/lang/pt-BR.json`, "utf8"))), ...flat(JSON.parse(fs.readFileSync(path.join(ROOT, "lang/pt-BR.json"), "utf8"))) };
const t = (k) => dict[k] ?? k;
const L = (k, d) => dict[`OPD.${k}`] ?? d;
Handlebars.registerHelper("localize", (k) => t(k));
Handlebars.registerHelper("eq", (a, b) => a === b);
Handlebars.registerHelper("gt", (a, b) => a > b);
Handlebars.registerHelper("ternary", (c, a, b) => (c ? a : b));
Handlebars.registerHelper("numberFormat", (n, o) => { const v = Number(n) || 0; return o?.hash?.sign && v >= 0 ? `+${v}` : String(v); });
Handlebars.registerHelper("selectOptions", (choices, o) => new Handlebars.SafeString(Object.entries(choices).map(([k, v]) => `<option value="${k}" ${k === o.hash.selected ? "selected" : ""}>${o.hash.localize ? t(v) : v}</option>`).join("")));

const degree = { untrained: "op.degreeTrainingChoices.dest", trained: "op.degreeTrainingChoices.trei", veteran: "op.degreeTrainingChoices.vet", expert: "op.degreeTrainingChoices.expe" };
const skill = (label, attr, deg, value) => ({ label, attr: [attr], degree: { label: deg, value, override: null } });
const base = {
  attributes: { hp: { value: 128, max: 200 }, vd: { value: 100 }, movement: { walk: 12 }, dex: { value: 2 }, str: { value: 3 }, int: { value: 1 }, pre: { value: 2 }, vit: { value: 3 } },
  defense: { value: 23 }, size: "large", elements: { main: "blood", others: "" }, details: { creatureType: "creature" },
  disturbingPresence: { dt: 20, mentalDamage: "4d6" },
  skills: {
    fighting: skill("Luta", "FOR", "veteran", 10), aim: skill("Pontaria", "AGI", "untrained", 0), resilience: skill("Fortitude", "VIG", "trained", 5),
    reflexes: skill("Reflexos", "AGI", "untrained", 0), will: skill("Vontade", "PRE", "trained", 5), initiative: skill("Iniciativa", "AGI", "expert", 15),
    perception: skill("Percepção", "PRE", "trained", 5), freeSkill: { ...skill("", "INT", "untrained", 0), name: "Furtividade" },
  },
};
const variants = {
  creature: { name: "Zumbi de Sangue Bestial", img: "creature.svg", system: base },
  person: { name: "Cultista da Seita Ascendente", img: "portrait.svg", system: { ...base, elements: { main: "fear" }, details: { creatureType: "person" }, attributes: { ...base.attributes, vd: { value: 40 }, hp: { value: 30, max: 30 } } } },
  ally: { name: "Dra. Helena Vasquez", img: "portrait.svg", system: { ...base, elements: { main: "knowledge" }, details: { creatureType: "person" }, disturbingPresence: { dt: 0, mentalDamage: "" }, attributes: { ...base.attributes, vd: { value: 20 }, hp: { value: 18, max: 25 } } } },
};
const sheetTpl = Handlebars.compile(fs.readFileSync(path.join(ROOT, "templates/threat/header.hbs"), "utf8"));
const attacksTpl = Handlebars.compile(fs.readFileSync(`${SYS}/templates/threat/parts/threat-attacks.hbs`, "utf8"));
for (const [mode, v] of Object.entries(variants)) {
  const ctx = {
    actor: { name: v.name, img: v.img, type: "threat" }, system: v.system, editable: true,
    opdDoc: buildThreatDoc({ id: `abc${mode}`, mode, system: v.system, t: L }),
    elements: { blood: "op.elementChoices.blood", death: "op.elementChoices.death", knowledge: "op.elementChoices.knowledge", energy: "op.elementChoices.energy", fear: "op.elementChoices.fear" },
    threatTypes: { creature: "op.threatTypeChoices.creature", person: "op.threatTypeChoices.person", animal: "op.threatTypeChoices.animal" },
    threatSizes: { small: "op.threatSizeChoices.small", medium: "op.threatSizeChoices.medium", large: "op.threatSizeChoices.large" },
    optionDegreeThreat: degree,
    viewResistances: { blood: { value: 10, isVisible: true, translatedLabel: "Sangue" }, ballistic: { value: 5, isVisible: true, translatedLabel: "Balístico" }, knowledge: { vulnerable: true, isVisible: true, translatedLabel: "Conhecimento" }, mental: { immune: true, isVisible: true, translatedLabel: "Mental" } },
    viewTraits: { smell: { isVisible: true, translatedLabel: "Faro" }, dark: { isVisible: true, translatedLabel: "Visão no escuro" } },
    attacks: [{ _id: "a1", name: "Mordida de Sangue", img: "icon.svg", system: { formulas: { attack: { formula: "3d20+15" }, damage: { formula: "2d10+5" } } } }, { _id: "a2", name: "Garras", img: "icon.svg", system: { formulas: { attack: { formula: "3d20+15" }, damage: { formula: "2d6+5" } } } }],
    tab: { cssClass: "active" },
  };
  const panel = mode === "creature" ? `<section class="opd-threat-panel"><div class="opd-tp-row"><span class="opd-tp-vd">VD <strong>100</strong></span><span class="opd-tp-el el-blood">Sangue</span><span class="opd-tp-src">Livro de Regras p. 203</span></div><div class="opd-tp-row"><button type="button"><i class="fas fa-eye"></i> Presença DT 20 · 4d6</button></div></section>` : "";
  let html = sheetTpl(ctx).replace('<div class="opd-tp-slot"></div>', `<div class="opd-tp-slot">${panel}</div>`);
  html += `<nav class="tabs sheet-tabs" data-group="primary"><a class="item active" data-tab="attacks">Ataques</a><a class="item" data-tab="abilities">Habilidades</a><a class="item" data-tab="enigmas">Enigmas</a><a class="item" data-tab="effects">Efeitos</a></nav>`;
  html += attacksTpl(ctx);
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
<link rel="stylesheet" href="${process.env.SYS_CSS || `file://${SYS}/css/ordemparanormal.css`}">
<link rel="stylesheet" href="../../styles/op-dossie.css"><link rel="stylesheet" href="../../styles/op-dossie-v06.css">${process.env.OPD_ART ? `<link rel="stylesheet" href="${process.env.OPD_ART}">` : ""}
<style>body{margin:0;background:#0a0a0a;padding:16px;font-family:sans-serif}.application{width:760px;height:880px;display:flex;flex-direction:column;border-radius:6px;overflow:hidden}.window-header{padding:6px 10px;font-size:13px;flex:0 0 auto}.window-content{flex:1;overflow:auto;display:flex;flex-direction:column}</style></head>
<body class="system-ordemparanormal ${process.env.OPD_ART ? "opd-art" : ""}"><form class="application sheet ordemparanormal actor threat themed theme-light opd-creature opd-mode-${mode}" data-opd-element="${ctx.opdDoc.element}">
<header class="window-header">${v.name}</header><section class="window-content">${html}</section></form></body></html>`;
  fs.writeFileSync(path.join(ROOT, `tests/preview/v06-threat-${mode}.html`), doc);
  console.log("ok", mode);
}
