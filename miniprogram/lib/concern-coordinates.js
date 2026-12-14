// Coordinates are fractions of the decoded, unrotated image, NOT page coordinates.
function quarter(rotation) { return ((Math.round(rotation / 90) % 4) + 4) % 4 }
function rotatePoint(point, rotation) {
  const q = quarter(rotation), x = point.x, y = point.y
  if (q === 1) return { x: 1 - y, y: x }
  if (q === 2) return { x: 1 - x, y: 1 - y }
  if (q === 3) return { x: y, y: 1 - x }
  return { x, y }
}
function fittedRect(image, box, rotation = 0) {
  if (!image || !box || ![image.width, image.height, box.width, box.height].every(v => Number.isFinite(v) && v > 0)) return null
  const odd = quarter(rotation) % 2, w = odd ? image.height : image.width, h = odd ? image.width : image.height
  const s = Math.min(box.width / w, box.height / h)
  return { x: (box.width - w * s) / 2, y: (box.height - h * s) / 2, width: w * s, height: h * s, scale: s }
}
function pointFromDisplay(x, y, rect, rotation = 0) {
  if (!rect || !Number.isFinite(x) || !Number.isFinite(y) || x < rect.x || y < rect.y || x > rect.x + rect.width || y > rect.y + rect.height) return null
  return rotatePoint({ x: (x - rect.x) / rect.width, y: (y - rect.y) / rect.height }, -rotation)
}
function pointToDisplay(point, rect, rotation = 0) {
  if (!rect || !point) return null
  const p = rotatePoint(point, rotation)
  return { x: rect.x + p.x * rect.width, y: rect.y + p.y * rect.height }
}
module.exports = { fittedRect, pointFromDisplay, pointToDisplay, rotatePoint }
