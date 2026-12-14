// Strip only the exact, authorized read-only diagnostic additions.
const assert = require('node:assert/strict');
const patches = require('./personal-fit-probe-patches.json');
function withoutPersonalFitProbe(file, bytes) {
  if (!patches[file]) return bytes;
  let text = bytes.toString('utf8');
  for (const { from, to } of (patches[file] || []).slice().reverse()) {
    const count = text.split(to).length - 1;
    assert.ok(count <= 1, 'duplicate personal probe patch: ' + file);
    if (count) text = text.replace(to, from);
  }
  return Buffer.from(text);
}
module.exports = { withoutPersonalFitProbe };
