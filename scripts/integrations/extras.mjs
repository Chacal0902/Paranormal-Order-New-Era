/**
 * Integrações opcionais (só ligam se o módulo estiver ativo):
 * - Sequencer (+ JB2A grátis ou Patreon): efeitos visuais nas Portas da Morte, lesões do
 *   Combate Brutal, Teste da Mente e maleta aberta no quadro.
 * - Paranormal Toolkit / Paranormal FX: o Dossiê não duplica o que eles fazem; quando estão
 *   ativos, o Dossiê só avisa no console e deixa os efeitos visuais com o FX.
 * - Token Action HUD (Ordem Paranormal): o Dossiê expõe a API para macros e botões.
 * Ganchos públicos do Dossiê: opDossie.deathDoor, opDossie.lesion, opDossie.mindTest,
 * opDossie.boardUnlock (veja GUIA.md).
 */
import { MODULE_ID } from "../foundry/constants.mjs";

const active = (id) => Boolean(game.modules.get(id)?.active);

/** Primeiro arquivo que existe no banco do Sequencer (Patreon ou grátis). */
function pick(...names) {
	const db = globalThis.Sequencer?.Database;
	return names.find((n) => db?.entryExists?.(n)) ?? null;
}

function tokenOf(actor) {
	return actor?.getActiveTokens?.()[0] ?? null;
}

async function play(actor, files, { scale = 1, duration = null, below = false } = {}) {
	const tok = tokenOf(actor);
	const file = pick(...files);
	if (!tok || !file || !globalThis.Sequence) return false;
	try {
		const s = new Sequence({ moduleName: MODULE_ID }).effect().file(file).atLocation(tok).scaleToObject(scale);
		if (duration) s.duration(duration);
		if (below) s.belowTokens();
		await s.play();
		return true;
	} catch (e) {
		console.warn(`${MODULE_ID} | Sequencer`, e);
		return false;
	}
}

export function registerExtras() {
	Hooks.once("ready", () => {
		const fx = active("paranormal-fx");
		const toolkit = active("paranormal-toolkit");
		if (toolkit) console.info(`${MODULE_ID} | Paranormal Toolkit ativo: o Dossiê convive com ele (os dois usam os mesmos ganchos do sistema).`);
		if (fx) console.info(`${MODULE_ID} | Paranormal FX ativo: efeitos visuais do Dossiê desligados para não repetir animações.`);
		const seq = active("sequencer") && !fx;
		if (!seq) return;
		Hooks.on("opDossie.deathDoor", (actor, { state }) => {
			if (!game.user.isGM) return;
			if (state === "enter") play(actor, ["jb2a.markers.skull.dark_red", "jb2a.markers.skull", "jb2a.toll_the_dead.red.skull_smoke"], { scale: 1.6 });
			else if (state === "dead") play(actor, ["jb2a.toll_the_dead.red.skull_smoke", "jb2a.toll_the_dead.green.skull_smoke"], { scale: 2 });
		});
		Hooks.on("opDossie.lesion", (actor) => {
			if (!game.user.isGM) return;
			play(actor, ["jb2a.liquid.splash.red", "jb2a.liquid.splash_side.red", "jb2a.impact.ground_crack.orange"], { scale: 1.4, below: true });
		});
		Hooks.on("opDossie.mindTest", (actor, { kind }) => {
			if (!game.user.isGM) return;
			play(actor, kind === "virtue" ? ["jb2a.divine_smite.caster.blueyellow", "jb2a.healing_generic.200px.yellow"] : ["jb2a.markers.fear.dark_purple", "jb2a.markers.fear.dark_orange", "jb2a.misty_step.01.purple"], { scale: 1.8 });
		});
	});
}
