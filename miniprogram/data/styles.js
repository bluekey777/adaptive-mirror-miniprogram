const {currentStyle, ASSET_REVISION} = require('./accessory-fit-config')
// One frontal transparent overlay per style. Values are starting positions only;
// they must be checked on the target phone and can be adjusted by the user.
//
// Only entries in STYLES are reachable: the home page lists them, the category pills are
// derived from them, and getStyle() searches them. Anything in RETIRED_STYLES is kept for
// the historical record but cannot be selected, including through an old ?style= link.
const LEGACY_STYLES = [
  { id: 'side-fringe', name: '自然侧刘海', category: 'hair', categoryLabel: '发型', region: '额头 / 发际线',
    src: '/assets/fringe-cleaned.png', aspect: 560 / 535, widthRatio: 1.10, topFaceWidth: -0.54,
    manualTop: 0.11, manualWidth: 0.68, note: '正面贴图；已在荣耀手机上初步对齐' },
  { id: 'straight-fringe', name: '自然齐刘海', category: 'hair', categoryLabel: '发型', region: '额头 / 发际线',
    src: '/assets/straight-fringe.png', aspect: 560 / 519, widthRatio: 1.10, topFaceWidth: -0.54,
    manualTop: 0.11, manualWidth: 0.68, note: '遮额范围较宽；待真机贴合复核' },
  { id: 'short-crop', name: '短碎刘海', category: 'hair', categoryLabel: '发型', region: '额头 / 发际线',
    src: '/assets/short-crop.png', aspect: 600 / 640, widthRatio: 1.16, topFaceWidth: -0.72,
    manualTop: 0.10, manualWidth: 0.70, note: '短发款；待真机贴合复核' },
  { id: 'short-sidepart', name: '侧分短发', category: 'hair', categoryLabel: '发型', region: '额头 / 发际线',
    src: '/assets/short-sidepart.png', aspect: 585 / 640, widthRatio: 1.18, topFaceWidth: -0.67,
    manualTop: 0.10, manualWidth: 0.72, note: '短发款；待真机贴合复核' },
  { id: 'hair-soft-curtain', name: '层次八字刘海', category: 'hair', categoryLabel: '发型', region: '两侧发际线 / 颞部',
    src: '/assets/hair-soft-curtain.png', aspect: 585 / 640, widthRatio: 1.32, topFaceWidth: -0.49,
    manualTop: 0.045, manualWidth: 0.82, revision: 'd24a', note: '中分发束，露出中央额部；原发型轮廓较宽时需手动核对' },
  { id: 'hair-french-bob', name: '法式碎刘海短发', category: 'hair', categoryLabel: '发型', region: '上额头 / 发际线',
    src: '/assets/hair-french-bob.png', aspect: 584 / 640, widthRatio: 1.35, topFaceWidth: -0.50,
    manualTop: 0.045, manualWidth: 0.86, revision: 'd24a', note: '碎刘海与短发侧轮廓；注意不遮眼，逐款贴合仍需真机复核' },
  { id: 'hair-asymmetric-sweep', name: '不对称长侧刘海', category: 'hair', categoryLabel: '发型', region: '整体侧分轮廓',
    src: '/assets/hair-asymmetric-sweep.png', aspect: 426 / 640, widthRatio: 1.54, topFaceWidth: -0.45,
    manualTop: 0.08, manualWidth: 0.86, note: '整体搭配备选；一侧残留肤色像素，待替换核对' },
  { id: 'hair-textured-forward', name: '蓬松纹理前梳', category: 'hair', categoryLabel: '发型', region: '上额头 / 发际线',
    src: '/assets/hair-textured-forward.png', aspect: 426 / 640, widthRatio: 1.50, topFaceWidth: -0.47,
    manualTop: 0.08, manualWidth: 0.84, note: '短发造型方向；待真机贴合复核' },
  { id: 'hair-soft-wavy-crop', name: '自然微卷中短发', category: 'hair', categoryLabel: '发型', region: '部分额头 / 发际线',
    src: '/assets/hair-soft-wavy-crop.png', aspect: 426 / 640, widthRatio: 1.50, topFaceWidth: -0.45,
    manualTop: 0.08, manualWidth: 0.84, note: '轻微弧度，眼部需保持露出；待真机复核' },
  { id: 'hair-layered-fringe', name: '长碎盖刘海', category: 'hair', categoryLabel: '发型', region: '上额头 / 发际线',
    src: '/assets/hair-layered-fringe.png', aspect: 426 / 640, widthRatio: 1.50, topFaceWidth: -0.50,
    manualTop: 0.07, manualWidth: 0.84, note: '遮额范围较大，注意不遮眼；待真机复核' },
  { id: 'hat-soft-beret', name: '深棕软顶贝雷帽', category: 'headwear', categoryLabel: '帽饰', region: '发际线 / 上额头',
    src: '/assets/hat-soft-beret.png', aspect: 416 / 640, widthRatio: 1.30, topFaceWidth: -0.75,
    manualTop: 0.02, manualWidth: 0.72, note: '偏侧帽型；实际遮挡范围取决于位置' },
  { id: 'hat-curved-cap', name: '深蓝弯檐棒球帽', category: 'headwear', categoryLabel: '帽饰', region: '发际线 / 上额头',
    src: '/assets/hat-curved-cap.png', aspect: 470 / 640, widthRatio: 1.32, topFaceWidth: -0.88,
    manualTop: 0.02, manualWidth: 0.74, note: '帽檐可能遮眼，待真机贴合复核' },
  { id: 'hat-light-bucket', name: '米灰轻质渔夫帽', category: 'headwear', categoryLabel: '帽饰', region: '发际线 / 上额头',
    src: '/assets/hat-light-bucket.png', aspect: 439 / 640, widthRatio: 1.32, topFaceWidth: -0.80,
    manualTop: 0.02, manualWidth: 0.74, note: '帽檐可能遮眼，待真机贴合复核' },
  { id: 'headband-silk-flat-knot', name: '暖米丝质平结发带', category: 'headband', categoryLabel: '发带', region: '发际线 / 整体配色',
    src: '/assets/headband-silk-flat-knot.png', aspect: 596 / 640, widthRatio: 1.05, topFaceWidth: -0.18,
    manualTop: 0.06, manualWidth: 0.62, note: '发带宽度有限；待真机贴合复核' },
  { id: 'headband-crossed-wide', name: '橄榄灰宽幅交叉发带', category: 'headband', categoryLabel: '发带', region: '发际线 / 整体配色',
    src: '/assets/headband-crossed-wide.png', aspect: 551 / 640, widthRatio: 1.05, topFaceWidth: -0.18,
    manualTop: 0.06, manualWidth: 0.62, note: '可覆盖部分上额头；待真机贴合复核' }
]

