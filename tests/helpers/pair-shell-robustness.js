// Reverse only the authorized edits from this line of work before historical byte checks:
// the pair scene no longer needs both accessories to initialise, the 20 s watchdog no
// longer overwrites a specific failure, a healthy tracker clears a stale error, and the
//素材抽屉的操作行吸底，避免 15 件头饰把「组合试戴」挤到看不见的地方。
const assert = require('node:assert/strict'), patches = require('./pair-shell-robustness-patches.json');
function withoutPairShellRobustness(file, bytes) {
  const edits = patches[file];
  if (!edits) return bytes;
  let s = bytes.toString('utf8');
  for (const { from, to } of edits.slice().reverse()) {
    const count = s.split(to).length - 1;
    assert.ok(count <= 1, 'duplicate shell-robustness patch: ' + file);
    if (count) s = s.replace(to, from);
  }
  return Buffer.from(s);
}
module.exports = { withoutPairShellRobustness };
