const { getPhotoSession } = require('./photo-session')
const { openPage } = require('./navigation')
const { getPhotoStyle } = require('../data/photo-styles')
const { STYLES } = require('../data/styles')
const { cleanFace } = require('./face-location')
const { cleanFit } = require('../data/hair-fit-config')
const { getStore, cleanAdjust } = require('./demo-store')
function previewItems(all, mode = 'live') {
  const store = getStore(), ids = store.recommendations().candidates.map(c => c.id)
  const items = all ? STYLES : ids.map(id => STYLES.find(s => s.id === id)).filter(Boolean)
  return mode === 'photo' ? items.map(s => getPhotoStyle(s.id)) : items
}
function snapshot(page, mode) {
  const store = getStore()
  return { schemaVersion:4,rendererBackend:page.data.rendererBackend||'sprite-2d',rendererStatus:page.data.rendererStatus||'pending',modelCalibration:page.modelCalibration||null, backendAdjustments:mode==='live'?{...(page.backendAdjustments||{}),[page.data.rendererBackend||'sprite-2d']:cleanAdjust(page.data,mode)}:{}, geometryVersion:page.selectedStyle.geometryVersion||null,occlusionVersion:page.lastMesh&&page.lastMesh.occlusionApplied?page.lastMesh.occlusionVersion:null,
    styleIds: [page.selectedStyle.id], adjustments: { [page.selectedStyle.id]: cleanAdjust(page.data, mode) },
    renderVersion: mode === 'photo' ? page.renderVersion : 'flat-1', faceLocation: mode === 'photo' ? cleanFace(page.faceLocation) : null, fitAdjustments: mode === 'photo' ? { [page.selectedStyle.id]: cleanFit(page.fitAdjust,page.selectedStyle) } : {}, demoId: page.demoId || 'tied',
    needs: store.getNeeds(), assetRevision: page.selectedStyle.revision || 'd24a', mode, imageKind: mode === 'live' ? 'user' : page.photoIsDemo ? 'demo' : 'user' }
}
function savePlan(page, mode) {
  const result = getStore().savePlan(snapshot(page, mode))
  if (!result.ok) { wx.showToast({ title: result.message, icon: 'none' }); return false }
  if(mode==='photo')getPhotoSession().bindPlan(result.id)
  wx.showToast({ title: '计划已保存', icon: 'success' })
  openPage('/pages/plans/plans?plan=' + encodeURIComponent(result.id))
  return true
}
module.exports = { previewItems, snapshot, savePlan }