const STYLES = LEGACY_STYLES.map(currentStyle)

// Retired by product decision on 2026-09-25: eyewear is out of scope for this try-on
// prototype. The five assets stay on disk and the intake/QA records stay in
// docs/assets-manifest.* and docs/assets-qa/, because they are historical evidence — but
// they are not part of the active catalog.
//
// Why the entries are kept here rather than deleted: `tests/catalog-assets.js` and the
// manifest still describe them, and a future round may need to audit why they left. The
// important guarantee is that nothing in this array is reachable from the UI or from a
// page parameter, which `getStyle()` and `isRetiredStyle()` below enforce.
const RETIRED_STYLES = [
  { id: 'square-glasses', name: '茶色方框眼镜', category: 'eyewear', categoryLabel: '眼镜', region: '眉眼周围',
    src: '/assets/square-glasses.png', aspect: 320 / 640, widthRatio: 1.30, topFaceHeight: 0.10,
    manualTop: 0.31, manualWidth: 0.66, note: '装饰与视觉修饰；镜片不遮盖皮肤',
    retiredReason: '眼镜类整体下架（2026-09-25 产品决定）' },
  { id: 'glasses-thin-round', name: '细金属圆框眼镜', category: 'eyewear', categoryLabel: '眼镜', region: '眉眼周围',
    src: '/assets/glasses-thin-round.png', aspect: 426 / 640, widthRatio: 1.10, topFaceHeight: -0.08,
    manualTop: 0.20, manualWidth: 0.60, note: '镜片口透明；仅作外观搭配',
    retiredReason: '眼镜类整体下架（2026-09-25 产品决定）' },
  { id: 'glasses-gray-square', name: '银灰细方框眼镜', category: 'eyewear', categoryLabel: '眼镜', region: '眉眼周围',
    src: '/assets/glasses-gray-square.png', aspect: 260 / 640, widthRatio: 1.42, topFaceHeight: 0.06,
    manualTop: 0.28, manualWidth: 0.72, note: '镜片口透明；仅作外观搭配',
    retiredReason: '眼镜类整体下架（2026-09-25 产品决定）' },
  { id: 'glasses-amber-clear', name: '透明琥珀框眼镜', category: 'eyewear', categoryLabel: '眼镜', region: '眉眼周围',
    src: '/assets/glasses-amber-clear.png', aspect: 266 / 640, widthRatio: 1.42, topFaceHeight: 0.06,
    manualTop: 0.28, manualWidth: 0.72, note: '镜片口透明；仅作外观搭配',
    retiredReason: '眼镜类整体下架（2026-09-25 产品决定）' },
  { id: 'glasses-dark-sunglasses', name: '深灰镜片太阳镜', category: 'eyewear', categoryLabel: '眼镜', region: '眉眼周围',
    src: '/assets/glasses-dark-sunglasses.png', aspect: 302 / 640, widthRatio: 1.42, topFaceHeight: 0.04,
    manualTop: 0.26, manualWidth: 0.72, note: '深色镜片会遮住眼部，仅作外观搭配',
    retiredReason: '眼镜类整体下架（2026-09-25 产品决定）' }
]

