/* M3 bridges run one sample at a time in Web Audio's render thread. */
const limit = (value, low, high) => Math.min(high, Math.max(low, value));
const scalar = (values, index) => values.length === 1 ? values[0] : values[index];
const sampleLimit = 3.4028234663852886e38;

class FormantParameterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {name:'base', defaultValue:1},
      {name:'detune', defaultValue:0},
      {name:'law', defaultValue:1, minValue:0, maxValue:1},
      {name:'quality', defaultValue:1, minValue:1, maxValue:4}
    ];
  }

  constructor(options) {
    super();
    this.config = options.processorOptions;
    this.previousGate = false;
    this.previousAudio = new Float64Array(2);
    this.running = true;
    this.port.onmessage = () => { this.running = false; };
  }

  distort(input, drive, output, frames, quality) {
    for (let i = 0; i < frames; i++) {
      const amount = 12 * limit(drive?.[i] ?? 0, 0, 1);
      const steps = Math.round(scalar(quality, i));
      const peak = Math.tanh(amount);
      for (let c = 0; c < output.length; c++) {
        const raw = input[c]?.[i] ?? input[0]?.[i] ?? 0;
        const value = Number.isFinite(raw) ? raw : 0;
        let result = value;
        if (amount > 1e-9) {
          const old = this.previousAudio[c];
          let total = 0;
          for (let substep = 1; substep <= steps; substep++) {
            const interpolated = old + (value - old) * substep / steps;
            total += Math.tanh(amount * limit(interpolated, -1, 1));
          }
          result = total / (steps * peak);
        }
        this.previousAudio[c] = value;
        output[c][i] = result;
      }
    }
  }

  process(inputs, outputs, parameters) {
    if (!this.running) return false;
    const output = outputs[0], samples = output?.[0];
    if (!samples) return true;
    const frames = samples.length;
    const {kind, mapping, min, max, scale, offset, high, low} = this.config;
    const first = inputs[0]?.[0], second = inputs[1]?.[0], third = inputs[2]?.[0];
    if (kind === 'distort') {
      this.distort(inputs[0], second, output, frames, parameters.quality);
      return true;
    }
    const out2 = outputs[1]?.[0];
    const span = mapping ? mapping.inMax - mapping.inMin : 0;
    const logMin = mapping?.curve === 'log' ? Math.log(mapping.outMin) : 0;
    const logMax = mapping?.curve === 'log' ? Math.log(mapping.outMax) : 0;
    for (let i = 0; i < frames; i++) {
      const raw = first?.[i];
      const value = Number.isFinite(raw) ? raw : 0;
      let result = 0;
      switch (kind) {
        case 'map': {
          const v = limit(value, mapping.inMin, mapping.inMax);
          if (v === mapping.inMin) result = mapping.outMin;
          else if (v === mapping.inMax) result = mapping.outMax;
          else {
            const fraction = Number.isFinite(span) ? (v - mapping.inMin) / span
              : (v / 2 - mapping.inMin / 2) / (mapping.inMax / 2 - mapping.inMin / 2);
            result = mapping.curve === 'log'
              ? Math.exp((1 - fraction) * logMin + fraction * logMax)
              : (1 - fraction) * mapping.outMin + fraction * mapping.outMax;
          }
          break;
        }
        case 'edge': {
          const high = value >= .5;
          result = high && !this.previousGate ? 1 : 0;
          this.previousGate = high;
          break;
        }
        case 'affine': result = limit(value, min, max) * scale + offset; break;
        case 'voltage': {
          if (high === undefined) result = value * scale + offset;
          else {
            this.previousGate = this.previousGate ? value > low : value >= high;
            result = this.previousGate ? 1 : 0;
          }
          break;
        }
        case 'q-db': result = 20 * Math.log10(limit(value, .1, 20)); break;
        case 'frequency': {
          const base = first ? 440 * 2 ** ((limit(value, -300, 300) - 69) / 12) : scalar(parameters.base, i);
          const offsetCents = second ? second[i] : scalar(parameters.detune, i);
          const cents = Number.isFinite(offsetCents) ? limit(offsetCents, -24000, 24000) : 0;
          const fm = third?.[i];
          const fmHz = Number.isFinite(fm) ? fm * 100 : 0;
          result = limit(base * 2 ** (cents / 1200) + fmHz, 10, sampleRate * .45);
          break;
        }
        case 'vca': result = limit(value * scalar(parameters.base, i), 0, 2); break;
        case 'crossfade': {
          const amount = limit(value, 0, 1);
          const equalPower = scalar(parameters.law, i) >= .5;
          const angle = amount * Math.PI / 2;
          result = equalPower ? Math.cos(angle) : 1 - amount;
          if (out2) out2[i] = equalPower ? Math.sin(angle) : amount;
          break;
        }
        case 'width': {
          const amount = limit(value, 0, 1);
          result = .5 + amount;
          if (out2) out2[i] = .5 - amount;
          break;
        }
      }
      samples[i] = Number.isFinite(result) ? limit(result, -sampleLimit, sampleLimit) : 0;
    }
    return true;
  }
}

registerProcessor('formant-m3-parameter', FormantParameterProcessor);
