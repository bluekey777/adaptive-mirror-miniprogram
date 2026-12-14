// Shared, side-effect-free diagnostics helpers.
//
// Only categories, exception *types* and numeric codes are ever produced here. Error
// messages, file paths, image data and face coordinates must never reach a log or the
// screen, so nothing in this module copies them.
//
// Lives in lib/ so it can be required and unit-tested without a WeChat runtime.

/** Numeric WebGL error codes carry no user data; the symbolic name is for readability. */
const GL_ERROR_NAMES = {
  1280: 'INVALID_ENUM',
  1281: 'INVALID_VALUE',
  1282: 'INVALID_OPERATION',
  1285: 'OUT_OF_MEMORY',
  1286: 'INVALID_FRAMEBUFFER_OPERATION',
  37442: 'CONTEXT_LOST_WEBGL'
}

/**
 * The exception *type* only. Messages and stacks may carry paths or pixel data and are
 * deliberately dropped.
 * @returns {string} a bare identifier such as `TypeError`, or `typeof error`
 */
function safeErrorType(error) {
  const name = error && error.name
  if (typeof name === 'string' && /^[A-Za-z]{1,24}$/.test(name)) return name
  return typeof error
}

/**
 * Turns a WeChat API failure into `FALLBACK:code`. The code is length-capped and
 * restricted to identifier-safe characters so a platform message can never be smuggled
 * through it, and no `errMsg` text is ever used.
 */
function safeErrorCode(error, fallback) {
  const candidate = error && (error.errCode !== undefined ? error.errCode : error.code)
  if ((typeof candidate === 'string' || typeof candidate === 'number') && String(candidate).length <= 48) {
    return `${fallback}:${String(candidate).replace(/[^a-zA-Z0-9_.-]/g, '_')}`
  }
  return fallback
}

/** Reads and clears one GL error flag; returns '' when the context is clean. */
function glErrorTag(gl) {
  let code = 0
  try { code = gl.getError() } catch (_err) { return 'GLQUERY_THROW' }
  if (!code) return ''
  return `${GL_ERROR_NAMES[code] || 'GL_UNKNOWN'}${code}`
}

/**
 * GL error flags are sticky. Clear anything pending so each stage reports its own error
 * instead of an error left behind by an earlier stage.
 */
function clearGlErrors(gl) {
  try { for (let i = 0; i < 8; i += 1) { if (gl.getError() === 0) break } } catch (_err) {}
}

/** `STAGE_SUBCODE[_detail]`, e.g. `VK_SPRITE_DRAW_GL_INVALID_OPERATION1282`. */
function stageFailureCode(stage, failure) {
  if (!failure) return `${stage}_UNKNOWN`
  return failure.detail ? `${stage}_${failure.code}_${failure.detail}` : `${stage}_${failure.code}`
}

/**
 * True when a picker/authorization failure is the user cancelling rather than a fault.
 * Reads `errMsg` only to classify it; the text is never stored or displayed.
 */
function isUserCancel(error) {
  const message = error && error.errMsg
  return typeof message === 'string' && /cancel/i.test(message)
}

/**
 * One short identifier describing what went wrong, for a stage-scoped error code.
 *
 * WeChat callbacks are inconsistent about what they hand back: some pass an object with
 * `errCode`, some pass a bare number (VisionKit `start` does exactly this), some throw an
 * Error. All three are handled without ever copying platform prose, a path or a
 * coordinate — only an identifier-shaped token survives.
 */
function errorDetail(error) {
  if (typeof error === 'number' && Number.isFinite(error)) return `code${error}`
  if (typeof error === 'string' && /^[A-Za-z0-9_.-]{1,32}$/.test(error)) return error
  const message = error && typeof error.message === 'string' ? error.message : ''
  if (/^[A-Z][A-Z0-9_]{2,47}$/.test(message)) return message
  if (error && (error.errCode !== undefined || error.code !== undefined)) return safeErrorCode(error, 'ERR')
  return safeErrorType(error)
}

module.exports = {
  GL_ERROR_NAMES,
  safeErrorType,
  safeErrorCode,
  glErrorTag,
  clearGlErrors,
  stageFailureCode,
  isUserCancel,
  errorDetail
}
