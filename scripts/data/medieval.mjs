/**
 * Suplemento de fã "Terror Medieval" (OPRPG, Toca dos Monstros, v5.5) — dados de regra.
 *
 * Só números, nomes, páginas e resumos de regra escritos para o módulo. Nenhum
 * texto do suplemento é reproduzido; consulte o PDF para a descrição completa.
 * "page" = página impressa do suplemento. Chaves "actor" usam as mesmas chaves
 * de efeito da Oficina (defense, speed, pv, pe, san, bonus.*, dice.*, rd.* ...).
 */

export const BOOK = { id: "TM", name: "Terror Medieval", short: "TM", fan: true, version: "5.5" };

/* ------------------------------------------------------------------ */
/* Patentes, comércio e viagem                                         */
/* ------------------------------------------------------------------ */

export const PATENT_NAMES = {
	page: 22,
	map: { Recruta: "Novato", Operador: "Curioso", "Agente Especial": "Explorador", "Oficial de Operações": "Aventureiro", "Agente de Elite": "Campeão" },
};

/** Limite de itens à venda em Hamlet por categoria (p. 17). */
export const SHOP_LIMITS = { page: 17, 0: "1d8+1", 1: "1d6+1", 2: "1d4+1", 3: "1d3+1", 4: "1d2+1" };

/** Ida e volta do Calabouço (p. 17): teste estendido de Sobrevivência, 3 sucessos. */
export const TRAVEL = { page: 17, skill: "survival", dt: "10 + limite de PE", successes: 3, failCost: "1d4 PV ou 1d4 Estresse (cada um escolhe)" };

/* ------------------------------------------------------------------ */
/* Luz contra Escuridão (p. 22)                                        */
/* ------------------------------------------------------------------ */

export const LIGHT_LEVELS = ["dark", "dim", "fair", "bright"];
export const LIGHT = {
	page: 22,
	dark: {
		label: "Apagada",
		examples: "subterrâneo ou local fechado sem luz",
		beings: { stress: "2d8+2", saveDT: "10+limite", conditions: ["blind", "shaken", "vulnerable"], needs: "darkvision" },
		creatures: { tests: 2, defense: 2, camouflage: "total", presenceDice: 1 },
	},
	dim: {
		label: "Fraca",
		examples: "frestas de luz, até duas tochas",
		beings: { stress: "1d8+1", saveDT: "10+limite", conditions: ["vulnerable"], needs: "lowLightVision" },
		creatures: { tests: 2, defense: 2, camouflage: "light", presenceDice: 0 },
	},
	fair: { label: "Razoável", examples: "fogueira, até três tochas", beings: null, creatures: null },
	bright: {
		label: "Forte",
		examples: "ar livre de dia, quatro ou mais tochas",
		beings: { tests: 2 },
		creatures: { tests: -2, defense: 0, presenceDice: -1 },
	},
	sources: [
		{ name: "Tocha", radius: 6, level: "fair" },
		{ name: "Lampião", radius: 12, level: "bright" },
		{ name: "Lampião na cintura", radius: 6, level: "fair" },
		{ name: "Fogueira", radius: 9, level: "fair" },
	],
};

/* ------------------------------------------------------------------ */
/* Portas da Morte (p. 23)                                             */
/* ------------------------------------------------------------------ */

export const DEATH_DOOR = {
	page: 23,
	conditions: ["nauseated", "broken"],
	diePenalty: 1,
	stress: "1d8+1",
	baseDT: 10,
	stepDT: 2,
	/** DT para ameaças (opcional), por faixa de VD. */
	creatureDT: [
		{ max: 60, dt: 20 },
		{ max: 100, dt: 18 },
		{ max: 200, dt: 16 },
		{ max: 300, dt: 15 },
		{ max: Infinity, dt: 12 },
	],
};

/* ------------------------------------------------------------------ */
/* Combate Brutal (p. 24–27)                                           */
/* ------------------------------------------------------------------ */

export const REGIONS = ["head", "torso", "belly", "arms", "legs"];
export const BRUTAL = {
	page: 24,
	threshold: 0.2,
	regions: {
		head: { label: "Cabeça", defense: 5, margin: 1, effects: { 1: ["frustrated"], 2: ["dispirited"] }, tableFrom: 3, table: "head" },
		torso: { label: "Tronco", defense: 0, margin: 0, effects: { 3: ["weak"], 4: ["debilitated"] } },
		belly: { label: "Barriga", defense: 0, margin: 0, effects: { 1: ["nauseated"] }, tableFrom: 3, table: "belly" },
		arms: { label: "Braços", defense: 0, margin: 0, effects: {}, note: "2 lesões: não segura itens com um dos braços nem usa armas de duas mãos.", dismemberFrom: 2 },
		legs: { label: "Pernas", defense: 0, margin: 0, effects: { 1: ["slowed"] }, dismemberFrom: 2 },
	},
	/** Tabela 1d10 de lesões acumuladas (p. 25). */
	table: {
		head: [
			{ min: 1, max: 1, label: "Entra nas Portas da Morte", deathDoor: true },
			{ min: 2, max: 4, label: "Atordoado por 1d2 rodadas", status: "stunned", rounds: "1d2" },
			{ min: 5, max: 8, label: "Confuso por 1d3 rodadas", status: "confused", rounds: "1d3" },
			{ min: 9, max: 10, label: "Ofuscado por 1d4 rodadas", status: "dazzled", rounds: "1d4" },
		],
		belly: [
			{ min: 1, max: 1, label: "Vomita: Indefeso por 3 rodadas", status: "helpless", rounds: "3" },
			{ min: 2, max: 4, label: "Imóvel por 1d2 rodadas", status: "immobile", rounds: "1d2" },
			{ min: 5, max: 8, label: "Caído, sem levantar por 1d3 rodadas", status: "prone", rounds: "1d3" },
			{ min: 9, max: 10, label: "Vulnerável por 1d4 rodadas", status: "vulnerable", rounds: "1d4" },
		],
	},
	byDamage: {
		physical: { types: ["cuttingDamage", "piercingDamage", "ballisticDamage"], status: "bleeding", label: "Corte profundo: Sangrando até tratar" },
		paranormal: { types: ["bloodDamage", "deathDamage", "knowledgeDamage", "energyDamage", "fearDamage"], label: "Lesão Paranormal do elemento" },
		other: { label: "Necrose: perde 1d4 PE por rodada e –2 nas RD não paranormais até tratar", pePerRound: "1d4", rd: -2 },
	},
	paranormal: {
		bloodDamage: { name: "Rasgo Consumidor", text: "Sangrando; após 3 rodadas o sangramento vira 1d8 e após 6, 1d10. Na barriga ou cabeça: sem reações até tratar." },
		deathDamage: { name: "Machucado Envelhecido", text: "A cada 3 rodadas sem tratar, –1 Vigor até o próximo acampamento. Na barriga: 20% de ficar Inconsciente 2 rodadas ao falhar em testes de Força." },
		knowledgeDamage: { name: "Sigilos Queimados", text: "Sangrando; os PV perdidos só voltam após 1d4 cenas. Na cabeça: –OO em testes de Presença." },
		energyDamage: { name: "Infecção Infortuna", text: "Sangrando; ao tratar, 50% de o sangramento subir +2 e não poder tratar de novo na cena. Na cabeça: –O em testes de Intelecto e –1 PE em rituais/habilidades." },
		fearDamage: { name: "Ferida Eterna", text: "Sangrando; cada dano de sangramento tira 1 PV permanente. Na cabeça: 1d6 mental sempre que sofrer dano. Curada: –OO em Fortitude para sempre." },
	},
	adrenaline: "Em cena de ação, ignora os efeitos de uma lesão por rodadas = Vigor (exceto Sangrando e lesões paranormais). Não vale para ameaças nem desmembramento.",
	treatment: { skill: "medicine", baseDT: 15, perRound: 1, paranormalSkill: "occultism", text: "Medicina DT 15 +1 por rodada desde a lesão; lesões paranormais pedem Ocultismo. Cuidados prolongados e rituais de cura também tratam." },
	dismember: {
		page: 26,
		needs: 2,
		action: "full",
		targetBonusPerVig: 2,
		suffer: { maxPV: "(1d8+5)×Vigor", mental: "4d6", conditions: ["bleeding", "debilitated"] },
		threat: { maxPVPercent: 10, conditions: ["bleeding"] },
	},
	creatureSave: { skill: "resilience", baseDT: 25, step: 5, text: "Ameaças: Fortitude DT 25 (+5 por teste anterior) evita a lesão." },
	immune: "Ameaças do tipo Bando ou sem corpo físico não sofrem lesões.",
};

/* ------------------------------------------------------------------ */
/* Estresse (p. 28–29)                                                 */
/* ------------------------------------------------------------------ */

export const STRESS = {
	page: 28,
	mindTest: { attr: "pre", baseDT: 18, step: 2, nexDiscounts: [50, 80] },
	disturbedAt: 0.5,
	deathAt: 2,
	afflictionSave: { skill: "will", base: "10 + limite de PE", stepDown: 5 },
	optionalAttrs: { pre: 1, vit: 1 },
	afflictions: [
		{ id: "coward", roll: 1, name: "Covarde", status: ["shaken"], actor: { defense: 2, speed: 3, "damage.bonus": -5, "crit.margin": -2 }, text: "Abalado, –5 no dano e –2 na margem; +2 Defesa e +3m. Ao ser atacado sofre 2d8+2 de Estresse e grita: aliados em curto sofrem 1d8+1 e ficam Abalados 1 rodada (Vontade DT 15+limite reduz/evita)." },
		{ id: "paranoid", roll: 2, name: "Paranoico", actor: { "dice.attr.pre": 0, "bonus.diplomacy": -5, "bonus.deception": -5, "bonus.intimidation": -5, "bonus.arts": -5 }, text: "–5 em testes de Presença e recusa bônus de aliados. Errar ataque: 1d8+1 Estresse. Uma vez por cena, Vontade DT 20 (+2 por teste) ou ataca o aliado mais próximo." },
		{ id: "reckless", roll: 3, name: "Descontrolado", actor: { defense: -5, "attack.bonus": 5 }, text: "–5 na Defesa e em testes de Intelecto, +5 em ataques. Não foge e avança sempre contra a ameaça." },
		{ id: "hopeless", roll: 4, name: "Desolado", status: ["slowed"], text: "Lento, falha automática em Vontade, sem ações especiais de defesa. Uma vez por cena, aliados que ouvem sofrem 1d8+1 de Estresse (Vontade DT 15+limite reduz)." },
	],
	virtues: [
		{ id: "courageous", roll: 1, name: "Corajoso", heal: "7d8+7", actor: { "bonus.initiative": 5, defense: 5 }, text: "+5 Iniciativa e Defesa, age primeiro, +2 cumulativo no ataque contra quem o atacou e ganha o poder Cai Dentro." },
		{ id: "resilient", roll: 2, name: "Resiliente", heal: "7d8+7", actor: { "rd.all": 10 }, text: "RD 10, +5 em Fortitude nas Portas da Morte, +10 contra condições mentais/paralisia e +1d6 em Vontade para um aliado por rodada." },
		{ id: "focused", roll: 3, name: "Focado", heal: "7d8+7", actor: { "damage.formula": "1d12", "attack.bonus": 5, "crit.margin": 2 }, text: "+1d12 no dano, +5 no ataque, +2 na margem. Críticos reduzem 1d8+1 de Estresse do grupo; reação de 3 PE para atacar junto." },
		{ id: "vigorous", roll: 4, name: "Revigorado", heal: "7d8+7", healPV: "7d8+7", actor: { "bonus.resilience": 5, "bonus.will": 5 }, text: "+5 Fortitude e Vontade, recupera 7d8+7 PV, imune a fadiga; aliados que o veem reduzem 1d8+1 de Estresse." },
	],
};

