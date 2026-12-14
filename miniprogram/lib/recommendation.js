const { getPhotoStyle } = require('../data/photo-styles')
const { STYLES } = require('../data/styles')
const { TAGS, RULES, SCENE_BASIS } = require('../data/recommendation-config')
const { REGIONS, SCENES, CHANGES, TYPES, INTENTS, labelFor } = require('../data/needs')
function validSelection(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= RULES.maxLayers && new Set(ids).size === ids.length && ids.every(id => STYLES.some(s => s.id === id))
}
function describeSelection(needs, id) {
  const n = needs || {}, style = STYLES.some(s => s.id === id) ? getPhotoStyle(id) : null, tag = TAGS[id]
  if (!style || !tag) return null
  const allowed = Array.isArray(n.types) ? n.types : TYPES.map(t => t.id)
  const eligible = allowed.includes(style.category) && (!n.change || tag.change <= n.change)
  const concerns = (n.concerns || []).filter(c => REGIONS.some(r => r.id === c.id)).slice().sort((a,b) => b.intensity - a.intensity)
  const matched = concerns.filter(c => tag.regions.includes(c.id))
  const sceneWeight = tag.scenePreferences[n.scene] || 0
  const intentMatch = n.intent && n.intent !== 'unsure' && tag.intents.includes(n.intent)
  const reasons = matched.map(c => `参考了你关注的${labelFor(REGIONS,c.id)}（在意程度 ${c.intensity}/10）`)
  if (sceneWeight) reasons.push(`与你选择的${labelFor(SCENES,n.scene)}搭配方向相符`)
  if (intentMatch) reasons.push(`回应你${labelFor(INTENTS,n.intent)}的意向`)
  if (n.change && tag.change <= n.change) reasons.push(`在你接受的${labelFor(CHANGES,n.change)}范围内`)
  if (allowed.includes(style.category)) reasons.push(`属于你接受的${labelFor(TYPES,style.category)}类型`)
  if (!eligible) reasons.unshift('这是你在自主浏览中的选择，超出当前候选筛选条件')
  const score = matched.reduce((s,c) => s + (Math.max(0,Math.min(10,c.intensity || 0)) + 1)*RULES.weights.region,0) + sceneWeight*RULES.weights.scene + (intentMatch ? RULES.weights.intent : 0) + (n.change === tag.change ? RULES.weights.acceptedChange : 0)
  return { id, name: style.name, styleIds: [id], src: style.src, category: style.category, materials: [style.name],
    effect: tag.effect, effectLabel: tag.effect === 'local-reference' ? '局部视觉参考' : '整体搭配调整',
    matchedRegions: matched.map(c => labelFor(REGIONS,c.id)), reasons, score, eligible,
    evidence: tag.evidence, sceneBasis: sceneWeight ? SCENE_BASIS[n.scene] : '',
    strategy: tag.strategy, confirmations: tag.checks.slice(), configStatus: tag.reviewStatus,
    basisSnapshot: { regions: tag.regions.slice(), effect: tag.effect, change: tag.change, intents: tag.intents.slice(), scenePreferences: { ...tag.scenePreferences }, evidence: tag.evidence },
    hint: RULES.wearingHint, unmatched: concerns.length > 0 && !matched.length, sceneMismatch: Boolean(n.scene && !sceneWeight), ruleVersion: RULES.version }
}
function recommend(needs) {
  const n = needs || {}, ranked = STYLES.map(s => describeSelection(n,s.id)).filter(c => c && c.eligible).sort((a,b) => b.score-a.score || a.id.localeCompare(b.id))
  const notices = []
  for (const concern of (n.concerns || [])) if (!ranked.some(c => TAGS[c.id].regions.includes(concern.id))) notices.push(`${labelFor(REGIONS,concern.id)}暂无符合当前偏好的局部参考素材。可调整偏好或继续自主浏览。`)
  if (!ranked.length) notices.push('当前接受类型与改变幅度下没有候选，可以修改偏好或自主浏览。')
  return { candidates: ranked.slice(0,RULES.maxCandidates), notices, ruleVersion: RULES.version }
}
module.exports = { recommend, describeSelection, validSelection }
