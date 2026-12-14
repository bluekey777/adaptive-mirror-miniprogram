// Read-only feasibility probe. No dimensions are ever applied to the face or accessories.
const POINT_COUNT = 106;
const MIN_FRAMES = 20;
const finite3 = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const rms = values => Math.sqrt(mean(values.map(v => v * v)));
function shapeDifference(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) throw Error('incompatible samples');
  return rms(a.map((v, i) => v - b[i]));
}
function measure(points) {
  if (!Array.isArray(points) || points.length !== POINT_COUNT || !points.every(finite3)) return { ok: false, reason: 'incomplete-landmarks' };
  const spans = [0, 1, 2].map(axis => {
    const values = points.map(p => p[axis]);
    return Math.max(...values) - Math.min(...values);
  });
  const distances = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    distances.push(Math.hypot(...points[i].map((v, axis) => v - points[j][axis])));
  }
  const size = rms(distances);
  if (!Number.isFinite(size) || size <= 1e-9) return { ok: false, reason: 'degenerate-landmarks' };
  return { ok: true, profile: distances.map(v => v / size), spans,
    ratios: spans[0] > 1e-9 ? { heightToWidth: spans[1] / spans[0], depthToWidth: spans[2] / spans[0] } : null };
}
function readFrame(component) {
  try {
    if (!component || component.properties.bench) return { ok: false, reason: 'simulation-disabled' };
    const { scene, sys, head } = component;
    if (!scene || !sys || !head) return { ok: false, reason: 'scene-not-ready' };
    const element = scene.getElementById('tracker');
    const tracker = element && element.getComponent(sys.ARTracker);
    if (!tracker || !tracker.arActive) return { ok: false, reason: 'tracking-lost' };
    // worldMatrix is read-only. Only the copied SDK matrix may be inverted.
    const values = head.transform.worldMatrix.toArray().slice();
    if (values.length !== 16 || !values.every(Number.isFinite)) return { ok: false, reason: 'invalid-matrix' };
    const worldScale = head.transform.worldScale;
    const headScale = worldScale && [worldScale.x, worldScale.y, worldScale.z];
    if (!finite3(headScale) || headScale.some(v => Math.abs(v) <= 1e-9)) return { ok: false, reason: 'invalid-scale' };
    const inverse = sys.Matrix4.createFromArray(values).inverse();
    const raw = [], local = [];
    const output = sys.Vector3.createFromNumber(0, 0, 0);
    for (let i = 0; i < POINT_COUNT; i++) {
      // relativeToTracker=false only has a documented effect in pose3d:false.
      // World-to-head ratios therefore remain a coordinate hypothesis to check on-device.
      const p = tracker.getPosition(i, output, false);
      if (!p) return { ok: false, reason: 'incomplete-landmarks' };
      raw.push([p.x, p.y, p.z]);
      const q = inverse.transformPoint(p);
      local.push([q.x, q.y, q.z]);
    }
    const shape = measure(raw), aligned = measure(local);
    if (!shape.ok) return shape;
    if (!aligned.ok || !aligned.ratios) return { ok: false, reason: 'invalid-head-coordinates' };
    return Object.assign({}, shape, { spans: aligned.spans, ratios: aligned.ratios, headScale });
  } catch (e) { return { ok: false, reason: 'api-read-failed' }; }
}
function summarize(frames) {
  if (!Array.isArray(frames) || frames.length < MIN_FRAMES || frames.some(f => !f.ok || !f.ratios)) throw Error('20 complete frames required');
  const profile = frames[0].profile.map((_, i) => mean(frames.map(f => f.profile[i])));
  const series = key => frames.map(f => f.ratios[key]);
  const ratioSummary = key => {
    const values = series(key), average = mean(values);
    return { mean: average, standardDeviation: rms(values.map(v => v - average)) };
  };
  return { frames: frames.length, profile,
    shapeNoise: rms(frames.map(f => shapeDifference(f.profile, profile))),
    heightToWidth: ratioSummary('heightToWidth'), depthToWidth: ratioSummary('depthToWidth'),
    headScale: frames.every(f => finite3(f.headScale)) ? [0, 1, 2].map(axis => mean(frames.map(f => f.headScale[axis]))) : null };
}
function compare(a, b) {
  return { shapeDifference: shapeDifference(a.profile, b.profile),
    withinWindowNoise: [a.shapeNoise, b.shapeNoise],
    heightToWidthDifference: Math.abs(a.heightToWidth.mean - b.heightToWidth.mean),
    depthToWidthDifference: Math.abs(a.depthToWidth.mean - b.depthToWidth.mean) };
}
function report(samples) {
  const clean = {};
  for (const key of ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']) if (samples[key]) {
    const s = samples[key];
    clean[key] = { frames: s.frames, rejectedReads: s.rejected || 0, shapeNoise: s.shapeNoise, heightToWidth: s.heightToWidth,
      depthToWidth: s.depthToWidth, headScale: s.headScale };
  }
  const comparisons = {};
  const pairs = { samePersonDistance: ['A1', 'A2'], samePersonRepeat: ['A1', 'A3'],
    personBDistance: ['B1', 'B2'], personBRepeat: ['B1', 'B3'], differentPeople: ['A1', 'B1'],
    differentPeopleRepeat: ['A3', 'B3'] };
  for (const key of Object.keys(pairs)) {
    const [a, b] = pairs[key];
    if (samples[a] && samples[b]) comparisons[key] = compare(samples[a], samples[b]);
  }
  return { version: 1, status: 'needs-device-interpretation', coordinateAssumption: 'pose3d getPosition treated as world coordinates for head-relative ratios; unverified',
    shapeMetric: 'RMS difference of 5565 indexed pair distances normalized by their RMS; invariant to translation, rotation and uniform scale',
    limitation: 'Relative facial proportions only; no physical size, skull shape, hair volume or automatic fitting conclusion.',
    samples: clean, comparisons };
}
module.exports = { POINT_COUNT, MIN_FRAMES, measure, readFrame, summarize, compare, report, shapeDifference };
