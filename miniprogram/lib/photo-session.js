// Memory only: never calls storage, never owns Canvas images or original photo bytes.
const { cleanFace } = require('./face-location')
const copy = v => v == null ? null : JSON.parse(JSON.stringify(v))
const BACKGROUND_TTL = 30 * 60 * 1000
function createPhotoSession(clock = () => Date.now()) {
  let current = null, serial = 0, hiddenAt = null, picking = 0, bindings = {}, listeners = []
  const notify = () => listeners.slice().forEach(fn => fn())
  const clear = () => { current = null; bindings = {}; serial++; notify() }
  return {
    get: () => copy(current),
    replace(value) {
      if (!value || !value.path || !(value.width > 0 && value.height > 0)) throw Error('PHOTO_SESSION_INVALID')
      serial++; bindings = {}
      current = { id: 'photo-' + serial, path: value.path, width: value.width, height: value.height,
        isDemo: value.isDemo === true, demoId: value.isDemo === true ? value.demoId || 'tied' : '',
        rotation: [0,90,180,270].includes(value.rotation) ? value.rotation : 0,
        face: null, adjustments: {}, fits: {}, selectedId: '', updatedAt: clock() }
      return copy(current)
    },
    update(id, patch) {
      if (!current || current.id !== id) return false
      if ('face' in patch) current.face = cleanFace(patch.face)
      for (const k of ['adjustments','fits']) if (patch[k]) current[k] = copy(patch[k])
      if (patch.selectedId) current.selectedId = String(patch.selectedId)
      current.updatedAt = clock(); return true
    },
    rotate(rotation) { if (!current) return; current.rotation = rotation; current.face = null; current.adjustments = {}; current.fits = {}; bindings = {}; current.id = 'photo-' + (++serial) },
    bindPlan(id) { if (current) bindings[id] = current.id },
    matchesPlan: id => !!current && bindings[id] === current.id,
    clear,
    beginPicker() { picking++ }, endPicker() { picking = Math.max(0,picking-1); hiddenAt = null },
    onHide() { hiddenAt = clock() },
    onShow() { if (!picking && hiddenAt !== null && clock() - hiddenAt >= BACKGROUND_TTL) clear(); hiddenAt = null },
    subscribe(fn) { listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn) } }
  }
}
let singleton
function getPhotoSession() { return singleton || (singleton = createPhotoSession()) }
module.exports = { createPhotoSession, getPhotoSession, BACKGROUND_TTL }