/* ------------------------------------------------------------------ */
/* Acampamentos (p. 30–31)                                             */
/* ------------------------------------------------------------------ */

export const CAMP = {
	page: 30,
	needs: "Pacote de Lenha",
	baseParty: 4,
	meals: {
		fast: { label: "Jejum", provisions: 0, pa: 1, pv: 0, pe: 0, stress: "+limit", text: "Não recupera; Estresse = limite de PE." },
		poor: { label: "Precária", provisions: 4, pa: 2, pv: 0.5, pe: 0.5, stress: 0, text: "Metade do limite de PE em PV e PE." },
		healthy: { label: "Saudável", provisions: 8, pa: 3, pv: 1, pe: 1, stress: -0.5, text: "Limite de PE em PV e PE; –½ limite de Estresse." },
		feast: { label: "Banquete", provisions: 12, pa: 4, pv: 2, pe: 2, stress: -1, text: "2× limite de PE em PV e PE; –limite de Estresse." },
	},
	actions: [
		{ id: "exercise", name: "Exercitar-se", pa: 2, text: "Como no Livro de Regras (interlúdio)." },
		{ id: "read", name: "Ler", pa: 2, text: "Como no Livro de Regras (interlúdio)." },
		{ id: "maintain", name: "Manutenção", pa: 1, text: "Como no Livro de Regras; serve para modificações manuais." },
		{ id: "review", name: "Revisar Masmorra", pa: 1, text: "Como Revisar Caso." },
		{ id: "battleplan", name: "Plano de Combate", pa: 2, req: { class: "combatente" }, actor: { "bonus.initiative": 5 }, group: true, text: "+5 Iniciativa para todos até o próximo acampamento." },
		{ id: "drill", name: "Treinamento em Grupo", pa: 2, req: { class: "combatente" }, actor: { defense: 2, "rd.all": 2 }, group: true, text: "+2 Defesa e RD para todos até o próximo acampamento." },
		{ id: "lessons", name: "Ensinamentos Valiosos", pa: 2, req: { class: "especialista" }, group: true, text: "Todos ficam treinados numa perícia treinada do especialista." },
		{ id: "scout", name: "Exploração Prévia", pa: 2, req: { class: "especialista" }, group: true, text: "+5 para achar/desarmar armadilhas e para não ser Surpreendido/Desprevenido." },
		{ id: "lore", name: "Compreender o Paranormal", pa: 2, req: { class: "ocultista" }, actor: { "bonus.will": 5 }, group: true, text: "+5 em Vontade para todos." },
		{ id: "fortify", name: "Fortificar Rituais", pa: 2, req: { class: "ocultista" }, actor: { "dt.ritual": 2 }, text: "Rituais +1 dado de dano/cura e +2 na DT." },
		{ id: "sharpen", name: "Afiar Arma", pa: 2, req: { trilha: ["cacador-de-recompensas", "mosqueteira", "infernal"] }, text: "Uma arma soma o treinamento em Luta/Pontaria no dano de crítico." },
		{ id: "encourage", name: "Encorajamento", pa: 1, req: { trilha: ["cruzada", "mestre-dos-caes", "leproso"] }, actor: { "rd.stress": 5 }, text: "Recupera PE = Presença e RD Estresse 5." },
		{ id: "jokes", name: "Piadas Ruins", pa: 1, req: { trilha: ["ladra-de-covas", "bardo"] }, group: true, text: "Todos rolam 1d10: 1–4 reduz Estresse = Presença do contador; 5–10 sofre esse valor." },
		{ id: "experimental", name: "Tratamento Experimental", pa: 2, req: { trilha: ["bruxo", "medico-da-peste"] }, text: "Cura uma condição, doença ou veneno; –1d4 em Vontade por 2 cenas." },
	],
	ambush: { chance: 0.5, die: "1d20", hitOn: 10, halves: true },
};

/* ------------------------------------------------------------------ */
/* Modificações manuais (p. 32–35)                                     */
/* ------------------------------------------------------------------ */

export const MANUAL_RULES = {
	page: 32,
	components: { cdc: "Carpintaria", cdm: "Metalurgia", cr: "Ritualístico (elemento)" },
	every2: "+1 categoria e +1 espaço a cada 2 modificações manuais",
	time: "2 ações de Manutenção ou horas = 2× categoria (o maior); metade se treinado em Profissão (Armeiro/Engenheiro) ou Sobrevivência",
	salvage: "Ação de interlúdio + um equipamento: teste de atributo DT 15 gera 2× espaços em componentes (+1 a cada 2 acima)",
	scavenge: "1/cena, ação completa: Investigação ou Percepção DT 20 acha 1d4 componentes de um tipo",
};

const C = (cdc = 0, cdm = 0, cr = 0, el = "") => ({ cdc, cdm, cr, el });
export const MANUAL_MODS = [
	// armas corpo a corpo e de disparo (p. 32)
	{ id: "tm-afiada", name: "Afiada", kind: "melee", c: C(3, 6), item: { damagePerDie: 2 }, text: "+2 de dano de Corte por dado." },
	{ id: "tm-agitada", name: "Agitada", kind: "weapon", c: C(6, 0, 6, "energy"), text: "3×/cena troca a ação de ataque por movimento." },
	{ id: "tm-arqueada", name: "Arqueada", kind: "melee", c: C(2, 5), text: "+1,5m de alcance natural; espaço +1." },
	{ id: "tm-balanco", name: "Balanço Equilibrado", kind: "melee", c: C(4, 2), text: "Vira ágil; se já for, soma 2× Agilidade no ataque e dano." },
	{ id: "tm-destruidora", name: "Destruidora", kind: "weapon", c: C(8, 6), item: { mult: 1 } },
	{ id: "tm-disparo-mortal", name: "Disparo Mortal", kind: "firearm", c: C(8, 8), text: "+1 dado por faixa de alcance acima de curto (só disparo)." },
	{ id: "tm-ferro-bruto", name: "Ferro Bruto", kind: "weapon", c: C(0, 6), item: { pierceRD: 5 }, text: "Ignora 5 de RD." },
	{ id: "tm-impactante", name: "Impactante", kind: "weapon", c: C(4, 0, 2, "blood"), item: { critStatus: "bleeding" }, text: "Crítico deixa Sangrando." },
	{ id: "tm-severa", name: "Severa", kind: "weapon", c: C(0, 6, 2, "knowledge"), text: "Crítico: –2 em Reflexos (cumulativo na cena)." },
	{ id: "tm-pegajosa", name: "Pegajosa", kind: "melee", c: C(4, 0, 2, "death"), text: "+2 em manobras e +5 para resistir a elas." },
	{ id: "tm-peso-pena", name: "Peso Pena", kind: "weapon", c: C(3, 3), text: "Espaço –1 (mínimo 1)." },
	{ id: "tm-pregos", name: "Pregos Perfurantes", kind: "melee", c: C(6, 0), item: { damageExtra: "1d8", damageExtraType: "piercingDamage" } },
	{ id: "tm-reflexo", name: "Reflexo Ampliado", kind: "melee", c: C(5, 2), text: "Pode usar Combate Defensivo; se já tem, sem penalidade no ataque." },
	{ id: "tm-serrilhada", name: "Serrilhada", kind: "melee", c: C(0, 6), item: { damageExtra: "1d8", damageExtraType: "cuttingDamage" } },
	{ id: "tm-violenta", name: "Violenta", kind: "weapon", c: C(6, 0, 6, "blood"), text: "Soma Vigor no teste de ataque." },
	// proteções (p. 33)
	{ id: "tm-acolchoada", name: "Acolchoada", kind: "protection", c: C(7, 1), text: "RD de queda 10 e +5 contra área, agarrar e derrubar." },
	{ id: "tm-ajustada", name: "Ajustada", kind: "protection", c: C(0, 4), text: "Pesadas: sem penalidade de carga e espaço –1." },
	{ id: "tm-aterrorizante", name: "Aterrorizante", kind: "protection", c: { cdc: 0, cdm: 6, cr: 4, el: "blood+death" }, text: "Quem erra corpo a corpo por 5+ fica Abalado (Vontade DT Pre evita)." },
	{ id: "tm-barricada", name: "Barricada", kind: "protection", c: C(3, 6), actor: { defense: 5 }, text: "Escudos: +5 Defesa, espaço +2; fixar no chão dá cobertura leve." },
	{ id: "tm-couraca", name: "Couraça Robusta", kind: "protection", c: C(0, 6), actor: { "rd.physical": 2 }, text: "Pesadas: RD +2 + Vigor." },
	{ id: "tm-espinhenta", name: "Espinhenta", kind: "protection", c: C(1, 7), text: "Quem erra corpo a corpo sofre 1d8 de Perfuração." },
	{ id: "tm-ladra-energetica", name: "Ladra Energética", kind: "protection", c: C(0, 4, 3, "energy"), text: "RD 5 contra ataques à distância de alcance médio ou maior." },
	{ id: "tm-liga-leve", name: "Liga Leve", kind: "protection", c: C(0, 3), text: "1×/rodada troca Reflexos por Atletismo." },
	{ id: "tm-reduzida", name: "Reduzida", kind: "protection", c: C(5, 0), actor: { defense: 2 }, text: "Escudos: +2 Defesa e conta como leve." },
	{ id: "tm-rispida", name: "Ríspida", kind: "protection", c: C(4, 5, 3, "blood"), text: "Defesa = 10 + Vigor… e soma Fortitude no lugar de Reflexos (não em escudos)." },
	{ id: "tm-selada", name: "Selada", kind: "protection", c: C(2, 5, 1, "death"), text: "3×/cena reduz um dano à metade antes das RD." },
	// acessórios (p. 33)
	{ id: "tm-bandana", name: "Bandana Pirata", kind: "accessory", c: C(3, 2), text: "Soma Presença em Intimidação; +1 por aliado em curto com o item." },
	{ id: "tm-cinto", name: "Cinto de Apetrechos", kind: "accessory", c: C(4, 2), text: "Vestimentas: +4 de carga e não ocupa espaço." },
	{ id: "tm-espinhos", name: "Espinhos Bárbaro", kind: "accessory", c: C(3, 6, 1, "blood"), actor: { "bonus.intimidation": 2 }, text: "Vestimentas: +2 Intimidação e imune a Apavorado." },
	{ id: "tm-fascinante", name: "Fascinante", kind: "accessory", c: C(6, 0), text: "+5 Diplomacia e Intimidação sem proteção." },
	{ id: "tm-habito", name: "Hábito Sacro", kind: "accessory", c: C(6, 0, 3, "knowledge"), text: "Ganha Revelação do Mal; se já tem, 1×/rodada troca resistência por Religião." },
	{ id: "tm-lencos", name: "Lenços Provocantes", kind: "accessory", c: C(10, 0), text: "Vestimentas: quem se atrai em curto sofre –OO em Reflexos e Vontade." },
	{ id: "tm-ritualistica", name: "Ritualística", kind: "accessory", c: C(7, 0, 3, "energy"), text: "Vestimentas: soma 2× Intelecto na DT de rituais." },
	{ id: "tm-sob-medida", name: "Sob Medida", kind: "accessory", c: C(0, 3), actor: { speed: 3 }, text: "+3m e –1 espaço de um item." },
	{ id: "tm-sombrio", name: "Sombrio", kind: "accessory", c: C(0, 4, 2, "any"), text: "Ganha Camuflar Ocultismo; se já tem, –1 PE." },
	{ id: "tm-gotico", name: "Tecido Gótico", kind: "accessory", c: C(0, 0, 6, "death"), text: "Vestimentas: ganha Olhar Sinistro; se já tem, pode assustar com Ocultismo." },
].map((m) => ({ ...m, page: m.kind === "protection" || m.kind === "accessory" ? 33 : 32, book: "TM", manual: true }));

