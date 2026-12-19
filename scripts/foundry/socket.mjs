/** Canal do módulo (module.op-dossie): mensagens {kind, ...} para os tratadores registrados. */
import { MODULE_ID } from "./constants.mjs";

const handlers = new Map();
const CHANNEL = `module.${MODULE_ID}`;

export function onSocket(kind, fn) {
	handlers.set(kind, fn);
}

export function emitSocket(kind, data) {
	game.socket?.emit(CHANNEL, { kind, from: game.user.id, ...data });
}

export function registerSocket() {
	game.socket?.on(CHANNEL, (msg) => {
		const fn = handlers.get(msg?.kind);
		if (!fn) return;
		try {
			fn(msg);
		} catch (e) {
			console.error(`${MODULE_ID} | socket ${msg.kind}`, e);
		}
	});
}

/* ---------------- Chamadas com resposta (como o socketlib, usado pelo fluxo de automação) ---------------- */

const rpcs = new Map();
const waiting = new Map();
let rpcReady = false;

/** Registra uma função que outros clientes podem chamar. */
export function registerRpc(name, fn) {
	rpcs.set(name, fn);
	if (rpcReady) return;
	rpcReady = true;
	onSocket("rpc", async (msg) => {
		if (msg.to !== game.user.id) return;
		const f = rpcs.get(msg.name);
		let result = null;
		let error = null;
		try {
			result = f ? await f(msg.data ?? {}, msg.from) : null;
			if (!f) error = `rpc ${msg.name} não registrado`;
		} catch (e) {
			console.error(`${MODULE_ID} | rpc ${msg.name}`, e);
			error = String(e?.message ?? e);
		}
		emitSocket("rpcResult", { id: msg.id, to: msg.from, result, error });
	});
	onSocket("rpcResult", (msg) => {
		if (msg.to !== game.user.id) return;
		const w = waiting.get(msg.id);
		if (!w) return;
		waiting.delete(msg.id);
		clearTimeout(w.timer);
		if (msg.error) w.reject(new Error(msg.error));
		else w.resolve(msg.result);
	});
}

/**
 * Executa `name` no cliente do usuário `userId` (ou aqui, se for este usuário) e devolve o resultado.
 * Rejeita depois de `timeout` ms sem resposta.
 */
export function callUser(userId, name, data = {}, timeout = 15000) {
	if (!userId || userId === game.user.id) {
		const f = rpcs.get(name);
		return f ? Promise.resolve(f(data, game.user.id)) : Promise.reject(new Error(`rpc ${name} não registrado`));
	}
	const id = foundry.utils.randomID(12);
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			waiting.delete(id);
			reject(new Error("timeout"));
		}, timeout);
		waiting.set(id, { resolve, reject, timer });
		emitSocket("rpc", { id, to: userId, name, data });
	});
}

/** Executa no mestre ativo. */
export function callGM(name, data = {}, timeout = 15000) {
	const gm = game.users?.activeGM ?? game.users?.find((u) => u.isGM && u.active);
	if (!gm) return Promise.reject(new Error("sem mestre conectado"));
	return callUser(gm.id, name, data, timeout);
}
