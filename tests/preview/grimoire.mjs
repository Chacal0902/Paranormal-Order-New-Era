// Gera a prévia do Grimório capturando o HTML do diálogo.
import fs from "node:fs";
const flat = (o, p = "", out = {}) => { for (const [k, v] of Object.entries(o)) typeof v === "object" ? flat(v, p + k + ".", out) : (out[p + k] = v); return out; };
const dict = { ...flat(JSON.parse(fs.readFileSync(process.env.SYS_LANG, "utf8"))), ...flat(JSON.parse(fs.readFileSync(new URL("../../lang/pt-BR.json", import.meta.url), "utf8"))) };
const fmt = (k, d) => { let s = dict[k] ?? k; for (const [a, b] of Object.entries(d ?? {})) s = s.replaceAll(`{${a}}`, b); return s; };
let html = "";
globalThis.game = { i18n: { localize: (k) => fmt(k), format: fmt }, settings: { get: () => true } };
globalThis.foundry = { applications: { api: { DialogV2: { wait: async (o) => { html = o.content; return null; } } } } };
const { grimoire } = await import("../../scripts/foundry/resources.mjs");
const actor = { items: [{ type: "ritual", name: "Decadência" }], itemTypes: { class: [{ name: "Ocultista" }] }, system: { NEX: { value: 30 } } };
actor.items.filter = Array.prototype.filter.bind(actor.items);
await grimoire(actor);
fs.writeFileSync(new URL("./grimoire.html", import.meta.url), `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"><link rel="stylesheet" href="../../styles/op-dossie.css">
<style>body{margin:0;background:#0a0a0a;padding:16px;font-family:sans-serif}.application{width:640px;border:1px solid #444;border-radius:6px;overflow:hidden}.window-header{padding:6px 10px;background:#1a0b0e;color:#eee}.window-content{padding:10px}
.opd-dialog-app input,.opd-dialog-app select{background:#000a;color:#eee;border:1px solid #3a333c;height:26px;border-radius:4px}</style></head><body>
<div class="application opd-dialog-app opd-grimoire-app"><header class="window-header"><i class="fas fa-book-skull"></i> Grimório da Ordem</header><section class="window-content">${html}</section></div>
<script>document.querySelectorAll('.opd-grim-row input')[3].checked=true;document.querySelectorAll('.opd-grim-row input')[6].checked=true;</script></body></html>`);
console.log("ok");