/** Itens que se fabricam com a regra de modificações manuais (p. 34–35). */
export const MANUAL_ITEMS = [
	{ name: "Bainha Tática", cat: 1, space: 1, c: C(4, 2), text: "Saca como ação livre; a 3m de um inimigo, ataca como livre após sacar." },
	{ name: "Bomba Pestilenta", cat: 2, space: 1, c: C(2, 2, 1, "death"), text: "Como granada, raio 9m: fumaça 1d4 rodadas, camuflagem total e 2d6 químico por turno." },
	{ name: "Cetro Ritualístico", cat: 3, space: 1, c: C(8, 0, 3, "any"), text: "Sem componentes para o elemento escolhido; 1×/rodada reduz a execução de um ritual em um passo." },
	{ name: "Compartimento de Luz", cat: 1, space: 0.5, c: C(4, 2), text: "Acopla tocha ou lampião numa arma, proteção ou acessório." },
	{ name: "Diário de Aventura", cat: 0, space: 0.5, c: C(6, 0), text: "Ação de interlúdio: recupera 2d6 SAN (ou reduz Estresse) e o próximo descanso sobe um nível." },
	{ name: "Espantalho Sentinela", cat: 2, space: 7, c: C(10, 0, 3, "knowledge"), text: "Imóvel, dá Detecção de Ameaças (discente) ao criador e 1 aliado. 50 PV, RD 5, vulnerável a Sangue." },
	{ name: "Estrepes Ladinos", cat: 2, space: 3, c: C(1, 5), text: "Linha de 6m: 3d6 Perfuração e Agarrado (Fortitude DT 25: metade e Lento 2 rodadas). Perceber: DT 20 + Furtividade." },
	{ name: "Faixas de Peso", cat: 2, space: 4, c: C(2, 8), text: "–4,5m; após 1 semana, +O em Força e Vigor, +2 em manobras e sem penalidade." },
	{ name: "Obra de Arte", cat: 1, space: 4, c: C(15, 15), text: "Leva 4d6 dias. Admirar: +1d12 em quatro testes de uma perícia até o fim da missão." },
	{ name: "Flechas Envenenadas", cat: 2, space: 1, c: { cdc: 10, cdm: 0, cr: 0, el: "", other: "1 veneno" }, text: "Uma cena; acerto aplica o veneno com DT +2 (+5 no crítico)." },
	{ name: "Flechas Explosivas", cat: 2, space: 1, c: C(10, 6), text: "Uma cena; crítico causa +2d8 Fogo e Em Chamas (DT 10 + Pontaria)." },
	{ name: "Forno Compacto", cat: 3, space: 5, c: C(6, 12), text: "Pratos feitos nele dão o dobro do bônus." },
	{ name: "Óculos Refletor", cat: 2, space: 1, c: C(0, 2, 3, "energy"), text: "+5 Percepção; imune a Cego, Fascinado e Ofuscado." },
	{ name: "Pá Improvisada", cat: 0, space: 2, c: C(5, 3), text: "+5 para cavar e montar armadilhas (+2 na DT delas)." },
	{ name: "Perfume Esconde-Odores", cat: 2, space: 1, c: { cdc: 0, cdm: 0, cr: 8, el: "blood+knowledge" }, text: "4 usos: +10 Furtividade contra animais e criaturas e cobertura leve contra elas na cena." },
	{ name: "Recipiente Pestilento", cat: 1, space: 0.5, c: { cdc: 0, cdm: 8, cr: 0, el: "", other: "1 veneno" }, text: "Arma corpo a corpo: na cena, acertos causam +2d6 Químico." },
].map((i) => ({ ...i, page: 34, book: "TM", manual: true }));

/* ------------------------------------------------------------------ */
/* Itens, artefatos e talismãs (p. 36–42)                              */
/* ------------------------------------------------------------------ */

export const ITEMS = [
	{ name: "Provisões", cat: 0, space: 0.5, text: "2 ações completas: recupera 1d3 PV e PE. Usadas nas refeições do acampamento." },
	{ name: "Pacote de Lenha", cat: 0, space: 2, text: "Monta a fogueira que inicia o acampamento." },
	{ name: "Tocha", cat: 0, space: 1, light: { radius: 6, level: "fair" }, text: "Ação padrão para acender; dura uma cena. Arma improvisada: 1d4 impacto e Em Chamas." },
	{ name: "Lampião", cat: 1, space: 1, light: { radius: 12, level: "bright" }, text: "Ação padrão para acender ou abastecer (óleo dura uma cena). Na cintura: 6m, luz Razoável." },
	{ name: "Óleo", cat: 0, space: 0.5, text: "Arremesso em curto: se o alvo sofrer fogo até seu próximo turno, +1d6 e Em Chamas." },
	{ name: "Pederneira e Isqueiro", cat: 0, space: 0.5, text: "Ação padrão para acender tocha/lampião; 10 usos." },
	{ name: "Bolsa Médica", cat: 1, space: 2, text: "Como munição, 2 cenas. Ação padrão: cura 1d6+2 PV (+4 a cada +5 em Medicina)." },
	{ name: "Máscara Antifungo", cat: 2, space: 1, actor: {}, text: "Vestida: +5 Fortitude contra fungos; imune a Cego e Ofuscado." },
	{ name: "Mochila de Escoteiro", cat: 1, space: 0, text: "+3 + Intelecto de carga; sacar dela é ação padrão." },
].map((i) => ({ ...i, page: 36, book: "TM", kind: "item" }));

export const ARTIFACTS = [
	{ name: "Tigela Canibal", el: "blood", cat: 3, space: 1, text: "Beber tudo: Fortitude DT 20 (+5 por vez). Passou: +1 For ou Vig, –1 Int e não envelhece 1d8 anos; fica mais bestial." },
	{ name: "Cubo do Tempo Contrário", el: "death", cat: 4, space: 15, text: "Adjacente: Reflexos DT 30 ou é sugado. Dentro: –2 PE por dia; em 0 PE vira Enraizado." },
	{ name: "Constelação Móvel", el: "knowledge", cat: 3, space: 2, cost: 5, text: "5 PE: Detecção de Ameaças e Localização. Aliados +5 em Crime, Percepção, Sobrevivência e Tática. 1 em 1d4 secreto: rota errada." },
	{ name: "Capuz Translúcido", el: "energy", cat: 4, space: 1, cost: 4, text: "4 PE: Esconder dos Olhos até o fim da cena; quem o ferir sofre 4d6 Energia (Reflexos DT 25). Invisível: +6m e ação de movimento extra." },
].map((i) => ({ ...i, page: 37, book: "TM", kind: "artifact" }));

/** Limite de talismãs equipados (p. 38). */
export function talismanLimit(nex) {
	return (Number(nex) || 0) >= 50 ? 2 : 1;
}

export const TALISMANS = [
	{ id: "estatueta-protecao", name: "Estatueta da Proteção", cat: 0, space: 0.5, actor: { defense: 5, "rd.all": 5, "bonus.initiative": -2, speed: -1.5 }, text: "+5 Defesa e RD; –2 Iniciativa e –1,5m." },
	{ id: "luvas-aventureiro", name: "Luvas do Aventureiro", cat: 1, space: 1, actor: { "bonus.acrobatics": 2 }, text: "+3m escalando/nadando, +2 para cair e equilibrar; –O em ataques corpo a corpo." },
	{ id: "pergaminho-abencoado", name: "Pergaminho Abençoado", cat: 0, space: 0.5, actor: { "damage.dice": -1 }, text: "Soma 2× Presença em curas de Estresse; um dado a menos de dano nos ataques." },
	{ id: "bracelete-preciso", name: "Bracelete Preciso", cat: 1, space: 0.5, actor: { "bonus.initiative": -5, "attack.melee": -5 }, text: "Soma Intelecto em ataques à distância e +O além de médio; –5 em Iniciativa e ataques corpo a corpo." },
	{ id: "frasco-desconhecido", name: "Frasco do Desconhecido", cat: 1, space: 1, actor: { "dt.ritual": 3, "bonus.will": -2 }, text: "+3 na DT e no dano de rituais contra criaturas; –2 em Vontade e Defesa contra pessoas." },
	{ id: "juramento-morte", name: "Juramento de Morte", cat: 2, space: 0.5, actor: { defense: -5 }, text: "Contra pessoas o dado da arma sobe um passo; Portas da Morte DT –1; –5 Defesa e Teste da Mente DT +1." },
	{ id: "lamina-hedionda", name: "Lâmina Hedionda", cat: 2, space: 1, text: "Luz fraca: 2× Força no dano; apagada: +2 margem. Luz razoável/forte: –OO no ataque.", light: true },
	{ id: "calice-tentacao", name: "Cálice da Tentação", cat: 2, space: 1, text: "+O em Artes, Enganação, Diplomacia e Religião; atitude sobe 2. +1 provisão no acampamento e +2 em cada aumento de Estresse." },
	{ id: "coroa-sangrenta", name: "Coroa Sangrenta", cat: 2, space: 1, text: "+2 dados em curas dadas e recebidas; sangramentos sempre pegam e +2 em cada aumento de Estresse." },
	{ id: "biblia-selada", name: "Bíblia Selada", cat: 3, space: 1, actor: { "rd.stress": 15 }, text: "Resistência 15 a Estresse e Teste da Mente DT –2; Portas da Morte DT +4." },
	{ id: "medalha-martir", name: "Medalha do Mártir", cat: 3, space: 0.5, text: "Abaixo de 20% dos PV, +1 dado de dano; nas Portas da Morte, +2 margem e +1 multiplicador." },
	{ id: "moeda-salvacao", name: "Moeda da Salvação", cat: 4, space: 0.5, text: "Sob condição (não de Medo), +O em tudo; falhar sob condição dá Estresse = 2× Presença." },
	{ id: "coroa-trevas", name: "Coroa das Trevas", cat: 3, space: 1, text: "Luz fraca ou menos: +O em Percepção e Furtividade e camuflagem total vira leve. Razoável: –2 Vontade e Reflexos (forte: –5).", light: true },
	{ id: "carne-gelida", name: "Carne Gélida", cat: 3, space: 1, actor: { "rd.fireDamage": 10, "rd.coldDamage": 10 }, text: "RD 10 Fogo e Frio, imune a Em Chamas; –2 nas demais RD (menos Mental)." },
	{ id: "idolo-abominavel", name: "Ídolo Abominável", cat: 4, space: 1, text: "Imune a Presença Perturbadora; Limite de Insanidade –25%." },
	{ id: "coracao-cristal", name: "Coração de Cristal", cat: 4, space: 1, actor: { "cost.ritual": -2 }, text: "+2 dados de cura com rituais e –2 PE neles (mín. 1); PV máximos –25%.", pvPercent: -25 },
	// de classe (p. 41)
	{ id: "abobora-podre", name: "Abóbora Podre", cat: 2, space: 1, req: "combatente", actor: { "bonus.intimidation": 5 }, text: "+5 Intimidação; –OO em Diplomacia (exceto acalmar)." },
	{ id: "rum-ancestral", name: "Rum Ancestral", cat: 3, space: 1, req: "combatente", actor: { "bonus.resilience": 5 }, text: "+5 Fortitude e +1 PA no acampamento; falhar em Fortitude dá Estresse = 2× Vigor." },
	{ id: "colar-olho-nobre", name: "Colar do Olho Nobre", cat: 4, space: 0.5, req: "especialista", actor: { "bonus.diplomacy": 10 }, text: "+10 Diplomacia e sucesso automático com NPCs prestativos; vira alvo prioritário de pessoas." },
	{ id: "bussola-abandonada", name: "Bússola Abandonada", cat: 2, space: 0.5, req: "especialista", text: "Enseada, Bosque ou Ruínas: +OO em Sobrevivência e para achar armadilhas; Masmorra ou Túneis: –OO." },
	{ id: "perola-sombria", name: "Pérola Sombria", cat: 3, space: 0.5, req: "ocultista", text: "+5 para resistir a rituais; +1 Estresse ao falhar no Custo do Paranormal." },
	{ id: "dente-corrompido", name: "Dente Corrompido", cat: 3, space: 1, req: "ocultista", text: "Um dado a menos de dano paranormal de criaturas; um dado a mais de Estresse delas (exceto Presença)." },
	// de trilha (p. 42)
	{ id: "coleira-domador", name: "Coleira do Domador", cat: 2, space: 1, req: "mestre-dos-caes", actor: { defense: -5 }, text: "Comandos caninos –1 PE e alcance médio; –5 Defesa." },
	{ id: "bico-corvo", name: "Bico de Corvo", cat: 4, space: 1, req: "bruxo", actor: { "vulnerable.energyDamage": 1 }, text: "Metade do dano de rituais vira Morte; vulnerável a Energia." },
	{ id: "tapa-olho", name: "Tapa-Olho Tático", cat: 3, space: 0.5, req: "mosqueteira", text: "+1 margem e multiplicador à distância; ao mirar fica Desprevenido e Lento." },
	{ id: "sandalias-intrepido", name: "Sandálias do Intrépido", cat: 4, space: 1, req: "infernal", actor: { speed: 9 }, text: "+9m e +O em Acrobacia, Atletismo e Reflexos; PV máximos –20%.", pvPercent: -20 },
	{ id: "manto-renegado", name: "Manto do Renegado", cat: 3, space: 2, req: "leproso", text: "Soma 2× Presença na Defesa e em curas de Estresse; sofre isso de Estresse ao falhar em perícia de Presença." },
	{ id: "antidoto-perfeito", name: "Antídoto Perfeito", cat: 4, space: 0.5, req: "medico-da-peste", text: "Habilidades de trilha –1 PE e remédios na metade do tempo; venenos +1 hora e um dado a menos em venenos e rituais." },
].map((t, i) => ({ ...t, page: t.req ? (["combatente", "especialista", "ocultista"].includes(t.req) ? 41 : 42) : i < 4 ? 38 : i < 10 ? 39 : 40, book: "TM", kind: "talisman" }));

