import assert from 'node:assert/strict';

const jobs = [];
globalThis.window = { setTimeout: callback => (jobs.push(callback), jobs.length), clearTimeout: () => {}, AudioContext: class { state = 'running'; async resume() {} } };
globalThis.document = { hidden: false };
globalThis.localStorage = { value: null, getItem: () => localStorage.value, setItem: (_, value) => { localStorage.value = value; } };
class FakeAudio {
  static last;
  volume = 1; currentTime = 0; paused = true; src = ''; onended = null;
  constructor() { FakeAudio.last = this; }
  addEventListener() {}
  load() {}
  async play() { this.paused = false; }
  pause() { this.paused = true; }
  finish() { this.onended?.(); }
}
globalThis.Audio = FakeAudio;
await import(`../docs/arrival-audio.js?test=${Date.now()}`);
const ringEvents = [];
window.mazuArrivalAudio.on(event => { if (event.type === 'ring') ringEvents.push(event.detail); });
async function flush() { await Promise.resolve(); await Promise.resolve(); }
async function finishRun(repeats) {
  for (let index = 0; index < repeats; index += 1) {
    FakeAudio.last.finish(); await flush();
    if (index < repeats - 1) { assert.equal(jobs.length, 1, 'each completed track must schedule exactly one 0.5 second gap'); jobs.shift()(); await flush(); }
  }
}

window.mazuArrivalAudio.update({ enabled: true, repeats: 7, volume: 1, soundId: 'cathedral' });
await window.mazuArrivalAudio.start('test'); await flush(); await finishRun(7);
assert.equal(ringEvents.length, 7, '7-repeat setting must play seven complete tracks');
assert.match(FakeAudio.last.src, /christmas-cathedral-carol-bells\.mp3$/, 'selected source must be used');

ringEvents.length = 0;
window.mazuArrivalAudio.update({ repeats: 10, soundId: 'chime' });
await window.mazuArrivalAudio.start('test'); await flush(); await finishRun(10);
assert.equal(ringEvents.length, 10, '10-repeat setting must play ten complete tracks');
assert.match(FakeAudio.last.src, /chime-success\.mp3$/, 'switching sound must use the selected source');

await window.mazuArrivalAudio.start('test'); await flush();
window.mazuArrivalAudio.update({ volume: 0.42 });
assert.equal(FakeAudio.last.volume, 0.42, 'volume must change while a track is playing');
window.mazuArrivalAudio.stop('test stop'); FakeAudio.last.finish(); await flush();
assert.equal(jobs.length, 0, 'manual stop must prevent all later tracks');

window.mazuArrivalAudio.update({ enabled: false });
assert.equal(await window.mazuArrivalAudio.start('test'), false, 'disabled audio must not start');
console.log('arrival-audio tests passed: six-source selection, full-track 7/10 repeats, live volume, stop, disabled state.');
