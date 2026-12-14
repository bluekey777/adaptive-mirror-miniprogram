// Shared placement geometry for the single frontal 2D overlay.
//
// Coordinate vocabulary — the previous code mixed these, which is exactly what this
// module exists to keep straight:
//
//   viewport  the drawing surface, in pixels, with an optional origin (x/y).
//             live  = the WebGL canvas (x/y = 0); photo = the aspect-fitted display rect.
//   normalized a fraction *along its own axis*: 0..1 of viewport width, 0..1 of height.
//   pixel      real pixels. Only pixel width/height can be compared with the PNG aspect.
//
// Invariant: the overlay must keep its PNG pixel aspect (style.aspect = PNG height / width)
// however non-square the viewport is, so height is always derived from width *in pixels*.
// Deriving it in normalized units instead stretches the overlay by viewport height/width.

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

// Returns { x, y, width, height } or null. x/y default to 0 (the live canvas).
function readViewport(viewport) {
  if (!viewport) return null
  if (!isFiniteNumber(viewport.width) || !isFiniteNumber(viewport.height)) return null
  if (viewport.width <= 0 || viewport.height <= 0) return null
  const x = viewport.x === undefined ? 0 : viewport.x
  const y = viewport.y === undefined ? 0 : viewport.y
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  return { x, y, width: viewport.width, height: viewport.height }
}

// Missing fields default to the neutral value; a present-but-broken value is an error,
// because silently repairing it would hide a rendering bug behind a plausible picture.
function readAdjustment(adjustment) {
  const value = adjustment || {}
  const offsetX = value.offsetX === undefined ? 0 : value.offsetX
  const offsetY = value.offsetY === undefined ? 0 : value.offsetY
  const scale = value.scale === undefined ? 1 : value.scale
  if (!isFiniteNumber(offsetX) || !isFiniteNumber(offsetY)) return null
  if (!isFiniteNumber(scale) || scale <= 0) return null
  return { offsetX, offsetY, scale, flip: Boolean(value.flip) }
}

// A face box is normalised to the viewport: origin.x/y and size.width/height in 0..1.
function readFaceBox(source) {
  const origin = source.origin
  const size = source.size
  if (!origin || !size) return null
  if (![origin.x, origin.y, size.width, size.height].every(isFiniteNumber)) return null
  if (size.width <= 0 || size.height <= 0) return null
  return { origin, size }
}

// A layout is an already-resolved placement normalised to the viewport (photo page).
function readLayout(source) {
  if (!isFiniteNumber(source.centerX) || !isFiniteNumber(source.topY) || !isFiniteNumber(source.width)) return null
  if (source.width <= 0) return null
  return { centerX: source.centerX, topY: source.topY, width: source.width }
}

// topFaceWidth measures the head space in *face-box width* units (hair styles);
// topFaceHeight measures it in *face-box height* units (eyewear, scarf). Both are
// converted to pixels here so neither can silently pick up the viewport's other axis.
function verticalTopOffset(style, faceWidthPx, faceHeightPx) {
  if (isFiniteNumber(style.topFaceWidth)) return style.topFaceWidth * faceWidthPx
  if (isFiniteNumber(style.topFaceHeight)) return style.topFaceHeight * faceHeightPx
  return 0
}

/**
 * Compute the overlay rectangle in pixels.
 *
 * @param style     catalog entry: needs a positive `aspect` and a positive `widthRatio`
 * @param source    `{ origin, size }` face box (live camera / patient-confirmed photo location), or
 *                  `{ centerX, topY, width }` layout (historical photo whole-image placement)
 * @param viewport  `{ x?, y?, width, height }` drawing surface in pixels
 * @param adjustment `{ offsetX, offsetY, scale, flip }`. Offsets are in face-box units for
 *                  a face-box source and in viewport units for a layout source — the two
 *                  forms keep the button feel each page already had in d13d.
 * @returns         `{ pixel, normalized, source, flip }`, or null when anything is invalid.
 */
function computePlacement(style, source, viewport, adjustment) {
  if (!style || !isFiniteNumber(style.aspect) || style.aspect <= 0) return null
  if (!isFiniteNumber(style.widthRatio) || style.widthRatio <= 0) return null
  const vp = readViewport(viewport)
  if (!vp) return null
  const adj = readAdjustment(adjustment)
  if (!adj || !source) return null

  let sourceName = null
  let centerX = 0
  let top = 0
  let width = 0

  if (source.origin !== undefined || source.size !== undefined) {
    const box = readFaceBox(source)
    if (!box) return null
    const faceWidthPx = box.size.width * vp.width
    const faceHeightPx = box.size.height * vp.height
    centerX = vp.x + (box.origin.x + box.size.width / 2) * vp.width + adj.offsetX * faceWidthPx
    top = vp.y + box.origin.y * vp.height + verticalTopOffset(style, faceWidthPx, faceHeightPx) +
      adj.offsetY * faceHeightPx
    width = faceWidthPx * style.widthRatio * adj.scale
    sourceName = 'face-box'
  } else {
    const layout = readLayout(source)
    if (!layout) return null
    centerX = vp.x + layout.centerX * vp.width + adj.offsetX * vp.width
    top = vp.y + layout.topY * vp.height + adj.offsetY * vp.height
    width = layout.width * vp.width * adj.scale
    sourceName = 'layout'
  }

  if (!(width > 0)) return null
  const height = width * style.aspect
  const x = centerX - width / 2
  const pixel = { x, y: top, width, height, centerX, centerY: top + height / 2 }
  return {
    pixel,
    normalized: {
      left: (x - vp.x) / vp.width,
      top: (top - vp.y) / vp.height,
      width: width / vp.width,
      height: height / vp.height
    },
    source: sourceName,
    flip: adj.flip
  }
}

// Pixel rectangle -> WebGL NDC. The live canvas has no origin offset, so this is only
// ever called with a viewport that starts at 0,0.
function toNdc(rect, canvas) {
  if (!rect) return null
  const vp = readViewport(canvas)
  if (!vp || vp.x !== 0 || vp.y !== 0) return null
  return {
    left: (rect.x / vp.width) * 2 - 1,
    right: ((rect.x + rect.width) / vp.width) * 2 - 1,
    top: 1 - (rect.y / vp.height) * 2,
    bottom: 1 - ((rect.y + rect.height) / vp.height) * 2
  }
}

// Button-driven adjustment guard: an unknown axis used to fall through to `scale`, and a
// non-numeric step used to propagate NaN into the labels and the renderer.
const ADJUST_AXES = ['x', 'y', 'scale', 'rotation']

function readAdjustStep(axis, step) {
  if (ADJUST_AXES.indexOf(axis) === -1) return null
  const value = Number(step)
  if (!Number.isFinite(value)) return null
  return { axis, step: value }
}

module.exports = { computePlacement, toNdc, readAdjustStep, readViewport, ADJUST_AXES }