/* ------------------------------------------------------------------ */
/* Rituais (p. 43–47) — mesmo formato de scripts/data/rituals.mjs      */
/* ------------------------------------------------------------------ */

const R = (o) => ({ area: "", target: "", resistance: "", student: null, true: null, sustained: false, book: "TM", ...o });
export const RITUALS_MEDIEVAL = [
	R({ name: "Olho por Olho", circle: 2, elements: ["blood"], execution: "completa", range: "curto", target: "1 ser", duration: "veja texto", resistance: "Fortitude anula", student: { extra: 4, requires: 3, affinity: false, only: "Bruxo" }, page: 43 }),
	R({ name: "Cosanguinidade", circle: 2, elements: ["blood"], execution: "movimento", range: "toque", target: "1 ser", duration: "sustentada", resistance: "Fortitude parcial", student: { extra: 3, requires: null, affinity: false }, sustained: true, page: 43 }),
	R({ name: "Armamento Ósseo", circle: 2, elements: ["death"], execution: "movimento", range: "pessoal", target: "você", duration: "sustentada", student: { extra: 3, requires: 3, affinity: false, only: "Lâmina Paranormal" }, true: { extra: 7, requires: 4, affinity: true }, sustained: true, page: 44 }),
	R({ name: "Noite Eterna", circle: 4, elements: ["death"], execution: "4 rodadas", range: "pessoal", area: "esfera com 4km de raio", duration: "1d20×5 dias", resistance: "Fortitude parcial", true: { extra: 0, requires: 4, affinity: true, note: "todos os PE; exige o talismã Ídolo Abominável" }, page: 44 }),
	R({ name: "Distorcer Sombras", circle: 1, elements: ["knowledge"], execution: "movimento", range: "curto", target: "1 ser", duration: "instantânea", resistance: "Vontade parcial", student: { extra: 2, requires: null, affinity: false }, true: { extra: 6, requires: 3, affinity: true, only: "Lâmina Paranormal" }, page: 45, light: "dim" }),
	R({ name: "Segundo Sol", circle: 3, elements: ["knowledge"], execution: "movimento", range: "curto", target: "1 pessoa", duration: "sustentada", resistance: "Vontade anula", true: { extra: 8, requires: null, affinity: true }, sustained: true, page: 45 }),
	R({ name: "Pira Humana", circle: 1, elements: ["energy"], execution: "padrão", range: "curto", target: "1 ser", duration: "instantânea", resistance: "Reflexos parcial", student: { extra: 3, requires: 2, affinity: false }, true: { extra: 6, requires: 3, affinity: true }, page: 46 }),
	R({ name: "Trombeta do Apocalipse", circle: 4, elements: ["energy"], execution: "3 rodadas", range: "extremo", duration: "instantânea", resistance: "Fortitude parcial", student: { extra: 7, requires: null, affinity: false }, true: { extra: 12, requires: null, affinity: true, only: "Bruxo/Exorcista" }, page: 46 }),
	R({ name: "Rei dos Ratos", circle: 1, elements: ["fear"], execution: "completa", range: "curto", area: "3 criaturas minúsculas", duration: "fim da missão", true: { extra: 5, requires: null, affinity: false, only: "Bardo" }, page: 47 }),
	R({ name: "Fome Insaciável", circle: 2, elements: ["fear"], execution: "padrão", range: "toque", target: "1 ser", duration: "cena", resistance: "Vontade parcial", true: { extra: 7, requires: null, affinity: false }, page: 47 }),
];

/* ------------------------------------------------------------------ */
/* Trilhas, origens e armas de assinatura (p. 48–57)                  */
/* ------------------------------------------------------------------ */

const NEX = [10, 25, 40, 50, 65, 85, 99];
const T = (o) => ({ book: "TM", ...o, powers: o.powers.map((p, i) => ({ nex: NEX[i], ...p })) });

