import { createDelayLine, createSmoother, mix } from '../delay-line.mjs';

const octave = Math.LN2 / 12;

function transposedDelay(sampleRate, maxWindow, initialShift, initialWindow) {
  const maxDelay = Math.ceil(sampleRate * maxWindow) + 1;
  const leftDelay = createDelayLine(maxDelay);
  const rightDelay = createDelayLine(maxDelay);
  let shift = initialShift;
  let ratio = Math.exp(octave * shift);
  const smoothRatio = createSmoother(sampleRate, .015, ratio);
  const smoothWindow = createSmoother(sampleRate, .025, initialWindow * sampleRate);
  let phase = .5;

  const delay = {
    left: 0, right: 0,
    process(left, right, semitones, seconds, feedback) {
      if (semitones !== shift) {
        shift = semitones;
        ratio = Math.exp(octave * shift);
      }
      const window = smoothWindow(seconds * sampleRate);
      const second = phase < .5 ? phase + .5 : phase - .5;
      const delayA = 1 + phase * window;
      const delayB = 1 + second * window;
      // The swept heads read half a window apart and share a complementary Hann crossfade.
      const blend = .5 - .5 * Math.cos(2 * Math.PI * phase);
      delay.left = mix(leftDelay.read(delayB), leftDelay.read(delayA), blend);
      delay.right = mix(rightDelay.read(delayB), rightDelay.read(delayA), blend);
      leftDelay.write(left + feedback * delay.left);
      rightDelay.write(right + feedback * delay.right);
      phase += (1 - smoothRatio(ratio)) / window;
      if (phase < 0) phase += 1;
      if (phase >= 1) phase -= 1;
    },
  };
  return delay;
}

function pitchShift(sampleRate, initial) {
  const delay = transposedDelay(sampleRate, .3, initial.shift, initial.windowSize);
  const smoothFeedback = createSmoother(sampleRate, .015, initial.feedback);
  const smoothWet = createSmoother(sampleRate, .01, initial.wet);
  const kernel = {
    left: 0, right: 0,
    process(left, right, params) {
      delay.process(left, right, params.shift, params.windowSize, smoothFeedback(params.feedback));
      const wet = smoothWet(params.wet);
      kernel.left = mix(left, delay.left, wet);
      kernel.right = mix(right, delay.right, wet);
    },
  };
  return kernel;
}

function diffuser(frames, coefficient) {
  const line = createDelayLine(frames);
  return input => {
    const output = line.read(frames) - coefficient * input;
    line.write(input + coefficient * output);
    return output;
  };
}

function boundedFeedback(value) {
  const magnitude = Math.abs(value);
  if (magnitude < 1e-20) return 0;
  if (magnitude <= 1) return value;
  const excess = magnitude - 1;
  return Math.sign(value) * (1 + .5 * excess / (.5 + excess));
}

function shimmer(sampleRate, initial) {
  const frames = seconds => Math.max(1, Math.round(seconds * sampleRate));
  const m0 = frames(.0297), m1 = frames(.0371), m2 = frames(.0411), m3 = frames(.0437);
  const line0 = createDelayLine(m0), line1 = createDelayLine(m1);
  const line2 = createDelayLine(m2), line3 = createDelayLine(m3);
  const diffuseLeft1 = diffuser(frames(.0037), .58), diffuseLeft2 = diffuser(frames(.0127), .47);
  const diffuseRight1 = diffuser(frames(.0053), .58), diffuseRight2 = diffuser(frames(.0091), .47);
  const pitchWindow = .08;
  const pitch = transposedDelay(sampleRate, pitchWindow, initial.shift, pitchWindow);
  const smoothWet = createSmoother(sampleRate, .01, initial.wet);
  const smoothFeedback = createSmoother(sampleRate, .025, initial.feedback);
  const loss = (frames, seconds) => Math.exp(-Math.LN10 * 3 * frames / (seconds * sampleRate));
  let decay = initial.decay;
  let g0 = loss(m0, decay), g1 = loss(m1, decay), g2 = loss(m2, decay), g3 = loss(m3, decay);
  const smoothG0 = createSmoother(sampleRate, .04, g0), smoothG1 = createSmoother(sampleRate, .04, g1);
  const smoothG2 = createSmoother(sampleRate, .04, g2), smoothG3 = createSmoother(sampleRate, .04, g3);
  const damping = 1 - Math.exp(-2 * Math.PI * Math.min(5200, sampleRate * .35) / sampleRate);
  let a = 0, b = 0, c = 0, d = 0;

  const kernel = {
    left: 0, right: 0,
    process(left, right, params) {
      if (params.decay !== decay) {
        decay = params.decay;
        g0 = loss(m0, decay); g1 = loss(m1, decay); g2 = loss(m2, decay); g3 = loss(m3, decay);
      }
      const read0 = line0.read(m0), read1 = line1.read(m1);
      const read2 = line2.read(m2), read3 = line3.read(m3);
      a += damping * (read0 - a); b += damping * (read1 - b);
      c += damping * (read2 - c); d += damping * (read3 - d);
      pitch.process((a + c) * .5, (b + d) * .5, params.shift, pitchWindow, 0);

      // Each signed mixing row and each pitch tap is bounded by a convex combination.
      const feedback = smoothFeedback(params.feedback);
      const feedLeft = .3 * diffuseLeft2(diffuseLeft1(left));
      const feedRight = .3 * diffuseRight2(diffuseRight1(right));
      line0.write(feedLeft + smoothG0(g0) * boundedFeedback(mix(.78 * a + .22 * b, pitch.left, feedback)));
      line1.write(feedRight + smoothG1(g1) * boundedFeedback(mix(.78 * b - .22 * c, pitch.right, feedback)));
      line2.write(feedLeft + smoothG2(g2) * boundedFeedback(mix(.78 * c + .22 * d, pitch.right, feedback)));
      line3.write(feedRight + smoothG3(g3) * boundedFeedback(mix(.78 * d - .22 * a, -pitch.left, feedback)));

      const wet = smoothWet(params.wet);
      kernel.left = mix(left, (read0 + read2) * .5, wet);
      kernel.right = mix(right, (read1 + read3) * .5, wet);
    },
  };
  return kernel;
}

export const pitchKernels = Object.freeze({
  'pitch-shift': pitchShift,
  'reverb-shimmer': shimmer,
});
