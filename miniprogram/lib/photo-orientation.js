// Whole-photo rotation only; identity, skin and scar geometry are not edited.
function drawPhoto(ctx, photo, rect, rotation = 0) {
  if (!rotation) { ctx.drawImage(photo, rect.x, rect.y, rect.width, rect.height); return }
  ctx.save()
  try {
    ctx.translate(rect.x + rect.width / 2, rect.y + rect.height / 2)
    ctx.rotate(rotation * Math.PI / 180)
    const sideways = rotation === 90 || rotation === 270
    const w = sideways ? rect.height : rect.width, h = sideways ? rect.width : rect.height
    ctx.drawImage(photo, -w/2, -h/2, w, h)
  } finally { ctx.restore() }
}
module.exports = { drawPhoto }
