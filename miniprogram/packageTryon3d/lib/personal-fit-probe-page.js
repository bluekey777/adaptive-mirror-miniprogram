const probe = require('./personal-fit-probe');
const SLOTS = [
  { key: 'A1', label: 'A · 较近', tip: '第一位体验者：正面、较近距离，表情放松。' },
  { key: 'A2', label: 'A · 较远', tip: '同一人稍微离远一些，保持正面，脸完整留在画面中。' },
  { key: 'A3', label: 'A · 重复近', tip: '同一人回到刚才较近的位置，重复记录。' },
  { key: 'B1', label: 'B · 较近', tip: '换第二位体验者：使用同一手机、光线和较近距离。' },
  { key: 'B2', label: 'B · 较远', tip: '第二位体验者稍微离远一些，保持正面。' },
  { key: 'B3', label: 'B · 重复近', tip: '第二位体验者回到较近位置，重复记录。' }
];
const probeData = {
  fitProbeOpen: false, fitProbeBusy: false, fitProbeIndex: 0,
  fitProbeLabels: SLOTS.map(s => s.label), fitProbeLabel: SLOTS[0].label,
  fitProbeTip: SLOTS[0].tip, fitProbeCount: 0, fitProbeAttemptCount: 0,
  fitProbeRows: SLOTS.map(s => ({ label: s.label, done: false })),
  fitProbeMessage: '点一次记录，保持正面约 2 秒。', fitProbeText: '', fitProbeSummary: []
};
function rememberAttempt(page, run, ok, reason) {
  const attempts = page._fitProbeAttempts || [];
  attempts.push({ group: run.key, ok, reason: reason || null, acceptedFrames: run.frames.length,
    rejectedReads: run.rejected, elapsedMs: Date.now() - run.started });
  page._fitProbeAttempts = attempts.slice(-30);
  page.setData({ fitProbeAttemptCount: page._fitProbeAttempts.length });
}
function summaryLines(report) {
  const number = value => (value * 100).toFixed(3) + '%';
  const c = report.comparisons;
  const lines = ['已记录 ' + report.recordedGroups + '/6 组；采样尝试 ' + report.attempts.length + ' 次。'];
  if (!report.complete) lines.push('待补：' + report.missingGroups.join('、'));
  for (const [key, label] of [
    ['samePersonDistance', 'A 远近差异'], ['samePersonRepeat', 'A 重复差异'],
    ['personBDistance', 'B 远近差异'], ['personBRepeat', 'B 重复差异'],
    ['differentPeople', '两人较近差异'], ['differentPeopleRepeat', '两人重复差异']
  ]) if (c[key]) lines.push(label + '：' + number(c[key].shapeDifference));
  lines.push('数值是归一化点距差异；是否支持个人适配，需要结合重复误差判断。');
  return lines;
}
const probeMethods = {
  cancelFitProbe() {
    const run = this._fitProbeRun;
    if (!run) return;
    this._fitProbeRun = null;
    clearTimeout(run.timer);
    try { run.scene.event.remove('tick', run.tick); } catch (e) {}
    this.setData({ fitProbeBusy: false });
  },
  onFitProbeToggle() {
    if (this.data.autoBusy) this.cancelAutoFit();
    if (this.data.inspect) return;
    if (this.data.fitProbeOpen) this.cancelFitProbe();
    this.setData({ fitProbeOpen: !this.data.fitProbeOpen, personalOpen: false });
  },
  onFitProbeSelect(e) {
    if (this.data.fitProbeBusy) return;
    const index = Number(e.detail.value);
    if (!Number.isInteger(index) || !SLOTS[index]) return;
    this.setData({ fitProbeIndex: index, fitProbeLabel: SLOTS[index].label, fitProbeTip: SLOTS[index].tip });
  },
  onFitProbeRecord(e) {
    if (this.data.fitProbeBusy || !this.data.fitProbeOpen || this.data.inspect || !this.data.mounted || this.visible === false) return;
    const requested = e && e.currentTarget && e.currentTarget.dataset.sample;
    const slot = requested ? SLOTS.find(s => s.key === requested) : SLOTS[this.data.fitProbeIndex];
    if (!slot) return;
    const component = this.component();
    if (!component || !component.scene || !component.scene.event) {
      this.setData({ fitProbeMessage: '场景未就绪，请等相机和追踪恢复。' });
      return;
    }
    const run = { key: slot.key, scene: component.scene, frames: [], last: -Infinity, rejected: 0, started: Date.now() };
    this._fitProbeRun = run;
    this._fitProbeSamples = this._fitProbeSamples || {};
    this.setData({ fitProbeBusy: true, fitProbeText: '', fitProbeSummary: [], fitProbeMessage: slot.label + '：记录中，请保持正面约 2 秒。' });
    run.tick = () => {
      if (this._fitProbeRun !== run) return;
      const now = Date.now();
      if (now - run.last < 100) return;
      run.last = now;
      const frame = probe.readFrame(component);
      if (!frame.ok) {
        run.frames = [];
        run.rejected++;
        run.lastReason = frame.reason;
        return;
      }
      run.frames.push(frame);
      if (run.frames.length < probe.MIN_FRAMES) return;
      const sample = probe.summarize(run.frames);
      sample.rejected = run.rejected;
      this._fitProbeSamples[slot.key] = sample;
      rememberAttempt(this, run, true);
      this.cancelFitProbe();
      const rows = SLOTS.map(s => ({ label: s.label, done: !!this._fitProbeSamples[s.key] }));
      const missing = SLOTS.findIndex(s => !this._fitProbeSamples[s.key]);
      const next = missing < 0 ? this.data.fitProbeIndex : missing;
      const count = rows.filter(s => s.done).length;
      this.setData({ fitProbeRows: rows, fitProbeCount: count, fitProbeIndex: next,
        fitProbeLabel: SLOTS[next].label, fitProbeTip: SLOTS[next].tip,
        fitProbeMessage: count === 6 ? '六组已记录，点击“生成总体结果”。' : slot.label + ' 已记录；下一组：' + SLOTS[next].label });
    };
    run.timer = setTimeout(() => {
      if (this._fitProbeRun !== run) return;
      rememberAttempt(this, run, false, run.lastReason || 'scene-frames-insufficient');
      this.cancelFitProbe();
      this.setData({ fitProbeMessage: '记录未成功：' + (run.lastReason || '场景帧不足') + '。可重试，也可生成结果复制错误统计。' });
    }, 6000);
    try { run.scene.event.add('tick', run.tick); }
    catch (e) {
      rememberAttempt(this, run, false, 'tick-subscription-failed');
      this.cancelFitProbe();
      this.setData({ fitProbeMessage: '场景采样无法启动，可生成结果复制错误统计。' });
    }
  },
  onFitProbeGenerate() {
    if (this.data.fitProbeBusy) return;
    const samples = this._fitProbeSamples || {};
    const report = Object.assign(probe.report(samples), {
      generatedAtMs: Date.now(), recordedGroups: SLOTS.filter(s => samples[s.key]).length,
      complete: SLOTS.every(s => samples[s.key]), missingGroups: SLOTS.filter(s => !samples[s.key]).map(s => s.label),
      attempts: (this._fitProbeAttempts || []).slice()
    });
    this.setData({ fitProbeText: JSON.stringify(report, null, 2), fitProbeSummary: summaryLines(report),
      fitProbeMessage: report.complete ? '总体结果已生成，点“复制总体结果”后发给我。' : '已生成当前结果；缺少的样本已标明，可以继续记录。' });
  },
  onFitProbeClear() {
    this.cancelFitProbe();
    this._fitProbeSamples = {};
    this._fitProbeAttempts = [];
    this.setData(Object.assign({}, probeData, { fitProbeOpen: this.data.fitProbeOpen }));
  },
  onFitProbeCopy() {
    if (this.data.inspect || this.data.fitProbeBusy) return;
    if (!this.data.fitProbeText) this.onFitProbeGenerate();
    wx.setClipboardData({ data: this.data.fitProbeText });
  }
};
module.exports = { probeData, probeMethods };
