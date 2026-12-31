const test = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
require('../homoglyph-detector.js');
const detector = new window.HomoglyphDetector();

test('flags a standalone selector anywhere in VS1–VS256, excluding adjacent code points', () => {
  for (const [first, last] of [[0xFE00, 0xFE0F], [0xE0100, 0xE01EF]]) {
    for (let cp = first; cp <= last; cp++) {
      const char = String.fromCodePoint(cp);
      const findings = detector.detectHomoglyphs(`"${char}"`).filter(r => r.isSuspicious);
      assert.equal(findings.length, 1, `U+${cp.toString(16)}`);
      assert.equal(findings[0].type, 'variation-selector');
      assert.equal(findings[0].codePoint, cp);
      assert.equal(findings[0].position, 1);
    }
    for (const cp of [first - 1, last + 1]) {
      assert.equal(detector.isHomoglyph(String.fromCodePoint(cp)), false);
    }
  }
});

test('a long mixed run is one finding and positions stay in Unicode code points', () => {
  const run = '\uFE0F\u{E0100}\uFE00\u{E01EF}'.repeat(5000);
  const findings = detector.detectHomoglyphs(`😀${run}a\u0455\uFE01`).filter(r => r.isSuspicious);
  assert.equal(findings.length, 3);
  assert.equal(findings[0].char, run);
  assert.equal(findings[0].position, 1);
  assert.equal(findings[0].length, 20000);
  assert.equal(findings[1].char, '\u0455');
  assert.equal(findings[1].position, 20002);
  assert.equal(findings[2].position, 20003);
});

test('common emoji and ideographic variants remain available for inspection without an alert', () => {
  const text = '\u2764\uFE0F \u2600\uFE0E 1\uFE0F\u20E3 \u845B\u{E0100} \u4E3D\uFE00';
  const results = detector.detectHomoglyphs(text);
  assert.equal(results.filter(r => r.isSuspicious).length, 0);
  assert.equal(results.filter(r => r.type === 'variation-selector').length, 5);
});

test('flags a selectors-only string and keeps ordinary whitespace and escapes out of findings', () => {
  const findings = detector.detectHomoglyphs('\uFE00\u{E01EF}');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].length, 2);
  assert.equal(findings[0].isSuspicious, true);
  assert.deepEqual(detector.detectHomoglyphs(' \t\n\\uFE00 \\u{E0100}'), []);
});

test('an emoji or ideograph cannot suppress a second consecutive selector', () => {
  const text = '\u2764\uFE0F\uFE0E \u845B\u{E0100}\u{E0101}';
  const findings = detector.detectHomoglyphs(text).filter(r => r.isSuspicious);
  assert.deepEqual(findings.map(r => [r.position, r.length]), [[1, 2], [5, 2]]);
});

test('a selector does not change the detection of nearby lookalikes', () => {
  const findings = detector.detectHomoglyphs('a\u0430\uFE0F\u03BF\u{1D400}').filter(r => r.isSuspicious);
  assert.deepEqual(findings.map(r => r.codePoint), [0x0430, 0xFE0F, 0x03BF, 0x1D400]);
  assert.deepEqual(findings.map(r => r.position), [1, 2, 3, 4]);
});
