/* Real OfflineAudioContext fixtures for M3 Worklet frame timing. */
(function (root) {
  'use strict';
  const standardRate = 48000;
  const boundaryFrames = [127, 128, 255, 256];

  function near(actual, expected, label, tolerance = 2e-6) {
    if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
      throw new Error('M3 Worklet ' + label + ': ' + actual + ', expected ' + expected);
    }
  }

  function gate(length, pulses) {
    const samples = new Float32Array(length);
    for (const [frame, width] of pulses) samples.fill(1, frame, frame + width);
    return samples;
  }

  root.runFormantWorkletTiming = async function () {
    const api = root.Tone;
    const descriptors = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
    const script = new URL('js/audio/control-worklet.js', root.document.baseURI);
    let renders = 0;

    async function render(moduleId, settings, inputSignals, {
      sampleRate = standardRate, length = 768, automate
    } = {}) {
      const descriptor = descriptors.get(moduleId);
      const params = {...root.FormantCore.createNode(moduleId, 'timing').params, ...settings};
      const numericNames = Object.keys(params).filter(name => typeof params[name] === 'number');
      const parameterData = Object.fromEntries(numericNames.map((name, i) => ['p' + i, params[name]]));
      const native = api.createOfflineAudioContext(2, length, sampleRate);
      const tone = new api.OfflineContext(native);
      const sources = [];
      let processor, merger;
      try {
        await native.audioWorklet.addModule(script.href);
        processor = tone.createAudioWorkletNode('formant-m3-control', {
          numberOfInputs: descriptor.inputs.length,
          numberOfOutputs: descriptor.outputs.length,
          outputChannelCount: descriptor.outputs.map(port => port.channels),
          channelCount:2, channelCountMode:'max', parameterData,
          processorOptions: {
            moduleId, params, numericNames, revision:1,
            inputKinds:descriptor.inputs.map(port => port.type),
            outputCount:descriptor.outputs.length,
            connected:descriptor.inputs.map((_, index) => Boolean(inputSignals[index]))
          }
        });
        processor.parameters.get('run').setValueAtTime(1, 0);
        automate?.(processor.parameters, sampleRate);
        for (const [port, signal] of inputSignals.entries()) {
          if (!signal) continue;
          const channels = Array.isArray(signal) ? signal : [signal];
          const buffer = native.createBuffer(channels.length, length, sampleRate);
          channels.forEach((samples, channel) => buffer.copyToChannel(samples, channel));
          const source = native.createBufferSource();
          source.buffer = buffer;
          source.connect(processor, 0, port);
          source.start(0);
          sources.push(source);
        }
        merger = native.createChannelMerger(2);
        processor.connect(merger, 0, 0);
        merger.connect(native.destination);
        const pcm = await native.startRendering();
        near(pcm.length, length, moduleId + ' PCM frame count', 0);
        renders++;
        return pcm.getChannelData(0);
      } finally {
        for (const source of sources) source.disconnect();
        merger?.disconnect();
        if (processor) {
          processor.port.close();
          processor.disconnect();
        }
        tone.dispose();
      }
    }

    for (const frame of boundaryFrames) {
      const input = gate(768, [[frame, 1]]);
      const ad = await render('env-ad', {attack:.001, decay:.005, peak:1, curve:'linear'}, [input]);
      near(ad[frame - 1], 0, 'AD sample before trigger ' + frame);
      near(ad[frame], 1 / 48, 'AD trigger ' + frame);
      near(ad[frame + 1], 2 / 48, 'AD survives one-sample trigger ' + frame);
      near(ad[frame + 47], 1, 'AD peak frame ' + frame);
      near(ad[frame + 287], 0, 'AD decay endpoint ' + frame);

      const adsr = await render('env-adsr', {attack:.001, decay:.005, sustain:.6, release:.005}, [input]);
      near(adsr[frame - 1], 0, 'ADSR sample before trigger ' + frame);
      near(adsr[frame], 1 / 48, 'ADSR trigger ' + frame);
      near(adsr[frame + 1], (1 - 1 / 240) / 48, 'ADSR releases on next frame ' + frame);
      near(adsr[frame + 240], 0, 'ADSR release endpoint ' + frame);
    }

    const changing = Float32Array.from({length:768}, (_, frame) => frame / 768);
    const hold = await render('sample-hold', {initial:-.2, glide:0}, [changing, gate(768, [[127, 4], [256, 1]])]);
    near(hold[126], -.2, 'S/H initial');
    for (let i = 127; i < 256; i++) near(hold[i], changing[127], 'S/H held frame ' + i);
    for (let i = 256; i < 768; i++) near(hold[i], changing[256], 'S/H relatched frame ' + i);
    const unpatched = await render('sample-hold', {initial:.35, glide:0}, [null, gate(768, [[128, 1]])]);
    near(unpatched[128], .35, 'S/H unpatched CV keeps initial');

    const step = new Float32Array(768);
    step.fill(1, 128, 256);
    const slew = await render('slew', {rise:.001, fall:.002}, [step]);
    near(slew[127], 0, 'slew sample before step');
    near(slew[128], 1 - Math.exp(-1 / 48), 'slew first step sample');
    near(slew[175], 1 - Math.exp(-1), 'slew rise time constant');
    near(slew[351], slew[255] * Math.exp(-1), 'slew fall time constant');

    const opposites = [new Float32Array(768).fill(.5), new Float32Array(768).fill(-.5)];
    const follower = await render('env-follower', {attack:.001, release:.01, sensitivity:1}, [opposites]);
    near(follower[47], .5 * (1 - Math.exp(-1)), 'stereo follower peak survives opposite input phase');

    const delayed = await render('gate-delay', {time:.001, changeMode:'nextGate'}, [gate(768, [[127, 3], [256, 1]])]);
    const gateFrames = [];
    for (let i = 0; i < delayed.length; i++) if (delayed[i] >= .5) gateFrames.push(i);
    if (gateFrames.join(',') !== '175,176,177,304') throw new Error('M3 delayed gate frames: ' + gateFrames);

    const modulated = await render('offset', {value:.125}, [new Float32Array(768).fill(.125)], {
      automate(parameters, rate) {
        const offset = parameters.get('p0');
        offset.setValueAtTime(.625, 127 / rate);
        offset.setValueAtTime(-.375, 129 / rate);
      }
    });
    near(modulated[126], .25, 'a-rate constant before event');
    near(modulated[127], .75, 'a-rate event on last frame');
    near(modulated[128], .75, 'a-rate value across block');
    near(modulated[129], -.25, 'a-rate event inside next block');
    near(modulated[512], -.25, 'a-rate constant block after event');

    const lfoSettings = {frequency:10, offset:.4, depth:.6, phase:0, shape:'sine'};
    const reset = await render('lfo', lfoSettings, [gate(768, [[127, 1], [256, 1]])]);
    near(reset[127], .4, 'LFO reset on last frame');
    near(reset[256], .4, 'LFO reset on first frame');
    near(reset[257], .4 + .6 * Math.sin(2 * Math.PI * 10 / standardRate), 'LFO next sample after reset');

    const slowRate = 8000, periodFrames = slowRate * 20;
    const slow = await render('lfo', {...lfoSettings, frequency:.05, offset:0, depth:1}, [], {
      sampleRate:slowRate, length:periodFrames + 1
    });
    near(slow[periodFrames / 4], 1, '0.05 Hz LFO first quarter');
    near(slow[periodFrames * 3 / 4], -1, '0.05 Hz LFO third quarter');
    near(slow[periodFrames], slow[0], '0.05 Hz LFO full period');

    return {renders, boundaryFrames, gateFrames, sampleRate:standardRate, slowLfoPeriodSeconds:20, slowLfoPeriodFrames:periodFrames};
  };
})(window);
