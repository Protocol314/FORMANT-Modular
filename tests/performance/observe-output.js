/* Inspect actual Web Audio output on the render thread without retaining PCM. */
class ObserveOutput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.nextFrame = null;
    this.nextReport = currentFrame + sampleRate * 10;
    this.silentRun = 0;
    this.report = {start: currentFrame, end: currentFrame, quantumMin: Infinity, quantumMax: 0,
      blocks: 0, gaps: 0, silentBlocks: 0, longestSilentFrames: 0, nonfiniteSamples: 0, peak: 0};
  }

  process(inputs, outputs) {
    const frames = outputs[0][0].length;
    const stats = this.report;
    if (this.nextFrame !== null && this.nextFrame !== currentFrame) stats.gaps++;
    this.nextFrame = currentFrame + frames;
    stats.quantumMin = Math.min(stats.quantumMin, frames);
    stats.quantumMax = Math.max(stats.quantumMax, frames);
    stats.blocks++;
    let peak = 0;
    for (const channel of inputs[0]) {
      for (let index = 0; index < frames; index++) {
        const sample = channel[index];
        if (Number.isFinite(sample)) peak = Math.max(peak, Math.abs(sample));
        else stats.nonfiniteSamples++;
      }
    }
    stats.peak = Math.max(stats.peak, peak);
    if (peak < 1e-7) {
      stats.silentBlocks++;
      this.silentRun += frames;
      stats.longestSilentFrames = Math.max(this.silentRun, stats.longestSilentFrames);
    } else this.silentRun = 0;
    if (this.nextFrame >= this.nextReport) {
      stats.end = this.nextFrame;
      this.port.postMessage(stats);
      this.nextReport += sampleRate * 10;
    }
    return true;
  }
}

registerProcessor('formant-qa-output-observer', ObserveOutput);
