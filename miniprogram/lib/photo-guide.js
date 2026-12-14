// Display-only guide. Uses the very same pixel positions as existing touch targets.
// Drawing the guide on Canvas avoids native component stacking differences.
function dimensions(style) {
  const result = {}
  for (const key of ['left', 'top', 'width', 'height']) {
    const match = String(style || '').match(new RegExp('(?:^|;)' + key + ':(-?[0-9.]+)px;?'))
    if (match && Number.isFinite(Number(match[1]))) result[key] = Number(match[1])
  }
  return result
}
function drawFaceGuide(ctx, data) {
  if (!ctx || typeof ctx.arc !== 'function' || typeof ctx.strokeRect !== 'function') return false
  const box = dimensions(data.faceFrame), eye = dimensions(data.eyeLine)
  if (!(box.width > 0 && box.height > 0)) return false
  ctx.save()
  try {
    ctx.strokeStyle = '#254762'; ctx.lineWidth = 1.5
    ctx.strokeRect(box.left, box.top, box.width, box.height)
    if (eye.width > 0) {
      if (ctx.setLineDash) ctx.setLineDash([5, 4])
      ctx.beginPath(); ctx.moveTo(eye.left, eye.top); ctx.lineTo(eye.left + eye.width, eye.top); ctx.stroke()
      if (ctx.setLineDash) ctx.setLineDash([])
    }
    for (const point of data.faceOverlay || []) {
      const p = dimensions(point.style)
      if (!Number.isFinite(p.left) || !Number.isFinite(p.top)) continue
      ctx.beginPath(); ctx.arc(p.left, p.top, 18, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#254762'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(point.label, p.left, p.top)
    }
  } finally { ctx.restore() }
  return true
}
module.exports = { drawFaceGuide, dimensions }
