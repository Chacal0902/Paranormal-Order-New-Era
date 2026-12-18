// Prévia da v0.3: Bestiário, Oficina e painel da ficha de Ameaça (HTML estático + CSS do módulo).
import fs from "node:fs";
const flat = (o, p = "", out = {}) => { for (const [k, v] of Object.entries(o)) typeof v === "object" ? flat(v, p + k + ".", out) : (out[p + k] = v); return out; };
const dict = { ...flat(JSON.parse(fs.readFileSync(process.env.SYS_LANG, "utf8"))), ...flat(JSON.parse(fs.readFileSync(new URL("../../lang/pt-BR.json", import.meta.url), "utf8"))) };
const fmt = (k, d) => { let s = dict[k] ?? k; for (const [a, b] of Object.entries(d ?? {})) s = s.replaceAll(`{${a}}`, b); return s; };
let html = "";
globalThis.game = { i18n: { localize: (k) => fmt(k), format: fmt }, settings: { get: () => true }, actors: { filter: () => [{ name: "A", system: { NEX: { value: 35 } } }, { name: "B", system: { NEX: { value: 35 } } }, { name: "C", system: { NEX: { value: 40 } } }] }, user: { isGM: true } };
globalThis.foundry = { applications: { api: { DialogV2: { wait: async (o) => { html = o.content; return null; } } } } };
const hooks = {};
globalThis.Hooks = { on: (n, f) => (hooks[n] ??= []).push(f) };

const head = (w) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"><link rel="stylesheet" href="../../styles/op-dossie.css">
<style>body{margin:0;background:#0a0a0a;padding:16px;font-family:sans-serif}.application{width:${w}px;border:1px solid #444;border-radius:6px;overflow:hidden;background:#141216}.window-header{padding:6px 10px;background:#1a0b0e;color:#eee}.window-content{padding:10px}
.opd-dialog-app input,.opd-dialog-app select{background:#000a;color:#eee;border:1px solid #3a333c;height:26px;border-radius:4px}.opd-grim-list{max-height:520px;overflow:auto}</style></head><body>`;

const { bestiary, registerThreatPanel } = await import("../../scripts/foundry/bestiary.mjs");
await bestiary();
fs.writeFileSync(new URL("./bestiary.html", import.meta.url), `${head(700)}<div class="application opd-dialog-app opd-grimoire-app"><header class="window-header"><i class="fas fa-skull"></i> Bestiário</header><section class="window-content">${html}</section></div>
<script>const r=[...document.querySelectorAll('.opd-best-row')];['zumbi-de-sangue','aracnasita','esqueleto-de-lodo'].forEach(id=>document.querySelector('[name="'+id+'"]').checked=true);
document.querySelector('[data-opd-enc]').innerHTML='VD 120 × NEX 110: <strong class="enc-balanced">equilibrado</strong>';</script></body></html>`);

const { workshop } = await import("../../scripts/foundry/workshop.mjs");
const pistol = { name: "Pistola", type: "armament", isOwner: true, flags: { "op-dossie": { upgrades: ["mira-laser"] } }, system: { proficiency: "tactical", types: { rangeType: { name: "ranged" }, ammunitionType: "bullets" } }, getFlag(s, k) { return this.flags[s]?.[k]; } };
await workshop(pistol);
fs.writeFileSync(new URL("./workshop.html", import.meta.url), `${head(600)}<div class="application opd-dialog-app opd-grimoire-app"><header class="window-header"><i class="fas fa-screwdriver-wrench"></i> Oficina: Pistola</header><section class="window-content">${html}</section></div></body></html>`);

// Painel da Ameaça: monta o DOM com um mini "document" baseado em strings
const { toThreatData, findThreat } = await import("../../scripts/logic/threat-data.mjs");
const data = toThreatData(findThreat("Zumbi de Sangue Bestial"));
const actor = { type: "threat", name: data.name, system: data.system, flags: data.flags };
let panelHtml = "";
globalThis.document = { createElement: () => ({ set innerHTML(v) { panelHtml = v; }, get innerHTML() { return panelHtml; }, querySelector: () => null, querySelectorAll: () => [], className: "" }) };
const root = { querySelector: (s) => (s === ".window-content" ? { prepend: () => {} } : null) };
globalThis.HTMLElement = Object;
registerThreatPanel();
hooks.renderActorSheetV2[0]({ document: actor }, root);
const items = data.items.map((i) => `<li style="display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #333"><img src="../../${i.img.replace("icons/svg/", "tests/preview/icon.svg#")}" width="0"><strong>${i.name}</strong><span style="color:#999">${i.type === "armament" ? `${i.system.formulas.damage.formula} · crit ${i.system.critical} · x${i.system.numberOfAttacks}` : "habilidade"}</span></li>`).join("");
fs.writeFileSync(new URL("./threat.html", import.meta.url), `${head(720)}<div class="application"><header class="window-header"><i class="fas fa-skull"></i> ${data.name} (ficha de Ameaça do sistema)</header><section class="window-content" style="color:#ddd">
<section class="opd-threat-panel">${panelHtml}</section>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0;font-size:13px">
<div>PV <b>${data.system.attributes.hp.max}</b></div><div>Defesa <b>${data.system.defense.value}</b></div><div>Desloc. <b>${data.system.attributes.movement.walk}m</b></div><div>Tamanho <b>${data.system.size}</b></div>
${["perception", "initiative", "resilience", "reflexes", "will", "fighting"].map((k) => `<div>${k} <b>${data.system.attributes[data.system.skills[k].attr[0]].value}O+${data.system.skills[k].degree.override ?? 0}</b></div>`).join("")}
</div><ul style="list-style:none;padding:0">${items}</ul></section></div></body></html>`);
console.log("ok");
