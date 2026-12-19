// Automação de rituais: só números (dano, condições, áreas), sem texto dos livros.
// A resistência (Fortitude/Reflexos/Vontade e anula/parcial/metade) vem de data/rituals.mjs.
//
// Cada forma (n = normal, s = Discente, t = Verdadeiro) herda da anterior e só muda o que difere:
//   dmg:   [[fórmula, tipo]]      dano nos alvos (tipo curto: energy, blood, cutting...)
//   cond:  [[condição, rodadas]]  condição em quem falha (rodadas 0 = até remover)
//   saved: { dmg, cond }          o que acontece com quem passa, quando é diferente de "metade e sem condição"
//   fail:  { set: "pv0"|"san0", cond } efeito especial de quem falha
//   noSave: true                  sem teste de resistência nesta forma
//   area:  { t: "sphere"|"cone"|"line"|"emanation", d: metros, self: true se centrada no conjurador }
//   chosen: true                  "seres escolhidos" (todos os alvos marcados)
//   heal / temp: fórmula          cura PV / PV temporários nos alvos (self: true = no conjurador)
//   tempFromDamage: true          PV temporários iguais ao dano causado
//   effect: { name, changes: [[chave, valor]], rounds|scene } efeito ativo (como o DAE) no conjurador ou alvo
//   ignoreRD: true                dano ignora resistência
//   repeat: true                  a condição/dano se repete a cada turno (lembrete no card)
//   res: "Vontade parcial"         resistência quando o livro não traz uma na ficha do ritual
//   manual: "dica"                o ritual tem parte que fica com a mesa
// Revise à mão se algum número da sua edição for diferente.

const F = "flags.op-dossie";