export const TRILHAS = [
	T({
		id: "ladra-de-covas", name: "Ladra de Covas", class: "especialista", page: 48, origin: "cuidadora", weapon: "adaga-mortifera",
		powers: [
			{ name: "Arremesso Fatal", cost: 2, text: "Ação completa: arremesso contra alvo Desprevenido, +1d4 (+1d4 a cada NEX par). Percepção às Cegas é imune." },
			{ name: "Agora é Meu", text: "Acerto corpo a corpo: rouba um item a cada 10 de dano (Reflexos DT Agi+5 evita)." },
			{ name: "Letargia", text: "Agarra Envenenado com Reflexos; Medicina contra Fortitude deixa Inconsciente." },
			{ name: "Proeminência", text: "+5 em Crime, Enganação ou Medicina e sem penalidade por falta de kit." },
			{ name: "Desaparecer", cost: 2, text: "Ação livre: aliados em curto usam sua Furtividade e Reflexos até o fim da rodada." },
			{ name: "Peçonhenta", text: "Imune a venenos; seus venenos dobram os dados e +10 na DT." },
			{ name: "Sombra Viva", cost: 3, text: "Imune a Desprevenido; ao passar numa resistência, ataca como livre um alvo Desprevenido." },
		],
	}),
	T({
		id: "bruxo", name: "Bruxo", class: "ocultista", page: 49, origin: "fanatico", weapon: "livro-espiral",
		extras: { label: "Artilharia Abissal", list: [
			{ name: "Moribundo", cost: "+4 PE", text: "Dano do ritual vira Mental; se já for, +1d20." },
			{ name: "Sangria", cost: "–10 PV", text: "Ritual de cura: 1d4 par triplica os dados; ímpar causa perda de PV." },
			{ name: "Spiralis", cost: "–10 SAN", text: "Área +18m e exclui até 4 seres." },
			{ name: "Vitalis", cost: "+1 PE", text: "Alvo você/1 ser: 1d4 par cura 50% dos PV; ímpar 6d6 do elemento." },
		] },
		powers: [
			{ name: "Artilharia Abissal", text: "Aprende uma artilharia e a combina com rituais." },
			{ name: "Refém", cost: 1, text: "Mais uma artilharia; 1 PE troca a perícia de uma resistência por Ocultismo." },
			{ name: "Roubar Vitalidade", text: "Perde 1d12 PV e toca um alvo: metade do dano que ele sofrer na rodada cura você ou dois aliados." },
			{ name: "Sacrifício", text: "Mais uma artilharia." },
			{ name: "Aditrevni Zov", text: "Aprende Língua Morta; +2 PE para usar em criaturas que foram humanas (ficam Petrificadas)." },
			{ name: "Sacrificado", text: "Mais uma artilharia." },
			{ name: "Imortal", text: "A alma vai para um objeto minúsculo (Def 40, RD 50, 200 PV); volta em 1d20 dias se morrer." },
		],
	}),
	T({
		id: "cacador-de-recompensas", name: "Caçador de Recompensas", class: "especialista", page: 50, origin: "assassino-de-aluguel", weapon: "machado-acorrentado",
		powers: [
			{ name: "Arma Predatória", cost: 1, text: "Num tipo de arma, 1 PE dá uma modificação no ataque. Outro tipo em NEX 40% e 65%." },
			{ name: "Coleta", text: "Derrubar um ser a 0 PV recupera 1d6 PE (+1d6 a cada 20% de NEX)." },
			{ name: "Guarda-costas", cost: 1, text: "Ação de movimento: aliados em curto +2 Defesa e inimigos –2 em testes (mais contra grandes)." },
			{ name: "Recompensas", text: "Dobra um espólio e +3 em Furtividade, Iniciativa e Sobrevivência." },
			{ name: "Dia da Caça", cost: 4, text: "1×/rodada: ataque que causa Cego, Desprevenido, Enjoado, Lento ou Surdo por 1 rodada." },
			{ name: "Estrategista Nato", text: "Dobra um espólio de criaturas e +3 em Furtividade, Iniciativa e Sobrevivência." },
			{ name: "Oferta Irrecusável", cost: 8, text: "Contra o elemento escolhido: +10 no dano e +2 no multiplicador." },
		],
	}),
	T({
		id: "mosqueteira", name: "Mosqueteira", class: "especialista", page: 51, origin: "selvagem", weapon: "mosquete-afiado",
		powers: [
			{ name: "Olho de Águia", text: "Proficiência em balas longas, sem penalidade no dobro do alcance; Mirar dá +2 (+1 em 30%, 55% e 70%)." },
			{ name: "Lépida", text: "+1d4 de dano a cada 9m percorridos pelo tiro (multiplica no crítico a partir de 65%)." },
			{ name: "Efeito Ricochete", cost: 3, text: "Acerto em longo: aliados +5 no próximo ataque ou inimigos que viram ficam Cegos." },
			{ name: "Mira Afiada", text: "Ganha Sentidos Aguçados e +2 em Pontaria." },
			{ name: "Disparo Calculado", cost: 5, text: "Acerto em longo: torso –2 Def, braços –2 ataque ou pernas –3m (Fortitude DT Vig evita)." },
			{ name: "Espreita", text: "Mirar como ação livre e +10 Defesa mirando." },
			{ name: "Além do Alcance", cost: 10, text: "Duas rodadas mirando até 1km: +10 no ataque e dano máximo." },
		],
	}),
	T({
		id: "infernal", name: "Infernal", class: "combatente", page: 52, origin: "despertado", weapon: "lanca-invernal",
		powers: [
			{ name: "Aaaargh", cost: 2, text: "Modo intenso: RD 5 e +2d6 de dano; –10 Defesa e testes de Presença. +2 PE por +1d6/+5 RD em 30%, 50% e 65%." },
			{ name: "Raaawrg", text: "+5 em Atletismo, Fortitude ou Intimidação." },
			{ name: "Smaaash", cost: 3, text: "Após acertar corpo a corpo, ataca de novo (+1 PE por ataque extra)." },
			{ name: "Grrrrr", text: "Em Aaaargh: +2d10 e deixa Fraco 1 rodada (Fortitude DT Vig evita)." },
			{ name: "Cruunch", cost: 4, text: "Armas corpo a corpo contam como Perigosas; em Aaaargh, Intimidação derruba o alvo." },
			{ name: "Braaak", text: "+6m, +30 PV ou +5 em Fortitude ou Luta." },
			{ name: "Craaaash", text: "Com 0 PV continua agindo com +10 em testes; só cai por dano massivo." },
		],
	}),
	T({
		id: "cruzada", name: "Cruzada", class: "combatente", page: 53, origin: "ovelha-perdida", weapon: "lamina-justiceira", special: "Treinado em Religião; precisa de Amuleto Sagrado.",
		extras: { label: "Baluartes de Fé", list: [
			{ name: "Acalanto", cost: "+4 PE", text: "Recupera 2d8+Pre SAN." },
			{ name: "Converter", cost: "+7 PE", text: "Limite de PE +2 até o fim do dia." },
			{ name: "Inspirar", cost: "+9 PE", text: "+5 em ataque e resistências até o fim do dia." },
			{ name: "Sacramentar", cost: "+12 PE", text: "RD 15 até o fim do dia (treinado em Religião e Ocultismo)." },
		] },
		powers: [
			{ name: "Punição Divina", cost: 1, text: "Contra o elemento escolhido: +2d6 de dano. Outro elemento em 40% e 65%." },
			{ name: "Consagrar", text: "Aprende um Baluarte e o combina com Acalmar ou Rito (até 5 aliados)." },
			{ name: "Perdoar", cost: 6, text: "Religião contra Vontade: 10d6 não letal; se derrubar, o inimigo se rende." },
			{ name: "Passagem", text: "Mais um Baluarte e +5 em Religião." },
			{ name: "Doutrinado", cost: 4, text: "Troca a perícia de uma resistência por Religião; mais um Baluarte." },
			{ name: "Cálice", text: "Machucado: aliados em curto ganham Cura Acelerada 5." },
			{ name: "Apoteose", text: "Revive em 1d3 dias com –6 SAN permanente; só morre de vez se o corpo for queimado." },
		],
	}),
	T({
		id: "mestre-dos-caes", name: "Mestre dos Cães", class: "especialista", page: 54, origin: "contrabandista", weapon: "chicote-ardiloso", special: "Treinado em Adestramento; precisa do aliado Cão Adestrado.",
		extras: { label: "Comandos Caninos", list: [
			{ name: "Afagar", cost: "2 PE", text: "Você ou um aliado recupera 3d6 SAN (3×/dia)." },
			{ name: "Ajudar", cost: "2 PE", text: "+5 no seu próximo teste." },
			{ name: "Mordiscar", cost: "2 PE", text: "Mordida +4d6 e +10 no ataque." },
			{ name: "Rolar", cost: "2 PE", text: "O cão recebe +15 na Defesa." },
		] },
		companion: { name: "Cão", pv: "metade dos seus PV + 10", defense: "15 + limite de PE", speed: 12, bite: "2d6 perfuração 19/x3", size: "medium", attrs: 2 },
		powers: [
			{ name: "Escudeiro", text: "O cão age com ficha própria; se morrer, você sofre 4d12 mental e fica Atordoado." },
			{ name: "Comandar", cost: 2, text: "Aprende um Comando Canino (alcance curto, 1 rodada)." },
			{ name: "Companheirismo", cost: 2, text: "Ao acertar, o cão ataca o mesmo alvo." },
			{ name: "Ração Aprimorada", text: "Mais um comando; o cão ganha +1 em dois atributos e +10 em duas perícias." },
			{ name: "Olhe e Aprenda", cost: 2, text: "O cão usa seu bônus de perícia; mais um comando." },
			{ name: "Domador", text: "Mais um comando." },
			{ name: "Indomável", cost: 2, text: "Acertos encadeiam ataques entre você e o cão até errar ou acabar o limite." },
		],
	}),
	T({
		id: "leproso", name: "Leproso", class: "combatente", page: 55, origin: "atormentado", weapon: "espada-renegada",
		powers: [
			{ name: "Golpe Audacioso", cost: 1, text: "Assume uma condição negativa: o acerto vira crítico com +1d8; recupera/perde PE conforme o resultado." },
			{ name: "Ponto Cego", text: "Troca Percepção por Intuição; +5 em Fortitude, Reflexos ou Vontade." },
			{ name: "Solitude", cost: 6, text: "1×/dia com ⅓ dos PV: Vigor DT 20 cura 4d6 (+1d6 por NEX múltiplo de 10) e RD 10." },
			{ name: "Resistir", text: "Proteções pesadas; se já tem, +5 na Defesa delas." },
			{ name: "Auto Reflexão", cost: 6, text: "1×/dia, duas ações completas: 4d8 SAN e RD mental 10 no dia." },
			{ name: "Adversidade Relativa", text: "Cada condição negativa sua dá Cura Acelerada 5 aos aliados em curto." },
			{ name: "Em Ruína", text: "Machucado: habilidades custam metade e ganha ação padrão extra." },
		],
	}),
	T({
		id: "medico-da-peste", name: "Médico da Peste", class: "ocultista", page: 56, origin: "sobrevivente", weapon: "turibulo-fumegante", special: "Treinado em Medicina.",
		powers: [
			{ name: "Cura Enferma", cost: 2, text: "Escolha Cura (+2d6) ou Enfermidade (venenos DT +5); +2 PE por mais em 30%, 50% e 70%." },
			{ name: "Corpo Protegido", text: "+2 Ciências e Fortitude, imune a venenos de ferimento, 2× Fortitude ao Bloquear." },
			{ name: "Doce Veneno", cost: 2, text: "2 horas e uma bolsa médica: 1d4+1 remédios/venenos; aplica com ação de movimento." },
			{ name: "Biólogo Paranormal", cost: 1, text: "+5 Fortitude e Medicina; troca Ocultismo por Medicina." },
			{ name: "Erva Venenosa", cost: 4, text: "Acerto com veneno/ritual causa Asfixiado, Cego, Enjoado, Lento, Sangrando ou Surdo." },
			{ name: "Pesticidade", text: "Soma Medicina na cura e na DT dos venenos." },
			{ name: "Praga Viva", text: "Quem falha contra seus venenos sofre o triplo; imune a doenças e venenos." },
		],
	}),
	T({
		id: "bardo", name: "Bardo", class: "ocultista", page: 57, origin: "bobo-da-corte", weapon: "instrumento-mistico", special: "Treinado em Artes; precisa de um Instrumento Artístico.",
		extras: { label: "Baladas do Bardo", list: [
			{ name: "Allegro", cost: "3 PE", text: "Um aliado ganha ação padrão extra. Finale: +1 dado." },
			{ name: "Cantata", cost: "3 PE", text: "Aliados recuperam 2d6 PV, 2d4 PE ou 1d12 SAN. Finale: +1 alvo." },
			{ name: "Cantus Firmus", cost: "3 PE", text: "Soma Artes na Defesa de alguém na rodada. Finale: dado sobe um passo." },
			{ name: "Nota Azul", cost: "3 PE", text: "Artes contra Vontade: Abalado e Sangrando. Finale: +6m de alcance." },
		] },
		powers: [
			{ name: "Nojo e Comoção", cost: 2, text: "Ação completa: inimigos em curto –2 em perícias ou aliados +2 na cena (+3 PE por +3 em 45%)." },
			{ name: "Cancioneiro", cost: 3, text: "Aprende uma Balada; o instrumento vale como componente de dois elementos." },
			{ name: "Golpe Bufante", text: "Dano deixa Sangrando; se já estiver, o dado sobe (até 1d10). Vigor 4+ é imune." },
			{ name: "Contracanto", text: "Mais uma Balada e +2 em quatro perícias." },
			{ name: "Arte Mágica", text: "Finale 2×/cena sem Esmorecer; vítimas ficam Debilitadas e Surdas (Vontade DT Pre)." },
			{ name: "Amplificador", text: "Mais uma Balada; alcance longo." },
			{ name: "Astro", text: "Aliados sob Nojo ou Comoção: Cura Acelerada 10 e RD paranormal 20." },
		],
	}),
];

