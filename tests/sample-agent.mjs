// Agente de exemplo: ficha pré-pronta do compêndio do sistema + derivados que o Foundry calcularia.
import fs from "node:fs";
import { findRitual, toSystemData } from "../scripts/logic/ritual-data.mjs";
const here = new URL("./fixtures/", import.meta.url);
const DEG = { untrained: 0, trained: 5, veteran: 10, expert: 15 };

export function loadAgent(file = "elouise-elahi-anaki.json") {
  const raw = JSON.parse(fs.readFileSync(new URL(file, here), "utf8"));
  const sys = structuredClone(raw.system);
  for (const s of Object.values(sys.skills)) s.degree.value = DEG[s.degree.label] ?? 0;
  return { raw, sys };
}

export function sampleAgent() {
  const { raw, sys } = loadAgent();
  sys.PV = { value: 14, max: 28, nonLethal: 0, perRound: 1 };
  sys.SAN = { value: 20, max: 32, perRound: 1 };
  sys.PE = { value: 9, max: 13, perRound: 5 };
  sys.PD = { value: 10, max: 20, perRound: 5 };
  sys.skills.occultism.degree = { label: "veteran", value: 10 };
  sys.skills.investigation.degree = { label: "trained", value: 5 };
  sys.skills.freeSkill.name = "Pilotagem de Drone";
  sys.spaces = { value: 6, max: 10, pct: 60, over: false, bonus: sys.spaces?.bonus };
  sys.defense = { value: 12, dodge: 12, bonus: 0 };
  sys.ritual = { DT: 17 };
  sys.patent = { name: "Agente Especial", prestigePoints: 20, creditLimit: "Médio", itemLimit1: 3, itemLimit2: 1, itemLimit3: 0, itemLimit4: 0 };
  const items = raw.items.map((i, n) => ({ id: i._id ?? `it${n}`, name: i.name, img: i.img, type: i.type, system: i.system, sort: i.sort ?? n }));
  const ritual = (id, name, element) => { const s = toSystemData(findRitual(name)); return { id, name, img: "icons/svg/book.svg", type: "ritual", sort: 0, system: { ...s, element: element ?? s.element } }; };
  items.push(ritual("r1", "Amaldiçoar Arma", "blood"), ritual("r2", "Decadência"), ritual("r3", "Eletrocussão"), ritual("r6", "Arma Atroz"), ritual("r4", "Aprimorar Mente"), ritual("r5", "Medo Tangível"));
  return { name: raw.name, img: raw.img, system: sys, items, statuses: ["fatigued"] };
}
