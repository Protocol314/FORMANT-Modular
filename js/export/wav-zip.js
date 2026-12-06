/* Store WAV files in a single-volume ZIP without buffering their payloads. */
(function (root) {
  'use strict';

  const maxPayloadBytes = 256 * 1024 ** 2;
  const blockBytes = 1024 ** 2;
  const maxStemBytes = 220;
  const utf8 = 1 << 11;
  const zipVersion = 20;
  const dosDate = 33; // 1980-01-01, kept stable across repeated exports.
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const crcTable = Uint32Array.from({length:256}, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function fileName(input, used) {
    const safe = input.slice(0, 1024).normalize('NFC').replace(/\.wav$/iu, '')
      .replace(/[^\p{L}\p{M}\p{N}_. -]/gu, '-').replace(/^[. ]+|[. ]+$/g, '');
    let stem = safe || 'stem';
    if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?: *\.|$)/i.test(stem)) stem = '_' + stem;
    const bytes = encoder.encode(stem);
    if (bytes.length > maxStemBytes) {
      let end = maxStemBytes;
      while ((bytes[end] & 0xc0) === 0x80) end--;
      stem = decoder.decode(bytes.subarray(0, end)).replace(/[. ]+$/g, '');
    }

    let available = stem + '.wav';
    for (let index = 2; used.has(available.toLowerCase()); index++) available = stem + '-' + index + '.wav';
    used.add(available.toLowerCase());
    return encoder.encode(available);
  }

  async function checksum(blob, signal, onRead) {
    let crc = 0xffffffff;
    for (let offset = 0; offset < blob.size; offset += blockBytes) {
      signal?.throwIfAborted();
      const bytes = new Uint8Array(await blob.slice(offset, offset + blockBytes).arrayBuffer());
      signal?.throwIfAborted();
      for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 0xff];
      onRead(bytes.length);
      if ((offset + blockBytes) % (4 * blockBytes) === 0) await new Promise(resolve => root.setTimeout(resolve, 0));
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function header(size, signature) {
    const view = new DataView(new ArrayBuffer(size));
    view.setUint32(0, signature, true);
    return view;
  }

  function fileFields(view, start, file, crc) {
    view.setUint16(start, zipVersion, true);
    view.setUint16(start + 2, utf8, true);
    view.setUint16(start + 8, dosDate, true);
    view.setUint32(start + 10, crc, true);
    view.setUint32(start + 14, file.blob.size, true);
    view.setUint32(start + 18, file.blob.size, true);
    view.setUint16(start + 22, file.name.byteLength, true);
  }

  async function create(entries, {signal, onProgress} = {}) {
    signal?.throwIfAborted();
    if (!Array.isArray(entries) || !entries.length || entries.length >= 0xffff) {
      throw new RangeError('ZIP에 담을 WAV 파일 개수가 올바르지 않습니다.');
    }

    const used = new Set();
    let payloadBytes = 0;
    const files = Array.from(entries, entry => {
      if (!entry || typeof entry.name !== 'string' || !(entry.blob instanceof Blob) || !entry.blob.size) {
        throw new TypeError('ZIP에 담을 WAV 파일이 올바르지 않습니다.');
      }
      payloadBytes += entry.blob.size;
      if (payloadBytes > maxPayloadBytes) throw new RangeError('ZIP의 WAV 파일은 합계 256 MiB까지 지원합니다.');
      return {name:fileName(entry.name, used), blob:entry.blob};
    });

    const localParts = [], centralParts = [];
    let position = 0, centralBytes = 0, read = 0;
    onProgress?.(0);
    for (const file of files) {
      const crc = await checksum(file.blob, signal, bytes => {
        read += bytes;
        onProgress?.(read / payloadBytes);
      });
      const local = header(30, 0x04034b50);
      fileFields(local, 4, file, crc);
      localParts.push(local.buffer, file.name, file.blob);

      const central = header(46, 0x02014b50);
      central.setUint16(4, zipVersion, true);
      fileFields(central, 6, file, crc);
      central.setUint32(42, position, true);
      centralParts.push(central.buffer, file.name);
      position += local.byteLength + file.name.byteLength + file.blob.size;
      centralBytes += central.byteLength + file.name.byteLength;
    }

    signal?.throwIfAborted();
    const end = header(22, 0x06054b50);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralBytes, true);
    end.setUint32(16, position, true);
    return new Blob([...localParts, ...centralParts, end.buffer], {type:'application/zip'});
  }

  root.FormantWavZip = Object.freeze({create});
})(globalThis);
