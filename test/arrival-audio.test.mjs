import assert from 'node:assert/strict';

const jobs = [];
globalThis.window = { setTimeout: callback => (jobs.push(callback), jobs.length), clearTimeout: () => {}, AudioContext: class { state = 'running'; async resume() {} } };
globalThis.document = { hidden: false };
globalThis.localStorage = { value: null, getItem: () => localStorage.value, setItem: (_, value) => { localStorage.value = value; } };
class FakeAudio {
  volume = 1; currentTime = 0; paused = true;
  addEventListener() {}
  async play() { this.paused = false; }
  pause() { this.paused = true; }
}
globalThis.Audio = FakeAudio;
await import(`../docs/arrival-audio.js?test=${Date.now()}`);
const ringEvents = [];
window.mazuArrivalAudio.on(event => { if (event.type === 'ring') ringEvents.push(event.detail.count); });
async function flush() { await Promise.resolve(); await Promise.resolve(); }
async function drain() { while (jobs.length) { jobs.shift()(); await flush(); } }

window.mazuArrivalAudio.update({ enabled: true, repeats: 7, volume: 1 });
await window.mazuArrivalAudio.start('test'); await flush(); await drain();
assert.equal(ringEvents.length, 7, '7-repeat setting must schedule seven 2-second rings');
assert.equal(jobs.length, 0, '7-repeat run must complete without queued rings');

ringEvents.length = 0;
window.mazuArrivalAudio.update({ repeats: 10 });
await window.mazuArrivalAudio.start('test'); await flush(); await drain();
assert.equal(ringEvents.length, 10, '10-repeat setting must schedule ten 2-second rings');

ringEvents.length = 0;
await window.mazuArrivalAudio.start('test'); await flush();
window.mazuArrivalAudio.stop('test stop'); await drain();
assert.equal(ringEvents.length, 1, 'manual stop must prevent all later rings');

window.mazuArrivalAudio.update({ enabled: false });
assert.equal(await window.mazuArrivalAudio.start('test'), false, 'disabled audio must not start');
console.log('arrival-audio scheduler tests passed: 7/10 repeats, stop, disabled state.');
