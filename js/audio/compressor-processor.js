/* Stereo-linked peak compressor. Attack/release are envelope time constants. */
class FormantCompressor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {name: 'threshold', defaultValue: -18, minValue: -60, maxValue: 0, automationRate: 'k-rate'},
      {name: 'ratio', defaultValue: 3, minValue: 1, maxValue: 20, automationRate: 'k-rate'},
      {name: 'attack', defaultValue: .01, minValue: .001, maxValue: 1, automationRate: 'k-rate'},
      {name: 'release', defaultValue: .25, minValue: .005, maxValue: 2, automationRate: 'k-rate'},
      {name: 'knee', defaultValue: 12, minValue: 0, maxValue: 40, automationRate: 'k-rate'}
    ];
  }

  constructor() {
    super();
    this.gain = 1;
    this.running = true;
    this.port.onmessage = () => { this.running = false; };
  }

  process(inputs, outputs, parameters) {
    if (!this.running) return false;
    const input = inputs[0], output = outputs[0], meter = outputs[1]?.[0];
    const frames = output[0]?.length ?? 0;
    const threshold = parameters.threshold[0], knee = parameters.knee[0];
    const slope = 1 / parameters.ratio[0] - 1;
    const attack = Math.exp(-1 / (parameters.attack[0] * sampleRate));
    const release = Math.exp(-1 / (parameters.release[0] * sampleRate));
    const halfKnee = knee / 2;
    let gain = this.gain;
    for (let frame = 0; frame < frames; frame++) {
      let peak = 0;
      for (let channel = 0; channel < input.length; channel++) {
        const sample = input[channel][frame];
        if (Number.isFinite(sample)) peak = Math.max(peak, Math.abs(sample));
      }
      const above = 20 * Math.log10(Math.max(peak, 1e-12)) - threshold;
      let reductionDb = 0;
      if (above > halfKnee) reductionDb = slope * above;
      else if (above > -halfKnee) reductionDb = slope * (above + halfKnee) ** 2 / (2 * knee);
      const target = 10 ** (reductionDb / 20);
      const decay = target < gain ? attack : release;
      gain = target + decay * (gain - target);
      for (let channel = 0; channel < output.length; channel++) {
        const sample = input[channel]?.[frame];
        output[channel][frame] = Number.isFinite(sample) ? sample * gain : 0;
      }
      if (meter && frame < meter.length) meter[frame] = gain;
    }
    this.gain = gain;
    return this.running;
  }
}

registerProcessor('formant-m2-compressor', FormantCompressor);

/* A linked stereo gain limiter for the listening bus. */
class FormantMonitorGuard extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{name:'ceiling', defaultValue:.6309573, minValue:.1, maxValue:.6309573, automationRate:'k-rate'}];
  }

  constructor(options) {
    super();
    this.lookahead = options?.processorOptions?.delayFrames ?? Math.max(1, Math.ceil(sampleRate * .005));
    this.release = Math.exp(-1 / (.12 * sampleRate));
    this.left = new Float32Array(this.lookahead + 1);
    this.right = new Float32Array(this.left.length);
    this.minimums = new Float64Array(this.lookahead + 2);
    this.positions = new Float64Array(this.minimums.length);
    this.attack = new Float64Array(this.lookahead);
    this.reset();
    this.port.onmessage = () => { this.reset(); };
  }

  reset() {
    this.left.fill(0);
    this.right.fill(0);
    this.attack.fill(1);
    this.total = this.lookahead;
    this.frame = this.front = this.back = 0;
    this.gain = 1;
  }

  process(inputs, outputs, parameters) {
    const inputLeft = inputs[0]?.[0], inputRight = inputs[0]?.[1] ?? inputLeft;
    const outLeft = outputs[0]?.[0], outRight = outputs[0]?.[1];
    if (!outLeft) return true;
    const {lookahead, release, left, right, minimums, positions, attack} = this;
    const ceiling = parameters.ceiling[0];
    let {frame, front, back, total, gain} = this;
    for (let i = 0; i < outLeft.length; i++, frame++) {
      const sampleLeft = inputLeft?.[i], sampleRight = inputRight?.[i];
      const write = frame % left.length;
      const read = (write + 1) % left.length;
      left[write] = Number.isFinite(sampleLeft) ? sampleLeft : 0;
      right[write] = Number.isFinite(sampleRight) ? sampleRight : 0;
      const target = Math.min(1, ceiling / Math.max(Math.abs(left[write]), Math.abs(right[write])));
      while (front < back && positions[front % positions.length] < frame - lookahead) front++;
      while (front < back && minimums[(back - 1) % minimums.length] >= target) back--;
      minimums[back % minimums.length] = target;
      positions[back % positions.length] = frame;
      back++;

      // Every minimum in this attack window includes the delayed sample's gain bound.
      const slot = frame % lookahead;
      const minimum = minimums[front % minimums.length];
      total += minimum - attack[slot];
      attack[slot] = minimum;
      gain = Math.max(0, Math.min(total / lookahead, 1 + (gain - 1) * release));
      const bounded = Math.min(gain, ceiling / Math.max(Math.abs(left[read]), Math.abs(right[read])));
      outLeft[i] = bounded * left[read];
      if (outRight) outRight[i] = bounded * right[read];
    }
    this.frame = frame;
    this.front = front;
    this.back = back;
    this.total = total;
    this.gain = gain;
    return true;
  }
}