export const ORIGINS = [
	{ id: "cuidadora", name: "Cuidadora", page: 48, skills: ["medicine", ["religion", "survival"]], power: { name: "Coração de Mãe", cost: 1, text: "RD Mental 4 (+2 a cada NEX par); 1 PE: aliados em curto +2 em resistências (+1 por aliado extra)." } },
	{ id: "fanatico", name: "Fanático", page: 49, skills: [["diplomacy", "deception"], ["occultism", "religion"]], power: { name: "Palavras Poderosas", text: "1×/semana, 2 ações de interlúdio: discurso dá +5 Vontade, Cura Acelerada 2, 12 PE temporários, +2 Defesa ou +2 em resistências." } },
	{ id: "assassino-de-aluguel", name: "Assassino de Aluguel", page: 50, skills: [["intimidation", "tactics"], ["fighting", "aim"]], power: { name: "Encontro Marcado", cost: 6, text: "1×/missão estuda um alvo: +1 por dia (até 10) contra ele e ação padrão extra na 1ª rodada em que o encontra." } },
	{ id: "selvagem", name: "Selvagem", page: 51, skills: ["resilience", "survival", ["insight", "perception"]], power: { name: "Resoluto", text: "+10 contra clima e venenos, ignora terreno difícil e +1d4 PV por NEX." } },
	{ id: "despertado", name: "Despertado", page: 52, skills: ["any", "any"], power: { name: "Tempos Modernos", text: "Escolha Sangue (+1d4 PV/NEX, Arma de Sangue, –1 Int), Morte (+1 PE/NEX, Encarar a Morte, –1 Agi), Conhecimento (Percepção às Cegas, rituais –1 PE, –1 For) ou Energia (2 PE: parte do corpo vira fogo/gelo/pedra 3d6, –1 Pre)." } },
	{ id: "ovelha-perdida", name: "Ovelha Perdida", page: 53, skills: ["religion", "will"], power: { name: "Agraciado", text: "Cada dano sofrido na cena dá +1 em Defesa, Reflexos e Vontade (até +10)." } },
	{ id: "contrabandista", name: "Contrabandista", page: 54, skills: ["crime", ["diplomacy", "deception"]], power: { name: "Comprado no Perigo", text: "Aliado que traz itens até cat. III (4 testes de Crime DT 22 + categoria)." } },
	{ id: "atormentado", name: "Atormentado", page: 55, skills: ["resilience", "will"], power: { name: "Anômalo", text: "Um poder paranormal e RD 10; –10 em testes sociais com quem vê o anômalo e uma penalidade à escolha." } },
	{ id: "sobrevivente", name: "Sobrevivente", page: 56, skills: ["resilience", "survival"], power: { name: "Adaptabilidade", cost: 2, text: "+O contra doenças e venenos; 2 PE: +1d6 no próximo teste (o dado sobe ao sobreviver à quase morte)." } },
	{ id: "bobo-da-corte", name: "Bobo da Corte", page: 57, skills: ["arts", ["diplomacy", "deception"]], power: { name: "Distrair o Rei", text: "Ação padrão: Artes contra Vontade deixa Fascinado; ação completa sustenta." } },
].map((o) => ({ ...o, book: "TM" }));

export const SIGNATURE_WEAPONS = [
	{ id: "adaga-mortifera", name: "Adaga Mortífera", cat: 3, space: 1, type: "melee", damage: "1d4", dtype: "cuttingDamage", crit: "19/x2", mods: ["perigosa", "tatica"], curses: ["consumidora"], text: "Arremesso envenena (Peçonha Potente); 2 PE e ação de movimento a fazem voltar." },
	{ id: "livro-espiral", name: "Livro Espiral", cat: 3, space: 1, type: "item", el: "death", text: "Empunhado: Escolhido pelo Outro Lado e conjura rituais de Morte; envelhece a área (Fortitude DT 17+limite). +1d6 PE por cena; vulnerável a Energia." },
	{ id: "machado-acorrentado", name: "Machado Acorrentado", cat: 4, space: 3, type: "melee", damage: "1d8", dtype: "cuttingDamage", crit: "x3", el: "blood", mods: ["perigosa", "tatica"], curses: ["sanguinaria"], text: "4 PE: arremesso em curto com dado d12; puxa de volta com movimento; +5 em manobras." },
	{ id: "mosquete-afiado", name: "Mosquete Afiado", cat: 4, space: 3, type: "firearm", damage: "2d10", dtype: "ballisticDamage", crit: "19/x3", mods: ["alongada", "calibre-grosso"], text: "Disparo Calculado (+1 de penalidade se já tem); 2 PE e Reflexos para evitar corpo a corpo e contra-atacar com o punhal." },
	{ id: "lanca-invernal", name: "Lança Invernal", cat: 4, space: 4, type: "melee", damage: "1d10", dtype: "piercingDamage", crit: "x3", mods: ["certeira", "cruel", "perigosa"], curses: ["empuxo"], text: "+1 dado no frio (≤10°C); 3 PE: Fortitude oposta deixa Abalado → Lento → Enredado → Petrificado." },
	{ id: "lamina-justiceira", name: "Lâmina Justiceira", cat: 4, space: 3, type: "melee", damage: "1d8", dtype: "cuttingDamage", crit: "19/x2", el: "knowledge", text: "1d8/1d10 +1 dado a cada 60 de VD do alvo; com afinidade a Conhecimento o dano pode virar Conhecimento." },
	{ id: "chicote-ardiloso", name: "Chicote Ardiloso", cat: 3, space: 3, type: "melee", damage: "2d8", dtype: "cuttingDamage", crit: "19/x2", el: "blood", text: "Alcance 3m, usa Pontaria; 2 PE: inimigos em curto Vontade (DT 20+PE) ou sofrem o mesmo dano. +5 em manobras (+10 contra Int ≤2)." },
	{ id: "espada-renegada", name: "Espada Renegada", cat: 3, space: 2, type: "melee", damage: "1d8", dtype: "cuttingDamage", crit: "19/x2", el: "knowledge", mods: ["certeira"], curses: ["antielemento"], text: "–OO e –5 no ataque sem condição negativa; +2d8/2d10 por condição negativa." },
	{ id: "turibulo-fumegante", name: "Turíbulo Fumegante", cat: 3, space: 2, type: "item", el: "death", text: "Dá Cura Enferma; 3 PE: fumaça 1d4 rodadas espalha remédio/veneno, camuflagem total, rituais de Morte –2 PE e criaturas de Sangue Lentas." },
	{ id: "instrumento-mistico", name: "Instrumento Místico", cat: 2, space: 2, type: "item", text: "Ação de interlúdio: aliados recuperam 1d8 + limite de PE em SAN. Bardo: Finale (2d4 em curto, 1×/cena, depois Esmorecido)." },
].map((w) => ({ ...w, book: "TM" }));

/* ------------------------------------------------------------------ */
/* Poderes coletivos (p. 58–59)                                        */
/* ------------------------------------------------------------------ */

export const COLLECTIVE_RULES = { page: 58, learn: "Você e um aliado gastam 2 ações de interlúdio (Exercitar-se ou Ler) e aprendem dois poderes coletivos cada.", swap: "Cada um substitui um poder de classe (não Transcender), trilha ou geral.", max: 2, minHolders: 2 };
export const COLLECTIVE_POWERS = [
	{ name: "Abraçar a Realidade", req: "treinado em Intuição ou Vontade", text: "Início da cena, 4 PE: RD paranormal = 3× aliados com o poder +2." },
	{ name: "Avanço Ensaiado", req: "treinado em Iniciativa ou Reflexos", text: "Alvo de sua manobra sofre –2 em Luta por aliado com o poder a 3m." },
	{ name: "Ataques em Sequência", req: "Agi 3", text: "Aliado tira 20 natural: 3 PE e reação para atacar o mesmo alvo (encadeia)." },
	{ name: "Descansar a Alma", req: "", text: "Dormir perto de aliados com o poder: descanso um nível acima e +4 PV, +2 PE, +1 SAN por aliado." },
	{ name: "Empenho Sobrehumano", req: "NEX 55%", text: "Metade do grupo ativa: PE somados e compartilhados; gastos +1; reserva a 0 derruba todos." },
	{ name: "Extrair o Paranormal", req: "NEX 20%, treinado em Investigação, Medicina, Ocultismo ou Percepção", text: "Investigar criatura morta: por aliado, +4 PV, +3 PE, +2 SAN ou +2 numa perícia." },
	{ name: "Fortaleza de Corpos", req: "treinado em Fortitude, Vig 2", text: "Bloqueio: RD +5 por aliado com o poder a 3m." },
	{ name: "Golpe Inspirador", req: "", text: "1×/rodada, ao critar, um aliado em curto com o poder ganha 1 PE (+1 por aliado)." },
	{ name: "Grupo Assustador", req: "Pre 2", text: "+3 Intimidação por aliado; Assustar sem treino; passar por 5 deixa Apavorado 1 rodada e Abalado na cena." },
	{ name: "Heroísmo", req: "", text: "1×/rodada, 2 PE: vira o alvo do ataque contra um aliado (em área, o aliado não sofre dano)." },
	{ name: "Meu Melhor Amigo", req: "", text: "Só dois personagens: +5 em resistências perto do amigo; 2 PE: ele repete um teste." },
	{ name: "Medicina Amigável", req: "", text: "Curar quem tem o poder soma seu limite de PE ou Medicina (o maior)." },
	{ name: "Mente Coletiva", req: "treinado em Vontade", text: "+2 por aliado em curto em resistências contra dano mental." },
	{ name: "Olhos nas Costas", req: "", text: "Em médio de aliado com o poder: imune a ataque furtivo e +2 Defesa (+1 por aliado)." },
	{ name: "Reflexo Sensorial", req: "treinado em Reflexos, Agi 3", text: "3 PE em resistência de metade: passou, nada; falhou, metade." },
	{ name: "Ritual Compartilhado", req: "treinado em Ocultismo, Int 2", text: "1×/cena divide o custo de um ritual (não sustentado) com aliados, mesmo acima do limite." },
	{ name: "Ritual Devastador", req: "NEX 35%, treinado em Ocultismo, Int 3", text: "Aliados a 3m gastam PE: sobe a forma, +3m de área por PE ou +2 dados por 4 PE." },
	{ name: "Treinamento Militar", req: "", text: "+2 em Iniciativa, Sobrevivência e Tática por aliado; 1 PE: +5 na Defesa da proteção." },
	{ name: "Treinamento Ocultista", req: "NEX 20%, treinado em Ocultismo, Int 2", text: "Um ritual básico por aliado e um ritual seu custa –1 PE." },
	{ name: "Um por Todos", req: "", text: "3 PE: sofre no lugar de um aliado em curto o dano ou condição (dura 1 rodada)." },
].map((p) => ({ ...p, page: 58, book: "TM", collective: true }));

/* ------------------------------------------------------------------ */
/* Preparando missões (p. 60–71)                                       */
/* ------------------------------------------------------------------ */

