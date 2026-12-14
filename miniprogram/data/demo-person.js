// AI-generated fictional adult portrait; not a real patient or clinical example.
// Coordinate presets are specific to this decoded, upright, non-mirrored image.
const PORTRAIT = { src: '/assets/demo-person.jpg', width: 1095, height: 1437 }
function demoLayout(style) {
  if (style.demoPlacement) return { ...style.demoPlacement }
  if (style.revision === 'd24a') return { centerX: .5, topY: .035, width: style.id === 'hair-soft-curtain' ? .82 : .86 }
  if (style.id === 'short-crop' && style.revision !== 'd23a') return { centerX: .5, topY: .005, width: .76 }
  const longHair = style.aspect < .8 && style.category === 'hair'
  return { centerX: .5, topY: style.category === 'headwear' ? .015 : .065,
    width: longHair ? 1.05 : style.category === 'headband' ? .74 : .77 }
}
module.exports = { PORTRAIT, demoLayout }
