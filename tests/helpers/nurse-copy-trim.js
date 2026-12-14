// Reverse only the nurse-trial copy trim before historical byte checks.
const assert = require('node:assert/strict');
const patches = require('./nurse-copy-trim-patches.json');

function withoutNurseCopyTrim(file, bytes) {
  const edits = patches[file];
  if (!edits) return bytes;
  let text = bytes.toString('utf8');
  for (const { from, to } of edits.slice().reverse()) {
    const count = text.split(to).length - 1;
    assert.equal(count, 1, 'nurse copy trim: ' + file);
    text = text.replace(to, from);
  }
  return Buffer.from(text);
}

module.exports = { withoutNurseCopyTrim };
