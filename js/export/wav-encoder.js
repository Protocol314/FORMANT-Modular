/* RIFF/WAVE headers and a bounded, transferable PCM encoding pipeline. */
(function (root) {
  'use strict';

  const maxSeconds = 600;
  const maxWorkingBytes = 768 * 1024 ** 2;
  const blockFrames = 32768;
  const formats = Object.freeze({
    pcm16:{tag:1, depth:16, bytes:2, header:44},
    pcm24:{tag:1, depth:24, bytes:3, header:44},
    float32:{tag:3, depth:32, bytes:4, header:58},
  });
  const script = root.document?.currentScript?.src;

  function formatOf(format) {
    if (!Object.hasOwn(formats, format)) throw new RangeError('지원하는 WAV 형식은 PCM 16비트, PCM 24비트, Float32입니다.');
    return formats[format];
  }

  function estimate(frames, sampleRate, format, channels = 2) {
    const spec = formatOf(format);
    if (!Number.isSafeInteger(frames) || frames < 1 || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000 ||
        (channels !== 1 && channels !== 2)) throw new RangeError('WAV의 채널, 샘플 레이트 또는 프레임 수가 올바르지 않습니다.');
    const dataBytes = frames * channels * spec.bytes;
    const padBytes = dataBytes % 2;
    const outputBytes = spec.header + dataBytes + padBytes;
    if (!Number.isSafeInteger(outputBytes) || outputBytes - 8 > 0xffffffff) throw new RangeError('RIFF/WAV 4 GiB 제한을 초과했습니다.');
    if (frames > maxSeconds * sampleRate) throw new RangeError('WAV 내보내기는 잔향을 포함해 최대 600초까지 지원합니다.');
    const inputBytes = frames * channels * Float32Array.BYTES_PER_ELEMENT;
    // Blob construction can also overlap the encoded chunks. PCM enters the Worker in one bounded slice.
    const workingBytes = inputBytes + 2 * outputBytes + Math.min(frames, blockFrames) * channels * (4 + spec.bytes);
    if (workingBytes > maxWorkingBytes) throw new RangeError('WAV 내보내기 메모리 한도를 초과했습니다. 길이나 샘플 레이트를 낮춰 주세요.');
    return {frames, sampleRate, channels, format, dataBytes, padBytes, outputBytes, inputBytes, workingBytes};
  }

  function ascii(view, offset, word) {
    for (let i = 0; i < word.length; i++) view.setUint8(offset + i, word.charCodeAt(i));
  }

  function header(info) {
    const {tag, depth, bytes, header:headerBytes} = formatOf(info.format);
    const view = new DataView(new ArrayBuffer(headerBytes));
    const align = info.channels * bytes;
    ascii(view, 0, 'RIFF');
    view.setUint32(4, info.outputBytes - 8, true);
    ascii(view, 8, 'WAVE');
    ascii(view, 12, 'fmt ');
    view.setUint32(16, tag === 3 ? 18 : 16, true);
    view.setUint16(20, tag, true);
    view.setUint16(22, info.channels, true);
    view.setUint32(24, info.sampleRate, true);
    view.setUint32(28, info.sampleRate * align, true);
    view.setUint16(32, align, true);
    view.setUint16(34, depth, true);
    if (tag === 3) {
      view.setUint16(36, 0, true);
      ascii(view, 38, 'fact');
      view.setUint32(42, 4, true);
      view.setUint32(46, info.frames, true);
    }
    ascii(view, headerBytes - 8, 'data');
    view.setUint32(headerBytes - 4, info.dataBytes, true);
    return view.buffer;
  }

  function encodeChunk(channels, format) {
    const {tag, depth, bytes} = formatOf(format);
    if (!Array.isArray(channels) || ![1, 2].includes(channels.length)) throw new TypeError('PCM 채널 배열이 필요합니다.');
    const frames = channels[0]?.length;
    if (!frames || frames > blockFrames || channels.some(channel => !(channel instanceof Float32Array) || channel.length !== frames)) {
      throw new TypeError('PCM 채널의 프레임 수가 올바르지 않습니다.');
    }
    const view = new DataView(new ArrayBuffer(frames * channels.length * bytes));
    const fullScale = 2 ** (depth - 1);
    let offset = 0;
    for (let frame = 0; frame < frames; frame++) {
      for (let channel = 0; channel < channels.length; channel++) {
        const raw = channels[channel][frame];
        const value = Number.isFinite(raw) ? raw : 0;
        if (tag === 3) view.setFloat32(offset, value, true);
        else {
          const code = Math.min(fullScale - 1, Math.max(-fullScale, Math.round(value * fullScale)));
          if (depth === 16) view.setInt16(offset, code, true);
          else {
            view.setUint8(offset, code & 255);
            view.setUint8(offset + 1, code >>> 8 & 255);
            view.setUint8(offset + 2, code >>> 16 & 255);
          }
        }
        offset += bytes;
      }
    }
    return view.buffer;
  }

  function pcmReader(source) {
    if (Array.isArray(source)) {
      const length = source[0]?.length;
      if (![1, 2].includes(source.length) || source.some(channel => !(channel instanceof Float32Array) || channel.length !== length)) {
        throw new TypeError('PCM 채널의 프레임 수가 올바르지 않습니다.');
      }
      return {length, numberOfChannels:source.length,
        copyFromChannel(target, channel, start) { target.set(source[channel].subarray(start, start + target.length)); }};
    }
    if (!source || typeof source.copyFromChannel !== 'function') throw new TypeError('PCM 오디오 버퍼가 필요합니다.');
    return source;
  }

  async function scanClipping(source, {signal} = {}) {
    signal?.throwIfAborted();
    const reader = pcmReader(source);
    if (!Number.isSafeInteger(reader.length) || reader.length < 1 || ![1,2].includes(reader.numberOfChannels)) {
      throw new RangeError('PCM 채널과 프레임 수를 확인하세요.');
    }
    const samples = new Float32Array(Math.min(reader.length, blockFrames));
    let peak = 0, count = 0, blocks = 0;
    for (let channel = 0; channel < reader.numberOfChannels; channel++) {
      for (let start = 0; start < reader.length; start += samples.length) {
        const frames = Math.min(reader.length - start, samples.length);
        const data = frames === samples.length ? samples : samples.subarray(0, frames);
        reader.copyFromChannel(data, channel, start);
        for (let i = 0; i < frames; i++) {
          const level = Math.abs(data[i]);
          if (level > 1 && Number.isFinite(level)) {
            peak = Math.max(peak, level);
            count++;
          }
        }
        if (++blocks % 32 === 0) {
          await new Promise(resolve => root.setTimeout(resolve, 0));
          signal?.throwIfAborted();
        }
      }
    }
    return {peak,count};
  }

  async function encode(source, sampleRate, format = 'pcm24', {signal, onProgress} = {}) {
    const cancellation = () => signal.reason instanceof Error ? signal.reason : new DOMException('WAV 인코딩을 취소했습니다.', 'AbortError');
    if (signal?.aborted) throw cancellation();
    const reader = pcmReader(source);
    const info = estimate(reader.length, sampleRate ?? source.sampleRate, format, reader.numberOfChannels);
    const base = script || new URL('js/export/wav-encoder.js', root.document?.baseURI ?? root.location.href);
    const worker = new root.Worker(new URL('wav-worker.js', base));
    const parts = [header(info)];
    let next = 0, expectedBytes = 0, settled = false;

    return new Promise((resolve, reject) => {
      function finish(error, blob) {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', abort);
        worker.terminate();
        parts.length = 0;
        if (error) reject(error);
        else resolve(blob);
      }
      function abort() { finish(cancellation()); }
      function report(value) { onProgress?.(value); }
      function request() {
        const frames = Math.min(blockFrames, info.frames - next);
        const samples = Array.from({length:info.channels}, (_, channel) => {
          const data = new Float32Array(frames);
          reader.copyFromChannel(data, channel, next);
          return data;
        });
        next += frames;
        expectedBytes = frames * info.channels * formatOf(format).bytes;
        worker.postMessage({samples, format}, samples.map(data => data.buffer));
      }
      worker.onmessage = event => {
        try {
          if (event.data.error || !(event.data.bytes instanceof ArrayBuffer) || event.data.bytes.byteLength !== expectedBytes) {
            throw new Error(event.data.error || 'WAV 인코더에서 올바르지 않은 블록이 반환됐습니다.');
          }
          parts.push(event.data.bytes);
          report(next / info.frames);
          if (signal?.aborted) return;
          if (next < info.frames) request();
          else {
            if (info.padBytes) parts.push(new Uint8Array(info.padBytes));
            finish(null, new Blob(parts, {type:'audio/wav'}));
          }
        } catch (error) { finish(error); }
      };
      worker.onerror = () => finish(new Error('WAV 인코딩 Worker를 실행할 수 없습니다.'));
      worker.onmessageerror = () => finish(new Error('WAV 인코딩 블록을 읽을 수 없습니다.'));
      signal?.addEventListener('abort', abort, {once:true});
      try {
        report(0);
        if (!signal?.aborted) request();
      } catch (error) { finish(error); }
    });
  }

  root.FormantWav = Object.freeze({maxSeconds, maxWorkingBytes, blockFrames, estimate, header, encodeChunk, scanClipping, encode});
})(globalThis);