// A category appears only after it has an active asset. New accessory categories do not
// need a second, manually maintained list on the home page. Because the eyewear entries
// left STYLES, the 眼镜 pill disappears without any extra bookkeeping here.
const CATEGORIES = [{ id: 'all', label: '全部' }]
for (const style of STYLES) {
  if (!CATEGORIES.some(item => item.id === style.category)) {
    CATEGORIES.push({ id: style.category, label: style.categoryLabel })
  }
}

/**
 * Resolve a style id coming from a page parameter.
 * Only active styles can be resolved: a retired or unknown id falls back to the first
 * active style, so an old link cannot resurrect a retired entry.
 */
function getStyle(id, revision) {
  const style = LEGACY_STYLES.find(style => style.id === id) || LEGACY_STYLES[0]
  if (!revision || revision === ASSET_REVISION) return currentStyle(style)
  if (revision === 'd23a' && style.revision === 'd24a') {
    const curtain = style.id === 'hair-soft-curtain'
    return { ...style, src: '/assets/legacy-' + style.id + '.png', aspect: 426 / 640,
      widthRatio: curtain ? 1.55 : 1.50, topFaceWidth: curtain ? -.45 : -.46,
      manualTop: .08, manualWidth: curtain ? .86 : .84, revision: 'd23a', note: '此计划使用上一版素材与位置预设，请重新核对贴合。' }
  }
  return { ...style, revision: revision || style.revision }
}

/** True when the id belongs to a retired entry, for tests and for clearer diagnostics. */
function isRetiredStyle(id) {
  return RETIRED_STYLES.some(style => style.id === id)
}

module.exports = { STYLES, RETIRED_STYLES, CATEGORIES, getStyle, isRetiredStyle }