/** Tabela d100: [máximo, resultado]. */
export const TABLES = {
	region: { page: 61, rows: [[20, "Bosque"], [40, "Enseada"], [60, "Masmorra"], [80, "Ruínas"], [100, "Túneis"]] },
	environment: {
		page: 61,
		rows: [
			[14, { open: true, light: "dark" }],
			[26, { open: true, light: "dim" }],
			[39, { open: true, light: "fair" }],
			[51, { open: true, light: "bright" }],
			[65, { open: false, light: "dark" }],
			[77, { open: false, light: "dim" }],
			[89, { open: false, light: "fair" }],
			[100, { open: false, light: "bright" }],
		],
	},
	terrain: {
		page: 62,
		rows: [
			[5, { name: "Abismo", text: "Fenda 1d4×1,5m por 2d4×3m; sair: Atletismo DT 20; ação intensa na borda: Acrobacia DT 20." }],
			[10, { name: "Água Corrente", text: "Correnteza 1d6×3m/rodada; nadar DT 15 (≤9m) ou 20." }],
			[15, { name: "Água Parada", text: "Nadar com Atletismo." }],
			[20, { name: "Altitude", text: "Fortitude DT 15 (+1 por teste) por descanso ou Fatigado → Exausto." }],
			[25, { name: "Árvores", text: "Estreitas (RD 5, 100 PV) ou largas (RD 5, 500 PV) dão cobertura leve; subir: Atletismo DT 20." }],
			[30, { name: "Dunas", text: "Como inclinação íngreme, sem dano ao rolar." }],
			[35, { name: "Folhagens", text: "Terreno difícil e camuflagem leve." }],
			[40, { name: "Gelo", text: "Metade do deslocamento sem teste; senão Acrobacia DT 15 ou desliza 1d4×1,5m." }],
			[45, { name: "Inclinação Íngreme", text: "Difícil subindo; correr descendo: Acrobacia DT 15 ou rola e sofre 1d6/1,5m." }],
			[50, { name: "Inclinação Suave", text: "Quem está acima tem +2 no ataque." }],
			[65, { name: "Lodaçal", text: "Terreno difícil e Vulnerável." }],
			[70, { name: "Paredão", text: "2d6×3m; escalar Atletismo DT 25." }],
			[75, { name: "Penhasco", text: "1d6×3m; escalar Atletismo DT 20." }],
			[80, { name: "Submersos", text: "Sem fala/rituais, –2 ataque, –5 Percepção, nadar com Atletismo, armas restritas." }],
			[85, { name: "Rio Congelado", text: "Como gelo; 1 no d4 quebra: 1d6 frio por rodada." }],
			[90, { name: "Seixos", text: "Descer correndo: DT 15." }],
			[95, { name: "Trincheira", text: "Cobertura leve contra distância; sair é terreno difícil." }],
			[100, { name: "Vegetação Rasteira", text: "Terreno difícil e –5 Furtividade." }],
		],
	},
	weather: { page: 64, rows: [[10, "Muito quente"], [20, "Muito frio"], [30, "Calor extremo"], [40, "Frio extremo"], [50, "Neblina"], [60, "Chuva"], [70, "Neve"], [75, "Granizo"], [80, "Vento forte"], [85, "Tempestade"], [90, "Vendaval"], [95, "Furacão"], [100, "Tornado"]] },
	threatsI: { page: 65, rows: [[10, { count: 0, reward: true, label: "Sem ameaças, com recompensa" }], [20, { count: 0, label: "Sem ameaças" }], [40, { count: 0, complex: true, label: "Perigo complexo" }], [55, { count: 1 }], [70, { count: 2 }], [85, { count: 3 }], [100, { count: 4 }]] },
	threatsII: { page: 65, rows: [[10, "reward"], [45, "reality"], [80, "otherSide"], [100, "hazard"]] },
	threatsIII: { page: 65, rows: [[50, { id: "easy", factor: 0.5 }], [80, { id: "balanced", factor: 1 }], [100, { id: "hard", factor: 1.5 }]] },
	reward: { page: 66, rows: [[20, 0], [40, 1], [60, 2], [80, 3], [100, 4]], locked: 0.5, lockDT: "10 + limite de PE" },
	hazard: {
		page: 67,
		rows: [
			[10, { name: "Ácido", text: "1d4+1 poças de 6m de raio." }],
			[40, { name: "Armadilha", text: "Escolha na lista de armadilhas." }],
			[50, { name: "Doença", text: "Espalhada pela área; DT sobe pela tabela de contaminação." }],
			[60, { name: "Eletricidade", text: "1 em 1d10 por rodada atinge um ser: dano por d100 (1d6/2d8/4d10/8d12)." }],
			[70, { name: "Fogo", text: "1d4+1 focos de 6m de raio." }],
			[80, { name: "Fumaça", text: "Na área toda." }],
			[90, { name: "Lava", text: "1d4+1 poças de 6m de raio." }],
			[100, { name: "Veneno", text: "Espalhado pela área." }],
		],
	},
	diseaseDT: { page: 68, rows: [[25, 0], [50, 5], [75, 10], [100, 15]] },
	electricDamage: { page: 67, rows: [[25, "1d6"], [50, "2d8"], [75, "4d10"], [100, "8d12"]] },
	membrane: {
		page: 70,
		rows: [
			[20, { id: "intact", name: "Intacta", text: "Sem rituais, invocações ou poderes paranormais." }],
			[40, { id: "stable", name: "Estável", text: "Só rituais de 1º círculo (não Medo), sem formas avançadas; sem invocar criaturas." }],
			[80, { id: "damaged", name: "Danificada", text: "Normal, mas não se invoca acima de VD 300." }],
			[90, { id: "ruined", name: "Arruinada", text: "Rituais Verdadeiros de graça; 1d6 mental por cena; criaturas +10 ataque, +2 dados e RD 10." }],
			[100, { id: "broken", name: "Rompida", text: "Efeitos maximizados; criaturas +20 ataque, +4 dados e RD 20." }],
		],
		entityBonus: "Membrana Estável ou pior: criaturas e afins do elemento +2 em testes, dano e DT.",
	},
	entity: { page: 70, rows: [[25, "blood"], [50, "death"], [75, "knowledge"], [100, "energy"]] },
	contamination: { page: 87, rows: [[20, { name: "branda", dt: 15 }], [40, { name: "perigosa", dt: 20 }], [60, { name: "intensa", dt: 25 }], [80, { name: "severa", dt: 30 }], [100, { name: "mortal", dt: 35 }]] },
};

export const TRAPS = [
	{ name: "Abismo Mortal", vd: 160, dt: 30, effect: "Queda de 30m sobre estacas: 20d6 impacto + 2d8+10 perfuração; Atletismo DT 25 para sair.", save: "Reflexos evita" },
	{ name: "Agulha Envenenada", vd: 20, dt: 20, effect: "1 perfuração e veneno.", save: "Reflexos evita" },
	{ name: "Alarme", vd: 20, dt: 20, effect: "Sinos em fios (como no LR).", save: "" },
	{ name: "Arame Farpado", vd: 20, dt: 20, effect: "Como no LR.", save: "" },
	{ name: "Armadilha de Caça", vd: 40, dt: 20, effect: "Como no LR.", save: "" },
	{ name: "Bloco de Pedra", vd: 60, dt: 20, effect: "6d6 impacto.", save: "Reflexos evita" },
	{ name: "Bruma da Insanidade", vd: 100, dt: 25, effect: "Cubo de 6m: Confusos até o fim da cena.", save: "Fortitude evita" },
	{ name: "Desabamento de Teto", vd: 120, dt: 25, effect: "15d6 impacto num quadrado de 6m.", save: "Reflexos metade" },
	{ name: "Descarga Elétrica", vd: 60, dt: 20, effect: "Como no LR (aparato steampunk).", save: "" },
	{ name: "Estátua Executora", vd: 60, dt: 20, effect: "Dois golpes de 1d12+10 corte.", save: "Dois Reflexos (cada um evita um)" },
	{ name: "Fosso Camuflado", vd: 20, dt: 20, effect: "Como no LR.", save: "" },
	{ name: "Fosso Camuflado Profundo", vd: 40, dt: 20, effect: "Queda de 6m: 4d6 impacto; Atletismo DT 20 para sair.", save: "Reflexos evita" },
	{ name: "Fosso Camuflado com Estacas", vd: 100, dt: 25, effect: "Queda de 9m: 6d6 impacto + 4d4+10 perfuração.", save: "Reflexos evita" },
	{ name: "Gás Venenoso", vd: 60, dt: 20, effect: "1d12 químico e veneno.", save: "Fortitude evita o veneno" },
	{ name: "Lâmina na Parede", vd: 40, dt: 20, effect: "2d6+5 corte.", save: "Reflexos evita" },
	{ name: "Parede Instável", vd: 80, dt: 25, effect: "8d6 impacto num quadrado de 3m.", save: "Reflexos metade" },
	{ name: "Pêndulo de Teto", vd: 60, dt: 20, effect: "1d12+10 corte.", save: "Reflexos evita" },
	{ name: "Rede", vd: 20, dt: 20, effect: "Agarrado e Enredado (ação completa e Acrobacia DT 20 para sair).", save: "Reflexos evita" },
	{ name: "Virote", vd: 20, dt: 20, effect: "1d10+5 perfuração.", save: "Reflexos evita" },
].map((t) => ({ ...t, page: 67, book: "TM" }));

/** Runa de [ritual]: VD e DT pelo círculo (p. 68). */
export const RUNE = { 1: { vd: 20, dt: 20 }, 2: { vd: 100, dt: 25 }, 3: { vd: 200, dt: 30 }, 4: { vd: 300, dt: 35 }, max: { vd: 400, dt: 40 } };

export const COMPLEX_HAZARDS = [
	{
		id: "desmoronamento", name: "Desmoronamento", vd: 80, page: 69, rounds: 5, notice: { skills: ["perception", "survival"], dt: 20 },
		goal: "Escapar.",
		outcome: [{ max: 2, text: "Soterrado: 16d6 impacto, Imóvel, 1d6 por turno (Atletismo DT 25 solta)." }, { max: 4, text: "Deslizamento: 8d6 impacto." }, { max: 99, text: "Escapa ileso." }],
		actions: [
			{ name: "Correr", skill: "athletics", dt: 20, text: "1 sucesso (2 com 20 natural ou +10)." },
			{ name: "Carregar Outro", skill: "athletics", dt: 25, text: "Sucesso para você e para quem carrega." },
			{ name: "Procurar Atalho", skill: "perception", dt: 20, text: "+5 em correr e carregar." },
		],
	},
	{
		id: "tempestade", name: "Tempestade", vd: 120, page: 69, rounds: "1d6+6", notice: { skills: ["survival"], dt: 20 },
		goal: "Sobreviver.",
		perTurn: { skill: "reflexes", dt: "20+1d6", damage: "4d6", dtype: "eletricDamage", failBy10: "burning" },
		actions: [
			{ name: "Apagar Chamas", text: "Remove Em Chamas." },
			{ name: "Correr", skill: "athletics", dt: 25, text: "–1 rodada de tempestade para você (2 com 20/+10)." },
			{ name: "Carregar Outro", skill: "athletics", dt: 30, text: "–1 rodada para você e o carregado." },
			{ name: "Esconder-se", text: "DT fixa 20, sem Em Chamas; não corre nem guia." },
			{ name: "Guiar o Grupo", skill: "tactics", dt: 25, text: "–1 rodada para todos." },
		],
	},
	{
		id: "infestacao", name: "Atravessar Infestação de Fungos", vd: 40, page: 87,
		goal: "Chegar ao destino (3, 5 ou 7 testes; 3 falhas contamina).",
		perSuccess: { damage: "2d4", dtype: "chemicalDamage", stress: "1d4" },
		perFailure: { damage: "2d6", dtype: "chemicalDamage", stress: "1d6" },
		threeFails: "Todos perdem PE máximos = limite de PE até o fim da missão.",
		actions: [{ name: "Avançar", skill: "survival", dt: "contaminação", text: "Outras perícias justificadas valem uma vez cada." }],
	},
	{
		id: "charybdis", name: "Charybdis", vd: 380, page: 205,
		goal: "Fugir ou derrotar o redemoinho.",
		actions: [{ name: "Ver ficha do bestiário", text: "Perigo complexo com ficha de ameaça (tm-charybdis)." }],
	},
].map((h) => ({ ...h, book: "TM" }));

