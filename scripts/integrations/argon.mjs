// Adaptador do Argon - Combat HUD (enhancedcombathud) para Ordem Paranormal.
// Retrato com PV/SAN/PE (ou PD), NEX, Defesa e o gasto de PE da rodada; painéis por tipo de ação do
// livro (Padrão, Movimento, Completa, Reação, Livre); armas, rituais com custo e habilidades;
// gaveta com atributos, perícias e resistências; condições do Dossiê; deslocamento em metros.
import { MODULE_ID, T, setting, withoutSanity, esc } from "../foundry/constants.mjs";
import { castRitual, useAbility, spentThisRound, costKey, isBroken } from "../foundry/resources.mjs";
import { conditionPicker } from "../foundry/conditions.mjs";
import { disturbingPresence } from "../foundry/bestiary.mjs";
import { ritualCost, abilityCost } from "../logic/rules.mjs";

const ATTRS = ["dex", "str", "int", "pre", "vit"];
const ATTR_LABEL = { dex: "AGI", str: "FOR", int: "INT", pre: "PRE", vit: "VIG" };
const COLOR = { PV: "#d94b4b", SAN: "#5b8bd9", PE: "#e0b84a", PD: "#b25bd9", DEF: "#9aa3ad", VD: "#c05a2a" };

/** A que painel de ação um item pertence. */
export function actionKind(item) {
	const s = item.system ?? {};
	if (item.type === "armament") return s.actionType === "full" ? "full" : "standard";
	const ex = item.type === "ritual" ? s.execution : s.activation;
	return { default: "standard", standard: "standard", "": "standard", movement: "movement", complete: "full", full: "full", reaction: "reaction", free: "free", passive: null }[ex ?? ""] ?? "standard";
}

/** Uso de ações na rodada (padrão, movimento, reação) guardado no ator. */
function roundKey() {
	const c = game.combat;
	return c?.started ? `${c.id}:${c.round}` : null;
}
function usedActions(actor) {
	const f = actor?.getFlag(MODULE_ID, "actions");
	return f?.key === roundKey() ? f : { key: roundKey() };
}
async function markAction(actor, kind) {
	if (!actor || !roundKey() || !["standard", "movement", "reaction", "full"].includes(kind)) return;
	const f = { ...usedActions(actor) };
	if (kind === "full") {
		f.standard = 1;
		f.movement = 1;
	} else f[kind] = (f[kind] ?? 0) + 1;
	await actor.setFlag(MODULE_ID, "actions", f);
}

