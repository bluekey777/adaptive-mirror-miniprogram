// Camera-stage gestures for the try-on shell.
// One finger moves the active item. Parallel two-finger drag rotates it.
// Pinch remains scale-only; the initial dominant motion locks the gesture mode.
const rotation = require('./tryon-rotation');
const ROTATE_PER_PX = 0.35;
const MOTION_THRESHOLD = 6;

const DRAG_PER_PX = 0.0012;
const SCALE_MIN = 0.8;
const SCALE_MAX = 1.2;
const MIN_PINCH = 8;

function clampScale(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  const rounded = Math.round(n * 100) / 100;
  return Math.max(SCALE_MIN, Math.min(SCALE_MAX, rounded));
}

function coord(touch) {
  if (!touch) return null;
  const x = firstFinite(touch.clientX, touch.pageX, touch.x);
  const y = firstFinite(touch.clientY, touch.pageY, touch.y);
  if (x == null || y == null) return null;
  return { x, y, id: touch.identifier == null ? touch.id : touch.identifier };
}

function firstFinite(...values) {
  for (const value of values) {
    if (value == null || value === '') continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function points(touches) {
  if (!touches || !touches.length) return [];
  const out = [];
  for (let i = 0; i < touches.length; i++) {
    const point = coord(touches[i]);
    if (point) out.push(point);
  }
  return out;
}

function center(pts) {
  let x = 0;
  let y = 0;
  for (const point of pts) {
    x += point.x;
    y += point.y;
  }
  return { x: x / pts.length, y: y / pts.length };
}

function span(pts) {
  return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
}

function eventTouches(e) {
  if (!e) return [];
  if (Array.isArray(e)) return e;
  if (e.touches) return e.touches;
  if (e.detail && e.detail.touches) return e.detail.touches;
  if (e.changedTouches && e.changedTouches.length) return e.changedTouches;
  if (e.detail && e.detail.changedTouches && e.detail.changedTouches.length) return e.detail.changedTouches;
  if (e.clientX != null || e.pageX != null || e.x != null) return [e];
  if (e.detail && (e.detail.clientX != null || e.detail.pageX != null || e.detail.x != null)) return [e.detail];
  return [];
}

function begin(touches, fit) {
  const pts = points(touches);
  if ((pts.length !== 1 && pts.length !== 2) || pts.length !== touches.length) return null;
  if (!fit || ![fit.offsetX, fit.offsetY, fit.scale].every(Number.isFinite)) return null;
  const mid = center(pts);
  return {
    count: pts.length,
    identifiers: pts.map(p => p.id),
    mode: null,
    ...rotation.clean(fit),
    x: mid.x,
    y: mid.y,
    distance: pts.length === 2 ? span(pts) : 0,
    offsetX: fit.offsetX,
    offsetY: fit.offsetY,
    scale: fit.scale
  };
}

function step(baseline, touches) {
  if (!baseline) return { action: 'none' };
  const pts = points(touches);
  if ((pts.length !== 1 && pts.length !== 2) || pts.length !== touches.length) return { action: 'rebuild' };
  if (pts.length !== baseline.count) return { action: 'rebuild' };
  if (baseline.identifiers.every(id => id != null) && pts.some(p => !baseline.identifiers.includes(p.id))) return { action: 'rebuild' };
  const mid = center(pts);
  if (pts.length === 1) {
    return {
      action: 'apply',
      fit: {
        offsetX: baseline.offsetX + (mid.x - baseline.x) * DRAG_PER_PX,
        offsetY: baseline.offsetY + (mid.y - baseline.y) * DRAG_PER_PX,
        scale: baseline.scale
      }
    };
  }
  const distance = span(pts);
  if (!(baseline.distance > MIN_PINCH) || !(distance > 0)) return { action: 'none' };
  const dx = mid.x - baseline.x, dy = mid.y - baseline.y;
  const drag = Math.hypot(dx, dy), pinch = Math.abs(distance - baseline.distance);
  if (!baseline.mode) {
    if (drag >= MOTION_THRESHOLD && drag > pinch * 0.75) baseline.mode = 'rotate';
    else if (pinch >= MOTION_THRESHOLD) baseline.mode = 'pinch';
  }
  const rotated = baseline.mode === 'rotate';
  return {
    action: 'apply',
    fit: {
      offsetX: baseline.offsetX,
      offsetY: baseline.offsetY,
      scale: rotated ? baseline.scale : clampScale(baseline.scale * distance / baseline.distance),
      ...(rotated ? rotation.clean({
        pitchOffset: baseline.pitchOffset + dy * ROTATE_PER_PX,
        yawOffset: rotation.wrapYaw(baseline.yawOffset + dx * ROTATE_PER_PX)
      }) : {})
    }
  };
}

module.exports = {
  ROTATE_PER_PX,
  DRAG_PER_PX,
  SCALE_MIN,
  SCALE_MAX,
  MIN_PINCH,
  clampScale,
  eventTouches,
  begin,
  step
};