registerProcessor('formant-monitor-guard', FormantMonitorGuard);

class FormantTrackCompensation extends AudioWorkletProcessor {
  constructor({processorOptions:{delayFrames}}) {
    super();
    this.left = new Float32Array(delayFrames);
    this.right = new Float32Array(delayFrames);
    this.cursor = 0;
  }

  process(inputs, outputs) {
    const inputLeft = inputs[0]?.[0], inputRight = inputs[0]?.[1];
    const outLeft = outputs[0]?.[0], outRight = outputs[0]?.[1];
    if (!outLeft) return true;
    const {left,right} = this;
    let {cursor} = this;
    for (let i = 0; i < outLeft.length; i++) {
      outLeft[i] = left[cursor];
      if (outRight) outRight[i] = right[cursor];
      left[cursor] = inputLeft?.[i] ?? 0;
      right[cursor] = inputRight?.[i] ?? 0;
      if (++cursor === left.length) cursor = 0;
    }
    this.cursor = cursor;
    return true;
  }
}

registerProcessor('formant-track-compensation', FormantTrackCompensation);

/* One silent stereo peak tap per mixer input, reported on the audio clock. */
class FormantMixerMeter extends AudioWorkletProcessor {
  constructor({processorOptions:{busCount}}) {
    super();
    this.levels = new Float32Array(busCount * 3);
    this.overUntil = new Float64Array(busCount);
    this.reportInterval = Math.max(1, Math.round(sampleRate / 20));
    this.overHold = Math.round(sampleRate * 1.5);
    this.nextReport = currentFrame + this.reportInterval;
  }

  process(inputs, outputs) {
    const frames = outputs[0]?.[0]?.length ?? 0;
    const endFrame = currentFrame + frames;
    const {levels,overUntil} = this;
    for (let bus = 0; bus < inputs.length; bus++) {
      const index = bus * 3;
      const left = inputs[bus][0], right = inputs[bus][1];
      let peakLeft = levels[index], peakRight = levels[index + 1];
      let lastOver = overUntil[bus];
      if (left || right) for (let i = 0; i < frames; i++) {
        const l = Math.abs(left?.[i] ?? 0), r = Math.abs(right?.[i] ?? 0);
        if (Number.isFinite(l) && l > peakLeft) peakLeft = l;
        if (Number.isFinite(r) && r > peakRight) peakRight = r;
        if (l > 1 || r > 1) lastOver = currentFrame + i + this.overHold;
      }
      levels[index] = peakLeft;
      levels[index + 1] = peakRight;
      levels[index + 2] = Number(lastOver > endFrame || peakLeft > 1 || peakRight > 1);
      overUntil[bus] = lastOver;
    }
    if (endFrame >= this.nextReport) {
      this.port.postMessage(levels);
      levels.fill(0);
      this.nextReport = endFrame + this.reportInterval;
    }
    return true;
  }
}

registerProcessor('formant-mixer-meter', FormantMixerMeter);