export const RITUAL_AUTO = {
	"Eletrocussão": { n: { dmg: [["3d6", "energy"]], cond: [["vulnerable", 1]] }, s: { dmg: [["6d6", "energy"]], area: { t: "line", d: 30 } }, t: { dmg: [["8d6", "energy"]], chosen: true, area: null } },
	"Decadência": { n: { dmg: [["2d8+2", "death"]] }, s: { dmg: [["3d8+3", "death"]], noSave: true }, t: { dmg: [["8d8+8", "death"]], noSave: false, area: { t: "sphere", d: 6, self: true } } },
	"Hemofagia": { n: { dmg: [["6d6", "blood"]] }, s: { noSave: true } },
	"Descarnar": { n: { dmg: [["3d8", "cutting"], ["3d8", "blood"]], cond: [["bleeding", 0]] }, s: { dmg: [["5d8", "cutting"], ["5d8", "blood"]] } },
	"Ferver Sangue": { n: { dmg: [["4d8", "blood"]], cond: [["weak", 0]], repeat: true } },
	"Flagelo de Sangue": { n: { dmg: [["10d6", "blood"]], cond: [["nauseated", 1]] } },
	"Inexistir": {
		n: { dmg: [["10d12+10", "knowledge"]], saved: { dmg: [["2d12", "knowledge"]], cond: [["debilitated", 1]] } },
		s: { dmg: [["15d12+15", "knowledge"]], saved: { dmg: [["3d12", "knowledge"]], cond: [["debilitated", 1]] } },
		t: { dmg: [["20d12+20", "knowledge"]], saved: { dmg: [["4d12", "knowledge"]], cond: [["debilitated", 1]] } },
	},
	"Invadir Mente": { n: { dmg: [["6d6", "knowledge"]], cond: [["stunned", 1]], manual: "rajada mental; a ligação telepática fica com a mesa" }, s: { dmg: [["10d6", "knowledge"]] }, t: { dmg: [["10d6", "knowledge"]] } },
	"Lâmina do Medo": { n: { fail: { set: "pv0", cond: [["dying", 0]] }, saved: { dmg: [["10d8", "fear"]], cond: [["frightened", 1]], ignoreRD: true } } },
	"Conhecendo o Medo": { n: { fail: { set: "san0", cond: [["maddening", 0]] }, saved: { dmg: [["10d6", "mental"]], cond: [["frightened", 1]] } } },
	"Miasma Entrópico": { n: { dmg: [["4d8", "chemical"]], cond: [["nauseated", 1]], area: { t: "sphere", d: 6 } }, s: { dmg: [["6d8", "death"]] } },
	"Paradoxo": { n: { dmg: [["6d6", "death"]], area: { t: "sphere", d: 6 } }, t: { dmg: [["13d6", "death"]] } },
	"Poeira da Podridão": { n: { dmg: [["4d8", "death"]] }, t: { dmg: [["4d8+16", "death"]] } },
	"Presença do Medo": { n: { res: "Vontade parcial", dmg: [["5d8", "mental"], ["5d8", "fear"]], cond: [["stunned", 1]], area: { t: "emanation", d: 9, self: true } } },
	"Purgatório": { n: { dmg: [["6d6", "blood"]], repeat: true } },
	"Deflagração de Energia": { n: { dmg: [["3d10*10", "energy"]] } },
	"Esfolar": { n: { dmg: [["3d4+3", "cutting"]], cond: [["bleeding", 0]] }, s: { dmg: [["5d4+5", "cutting"]], area: { t: "sphere", d: 6 } }, t: { dmg: [["10d4+10", "cutting"]] } },
	"Desfazer Sinapses": { n: { dmg: [["2d6+2", "knowledge"]], cond: [["frustrated", 1]] }, s: { dmg: [["3d6+3", "knowledge"]] }, t: { dmg: [["8d6+8", "knowledge"]], cond: [["dispirited", 1]] } },
	"Cicatrização": { n: { heal: "3d8+3", noSave: true }, s: { heal: "5d8+5" }, t: { heal: "7d8+7" } },
	"Consumir Manancial": { n: { temp: "3d6", self: true, noSave: true }, s: { temp: "6d6" }, t: { temp: null, self: false, noSave: false, res: "Fortitude reduz à metade", dmg: [["3d6", "death"]], area: { t: "sphere", d: 6, self: true }, tempFromDamage: true } },
	"Amaldiçoar Arma": {
		n: { noSave: true, effect: { name: "Amaldiçoar Arma", changes: [[`${F}.damage.formula`, "1d6"]], scene: true } },
		s: { effect: { name: "Amaldiçoar Arma", changes: [[`${F}.damage.formula`, "2d6"]], scene: true } },
		t: { effect: { name: "Amaldiçoar Arma", changes: [[`${F}.damage.formula`, "4d6"]], scene: true } },
	},
	"Chamas do Caos": { n: { noSave: true, effect: { name: "Chamejar", changes: [[`${F}.damage.formula`, "1d6"]], scene: true }, manual: "outras manipulações do fogo ficam com a mesa" }, s: { effect: null, noSave: false, res: "Reflexos reduz à metade", dmg: [["4d6", "energy"]] }, t: { dmg: [["8d6", "energy"]] } },
	"Contenção Fantasmagórica": { t: { dmg: [["2d6+2", "energy"]] } },
	"Tentáculos de Lodo": { n: { dmg: [["2d6", "impact"], ["2d6", "death"]] }, t: { dmg: [["3d6", "impact"], ["3d6", "death"]] } },
	"Transfigurar Água": { n: { res: "Fortitude reduz à metade", dmg: [["5d8", "energy"]] }, t: { dmg: [["10d8", "energy"]] } },
	"Transfigurar Terra": { n: { res: "Reflexos reduz à metade", dmg: [["10d6", "impact"]] } },
	"Vomitar Pestes": { n: { res: "Reflexos reduz à metade", dmg: [["5d12", "blood"]] } },
	"Perturbação": { s: { dmg: [["3d8", "knowledge"]], cond: [["shaken", 1]] } },
	"Tecer Ilusão": { t: { dmg: [["6d6", "knowledge"]] } },
	"Forma Monstruosa": {
		n: { self: true, noSave: true, temp: "30", effect: { name: "Forma Monstruosa", changes: [[`${F}.attack.bonus`, 5], [`${F}.damage.bonus`, 5]], sustained: true } },
		t: { temp: "50", effect: { name: "Forma Monstruosa", changes: [[`${F}.attack.bonus`, 10], [`${F}.damage.bonus`, 10]], sustained: true } },
	},
	"Tela de Ruído": { n: { self: true, noSave: true, temp: "30", manual: "os PV temporários só absorvem dano físico" }, s: { temp: "60" } },
	"Martírio de Sangue": { n: { self: true, noSave: true, temp: "30", effect: { name: "Martírio de Sangue", changes: [[`${F}.attack.bonus`, 10], [`${F}.damage.bonus`, 10], [`${F}.defense`, 10]], sustained: true } } },
	"Fim Inevitável": { n: { dmg: [["100", "death"]], noSave: true, repeat: true, manual: "repete a cada rodada" } },
	"Transfusão Vital": { n: { manual: "você escolhe quantos PV transfere; aplique no card" } },
	// Terror Medieval (suplemento de fã)
	"Pira Humana": { n: { dmg: [["2d6", "energy"]], cond: [["burning", 0]], manual: "+1d6 para cada 5 pontos do alvo em Ocultismo, Religião ou Vontade" }, s: { dmg: [["3d6", "energy"]], failEffect: { name: "Pira Humana", changes: [[`${F}.defense`, -2]], scene: true } }, t: { chosen: true } },
	"Trombeta do Apocalipse": { n: { dmg: [["12d8+10", "energy"]], cond: [["deaf", 0]], condOnly: true }, s: { dmg: [["15d10+10", "energy"]] } },
	"Fome Insaciável": { n: { saved: { dmg: [["4d8", "fear"]] }, manual: "quem falha só tenta se alimentar; condições em sequência ficam com a mesa", repeat: true }, t: { saved: { dmg: [["10d8", "fear"]] } } },
	"Segundo Sol": { n: { cond: [["flatfooted", 0], ["dazzled", 0]], repeat: true } },
	"Distorcer Sombras": { n: { cond: [["frightened", 0]], saved: { cond: [["shaken", 1]] } } },
	"Olho por Olho": { n: { manual: "quem falha perde mãos, pernas ou olhos: escolha no card" } },
	"Rei dos Ratos": { n: { noSave: true, manual: "convoca 3 criaturas (30 PV, Defesa 25); o ataque delas causa 3d6+2 de Medo (Vontade metade)" } },
	"Cosanguinidade": { n: { manual: "dano que você sofre é triplicado no alvo (Fortitude metade)" }, s: { self: true, noSave: true, selfDmg: [["3d6", "blood"]] } },
};

/** Tipo curto → chave de dano do sistema. */
export const DMG = {
	energy: "energyDamage", blood: "bloodDamage", death: "deathDamage", knowledge: "knowledgeDamage", fear: "fearDamage",
	cutting: "cuttingDamage", impact: "impactDamage", piercing: "piercingDamage", ballistic: "ballisticDamage",
	fire: "fireDamage", cold: "coldDamage", eletric: "eletricDamage", chemical: "chemicalDamage", mental: "mentalDamage",
};
