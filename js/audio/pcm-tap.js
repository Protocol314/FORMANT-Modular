/* A silent, sample-clocked tap with a bounded pool of transferable blocks. */
class FormantPcmTap extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{name:'capture', defaultValue:0, minValue:0, maxValue:1, automationRate:'a-rate'}];
  }

  constructor({processorOptions:{maxFrames, chunkFrames, notBeforeFrame = 0}}) {
    super();
    this.maxFrames = maxFrames;
    this.chunkFrames = chunkFrames;
    this.notBeforeFrame = notBeforeFrame;
    this.total = 0;
    this.dropped = 0;
    this.firstFrame = 0;
    this.started = false;
    this.finished = false;
    this.slot = null;
    this.pool = new Array(8);
    this.poolCount = this.pool.length;
    for (let i = 0; i < this.poolCount; i++) this.pool[i] = this.makeSlot(new ArrayBuffer(chunkFrames * 8));
    this.endReport = {kind:'end', frames:0, droppedFrames:0, startFrame:0, reason:null};
    this.port.onmessage = ({data}) => {
      if (data instanceof ArrayBuffer && data.byteLength === chunkFrames * 8 && this.poolCount < this.pool.length) {
        this.pool[this.poolCount++] = this.makeSlot(data);
      }
    };
  }

  makeSlot(buffer) {
    return {message:{kind:'pcm', offset:0, frames:0, samples:new Float32Array(buffer)}, transfer:[buffer]};
  }

  flush() {
    if (!this.slot) return;
    this.port.postMessage(this.slot.message, this.slot.transfer);
    this.slot = null;
  }

  complete(reason) {
    this.finished = true;
    this.flush();
    this.endReport.frames = this.total;
    this.endReport.droppedFrames = this.dropped;
    this.endReport.startFrame = this.firstFrame;
    this.endReport.reason = reason;
    this.port.postMessage(this.endReport);
    return false;
  }

  process(inputs, outputs, {capture}) {
    if (this.finished) return false;
    const frames = outputs[0]?.[0]?.length ?? 0;
    const left = inputs[0]?.[0], right = inputs[0]?.[1] ?? left;
    const first = this.started ? 0 : Math.max(0, this.notBeforeFrame - currentFrame);
    for (let i = first; i < frames; i++) {
      const on = capture[capture.length === 1 ? 0 : i] >= .5;
      if (!on) {
        if (this.started) return this.complete(null);
        continue;
      }
      if (!this.started) {
        this.started = true;
        this.firstFrame = currentFrame + i;
      }
      if (!this.slot && this.poolCount) {
        this.slot = this.pool[--this.poolCount];
        this.pool[this.poolCount] = null;
        this.slot.message.offset = this.total;
      }
      if (this.slot) {
        const block = this.slot.message;
        const index = 2 * block.frames++;
        const l = left?.[i], r = right?.[i];
        block.samples[index] = Number.isFinite(l) ? l : 0;
        block.samples[index + 1] = Number.isFinite(r) ? r : 0;
        if (block.frames === this.chunkFrames) this.flush();
      } else this.dropped++;
      if (++this.total === this.maxFrames) return this.complete('limit');
    }
    // Output buffers stay zero. The connection keeps the tap alive without doubling audible output.
    return true;
  }
}

registerProcessor('formant-pcm-tap', FormantPcmTap);
