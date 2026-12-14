/**
 * Patient entry shared by the main home and the try-on subpackage.
 * Subpackages may require this file. It must not require a subpackage.
 */

const LIVE_AR = '/packageTryon3d/pages/live-ar/live-ar';
const SAVED_LOOKS_KEY = 'appearance_saved_looks_v1';
const NOTICE_ACK_KEY = 'patient_notice_ack_v1';
const TIP_ACK_KEY = 'patient_live_tip_ack_v1';
const INTAKE_KEY = 'patient_intake_v1';
const PLAN_KEY = 'patient_text_plans_v1';

const ALWAYS_LINE = '不评分外貌 · 不以遮瘢为目标 · 保存自愿';

function isDebug(query) {
  return !!(query && String(query.debug) === '1');
}

function liveArUrl(opts) {
  const q = [];
  if (opts && opts.model) q.push('model=' + encodeURIComponent(opts.model));
  if (opts && opts.debug) q.push('debug=1');
  return q.length ? LIVE_AR + '?' + q.join('&') : LIVE_AR;
}

function progressSegs(step) {
  const current = Number(step) || 1;
  const segs = [];
  for (let n = 1; n <= 8; n++) segs.push({ n, fill: n <= current, hot: n < current });
  return segs;
}

module.exports = {
  LIVE_AR,
  SAVED_LOOKS_KEY,
  NOTICE_ACK_KEY,
  TIP_ACK_KEY,
  INTAKE_KEY,
  PLAN_KEY,
  ALWAYS_LINE,
  isDebug,
  liveArUrl,
  progressSegs
};
