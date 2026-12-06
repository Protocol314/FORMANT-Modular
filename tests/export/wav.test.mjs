import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const script = readFileSync(new URL('../../js/export/wav-encoder.js', import.meta.url), 'utf8');
const uploads = [], workers = [];
class FixtureWorker {
  constructor(url) { this.url = url; this.closed = false; workers.push(this); }
  postMessage(message, transfer) {
    const {samples, format} = structuredClone(message, {transfer});
    uploads.push(samples[0].length);
    setImmediate(() => {
      if (!this.closed) this.onmessage({data:{bytes:wav.encodeChunk(samples, format)}});
    });
  }
  terminate() { this.closed = true; }
}
const scope = vm.createContext({Float32Array, DataView, ArrayBuffer, Uint8Array, URL, Blob, DOMException,
  Worker:FixtureWorker, document:{currentScript:{src:'https://formant.test/js/export/wav-encoder.js'}}});
vm.runInContext(script, scope);
const wav = scope.FormantWav;

function decode(buffer) {
  const bytes = new DataView(buffer);
  const name = (offset, length) => String.fromCharCode(...new Uint8Array(buffer, offset, length));
  assert.equal(name(0, 4), 'RIFF');
  assert.equal(name(8, 4), 'WAVE');
  assert.equal(bytes.getUint32(4, true) + 8, buffer.byteLength);
  let spec, fact, samples;
  let next = 12;
  while (next < buffer.byteLength) {
    const tag = name(next, 4), length = bytes.getUint32(next + 4, true), start = next + 8;
    switch (tag) {
      case 'fmt ':
        spec = {kind:bytes.getUint16(start, true), channels:bytes.getUint16(start + 2, true),
          rate:bytes.getUint32(start + 4, true), bytesPerSecond:bytes.getUint32(start + 8, true),
          stride:bytes.getUint16(start + 12, true), bits:bytes.getUint16(start + 14, true)};
        break;
      case 'fact': fact = bytes.getUint32(start, true); break;
      case 'data': samples = {start, length}; break;
    }
    next = start + length + (length & 1);
  }
  assert.ok(samples && spec, 'fmt and data are required');
  assert.equal(next, buffer.byteLength);
  assert.equal(spec.bytesPerSecond, spec.rate * spec.stride);
  assert.equal(spec.stride, spec.channels * spec.bits / 8);
  assert.equal(samples.length % spec.stride, 0);
  const frames = samples.length / spec.stride;
  if (spec.kind === 3) assert.equal(fact, frames);
  const channels = Array.from({length:spec.channels}, () => []);
  for (let i = 0; i < frames; i++) {
    for (let channel = 0; channel < spec.channels; channel++) {
      const offset = samples.start + i * spec.stride + channel * spec.bits / 8;
      let value;
      if (spec.kind === 3) value = bytes.getFloat32(offset, true);
      else if (spec.bits === 16) value = bytes.getInt16(offset, true) / 32768;
      else {
        const low = bytes.getUint16(offset, true), high = bytes.getInt8(offset + 2);
        value = ((high << 16) + low) / 8388608;
      }
      channels[channel].push(value);
    }
  }
  return {spec, channels, frames, dataBytes:samples.length};
}

test('RIFF PCM16, PCM24 and float32 round-trip independent parser with signed interleaving', async () => {
  const left = Float32Array.of(.5, -.75, 2, NaN, -2);
  const right = Float32Array.of(-.25, .125, -Infinity, .0625, 0);
  for (const [format, depth, tag] of [['pcm16',16,1], ['pcm24',24,1], ['float32',32,3]]) {
    const blob = await wav.encode([left, right], 48000, format);
    const parsed = decode(await blob.arrayBuffer());
    assert.equal(blob.type, 'audio/wav');
    assert.equal(parsed.spec.bits, depth);
    assert.equal(parsed.spec.kind, tag);
    assert.equal(parsed.spec.rate, 48000);
    assert.equal(parsed.frames, left.length);
    assert.deepEqual(parsed.channels[1], [-.25, .125, 0, .0625, 0]);
    assert.deepEqual(parsed.channels[0], tag === 3 ? [.5,-.75,2,0,-2] : [.5,-.75,1 - 2 ** (1 - depth),0,-1]);
  }
});

test('odd-length mono PCM24 adds alignment pad outside the data chunk', async () => {
  const blob = await wav.encode([Float32Array.of(.5)], 44100, 'pcm24');
  assert.equal(blob.size, 48);
  const parsed = decode(await blob.arrayBuffer());
  assert.equal(parsed.dataBytes, 3);
  assert.deepEqual(parsed.channels, [[.5]]);
});

test('pre-encode clipping scan counts both polarities across channels and leaves full-scale and non-finite values alone', async () => {
  const left = Float32Array.of(-1, 1, -1.5, 2, NaN);
  const right = Float32Array.of(.5, -Infinity, -.75, 3, 0);
  const {peak,count} = await wav.scanClipping([left,right]);
  assert.equal(count, 3);
  assert.equal(peak, 3);
  await assert.rejects(wav.scanClipping({length:.5, numberOfChannels:1, copyFromChannel() {}}), {name:'RangeError'});
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(wav.scanClipping([left], {signal:controller.signal}), {name:'AbortError'});
});

test('encoder sends bounded slices without detaching source and reports cancellation', async () => {
  const length = 100000, source = new Float32Array(length).fill(.125);
  const controller = new AbortController(), progress = [];
  await assert.rejects(wav.encode([source], 48000, 'float32', {signal:controller.signal, onProgress(value) {
    progress.push(value);
    if (value > 0) controller.abort();
  }}), {name:'AbortError'});
  assert.deepEqual(progress, [0, wav.blockFrames / length]);
  assert.equal(uploads.at(-1), wav.blockFrames);
  assert.equal(source.byteLength, 4 * length);
  assert.equal(source.at(-1), .125);
  assert.ok(workers.at(-1).closed);
});

test('ten-minute 48k stereo fits explicit estimated quota; unsupported memory and RIFF requests fail', () => {
  const fit = wav.estimate(600 * 48000, 48000, 'float32');
  assert.equal(fit.inputBytes, 230400000);
  assert.ok(fit.workingBytes < wav.maxWorkingBytes);
  assert.throws(() => wav.estimate(600 * 96000, 96000, 'float32'), /메모리/);
  assert.throws(() => wav.estimate(601 * 48000, 48000, 'pcm16'), /600초/);
  assert.throws(() => wav.estimate(0x40000000, 48000, 'float32'), /RIFF/);
  assert.throws(() => wav.estimate(50, 48000, 'unknown'), /WAV/);
});