export function registerArgon() {
	Hooks.on("argonInit", (CoreHUD) => {
		if (game.system.id !== "ordemparanormal" || !setting("argon")) return;
		const ARGON = CoreHUD.ARGON;

		class OPPortraitPanel extends ARGON.PORTRAIT.PortraitPanel {
			get description() {
				const a = this.actor;
				if (a.type === "threat") {
					const vd = a.system?.attributes?.vd?.value ?? 0;
					const el = a.system?.elements?.main ? T(`op.elementChoices.${a.system.elements.main}`) : "";
					return `VD ${vd}${el ? ` · ${el}` : ""}`;
				}
				const nex = a.system?.NEX?.value ?? 0;
				const cls = a.itemTypes?.class?.[0]?.name ?? "";
				const trilha = a.system?.trilha ? ` · ${a.system.trilha}` : "";
				return `NEX ${nex}%${cls ? ` · ${cls}` : ""}${trilha}`;
			}
			get isDead() {
				return this.actor.statuses?.has("dead");
			}
			get isDying() {
				return this.actor.statuses?.has("dying");
			}
			get successes() {
				return 0;
			}
			get failures() {
				return this.actor.getFlag(MODULE_ID, "counters")?.dying ?? 0;
			}
			async _onDeathSave() {
				// Morrendo em OP não tem teste de morte: o contador avança a cada turno (3 = morte).
				ui.notifications.info(T("OPD.argon.dyingHint"));
			}
			async getStatBlocks() {
				const a = this.actor;
				const s = a.system ?? {};
				if (a.type === "threat") {
					const hp = s.attributes?.hp ?? {};
					return [
						[{ text: "PV", color: COLOR.PV }, { text: `${hp.value ?? 0}/${hp.max ?? 0}` }],
						[{ text: "Def", color: COLOR.DEF }, { text: `${s.defense?.value ?? 0}` }],
						[{ text: "VD", color: COLOR.VD }, { text: `${s.attributes?.vd?.value ?? 0}` }],
					];
				}
				const key = costKey();
				const blocks = [[{ text: "PV", color: COLOR.PV }, { text: `${s.PV?.value ?? 0}/${s.PV?.max ?? 0}` }]];
				if (!withoutSanity()) blocks.push([{ text: "SAN", color: COLOR.SAN }, { text: `${s.SAN?.value ?? 0}/${s.SAN?.max ?? 0}` }]);
				blocks.push([{ text: key, color: COLOR[key] }, { text: `${s[key]?.value ?? 0}/${s[key]?.max ?? 0}` }]);
				const limit = Number(s[key]?.perRound) || 0;
				if (game.combat?.started && limit) blocks.push([{ text: T("OPD.argon.round"), color: COLOR[key] }, { text: `${spentThisRound(a)}/${limit}` }]);
				blocks.push([{ text: "Def", color: COLOR.DEF }, { text: `${s.defense?.value ?? 0}` }]);
				return blocks;
			}
			async _getButtons() {
				const base = await super._getButtons();
				const extra = [
					{ id: "opd-conditions", icon: "fas fa-person-burst", label: T("OPD.conditions"), onClick: () => conditionPicker(this.actor) },
				];
				if (this.actor.type === "threat" && this.actor.system?.disturbingPresence?.dt) {
					extra.push({ id: "opd-presence", icon: "fas fa-eye", label: T("OPD.presence.short"), onClick: () => disturbingPresence(this.actor) });
				}
				return [...base.slice(0, -1), ...extra, ...base.slice(-1)];
			}
		}

		class OPDrawerPanel extends ARGON.DRAWER.DrawerPanel {
			get title() {
				return T("OPD.argon.tests");
			}
			get categories() {
				const a = this.actor;
				const sys = a.system ?? {};
				const roll = (fn) => (ev) => fn(ev);
				const attrs = ATTRS.map((k) => new ARGON.DRAWER.DrawerButton([
					{ label: ATTR_LABEL[k], onClick: roll((event) => a.rollAttribute?.({ attribute: k, event })) },
					{ label: `${sys.attributes?.[k]?.value ?? 0}O`, style: "display:flex;justify-content:flex-end;" },
				]));
				const skillRows = [];
				const saves = [];
				for (const [k, sk] of Object.entries(sys.skills ?? {})) {
					if (!sk) continue;
					const dice = sys.attributes?.[sk.attr?.[0]]?.value ?? 1;
					const bonus = (sk.degree?.value ?? 0) + (Number(sk.value) || 0);
					const label = sk.label ?? T(CONFIG.op?.skills?.[k] ?? k);
					const btn = new ARGON.DRAWER.DrawerButton([
						{ label: esc(label), onClick: roll((event) => a.rollSkill?.({ skill: k, event })) },
						{ label: `${dice}O${bonus ? `+${bonus}` : ""}`, style: "display:flex;justify-content:flex-end;" },
					]);
					if (["resilience", "reflexes", "will"].includes(k)) saves.push(btn);
					else skillRows.push(btn);
				}
				return [
					{ gridCols: "5fr 2fr", captions: [{ label: T("OPD.attributes") }, { label: "d20" }], buttons: attrs },
					{ gridCols: "5fr 2fr", captions: [{ label: T("OPD.argon.saves") }, { label: "" }], buttons: saves },
					{ gridCols: "5fr 2fr", captions: [{ label: T("OPD.argon.skills") }, { label: "" }], buttons: skillRows },
				];
			}
		}

		class OPItemButton extends ARGON.MAIN.BUTTONS.ItemButton {
			get hasTooltip() {
				return true;
			}
			get quantity() {
				const i = this.item;
				if (!i) return null;
				if (i.type === "ritual") return ritualCost({ circle: Number(i.system?.circle) || 1, broken: isBroken(this.actor) });
				if (i.type === "ability" && Number(i.system?.cost)) return abilityCost({ cost: i.system.cost, broken: isBroken(this.actor) });
				if (i.type === "armament" && i.system?.numberOfAttacks > 1) return i.system.numberOfAttacks;
				return null;
			}
			get targets() {
				return this.item?.type === "armament" ? 1 : 0;
			}
			async getTooltipData() {
				const i = this.item;
				const s = i.system ?? {};
				const details = [];
				if (i.type === "armament") {
					const atk = s.formulas?.attack ?? {};
					const dmg = s.formulas?.damage ?? {};
					details.push({ label: T("OPD.argon.damage"), value: `${dmg.formula ?? ""} ${dmg.type ? T(`op.damageTypeAbv.${dmg.type}`) : ""}` });
					details.push({ label: T("OPD.argon.critical"), value: s.critical ?? "20" });
					if (s.range) details.push({ label: T("OPD.argon.range"), value: s.range });
					if (atk.skill) details.push({ label: T("OPD.argon.skill"), value: T(CONFIG.op?.skills?.[atk.skill] ?? atk.skill) });
				}
				if (i.type === "ritual") {
					details.push({ label: T("OPD.circleWord"), value: `${s.circle ?? "?"}º` });
					if (s.element) details.push({ label: T("OPD.argon.element"), value: T(`op.elementChoices.${s.element}`) });
					if (s.range) details.push({ label: T("OPD.argon.range"), value: T(`op.rangeChoices.${s.range}`) });
					if (s.duration) details.push({ label: T("OPD.argon.duration"), value: T(`op.durationChoices.${s.duration}`) });
					details.push({ label: costKey(), value: `${this.quantity ?? 0}` });
				}
				if (i.type === "ability" && s.cost) details.push({ label: costKey(), value: `${s.cost}` });
				const ups = i.getFlag(MODULE_ID, "upgrades") ?? [];
				return {
					title: i.name,
					subtitle: T(`TYPES.Item.${i.type}`),
					description: await foundry.applications.ux.TextEditor.implementation.enrichHTML(s.description ?? "", { relativeTo: i }),
					details,
					properties: ups.map((u) => ({ label: u })),
					propertiesLabel: ups.length ? T("OPD.workshop.title", { name: "" }) : "",
					footerText: [],
				};
			}
			async _onLeftClick(event) {
				const i = this.item;
				const kind = actionKind(i);
				let done = true;
				if (i.type === "armament") await (i.rollAttack ? i.rollAttack({ event }) : i.roll?.());
				else if (i.type === "ritual") done = (await castRitual(this.actor, i)) !== false;
				else if (i.type === "ability") done = (await useAbility(this.actor, i)) !== false;
				else await i.roll?.();
				if (done) await markAction(this.actor, kind);
			}
			async _onRightClick(event) {
				const i = this.item;
				if (i.type === "armament" && i.rollDamage) return i.rollDamage({ event });
				return i.sheet?.render(true);
			}
		}

		class OPButtonPanelButton extends ARGON.MAIN.BUTTONS.ButtonPanelButton {
			constructor({ label, icon, items }) {
				super();
				this._label = label;
				this._icon = icon;
				this._items = items;
			}
			get label() {
				return this._label;
			}
			get icon() {
				return this._icon;
			}
			get visible() {
				return this._items.length > 0;
			}
			async _getPanel() {
				return new ARGON.MAIN.BUTTON_PANELS.ButtonPanel({ buttons: this._items.map((item) => new OPItemButton({ item })) });
			}
		}

		class OPActionButton extends ARGON.MAIN.BUTTONS.ActionButton {
			constructor({ label, icon, onClick, kind }) {
				super();
				this._label = label;
				this._icon = icon;
				this._onClick = onClick;
				this._kind = kind;
			}
			get label() {
				return this._label;
			}
			get icon() {
				return this._icon;
			}
			async _onLeftClick(event) {
				await this._onClick(event);
				if (this._kind) await markAction(this.actor, this._kind);
			}
		}

		const items = (actor, kind, types) => actor.items.filter((i) => types.includes(i.type) && actionKind(i) === kind && (i.type !== "armament" || i.system?.using?.state !== false));

		function makePanel(kind, { label, color, max }) {
			return class extends ARGON.MAIN.ActionPanel {
				get label() {
					return label;
				}
				get colorScheme() {
					return color;
				}
				get maxActions() {
					return game.combat?.started && max ? max : null;
				}
				get currentActions() {
					if (!this.maxActions) return null;
					return Math.max(0, max - (usedActions(this.actor)[kind] ?? 0));
				}
				async _getButtons() {
					const a = this.actor;
					const buttons = [];
					if (kind === "standard") for (const w of items(a, "standard", ["armament"])) buttons.push(new OPItemButton({ item: w }));
					const rituals = items(a, kind, ["ritual"]);
					const abilities = items(a, kind, ["ability"]);
					if (rituals.length) buttons.push(new OPButtonPanelButton({ label: T("OPD.argon.rituals"), icon: "icons/svg/book.svg", items: rituals }));
					if (abilities.length) buttons.push(new OPButtonPanelButton({ label: T("OPD.argon.abilities"), icon: "icons/svg/aura.svg", items: abilities }));
					if (kind === "full") for (const w of items(a, "full", ["armament"])) buttons.push(new OPItemButton({ item: w }));
					if (kind === "reaction" && a.type === "agent") {
						buttons.push(new OPActionButton({ label: T("OPD.dodge"), icon: "icons/svg/wingfoot.svg", kind: "reaction", onClick: () => ui.notifications.info(T("OPD.argon.reactionHint")) }));
					}
					if (kind === "movement") {
						const sus = a.getFlag(MODULE_ID, "sustained");
						if (sus) buttons.push(new OPActionButton({ label: T("OPD.sustaining", { name: sus.name }), icon: "icons/svg/clockwork.svg", onClick: async () => (await import("../foundry/resources.mjs")).sustainRitual(a, false) }));
					}
					return buttons;
				}
			};
		}

		const StandardPanel = makePanel("standard", { label: T("OPD.argon.standard"), color: 0, max: 1 });
		const MovementPanel = makePanel("movement", { label: T("OPD.argon.movement"), color: 1, max: 1 });
		const FullPanel = makePanel("full", { label: T("OPD.argon.full"), color: 0, max: 0 });
		const ReactionPanel = makePanel("reaction", { label: T("OPD.argon.reaction"), color: 3, max: 1 });
		const FreePanel = makePanel("free", { label: T("OPD.argon.free"), color: 2, max: 0 });

		class OPMovementHud extends ARGON.MovementHud {
			get movementMax() {
				const a = this.actor;
				const meters = a?.type === "threat" ? Number(a.system?.attributes?.movement?.walk) || 0 : Number(a?.system?.desloc?.value) || 0;
				const per = canvas?.scene?.dimensions?.distance || 1.5;
				return Math.max(1, Math.round(meters / per));
			}
		}

		class OPWeaponSets extends ARGON.WeaponSets {
			async getDefaultSets() {
				const w = this.actor.items.filter((i) => i.type === "armament" && i.system?.using?.state !== false);
				return {
					1: { primary: w[0]?.uuid ?? null, secondary: w[1]?.uuid ?? null },
					2: { primary: w[2]?.uuid ?? null, secondary: w[3]?.uuid ?? null },
					3: { primary: null, secondary: null },
				};
			}
		}

		CoreHUD.definePortraitPanel(OPPortraitPanel);
		CoreHUD.defineDrawerPanel(OPDrawerPanel);
		CoreHUD.defineMainPanels([StandardPanel, MovementPanel, FullPanel, ReactionPanel, FreePanel, ARGON.PREFAB.PassTurnPanel]);
		CoreHUD.defineMovementHud(OPMovementHud);
		CoreHUD.defineWeaponSets(OPWeaponSets);
		CoreHUD.defineSupportedActorTypes(["agent", "threat"]);
	});
}
