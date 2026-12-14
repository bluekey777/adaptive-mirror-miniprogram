// Optional per-person proportions around the existing accessory mount.
// Does not change tracker, official head, author orientation, or positional calibration.
const KEY = 'tryon-personal-proportions-v1';
const AXES = ['width', 'height', 'depth'];
function clean(value) {
  const source = value && typeof value === 'object' ? value : {};
  return AXES.reduce((out, key) => {
    out[key] = Number.isFinite(source[key]) ? Math.round(Math.max(.75, Math.min(1.25, source[key])) * 1000) / 1000 : 1;
    return out;
  }, {});
}
function scale(value) { const p = clean(value); return AXES.map(key => p[key]); }
function profiles(value) {
  const p = value && typeof value === 'object' ? value : {};
  return { eyewear: clean(p.eyewear), headwear: clean(p.headwear) };
}
function createStore(api) {
  return {
    read() {
      try { const p = api.getStorageSync(KEY); return p && p.version === 1 ? profiles(p.profiles) : profiles(); }
      catch (e) { return profiles(); }
    },
    save(value) {
      try { api.setStorageSync(KEY, { version: 1, profiles: profiles(value) }); return true; }
      catch (e) { return false; }
    }
  };
}
module.exports = { KEY, AXES, clean, scale, profiles, createStore };
