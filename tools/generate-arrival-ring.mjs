import { mkdirSync, writeFileSync } from 'node:fs';

const sampleRate = 44100;
const seconds = 2;
const samples = sampleRate * seconds;
const data = Buffer.alloc(samples * 2);
for (let index = 0; index < samples; index += 1) {
  const time = index / sampleRate;
  const cycle = time % 0.5;
  const envelope = cycle < 0.035 ? cycle / 0.035 : cycle > 0.43 ? Math.max(0, (0.5 - cycle) / 0.07) : 1;
  const chirp = 0.58 * Math.sin(2 * Math.PI * 880 * time) + 0.32 * Math.sin(2 * Math.PI * 1320 * time) + 0.10 * Math.sin(2 * Math.PI * 1760 * time);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chirp * envelope * 0.72)) * 32767), index * 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28);
header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
mkdirSync(new URL('../docs/audio/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/audio/arrival-ring.wav', import.meta.url), Buffer.concat([header, data]));
