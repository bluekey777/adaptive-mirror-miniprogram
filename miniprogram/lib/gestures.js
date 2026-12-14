// Pure gesture geometry for the photo overlay.
//
// Everything here is a pure function over plain objects: the page owns the canvas, the
// timers and setData, this module only answers "given this baseline and these touches,
// what transform do we get". Keeping it pure is what makes the pinch/twist maths testable
// without a device — and device behaviour is exactly what is still unverified (the target
// phone scrolls the page on drag and does not answer pinch, d11b).
//
// Coordinate vocabulary: touch points and the display rect are both in CSS pixels, so a
// delta in touches maps to a delta of delta/rect.width in normalised offset units.

const MIN_PINCH_DISTANCE = 8 // below this a two-finger distance is noise, not a scale change

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function isPoint(value) {
  return value && Number.isFinite(value.clientX) && Number.isFinite(value.clientY)
}

/**
 * Reduce a WeChat touch list to the one pair we act on.
 * @returns {{count, x, y, distance, angle}} for exactly 1 or 2 valid touches, else null.
 *   count 1 → x/y is that finger, distance 0, angle 0.
 *   count 2 → x/y is the midpoint, distance and angle are the segment between the fingers.
 */
function touchPair(touches) {
  if (!Array.isArray(touches)) return null
  const count = touches.length
  if (count !== 1 && count !== 2) return null
  const a = touches[0]
  if (!isPoint(a)) return null
  if (count === 1) return { count: 1, x: a.clientX, y: a.clientY, distance: 0, angle: 0 }
  const b = touches[1]
  if (!isPoint(b)) return null
  return {
    count: 2,
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
    angle: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX)
  }
}

/**
 * Signed difference of two angles, wrapped into (-π, π].
 * Without the wrap a twist from 179° to -179° would look like a 358° spin backwards.
 */
function angleDifference(next, previous) {
  if (!Number.isFinite(next) || !Number.isFinite(previous)) return null
  let delta = (next - previous) % (Math.PI * 2)
  if (delta > Math.PI) delta -= Math.PI * 2
  if (delta <= -Math.PI) delta += Math.PI * 2
  return delta
}

/** Snapshot the transform at gesture start; everything later is measured against it. */
function beginGesture(pair, transform) {
  if (!pair || !transform) return null
  if (![transform.offsetX, transform.offsetY, transform.scale, transform.rotation].every(Number.isFinite)) return null
  return {
    count: pair.count,
    x: pair.x, y: pair.y, distance: pair.distance, angle: pair.angle,
    offsetX: transform.offsetX, offsetY: transform.offsetY,
    scale: transform.scale, rotation: transform.rotation
  }
}

/**
 * Apply the current touch pair to a baseline.
 * @returns {{action: 'none'}} when nothing can be decided,
 *           {{action: 'rebuild'}} when the finger count changed (caller re-baselines),
 *           {{action: 'apply', transform}} with a fully clamped transform.
 */
function stepGesture(baseline, pair, viewport, limits) {
  if (!baseline || !pair) return { action: 'none' }
  if (baseline.count !== pair.count) return { action: 'rebuild' }
  if (!viewport || !(viewport.width > 0) || !(viewport.height > 0)) return { action: 'none' }
  if (!limits) return { action: 'none' }
  const next = {
    offsetX: clamp(baseline.offsetX + (pair.x - baseline.x) / viewport.width, -limits.offsetX, limits.offsetX),
    offsetY: clamp(baseline.offsetY + (pair.y - baseline.y) / viewport.height, -limits.offsetY, limits.offsetY),
    scale: baseline.scale,
    rotation: baseline.rotation
  }
  if (pair.count === 2 && baseline.distance > MIN_PINCH_DISTANCE) {
    next.scale = clamp(baseline.scale * pair.distance / baseline.distance, limits.scaleMin, limits.scaleMax)
    next.rotation = clamp(
      baseline.rotation + (angleDifference(pair.angle, baseline.angle) || 0) * 180 / Math.PI,
      -limits.rotation, limits.rotation)
  }
  return { action: 'apply', transform: next }
}

// ---------------------------------------------------------------- event counters
// Counts only: how often each handler fired, how many touches were seen, whether the
// draw path ran. No coordinates, no image path, no face data — this is what the
// development panel is allowed to show.
function createCounters() {
  return { start: 0, move: 0, end: 0, cancel: 0, touches: 0, maxTouches: 0, drew: 0, apply: 0, rebuild: 0 }
}

function recordCounter(counters, kind, touchCount, drew) {
  const next = Object.assign(createCounters(), counters || {})
  if (Object.prototype.hasOwnProperty.call(next, kind)) next[kind] += 1
  const touches = Number.isFinite(touchCount) ? touchCount : 0
  next.touches = touches
  next.maxTouches = Math.max(next.maxTouches, touches)
  if (drew) next.drew += 1
  return next
}

function formatCounters(counters) {
  const c = counters || createCounters()
  return `start ${c.start} · move ${c.move} · end ${c.end} · cancel ${c.cancel} · 触点 ${c.touches}/${c.maxTouches} · 应用 ${c.apply} · 重建基线 ${c.rebuild} · 绘制 ${c.drew}`
}

module.exports = {
  MIN_PINCH_DISTANCE,
  clamp,
  touchPair,
  angleDifference,
  beginGesture,
  stepGesture,
  createCounters,
  recordCounter,
  formatCounters
}
