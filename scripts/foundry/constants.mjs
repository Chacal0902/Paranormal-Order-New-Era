export const MODULE_ID = "op-dossie";
export const SYSTEM_ID = "ordemparanormal";
export const T = (key, data) => (data ? game.i18n.format(key, data) : game.i18n.localize(key));
export const setting = (key) => game.settings.get(MODULE_ID, key);
export const sysSetting = (key) => {
  try { return game.settings.get(SYSTEM_ID, key); } catch { return null; }
};
export const withoutSanity = () => !!sysSetting("globalPlayingWithoutSanity");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/**
 * Texto com chave de tradução e texto pt-BR de reserva. tools/gen-lang.mjs extrai
 * as chamadas L("chave", "texto") e gera lang/pt-BR.json; en.json usa tools/en-extra.json.
 */
export const L = (key, fallback = "", data = null) => {
  const k = `OPD.${key}`;
  const s = game.i18n?.has?.(k) ? game.i18n.localize(k) : fallback;
  return data ? String(s).replace(/\{(\w+)\}/g, (m, n) => (data[n] ?? m)) : s;
};
export const isActiveGM = () => (game.users?.activeGM ? game.users.activeGM.isSelf : game.user?.isGM);
/** Fórmula de teste do sistema: N d20 ficando com o maior; 0 ou menos: 2d20 ficando com o menor. */
export const d20Pool = (n, bonus = 0) => `${n >= 1 ? `${n}d20kh` : `${2 - Math.min(0, n) }d20kl`}${bonus ? ` ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}` : ""}`;
