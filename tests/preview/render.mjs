// Renderiza a ficha Dossiê fora do Foundry (Handlebars + dados do agente de exemplo) para conferir o visual.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { buildAgentView } from "../../scripts/logic/viewmodel.mjs";
import { CONDITIONS, expandConditions } from "../../scripts/logic/conditions.mjs";
import { sampleAgent } from "../sample-agent.mjs";
import { TAB_DEFS_PLAIN } from "./tabs.mjs";

const require = createRequire(import.meta.url);
const Handlebars = require(process.env.HBS_PATH || "handlebars");
const ROOT = path.resolve(new URL("../..", import.meta.url).pathname);
const SYS_LANG = process.env.SYS_LANG; // lang/pt-BR.json do sistema
const flat = (o, p = "", out = {}) => { for (const [k, v] of Object.entries(o)) typeof v === "object" ? flat(v, p + k + ".", out) : (out[p + k] = v); return out; };
const dict = { ...(SYS_LANG ? flat(JSON.parse(fs.readFileSync(SYS_LANG, "utf8"))) : {}), ...flat(JSON.parse(fs.readFileSync(path.join(ROOT, "lang/pt-BR.json"), "utf8"))),
  "TYPES.Item.origin": "Origem", "TYPES.Item.class": "Classe", "TYPES.Item.path": "Trilha", "TYPES.Item.armament": "Armamentos", "TYPES.Item.protection": "Proteções", "TYPES.Item.generalEquipment": "Equipamentos Gerais" };
const t = (k, d) => { let s = dict[k] ?? k; if (d) for (const [a, b] of Object.entries(d)) s = s.replaceAll(`{${a}}`, b); return s; };
Handlebars.registerHelper("localize", (k, o) => t(k, o?.hash && Object.keys(o.hash).length ? o.hash : null));
Handlebars.registerHelper("eq", (a, b) => a === b);
Handlebars.registerHelper("or", (...a) => a.slice(0, -1).some(Boolean));

const mode = process.argv[2] || "normal";
const agent = sampleAgent();
if (mode === "critical") { agent.system.PV.value = 0; agent.system.SAN.value = 0; agent.statuses = ["dying", "maddening", "injured", "disturbed", "broken", "shaken"]; }
const flags = mode === "normal" ? { sustained: { itemId: "r6", name: "Arma Atroz" }, bonusDice: { exercise: 1, read: 2 }, affinity: "" } : {};
const opd = buildAgentView({ actor: agent, settings: { withoutSanity: mode === "nosan", progressRule: 1 }, t, spent: { value: 2 }, flags });
const direct = new Set(agent.statuses), all = expandConditions(direct);
const groups = {};
for (const c of CONDITIONS) { groups[c.group] ??= { key: c.group, label: t(`OPD.group.${c.group}`), items: [] }; groups[c.group].items.push({ id: c.id, label: t(`OPD.cond.${c.id}`), icon: "../../tests/preview/icon.svg", text: c.text, active: direct.has(c.id), implied: !direct.has(c.id) && all.has(c.id) }); }
for (const c of opd.conditions) c.icon = "../../tests/preview/icon.svg";
opd.img = "portrait.svg";
for (const g of opd.inventory) for (const i of g.items) i.img = "icon.svg";
for (const g of [...opd.abilities, ...opd.rituals]) for (const i of g.items) i.img = "icon.svg";
for (const k of ["origin", "class", "path"]) if (opd.details[k]) opd.details[k].img = "icon.svg";
const order = [0, 2, 4, 1, 3];
const ctx = {
  opd, isSurvivor: false, progressRuleIsNivel: false, system: agent.system,
  opdDetails: ["origin", "class", "path"].map((type) => ({ type, item: opd.details[type], label: t(`TYPES.Item.${type}`) })),
  opdPolygon: order.map((i) => `${opd.attributes[i].x},${opd.attributes[i].y}`).join(" "),
  opdDegrees: [{ key: "untrained", short: "—" }, { key: "trained", short: "T" }, { key: "veteran", short: "V" }, { key: "expert", short: "E" }],
  opdWeapons: opd.inventory.find((g) => g.type === "armament").items,
  opdConditionGroups: Object.values(groups),
  opdElements: ["blood", "death", "knowledge", "energy", "fear"].map((k) => ({ key: k, label: t(`op.elementChoices.${k}`) })),
  opdFileNo: "AG-3F9C-12A7",
  tabs: Object.fromEntries(TAB_DEFS_PLAIN.map((d, i) => [d.id, { ...d, group: "primary", cssClass: i === 0 ? "active" : "" }])),
};
const part = (name) => Handlebars.compile(fs.readFileSync(path.join(ROOT, "templates/agent", name + ".hbs"), "utf8"));
let body = part("header")(ctx) + part("tabs")(ctx);
for (const id of ["skills", "combat", "abilities", "rituals", "inventory"]) body += part(id)({ ...ctx, tab: { cssClass: id === "skills" ? "active" : "" } });
const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
<link rel="stylesheet" href="${process.env.SYS_CSS || `file://${process.env.SYS_DIR || "/home/user/src/op-system"}/css/ordemparanormal.css`}">
<link rel="stylesheet" href="../../styles/op-dossie.css">
<link rel="stylesheet" href="../../styles/op-dossie-v06.css">${process.env.OPD_ART ? `<link rel="stylesheet" href="${process.env.OPD_ART}">` : ""}
<style>body{margin:0;background:#0a0a0a;padding:16px;font-family:sans-serif}.application{width:860px;height:920px;display:flex;flex-direction:column;border:1px solid #444;border-radius:6px;overflow:hidden}
.window-header{padding:6px 10px;font-size:13px}.window-content{flex:1;display:flex;flex-direction:column}</style></head><body class="system-ordemparanormal ${process.env.OPD_ART ? 'opd-art' : ''}">
<form class="application ordemparanormal sheet actor themed theme-light opd opd-agent opd-paper"><header class="window-header">${agent.name}</header><section class="window-content">${body}</section></form>
<script>document.querySelectorAll('[data-action="tab"]').forEach(a=>a.onclick=()=>{document.querySelectorAll('.opd-tab').forEach(x=>x.classList.toggle('active',x===a));document.querySelectorAll('.window-content>.tab').forEach(s=>s.classList.toggle('active',s.dataset.tab===a.dataset.tab))});
document.querySelector('[data-action="opdFilterSkills"]').onclick=()=>document.querySelector('.application').classList.toggle('opd-only-trained');</script>
</body></html>`;
fs.writeFileSync(path.join(ROOT, `tests/preview/sheet-${mode}.html`), html);
console.log("ok", mode);
