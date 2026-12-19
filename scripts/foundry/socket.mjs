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
