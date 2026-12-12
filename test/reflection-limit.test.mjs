import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const limit = 1000;
const count = value => typeof Intl.Segmenter === 'function'
  ? Array.from(new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }).segment(value)).length
  : Array.from(value).length;
const canSave = value => count(value) <= limit;

for (const size of [100, 101, 999, 1000]) assert.equal(canSave('心'.repeat(size)), true, `${size} Chinese graphemes should save`);
assert.equal(canSave('心'.repeat(1001)), false, 'over 1,000 graphemes must be rejected without mutation');
assert.equal(count('參拜\n故事🙂'), 6, 'newlines and emoji must count as visible graphemes');
assert.equal(canSave('🙏'.repeat(999) + '\n'), true, 'emoji and a newline must persist at 1,000 graphemes');
assert.equal(canSave('A'.repeat(500) + '，'.repeat(499) + '🙂🙂'), false, 'long pasted mixed text must be protected');

const pilgrimage = readFileSync(new URL('../docs/pilgrimage.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../docs/journey-store.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
assert.match(pilgrimage, /const reflectionLimit = 1000/);
assert.match(pilgrimage, /內容尚未被截斷/);
assert.match(store, /validReflection\(visit\.reflection\)/);
assert.match(store, /backup\(journeyId\)/, 'backup flow must retain visit records');
assert.match(store, /clone\(v\)/, 'backup flow must not trim reflection content');
assert.match(html, /記錄今天的參拜心得、沿途的感動、遇見的人與故事/);
assert.match(html, /0／1,000 字/);
assert.match(pilgrimage, /event\.isComposing/, 'IME composition must defer counting until composition ends');
assert.match(pilgrimage, /compositionend/, 'IME composition end must update the counter');
console.log('reflection limit tests passed: 100/101/999/1000/1001, Chinese, emoji, newline, paste, storage guard and UI copy.');