/** Tabelas de encontro das missões do suplemento. ids = bestiário (scripts/data/threats-medieval.mjs). */
export const MISSIONS = [
	{
		id: "campo-de-micelios", name: "Campo de Micélios", page: 82, nex: 65, vd: 260,
		table: [
			[10, "Espectro Inesquecido Escudeiro ×8", [["tm-espectro-escudeiro", 8]]],
			[20, "Grita-Alma e filhotes ×3", [["tm-grita-alma", 3]]],
			[30, "Espectro Inesquecido Arqueiro ×5", [["tm-espectro-arqueiro", 5]]],
			[40, "Mescla Fúngica ×3", [["tm-mescla-fungica", 3]]],
			[50, "Ogro ×2", [["tm-ogro", 2]]],
			[60, "Suinestiço", [["tm-suinestico", 1]]],
			[70, "Espectro Inesquecido Cavaleiro ×3", [["tm-espectro-cavaleiro", 3]]],
			[80, "Bruma da Insanidade (armadilha) e role de novo", [], { trap: "Bruma da Insanidade", reroll: true }],
			[90, "Gás Venenoso (armadilha) e role de novo", [], { trap: "Gás Venenoso", reroll: true }],
			[100, "Runa de Descarnar e role de novo", [], { trap: "Runa", ritual: "Descarnar", reroll: true }],
		],
	},
	{
		id: "sombra-abissal", name: "A Sombra Abissal", page: 99, nex: 65,
		table: [
			[10, "Bruma da Insanidade e role de novo", [], { trap: "Bruma da Insanidade", reroll: true }],
			[20, "Espectro Inesquecido Cavaleiro ×3", [["tm-espectro-cavaleiro", 3]]],
			[30, "Charybdis ou Esqueletos ×4 e Afogados ×4", [["tm-esqueleto", 4], ["tm-afogado", 4]], { alt: [["tm-charybdis", 1]] }],
			[40, "Crustáceo Siamês ×2", [["tm-crustaceo-siames", 2]]],
			[50, "Espectro Inesquecido Escudeiro ×8", [["tm-espectro-escudeiro", 8]]],
			[60, "Grita-Alma e filhotes ×3", [["tm-grita-alma", 3]]],
			[70, "Hydrovenator ×2", [["tm-hydrovenator", 2]]],
			[80, "Magnápode", [["tm-magnapode", 1]]],
			[90, "Espectro Inesquecido Arqueiro ×5", [["tm-espectro-arqueiro", 5]]],
			[100, "Runa de Fim Inevitável", [], { trap: "Runa", ritual: "Fim Inevitável" }],
		],
	},
	{
		id: "ultimo-ritual", name: "O Último Ritual", page: 112, nex: 65,
		table: [
			[15, "Desabamento de Teto e role de novo", [], { trap: "Desabamento de Teto", reroll: true }],
			[25, "Espectro Inesquecido Cavaleiro ×3", [["tm-espectro-cavaleiro", 3]]],
			[30, "Esqueletos ×8", [["tm-esqueleto", 8]]],
			[45, "Cultistas d'O Sol da Meia-Noite ×2 + Esqueletos ×2", [["tm-cultista-sol-meia-noite", 2], ["tm-esqueleto", 2]]],
			[50, "Cultistas d'O Sol da Meia-Noite ×4", [["tm-cultista-sol-meia-noite", 4]]],
			[65, "Cão de Tindalos ×2", [["tm-cao-de-tindalos", 2]]],
			[75, "Discernido", [["tm-discernido", 1]]],
			[85, "Sonho-Lúcido", [["tm-sonho-lucido", 1]]],
			[90, "Lich", [["tm-lich", 1]]],
			[100, "Runa de Fim Inevitável e role de novo", [], { trap: "Runa", ritual: "Fim Inevitável", reroll: true }],
		],
	},
];

export const DISEASES = [
	{ name: "Fungo do Dragão", page: 96, save: "resilience", dt: 30, stages: ["Fatigado", "Exausto", "Inconsciente", "Morte: explode em esporos (6m)"], text: "Doença das missões fúngicas; cada falha avança um estágio." },
];

export const SPECIAL_ITEMS = [
	{ name: "Excalibur", page: 76, cat: 4, damage: "2d10/2d12", crit: "19/x3", text: "Arma lendária da Dama do Lago; +5 no ataque." },
	{ name: "Lança do Perpétuo", page: 77, cat: 4, damage: "2d12", dtype: "piercingDamage", crit: "18/x2", text: "Lança do Eterno Cavaleiro; alcance 9m." },
	{ name: "Coração do Eterno Cavaleiro", page: 77, text: "Espólio do Salão do Trono." },
	{ name: "O Grimório", page: 78, text: "Espólio do Mausoléu das Correntes (Lich)." },
	{ name: "Sal das Cinzas", page: 96, text: "Item da missão Campo de Micélios." },
	{ name: "Presa do Dragão-Fungo", page: 96, text: "Espólio do Dragão-Fungo." },
	{ name: "Ferradura do Corcel Imortal", page: 96, text: "Espólio do Corcel Imortal." },
	{ name: "A Alma do Oceano", page: 109, text: "Item da missão A Sombra Abissal." },
	{ name: "Barreira de Coral", page: 109, text: "Item da missão A Sombra Abissal." },
	{ name: "Gancho Suíno", page: 96, cat: 3, damage: "1d6+2", crit: "18/x4", text: "Arma do Suinestiço." },
].map((i) => ({ ...i, book: "TM" }));

export const SPECIAL_ROOMS = [
	{ name: "O Fim do Tempo", page: 72, boss: "tm-armageddon", text: "Sala do Armageddon; poder A Marca do Girassol." },
	{ name: "A Dama do Lago", page: 76, boss: "tm-dama-do-lago", text: "Guarda a Excalibur." },
	{ name: "Salão do Trono", page: 77, boss: "tm-eterno-cavaleiro", text: "Eterno Cavaleiro e o Corcel Imortal." },
	{ name: "Mausoléu das Correntes", page: 78, boss: "tm-lich", text: "Lich e O Grimório." },
];

/* ------------------------------------------------------------------ */
/* Atormentados (p. 146–157)                                           */
/* ------------------------------------------------------------------ */

export const TORMENTS = {
	rule: { page: 148, stagePerNex: 25, actionsPerStage: 2, text: "A condição Atormentado avança um estágio a cada 25% de NEX; cada estágio permite escolher duas ações de tormento." },
	vampire: {
		name: "Vampiro", el: "blood", page: 148, threat: "tm-liam-austersgard", contagion: "mordida",
		stages: [
			"–1 Int; luz do sol direta: 6d6 PV por rodada. Não envelhece nem tem fome/sono; descansa em locais paranormais (não Morte) como luxuoso.",
			"–1 Int; precisa de sangue humano 2×/dia ou sofre 2d12 perfuração e 4d6 mental.",
			"Vulnerável a Morte; começar o turno perto de símbolo religioso: –10 e Alquebrado.",
			"Sangue 4×/dia; Fortitude DT 15 (+5 a cada dois dias) no fim do dia ou vira NPC.",
		],
		actions: ["Caninos Protuberantes", "Consumir Sangue", "Entrevista Vampírica", "Garras Rubras", "Morcego Carniça", "Orgulho Horripilante", "Penetra Indesejado", "Rastros de Sangue"],
	},
	werewolf: {
		name: "Lobisomem", el: "death", page: 151, threat: "tm-zoya-ozimov", contagion: "mordida",
		stages: [
			"–O em testes sociais, +1 Vigor; lua cheia transforma em NPC até o fim da noite.",
			"Penalidade –OO; à noite, 20+ de dano num ataque transforma (Fortitude DT 30). Descansa sob a lua como confortável.",
			"Falha automática em testes sociais, Vontade e concentração; DT da transformação 35.",
			"Transforma à vontade com ação completa; Fortitude DT 20 (+5) por rodada ou vira NPC.",
		],
		actions: ["Caça Noturna", "Empenho Lunar", "Faro Canídeo", "Garras Lupinas", "Movimento Bestial", "Pelugem Reforçada", "Rosnado Mortificante", "Sentidos Primais"],
	},
	fairy: {
		name: "Fada", el: "knowledge", page: 154, threat: "tm-madame-pudim", contagion: "?",
		stages: [
			"–O em Força, +1 Presença; medo de Sangue: –10 e –2 SAN por rodada perto dele.",
			"Descansa em locais de conhecimento como confortável; perda de SAN vira 5.",
			"Vulnerável a Sangue; precisa enganar alguém 1×/dia ou 3d8+8 mental.",
			"3 enganações por dia ou 6d8+8 mental; 0 SAN assim vira NPC.",
		],
		actions: ["Desejos Feéricos", "Varinha Ritualística", "Encolhimento Atômico", "Purpurina Mágica", "Marca Fantástica", "Fofocalizar", "Apagar Existência", "Magia Distorcida"],
	},
	ghost: {
		name: "Fantasma", el: "energy", page: 157, threat: "tm-velha-gasguita", contagion: "contato",
		stages: [
			"–O em Força e falha em Diplomacia; dorme na escuridão total. Memórias: 2 mental/dia (Vontade DT 20).",
			"–OO em testes e –O manipulando itens; memórias 2d6 (DT 25).",
			"–1 Força, só manipula itens de até 2 espaços; memórias 4d6 (DT 30).",
			"Imune a dano não paranormal, não toca objetos, voo 12m; falhar nas memórias vira NPC.",
		],
		actions: ["Alma Penada", "Aura de Pavor", "Corpo Maleável", "Espectro Energético", "Face Assombrosa", "Frizz Fantasmagórico", "Olhos Noturnos", "Voz Retumbante"],
	},
};

/** Estágio do tormento pelo NEX desde que ficou Atormentado (I a IV). */
export function tormentStage(nex, startNex = 0) {
	const gained = Math.max(0, (Number(nex) || 0) - (Number(startNex) || 0));
	return Math.min(4, 1 + Math.floor(gained / 25));
}

/* ------------------------------------------------------------------ */
/* Fichas prontas (p. 126–145) — NEX 65%                               */
/* ------------------------------------------------------------------ */

const F = (name, role, cls, trilha, origin, affinity, [dex, str, int, pre, vit], page) => ({ name, role, class: cls, trilha, origin, affinity, attrs: { dex, str, int, pre, vit }, nex: 65, patent: "Aventureiro", page, book: "TM" });
export const PREGENS = [
	F("Adriella", "Assassina à distância", "especialista", "ladra-de-covas", "cuidadora", "", [4, 2, 2, 3, 2], 126),
	F("Bezalel", "Curandeiro ofensivo", "ocultista", "bruxo", "fanatico", "death", [1, 2, 3, 4, 3], 128),
	F("Cael", "Suporte tático", "especialista", "cacador-de-recompensas", "assassino-de-aluguel", "blood", [1, 3, 2, 2, 5], 130),
	F("Íris", "Atiradora à distância", "especialista", "mosqueteira", "selvagem", "knowledge", [4, 2, 2, 3, 2], 132),
	F("Yrskava", "Tanque", "combatente", "infernal", "despertado", "blood", [2, 3, 1, 2, 4], 134),
	F("Abigail", "Suporte", "combatente", "cruzada", "ovelha-perdida", "", [1, 3, 2, 5, 2], 136),
	F("Moravelle", "Tanque suporte", "especialista", "mestre-dos-caes", "contrabandista", "", [3, 1, 2, 5, 2], 138),
	F("Wilhelm", "Flexível", "combatente", "leproso", "atormentado", "", [0, 2, 3, 3, 5], 140),
	F("Meris", "Flexível", "ocultista", "medico-da-peste", "sobrevivente", "death", [1, 1, 3, 5, 3], 142),
	F("Cícero", "Suporte de estresse", "ocultista", "bardo", "bobo-da-corte", "", [2, 2, 2, 5, 2], 144),
];
