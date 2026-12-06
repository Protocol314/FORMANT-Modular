/* Test-only input-free node that creates periodic render-thread deadline pressure. */
class FractalLoad extends AudioWorkletProcessor {
  constructor({processorOptions}) {
    super();
    this.iterations = processorOptions.iterations;
    this.next = currentFrame + sampleRate;
    this.state = 1;
  }

  process() {
    if (currentFrame >= this.next) {
      for (let i = 0; i < this.iterations; i++) this.state = Math.imul(this.state, 1664525) + 1013904223 | 0;
      this.next += sampleRate;
    }
    return true;
  }
}

registerProcessor('formant-qa-fractal-load', FractalLoad);
