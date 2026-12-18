export const MODULE_ID = "op-dossie";
export const SYSTEM_ID = "ordemparanormal";
export const T = (key, data) => (data ? game.i18n.format(key, data) : game.i18n.localize(key));
export const setting = (key) => game.settings.get(MODULE_ID, key);
export const sysSetting = (key) => {
  try { return game.settings.get(SYSTEM_ID, key); } catch { return null; }
};
export const withoutSanity = () => !!sysSetting("globalPlayingWithoutSanity");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
