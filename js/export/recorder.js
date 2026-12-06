/* Record the patch master bus with the browser encoder or an exact-frame PCM tap. */
(function (root) {
  'use strict';

  const script = root.document?.currentScript?.src;
  const installed = new WeakMap();
  const quickSeconds = 600;
  const pcmSeconds = 180;
  const compressedBudget = 48 * 1024 ** 2;
  const chunkFrames = 4096;
  const captureLead = .035;
  const candidates = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
  const extensions = new Map([['audio/webm','webm'], ['video/webm','webm'], ['audio/ogg','ogg'],
    ['application/ogg','ogg'], ['audio/mp4','m4a'], ['video/mp4','m4a']]);
  const abortError = () => new DOMException('녹음을 취소했습니다.', 'AbortError');
  const extensionOf = type => typeof type === 'string' && extensions.get(type.split(';')[0].trim().toLowerCase());

  async function preparePcm(native) {
    if (!native.audioWorklet) throw new Error('이 브라우저에서는 PCM 녹음용 AudioWorklet을 쓸 수 없습니다.');
    if (!installed.has(native)) {
      const base = script || new URL('js/export/recorder.js', root.document.baseURI);
      const pending = native.audioWorklet.addModule(new URL('../audio/pcm-tap.js', base)).catch(error => {
        installed.delete(native);
        throw error;
      });
      installed.set(native, pending);
    }
    return installed.get(native);
  }

  function mimeTypeFor(requested) {
    const Recorder = root.MediaRecorder;
    if (typeof Recorder?.isTypeSupported !== 'function') throw new Error('이 브라우저에서는 간편 녹음을 쓸 수 없습니다. PCM 녹음을 선택하세요.');
    const mimeType = requested ?? candidates.find(type => Recorder.isTypeSupported(type));
    if (!extensionOf(mimeType) || !Recorder.isTypeSupported(mimeType)) {
      throw new Error('이 브라우저에서 저장할 수 있는 간편 녹음 형식이 없습니다. PCM 녹음을 선택하세요.');
    }
    return mimeType;
  }

  function pcmReader(chunks, length, sampleRate) {
    return {length, numberOfChannels:2, sampleRate,
      copyFromChannel(target, channel, start) {
        target.fill(0);
        let low = 0, high = chunks.length;
        while (low < high) {
          const middle = (low + high) >>> 1;
          const chunk = chunks[middle];
          if (chunk.offset + chunk.frames <= start) low = middle + 1;
          else high = middle;
        }
        for (let index = low; index < chunks.length && chunks[index].offset < start + target.length; index++) {
          const chunk = chunks[index];
          const from = Math.max(start, chunk.offset);
          const through = Math.min(start + target.length, chunk.offset + chunk.frames);
          for (let frame = from; frame < through; frame++) {
            target[frame - start] = chunk.samples[(frame - chunk.offset) * 2 + channel];
          }
        }
      },
    };
  }

  function attach(native, bus, {createWorkletNode, onStateChange} = {}) {
    let take = null, disposed = false;

    function status() {
      return take ? {state:take.phase, mode:take.mode, progress:take.progress,
        error:take.error?.message ?? null} : {state:'idle', mode:null, progress:0, error:null};
    }
    const notify = () => onStateChange?.(status());

    function detach(op) {
      root.clearTimeout(op.limitTimer);
      root.clearTimeout(op.stopTimer);
      if (op.stateListener) native.removeEventListener('statechange', op.stateListener);
      if (op.node) {
        try { bus.disconnect(op.node); } catch (_) { /* Already disconnected. */ }
        op.node.disconnect();
        op.node.port.close();
        op.node = null;
      }
      if (op.media) {
        op.media.ondataavailable = op.media.onstop = op.media.onerror = null;
        if (op.media.state !== 'inactive') op.media.stop();
        op.media = null;
      }
      if (op.destination) {
        try { bus.disconnect(op.destination); } catch (_) { /* Already disconnected. */ }
        for (const track of op.destination.stream.getTracks()) track.stop();
        op.destination = null;
      }
    }

    function settle(op, error, result) {
      if (take !== op) return;
      detach(op);
      op.chunks.length = 0;
      op.error = error;
      op.phase = 'ready';
      if (error) op.reject(error);
      else op.resolve(result);
      notify();
    }

    async function encodePcm(op, report) {
      if (take !== op || op.encoding) return;
      op.encoding = true;
      op.phase = 'stopping';
      detach(op);
      notify();
      try {
        if (report.frames < 1 || !op.received) throw new Error('저장할 PCM 프레임이 없습니다.');
        const reason = report.reason || (report.droppedFrames ? 'missing-frames' : null);
        const audio = pcmReader(op.chunks, report.frames, native.sampleRate);
        const blob = await root.FormantWav.encode(audio, native.sampleRate, op.format, {
          signal:op.controller.signal,
          onProgress(value) { op.progress = value; notify(); },
        });
        settle(op, null, {blob, extension:'wav', mimeType:blob.type, format:op.format,
          frames:report.frames, sampleRate:native.sampleRate, channels:2, droppedFrames:report.droppedFrames,
          durationSeconds:report.frames / native.sampleRate, startFrame:report.startFrame,
          partial:Boolean(reason), reason});
      } catch (error) { settle(op, error); }
    }

    function interruptedPcm(op) {
      const last = op.chunks.at(-1);
      const frames = Math.max(op.received, last ? last.offset + last.frames : 0,
        Math.min(op.maxFrames, Math.floor(native.currentTime * native.sampleRate) - op.startFrame));
      void encodePcm(op, {frames, droppedFrames:frames - op.received, startFrame:op.startFrame, reason:'interrupted'});
    }

    async function beginPcm(op) {
      const sampleRate = native.sampleRate;
      await preparePcm(native);
      if (take !== op) throw abortError();
      if (native.state !== 'running') throw new Error('오디오가 중단되어 녹음을 시작할 수 없습니다.');
      const earliest = Math.ceil((native.currentTime + captureLead) * sampleRate);
      if (op.exactRange && earliest > op.notBeforeFrame) throw new Error('루프 시작까지 PCM 녹음을 준비하지 못했습니다.');
      op.startFrame = Math.max(op.notBeforeFrame, earliest);
      op.maxFrames = Math.min(Math.floor(pcmSeconds * sampleRate), op.frameLimit, op.endFrame - op.startFrame);
      if (op.maxFrames < 1) throw new Error('곡에 녹음할 오디오 시간이 남아 있지 않습니다.');
      root.FormantWav.estimate(op.maxFrames, sampleRate, op.format);
      const options = {numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[1], channelCount:2,
        channelCountMode:'explicit', channelInterpretation:'speakers',
        processorOptions:{maxFrames:op.maxFrames, chunkFrames, notBeforeFrame:op.exactRange ? op.startFrame : 0}};
      const node = createWorkletNode ? createWorkletNode('formant-pcm-tap', options)
        : new root.AudioWorkletNode(native, 'formant-pcm-tap', options);
      op.node = node;
      op.capture = node.parameters.get('capture');
      node.port.onmessage = ({data}) => {
        if (take !== op) return;
        if (data.kind === 'end') void encodePcm(op, data);
        if (data.kind === 'pcm') {
          op.chunks.push(data);
          op.received += data.frames;
          const replacement = new ArrayBuffer(data.samples.byteLength);
          node.port.postMessage(replacement, [replacement]);
        }
      };
      node.onprocessorerror = () => settle(op, new Error('PCM 녹음 Worklet에 오류가 발생했습니다.'));
      bus.connect(node);
      node.connect(native.destination);
      if (op.exactRange) {
        // The tap gates on currentFrame and stops after maxFrames, without converting either edge to seconds.
        op.capture.value = 1;
      } else {
        op.capture.setValueAtTime(1, op.startFrame / sampleRate);
        if (Number.isFinite(op.endFrame)) op.capture.setValueAtTime(0, op.endFrame / sampleRate);
      }
    }

    function completeQuick(op) {
      try {
        const mimeType = op.chunks.find(chunk => chunk.type)?.type || op.media?.mimeType;
        const extension = extensionOf(mimeType);
        if (!extension) throw new Error('브라우저가 반환한 녹음 형식을 식별할 수 없습니다.');
        const blob = new Blob(op.chunks, {type:mimeType});
        if (!blob.size) throw new Error('저장할 녹음 데이터가 없습니다.');
        const durationSeconds = Math.max(0, (op.endTime ?? native.currentTime) - op.startTime);
        settle(op, null, {blob, extension, mimeType:blob.type, durationSeconds,
          partial:Boolean(op.reason), reason:op.reason ?? null});
      } catch (error) { settle(op, error); }
    }

    function beginQuick(op, requested) {
      const mimeType = mimeTypeFor(requested);
      op.destination = native.createMediaStreamDestination();
      const media = new root.MediaRecorder(op.destination.stream, {mimeType, audioBitsPerSecond:160000});
      op.media = media;
      media.ondataavailable = ({data}) => {
        if (take !== op || !data?.size) return;
        if (op.bytes + data.size > compressedBudget) {
          op.reason = 'limit';
          requestStop(op);
          return;
        }
        op.chunks.push(data);
        op.bytes += data.size;
      };
      media.onstop = () => completeQuick(op);
      media.onerror = () => {
        if (op.bytes) {
          op.reason = 'interrupted';
          completeQuick(op);
        } else settle(op, new Error('브라우저 간편 녹음이 중단됐습니다.'));
      };
      bus.connect(op.destination);
      op.startTime = native.currentTime;
      media.start(1000);
      op.limitTimer = root.setTimeout(() => { op.reason = 'limit'; requestStop(op); }, quickSeconds * 1000);
    }

    function requestStop(op) {
      if (take !== op || op.phase !== 'recording') return;
      op.phase = 'stopping';
      notify();
      if (op.mode === 'quick') {
        op.endTime = native.currentTime;
        try {
          op.media.stop();
          op.stopTimer = root.setTimeout(() => { op.reason ??= 'interrupted'; completeQuick(op); }, 3000);
        } catch (error) { settle(op, error); }
      } else if (native.state !== 'running') interruptedPcm(op);
      else {
        const rate = native.sampleRate;
        const endFrame = Math.max(op.startFrame + 1, Math.ceil((native.currentTime + captureLead) * rate));
        op.capture.setValueAtTime(0, endFrame / rate);
        op.stopTimer = root.setTimeout(() => interruptedPcm(op), 3000);
      }
    }

    async function start({mode = 'quick', format = 'pcm24', mimeType, frameLimit = Infinity,
      notBeforeFrame = 0, endFrame = Infinity, exactRange = false} = {}) {
      if (disposed || take) throw new Error('이미 진행 중인 녹음이 있습니다.');
      if (native.state !== 'running') throw new Error('패치 재생을 시작한 뒤 녹음하세요.');
      if (mode !== 'quick' && mode !== 'pcm') throw new RangeError('지원하지 않는 녹음 방식입니다.');
      if (!Number.isSafeInteger(notBeforeFrame) || notBeforeFrame < 0 ||
          [frameLimit,endFrame].some(value => value !== Infinity && (!Number.isSafeInteger(value) || value < 1)) ||
          (exactRange && (mode !== 'pcm' || !Number.isSafeInteger(endFrame) || endFrame <= notBeforeFrame))) {
        throw new RangeError('녹음 프레임 한도가 올바르지 않습니다.');
      }
      const op = {mode, format, phase:'preparing', chunks:[], progress:0, bytes:0, received:0,
        frameLimit,notBeforeFrame,endFrame,exactRange,controller:new AbortController()};
      op.done = new Promise((resolve, reject) => { op.resolve = resolve; op.reject = reject; });
      op.done.catch(() => {});
      take = op;
      notify();
      try {
        if (mode === 'pcm') await beginPcm(op);
        else beginQuick(op, mimeType);
        if (take !== op) throw abortError();
        op.phase = 'recording';
        op.stateListener = () => {
          if (native.state === 'running' || take !== op) return;
          if (op.mode === 'pcm' && op.phase === 'stopping' && !op.encoding) interruptedPcm(op);
          else if (op.phase === 'recording') { op.reason = 'interrupted'; requestStop(op); }
        };
        native.addEventListener('statechange', op.stateListener);
        notify();
        return status();
      } catch (error) {
        if (take === op) {
          settle(op, error);
          take = null;
          notify();
        }
        throw error;
      }
    }

    async function wait() {
      const op = take;
      if (!op || op.phase === 'preparing') throw new Error('저장할 녹음이 없습니다.');
      try { return await op.done; }
      finally {
        if (take === op) { take = null; notify(); }
      }
    }

    async function stop() {
      if (!take || take.phase === 'preparing') throw new Error('저장할 녹음이 없습니다.');
      requestStop(take);
      return wait();
    }

    function cancel() {
      const op = take;
      if (!op) return;
      take = null;
      const error = abortError();
      op.controller.abort(error);
      detach(op);
      op.chunks.length = 0;
      op.reject(error);
      notify();
    }

    function dispose() { disposed = true; cancel(); }
    return Object.freeze({start, stop, wait, cancel, dispose, status});
  }

  root.FormantRecorder = Object.freeze({attach, preparePcm, quickSeconds, pcmSeconds});
})(globalThis);
