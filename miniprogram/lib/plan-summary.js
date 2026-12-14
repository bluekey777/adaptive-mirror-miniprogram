const { getPhotoStyle: getStyle } = require('../data/photo-styles')
const { describeSelection, recommend } = require('./recommendation')
const text = (v, max = 400) => typeof v === 'string' ? v.slice(0,max) : ''
const list = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0,8).map(x => text(x,240)) : []
function legacySummary(preview, savedAt) {
  const style = getStyle(preview.styleIds[0], preview.assetRevision)
  return { schemaVersion: 1, source: 'legacy', selectedBy: 'patient', selectionSource: 'unknown', ruleVersion: 'unknown', recordedAt: savedAt,
    material: { id: style.id, name: style.name, assetRevision: preview.assetRevision },
    reasons: ['旧记录未保存当时的推荐理由，请重新确认选择依据。'], strategy: '旧记录未记录搭配策略，可由你补充。',
    confirmations: ['重新选图并核对素材位置、视线和真实佩戴方式'], basis: { evidence: '', sceneBasis: '', regions: [], effect: '', change: 0 },
    review: { status: 'pending', reviewerId: null, reviewedAt: null, note: '' },
    userEdits: { strategy: '', confirmations: '', choiceNote: '', editedAt: null } }
}
function buildSummary(preview, now) {
  if (preview.assetRevision === 'd23a') return legacySummary(preview,now)
  const c = describeSelection(preview.needs,preview.styleIds[0]), style = getStyle(preview.styleIds[0],preview.assetRevision)
  const selectionSource = recommend(preview.needs).candidates.some(x => x.id === c.id) ? 'candidate' : 'self-browse'
  if (selectionSource === 'self-browse' && c.eligible) c.reasons.unshift('这款由你在自主浏览中选择，保存时核对了以下需求')
  return { schemaVersion: 1, source: 'rules', selectedBy: 'patient', selectionSource, ruleVersion: c.ruleVersion, recordedAt: now,
    material: { id: style.id, name: style.name, assetRevision: preview.assetRevision },
    reasons: c.reasons.slice(), strategy: c.strategy, confirmations: c.confirmations.slice(),
    basis: { evidence: c.evidence, sceneBasis: c.sceneBasis, regions: c.basisSnapshot.regions.slice(), effect: c.effect, change: c.basisSnapshot.change,
      scenePreferences: { ...c.basisSnapshot.scenePreferences }, intents: c.basisSnapshot.intents.slice() },
    review: { status: 'pending', reviewerId: null, reviewedAt: null, note: '' },
    userEdits: { strategy: '', confirmations: '', choiceNote: '', editedAt: null } }
}
function cleanSummary(value, preview, savedAt) {
  if (!value || value.schemaVersion !== 1) return legacySummary(preview,savedAt)
  const base = legacySummary(preview,savedAt), v = value, b = v.basis || {}, u = v.userEdits || {}
  const prefs = {}; for (const id of ['daily','work','social','formal']) if (Number.isFinite((b.scenePreferences || {})[id])) prefs[id] = b.scenePreferences[id]
  return { ...base, selectionSource: ['candidate','self-browse'].includes(v.selectionSource) ? v.selectionSource : 'unknown', source: v.source === 'rules' ? 'rules' : 'legacy', ruleVersion: text(v.ruleVersion,80) || 'unknown',
    recordedAt: Number.isFinite(v.recordedAt) ? v.recordedAt : savedAt,
    material: { id: preview.styleIds[0], name: text((v.material || {}).name,80) || base.material.name, assetRevision: preview.assetRevision },
    reasons: list(v.reasons), strategy: text(v.strategy), confirmations: list(v.confirmations),
    basis: { evidence: text(b.evidence), sceneBasis: text(b.sceneBasis), regions: list(b.regions), effect: text(b.effect,40), change: [1,2,3].includes(b.change) ? b.change : 0,
      scenePreferences: prefs, intents: list(b.intents) },
    // Placeholder only: this Demo cannot generate an actual clinical review.
    review: { status: 'pending', reviewerId: null, reviewedAt: null, note: '' },
    userEdits: { strategy: text(u.strategy), confirmations: text(u.confirmations,800), choiceNote: text(u.choiceNote), editedAt: Number.isFinite(u.editedAt) ? u.editedAt : null } }
}
module.exports = { buildSummary, cleanSummary, legacySummary, text }
