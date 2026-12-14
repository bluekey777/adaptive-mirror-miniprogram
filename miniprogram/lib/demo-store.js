const {cleanCalibration} = require('./hat-calibration')
const {isHatModel,getHatModel}=require('../data/hat-models')
const { DEMO_CASES } = require('../data/demo-cases')
const { STYLES } = require('../data/styles')
const { REGIONS, SCENES, CHANGES, TYPES, INTENTS } = require('../data/needs')
const { buildSummary, cleanSummary, text } = require('./plan-summary')
const { recommend, validSelection } = require('./recommendation')
const { cleanFace } = require('./face-location')
const { cleanFit } = require('../data/hair-fit-config')
const { getPhotoStyle } = require('../data/photo-styles')
const KEY = 'scar-mirror-demo-v1'
const clone = value => JSON.parse(JSON.stringify(value))
const contains = (items, id) => items.some(item => item.id === id)
function blankNeeds() { return { origin: 'user', concerns: [], scene: '', change: 0, types: TYPES.map(t => t.id), intent: 'unsure', imageKind: 'demo', imageRotation: 0, mirrored: false } }
function cleanNeeds(value) {
  const n = value || {}, out = blankNeeds()
  out.origin = n.origin === 'demo' ? 'demo' : 'user'
  out.scene = contains(SCENES, n.scene) ? n.scene : ''
  out.change = contains(CHANGES, n.change) ? n.change : 0
  out.types = Array.isArray(n.types) ? TYPES.filter(t => n.types.indexOf(t.id) >= 0).map(t => t.id) : out.types
  out.intent = contains(INTENTS, n.intent) ? n.intent : 'unsure'
  out.imageKind = n.imageKind === 'user' ? 'user' : 'demo'
  out.imageRotation = [0, 90, 180, 270].indexOf(n.imageRotation) >= 0 ? n.imageRotation : 0
  out.mirrored = Boolean(n.mirrored)
  out.concerns = REGIONS.map(r => (Array.isArray(n.concerns) ? n.concerns : []).find(c => c && c.id === r.id)).filter(Boolean).map(c => ({
    id: c.id, intensity: Number.isFinite(c.intensity) ? Math.max(0, Math.min(10, Math.round(c.intensity))) : 5,
    point: c.point && [c.point.x, c.point.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) ? { x: c.point.x, y: c.point.y } : null
  }))
  return out
}
function cleanAdjust(a, mode = 'photo') {
  const src = a || {}, out = {}
  const limits = mode === 'live' ? [['offsetX', -.8, .8, 0], ['offsetY', -1.5, 1.5, 0], ['scale', .4, 2, 1], ['rotation', -35, 35, 0]] : [['offsetX', -1, 1, 0], ['offsetY', -1, 1, 0], ['scale', .35, 2.4, 1], ['rotation', -35, 35, 0]]
  for (const [key, min, max, fallback] of limits) {
    out[key] = Number.isFinite(src[key]) ? Math.max(min, Math.min(max, src[key])) : fallback
  }
  out.spriteFlip = Boolean(src.spriteFlip)
  return out
}
function cleanPreview(p) {
  if (!p || !validSelection(p.styleIds)) return null
  const adjustments = {}, fitAdjustments = {}
  p.styleIds.forEach(id => { fitAdjustments[id] = cleanFit((p.fitAdjustments || {})[id],getPhotoStyle(id,p.assetRevision||'d23a')) })
  const renderVersion = p.mode !== 'live' && ['d24a','d26a','d27a','d29a','hat-frontal-1'].includes(p.assetRevision) && p.renderVersion === 'face-fit-1' ? 'face-fit-1' : 'flat-1'
  p.styleIds.forEach(id => { adjustments[id] = cleanAdjust((p.adjustments || {})[id], p.mode) })
  const material=getPhotoStyle(p.styleIds[0],p.assetRevision),layered=material.renderKind==='layered-hair'&&renderVersion==='face-fit-1'
  const isHat = p.assetRevision==='hat-frontal-1' && ['hat-curved-cap','hat-light-bucket'].includes(p.styleIds[0])
  const model=isHat&&isHatModel(p.styleIds[0])?getHatModel(p.styleIds[0]):null
  const backend = model && p.mode==='live' && p.rendererBackend==='xr-hat-3d' ? 'xr-hat-3d' : 'sprite-2d'
  const backendAdjustments={}
  if(model&&p.mode==='live'){for(const key of ['sprite-2d','xr-hat-3d'])if(p.backendAdjustments&&p.backendAdjustments[key])backendAdjustments[key]=cleanAdjust(p.backendAdjustments[key],'live');backendAdjustments[backend]=cleanAdjust(adjustments[p.styleIds[0]],'live')}
  return { schemaVersion:4, backendAdjustments, rendererBackend:backend, placementVersion:isHat?'accessory-anchor-1':'legacy-1', filterVersion:p.mode==='live'?'adaptive-pose-1':null, modelRevision:model&&(p.modelCalibration||backend==='xr-hat-3d')?model.modelRevision:null, modelCalibration:model&&(p.modelCalibration||backend==='xr-hat-3d')?cleanCalibration(p.modelCalibration,p.styleIds[0]):null, rendererStatus:['ready','fallback','pending'].includes(p.rendererStatus)?p.rendererStatus:'pending', renderKind:layered?'layered-hair':'legacy-overlay',geometryVersion:layered?material.geometryVersion:(fitAdjustments[p.styleIds[0]].version),
    occlusionVersion:layered&&p.imageKind==='demo'&&p.demoId==='tied'&&p.occlusionVersion===material.occlusionVersion?material.occlusionVersion:null,
    styleIds: p.styleIds.slice(), adjustments, renderVersion, fitAdjustments, faceLocation: renderVersion === 'face-fit-1' ? cleanFace(p.faceLocation) : null, demoId: p.imageKind === 'demo' && ['tied','square','round'].includes(p.demoId) ? p.demoId : 'tied', mode: p.mode === 'live' ? 'live' : 'photo',
    imageKind: p.imageKind === 'demo' ? 'demo' : 'user', assetRevision: ['d24a','d26a','d27a','d29a','hat-frontal-1'].includes(p.assetRevision) ? p.assetRevision : 'd23a', needs: cleanNeeds(p.needs) }
}
function cleanComparison(value){
 if(!value)return null
 const primary=cleanPreview(value.primary),backup=value.backup?cleanPreview(value.backup):null
 if(!primary||primary.rendererBackend!=='xr-hat-3d'||value.backup&&(!backup||backup.rendererBackend!=='xr-hat-3d'||backup.styleIds[0]===primary.styleIds[0]))return null
 return {version:1,primary,backup,choiceNote:text(value.choiceNote)}
}
function createStore(api) {
  let stored = {}
  try { stored = api && api.getStorageSync(KEY) || {} } catch (_) {}
  let needs = cleanNeeds(stored.needs), preview = cleanPreview(stored.preview)
  let plans = (Array.isArray(stored.plans) ? stored.plans : []).filter(p => p && typeof p.id === 'string' && Number.isFinite(p.savedAt) && cleanPreview(p.preview)).map(p => { const preview = cleanPreview(p.preview),comparison=cleanComparison(p.comparison); return { id: p.id, savedAt: p.savedAt, createdAt: Number.isFinite(p.createdAt) ? p.createdAt : p.savedAt, preview, summary: cleanSummary(p.summary,preview,p.savedAt),...(comparison?{comparison}:{}) } })
  let editingId = null
  function persist(nextNeeds, nextPlans, nextPreview) {
    try {
      if (!api || typeof api.setStorageSync !== 'function') return false
      // Only whitelisted config fields cross this boundary. No source path, bitmap or image bytes.
      api.setStorageSync(KEY, { version: 4, needs: cleanNeeds(nextNeeds), plans: nextPlans, preview: cleanPreview(nextPreview) })
      return true
    } catch (_) { return false }
  }
  return {
    getNeeds: () => clone(needs), getPreview: () => clone(preview), getPlans: () => clone(plans), getEditingId: () => editingId, endEditing() { editingId = null },
    recommendations: () => recommend(needs),
    updateNeeds(value) { needs = cleanNeeds(value); preview = null; return persist(needs, plans, preview) },
    startDemo(caseId) { editingId = null; const example = DEMO_CASES.find(c => c.id === caseId) || DEMO_CASES[0]; needs = cleanNeeds({ ...blankNeeds(), ...clone(example.needs) }); preview = null; return persist(needs,plans,preview) },
    startNew() { editingId = null; preview = null; needs = blankNeeds(); return persist(needs, plans, preview) },
    selectStyle(id, mode = 'photo') { if (!STYLES.some(s => s.id === id)) return false; preview = cleanPreview({ styleIds: [id], assetRevision: mode === 'photo' ? (getPhotoStyle(id).revision||'d24a') : (STYLES.find(s=>s.id===id).revision||'d24a'), renderVersion: mode === 'photo' ? 'face-fit-1' : 'flat-1', mode, imageKind: needs.imageKind, needs }); return persist(needs, plans, preview) },
    setPreview(p) { const next = cleanPreview(p); if (!next) return false; preview = next; return persist(needs, plans, preview) },
    savePlan(p, now = Date.now()) {
      const config = cleanPreview(p)
      if (!config) return { ok: false, message: '当前素材选择无效，请重新预览。' }
      const id = editingId || `plan-${now}-${Math.random().toString(36).slice(2, 8)}`
      const previous = plans.find(item => item.id === id)
      const sameChoice = previous && JSON.stringify(previous.preview.needs) === JSON.stringify(config.needs) && previous.preview.styleIds[0] === config.styleIds[0] && previous.preview.assetRevision === config.assetRevision
      const summary = sameChoice ? clone(previous.summary) : buildSummary(config,now)
      const plan = { id, savedAt: now, createdAt: previous ? previous.createdAt : now, preview: config, summary }
      const next = [plan, ...plans.filter(item => item.id !== id)].slice(0, 50)
      if (!persist(needs, next, config)) return { ok: false, message: '本地保存失败，请检查可用空间后重试。' }
      plans = next; preview = config
      return { ok: true, id }
    },
    saveComparison(primary,backup,choiceNote='',now=Date.now()){
      const comparison=cleanComparison({primary,backup,choiceNote})
      if(!comparison)return {ok:false,message:'请选定首选；备用应是另一款帽子。'}
      const previous=plans.find(p=>p.id===editingId),id=editingId||`plan-${now}-${Math.random().toString(36).slice(2,8)}`
      const config=comparison.primary,summary=buildSummary(config,now)
      summary.userEdits={...summary.userEdits,choiceNote:comparison.choiceNote,editedAt:now}
      const plan={id,savedAt:now,createdAt:previous?previous.createdAt:now,preview:config,summary,comparison}
      const next=[plan,...plans.filter(p=>p.id!==id)].slice(0,50)
      if(!persist(needs,next,config))return {ok:false,message:'本地保存失败，请重试。'}
      plans=next;preview=config;return {ok:true,id}
    },
    updatePlanDetails(id, value, now = Date.now()) {
      const old = plans.find(p => p.id === id); if (!old) return { ok: false, message: '计划不存在，请刷新后重试。' }
      const userEdits = { strategy: text(value.strategy), confirmations: text(value.confirmations,800), choiceNote: text(value.choiceNote), editedAt: now }
      const updated = { ...old, savedAt: now, summary: { ...old.summary, userEdits },...(old.comparison?{comparison:{...old.comparison,choiceNote:userEdits.choiceNote}}:{}) }
      const next = plans.map(p => p.id === id ? updated : p)
      if (!persist(needs,next,preview)) return { ok: false, message: '本地保存失败，原计划仍保留。' }
      plans = next; return { ok: true }
    },
    restore(id,role='primary') { const plan = plans.find(p => p.id === id); if (!plan) return null; const selected=role==='backup'&&plan.comparison&&plan.comparison.backup?plan.comparison.backup:plan.preview; needs = clone(selected.needs); preview = clone(selected); editingId = id; persist(needs, plans, preview); return {...clone(plan),preview:clone(selected)} },
    deletePlan(id) { const next = plans.filter(p => p.id !== id); if (!persist(needs, next, preview)) return false; plans = next; if (editingId === id) editingId = null; return true },
    clear() { try { if (!api || !api.removeStorageSync) return false; api.removeStorageSync(KEY) } catch (_) { return false }; needs = blankNeeds(); preview = null; plans = []; editingId = null; return true }
  }
}
let singleton
function getStore() { if (!singleton) singleton = createStore(typeof wx === 'undefined' ? null : wx); return singleton }
module.exports = { createStore, getStore, cleanNeeds, cleanAdjust, cleanPreview, blankNeeds, KEY }
