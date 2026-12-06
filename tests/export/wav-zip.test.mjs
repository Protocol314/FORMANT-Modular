import assert from 'node:assert/strict';
import test from 'node:test';
import '../../js/export/wav-zip.js';

const zip = globalThis.FormantWavZip;
const decoder = new TextDecoder();

async function decode(archive) {
  const buffer = await archive.arrayBuffer();
  const view = new DataView(buffer);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const text = (from, size) => decoder.decode(new Uint8Array(buffer, from, size));
  const end = view.byteLength - 22;
  assert.equal(u32(end), 0x06054b50);
  let cursor = u32(end + 16);
  assert.equal(cursor + u32(end + 12), end);
  const count = u16(end + 8);
  assert.equal(count, u16(end + 10));

  const files = [];
  let next = 0;
  for (let index = 0; index < count; index++) {
    assert.equal(u32(cursor), 0x02014b50);
    assert.equal(u16(cursor + 8), 1 << 11);
    assert.equal(u16(cursor + 10), 0);
    const length = u16(cursor + 28), name = text(cursor + 46, length);
    const crc = u32(cursor + 16), size = u32(cursor + 24), local = u32(cursor + 42);
    assert.equal(u32(cursor + 20), size);
    assert.equal(local, next);
    assert.equal(u32(local), 0x04034b50);
    assert.equal(u16(local + 6), 1 << 11);
    assert.equal(u16(local + 8), 0);
    assert.equal(u32(local + 14), crc);
    assert.equal(u32(local + 18), size);
    assert.equal(u32(local + 22), size);
    assert.equal(u16(local + 26), length);
    assert.equal(text(local + 30, length), name);
    const data = local + 30 + length;
    files.push({name, crc, content:text(data, size)});
    next = data + size;
    cursor += 46 + length;
  }
  assert.equal(cursor, end);
  assert.equal(next, u32(end + 16));
  return files;
}

function wav(name, data) { return {name, blob:new Blob([data], {type:'audio/wav'})}; }

test('ZIP stores ordered WAV bytes and valid CRC with aligned directory offsets', async () => {
  const progress = [];
  const entries = [wav('믹스.wav', '123456789'), wav('스템.wav', '0'), wav('마스터.wav', 'RIFF')];
  const archive = await zip.create(entries, {onProgress:fraction => progress.push(fraction)});
  const output = await decode(archive);
  assert.equal(archive.type, 'application/zip');
  assert.deepEqual(output.map(file => file.name), entries.map(entry => entry.name));
  assert.deepEqual(output.map(file => file.content), ['123456789','0','RIFF']);
  assert.equal(output[0].crc, 0xcbf43926);
  assert.equal(output[1].crc, 0xf4dbdf21);
  assert.deepEqual(progress, [0, 9/14, 10/14, 1]);
  assert.deepEqual(await archive.arrayBuffer(), await (await zip.create(entries)).arrayBuffer());
});

test('ZIP names are Unicode-safe non-reserved basenames and case-insensitive duplicates are numbered', async () => {
  const entries = ['../밴드\\트랙.wav','CON.wav','con.WAV','AUX .스템.wav','각'.repeat(200) + '.wav',
    'Mix.wav','mix.wav','mix-2.wav','  .wav'].map(name => wav(name,'x'));
  const names = (await decode(await zip.create(entries))).map(entry => entry.name);
  assert.equal(names[0], '-밴드-트랙.wav');
  assert.equal(names[1], '_CON.wav');
  assert.equal(names[2], '_con-2.wav');
  assert.equal(names[3], '_AUX .스템.wav');
  assert.match(names[4], /^각+\.wav$/u);
  assert.ok(new TextEncoder().encode(names[4]).length < 255);
  assert.deepEqual(names.slice(5), ['Mix.wav','mix-2.wav','mix-2-2.wav','stem.wav']);
  assert.ok(names.every(name => !/[\\/:]/.test(name) && !name.startsWith('.')));
  assert.equal(new Set(names.map(name => name.toLowerCase())).size, names.length);
});

test('ZIP rejects unsupported payloads and cancellation stops reads after a bounded slice', async () => {
  class OversizedBlob extends Blob { get size() { return 256 * 1024 ** 2 + 1; } }
  await assert.rejects(zip.create([]), {name:'RangeError'});
  await assert.rejects(zip.create([{name:'empty.wav', blob:new Blob()}]), {name:'TypeError'});
  await assert.rejects(zip.create([{name:'large.wav', blob:new OversizedBlob()}]), {name:'RangeError'});

  const chunks = [];
  class TrackedBlob extends Blob {
    slice(from, to) { chunks.push(to - from); return super.slice(from, to); }
  }
  const controller = new AbortController();
  await assert.rejects(zip.create([{name:'take.wav', blob:new TrackedBlob([new Uint8Array(2 * 1024 ** 2)])}], {
    signal:controller.signal, onProgress(fraction) {
      if (fraction > 0) controller.abort();
    },
  }), {name:'AbortError'});
  assert.deepEqual(chunks, [1024 ** 2]);
});
