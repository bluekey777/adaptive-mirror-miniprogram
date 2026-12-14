// Visual DEMO configuration, individually inspected 2026-10-03; professional review pending.
// regions means partial visual reference in a manually fitted frontal overlay, never measured coverage.
const CHECKS = {
  hair: ['确认是真实发型调整还是假发／发片，核对实施方式', '核对眼部视线、尺寸、舒适度及是否接触康复皮肤'],
  headwear: ['核对帽檐视线、尺寸、压力和皮肤接触情况', '核对使用场合的着装要求'],
  headband: ['核对发带材质、松紧、固定方式与皮肤接触情况', '如接触康复部位，佩戴前请与护理人员确认']
}
const make = (regions, change, effect, intents, scenes, evidence, strategy, checks) => ({
  regions, change, effect, intents, scenes: Object.keys(scenes), scenePreferences: scenes,
  evidence, strategy, checks, reviewStatus: 'demo-unreviewed', regionMeaning: 'partial-visual-reference'
})
const TAGS = {
  'side-fringe': make(['forehead'], 1, 'local-reference', ['cover','coordinate'],
    { daily: 3, work: 4, social: 2, formal: 2 }, '侧分发束跨过部分额部，头顶轮廓完整。颞部视觉效果需按照片核对。', '以自然侧分发束比较额部与整体头顶线条，保留本人面部；真实发型或发片实施方式待确认。', CHECKS.hair),
  'straight-fringe': make(['forehead'], 2, 'local-reference', ['cover','explore'],
    { daily: 3, work: 3, social: 4, formal: 2 }, '横向齐刘海在额部形成连续发束，改变原发际线轮廓较明显。', '比较齐刘海与原发型的差异，实际位置以不妨碍视线为前提。', CHECKS.hair),
  'short-crop': make(['forehead'], 1, 'local-reference', ['coordinate','cover'],
    { daily: 4, work: 5, social: 2, formal: 2 }, '柔和侧分局部刘海跨过部分额部，保留原头顶与原发型。颞部效果尚不明确。', '以侧分局部刘海调整额部线条，保留原发型；先确认发片或发型调整的实施方式。', CHECKS.hair),
  'short-sidepart': make(['forehead'], 1, 'local-reference', ['coordinate'],
    { daily: 3, work: 5, social: 3, formal: 4 }, '侧分短发改变顶部线条，少量发束跨过上额部；颞部效果不确定。', '以侧分线条整理整体搭配，局部视觉效果需预览核对。', CHECKS.hair),
  'hair-soft-curtain': make(['forehead','right-temple','left-temple'], 2, 'local-reference', ['cover','coordinate'],
    { daily: 4, work: 5, social: 3, formal: 3 }, '新版中分发束沿两侧颞部框住脸部，中央额部开放，仅部分上额部有发束。', '用两侧中分发束提供颞部及部分额部的视觉参考，比较与原发型的协调程度。', CHECKS.hair),
  'hair-french-bob': make(['forehead','right-temple','left-temple'], 3, 'local-reference', ['cover','explore'],
    { daily: 3, work: 2, social: 5, formal: 4 }, '新版碎刘海与短发侧轮廓跨过额部及两侧颞部；对原发长较短者改变幅度也未作个体判断。', '比较短发与碎刘海形成的整体变化，核对两侧发束与脸型的关系。', CHECKS.hair),
  'hair-asymmetric-sweep': make([], 2, 'overall', ['explore','coordinate'],
    { daily: 3, social: 4, formal: 3 }, '斜向长侧发束可调整轮廓，但一侧残留肤色像素；暂不作为局部遮挡依据，待替换。', '探索不对称轮廓，仅作整体搭配备选；素材残留需复核。', CHECKS.hair),
  'hair-textured-forward': make(['forehead'], 2, 'local-reference', ['coordinate','explore'],
    { daily: 4, work: 3, social: 4 }, '纹理前梳有零散额部发束，不能据此推定完整额部遮挡。', '以顶部纹理调整整体形象，额部仅作部分发束参考。', CHECKS.hair),
  'hair-soft-wavy-crop': make(['forehead','right-temple','left-temple'], 2, 'local-reference', ['coordinate','explore'],
    { daily: 4, social: 5, formal: 3 }, '微卷侧发延伸至两侧颞部，中央薄发束跨过部分额部；面颊内侧开放。', '尝试微卷侧轮廓，核对发束位置、颜色与原发型的关系。', CHECKS.hair),
  'hair-layered-fringe': make(['forehead'], 3, 'local-reference', ['cover','explore'],
    { daily: 3, social: 4 }, '较厚长碎刘海跨过上额部，可能接近眼部；没有稳定面颊视觉依据。', '比较较明显的刘海变化，优先核对眼部视线。', CHECKS.hair),
  'hat-soft-beret': make(['forehead'], 2, 'local-reference', ['coordinate','explore'],
    { daily: 3, social: 5, formal: 5 }, '软帽口可能跨过部分上额部；偏侧帽型与深棕色用于较有造型感的搭配判断。', '以偏侧帽型调整整体搭配，局部效果取决于帽口位置。', CHECKS.headwear),
  'hat-curved-cap': make(['forehead'], 2, 'local-reference', ['cover','coordinate'],
    { daily: 5, social: 2 }, '弯帽檐与帽口位于发际线及上额部，运动轮廓作为休闲偏好，不能推定适合所有工作场合。', '以休闲帽型调整搭配，核对帽檐位置与视线。', CHECKS.headwear),
  'hat-light-bucket': make(['forehead'], 2, 'local-reference', ['coordinate','explore'],
    { daily: 4, social: 3 }, '水平宽帽檐与浅灰色形成休闲轮廓，帽口只参考上额部。', '比较宽帽檐的整体轮廓及浅色搭配，实际局部效果需核对。', CHECKS.headwear),
  'headband-silk-flat-knot': make([], 1, 'overall', ['coordinate'],
    { daily: 4, work: 2, social: 4, formal: 3 }, '平结带主要沿发际线环绕，中央额部开放；不能当作额部遮挡素材。', '以浅色平结发带调整整体配色，保留较小搭配改变。', CHECKS.headband),
  'headband-crossed-wide': make([], 2, 'overall', ['coordinate','explore'],
    { daily: 5, social: 4 }, '宽交叉带围绕发际线但中央额部开放，实际皮肤接触范围不能由贴图决定。', '以宽幅交叉发带尝试新的整体轮廓，不作为局部遮挡保证。', CHECKS.headband)
}
const SCENE_BASIS = {
  daily: '休闲轮廓与便于日常搭配的配色', work: '较克制的线条与自然配色，仍需核对单位着装',
  social: '造型变化与搭配表达', formal: '较整齐的轮廓与配色，仍需核对活动要求'
}
const RULES = { version: 'demo-rules-2.4', reviewedAt: '2026-10-04', reviewStatus: 'demo-unreviewed',
  maxLayers: 1, maxCandidates: 3, compatiblePairs: [], conflicts: [['hair','hair'],['headwear','headband']],
  weights: { region: 10, scene: 5, intent: 12, acceptedChange: 2 },
  wearingHint: '实际佩戴前请核对视线、舒适度、尺寸和皮肤接触；临床适用性待专业确认。' }
module.exports = { TAGS, RULES, SCENE_BASIS }
