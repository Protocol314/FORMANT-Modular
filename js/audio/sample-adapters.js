/* Local decoded sample buffers and deterministic stereo Worklet processing. */
(function (root) {
  'use strict';

  function boundary(native, channels) {
    const node = native.createGain();
    node.channelCount = channels;
    node.channelCountMode = 'explicit';
    node.channelInterpretation = 'speakers';
    return node;
  }

  function create(node, {native, tone, revision, connectedPorts, assets, seed, parameterEvents = []}) {
    const needsAsset = node.moduleId === 'sampler' || node.state?.sourceMode === 'asset';
    const asset = needsAsset ? assets?.get(node.state?.assetRef) : null;
    if (needsAsset && !asset) throw new Error('오디오 자산을 연결하세요. ' + node.id);

    const spec = root.FORMANT_MODULES.find(module => module.id === node.moduleId);
    const numericNames = spec.parameters.filter(param => param.type === 'number').map(param => param.id);
    const slots = new Map(numericNames.map((id, index) => [id, 'p' + index]));
    const parameterData = Object.fromEntries(numericNames.map(id => [slots.get(id), node.params[id]]));
    const loopEvents = parameterEvents.filter(event => event.name === 'loop').sort((a,b) => a.frame - b.frame);
    const processor = tone.createAudioWorkletNode('formant-m6-sample', {
      numberOfInputs: node.inputs.length, numberOfOutputs: 1, outputChannelCount: [2],
      channelCount: 2, channelCountMode: 'max', parameterData,
      processorOptions: {moduleId:node.moduleId, nodeId:node.id, seed, state:node.state, params:node.params,
        numericNames, revision, loopEvents, connected:node.inputs.map(port => connectedPorts.has(port.id)),
        asset:asset ? {sampleRate:asset.sampleRate, channels:asset.channels, metadata:{rootNote:asset.metadata?.rootNote}} : null},
    });
    const run = processor.parameters.get('run'), excite = processor.parameters.get('excite');
    const inputs = {};
    const output = boundary(native, 2);

    function dispose() {
      processor.port.postMessage({type:'dispose', revision});
      processor.port.close();
      processor.disconnect();
      for (const input of Object.values(inputs)) input.disconnect();
      output.disconnect();
    }

    try {
      for (const {name, value, frame} of parameterEvents) {
        const slot = slots.get(name);
        if (slot) processor.parameters.get(slot).setValueAtTime(value, frame / native.sampleRate);
      }
      node.inputs.forEach((port, index) => {
        const input = boundary(native, port.channels);
        inputs[port.id] = input;
        input.connect(processor, 0, index);
      });
      processor.connect(output);
    } catch (error) {
      dispose();
      throw error;
    }

    return {
      inputs, outputs:{out:output}, dispose,
      setParameter(name, value, time = native.currentTime) {
        const slot = slots.get(name);
        if (slot) processor.parameters.get(slot).setValueAtTime(value, time);
        else processor.port.postMessage({type:'parameter', name, value, revision, frame:Math.ceil(time * native.sampleRate)});
      },
      start(time) {
        run.setValueAtTime(1, time);
        excite.setValueAtTime(1, time);
      },
      stopSource(time) { excite.setValueAtTime(0, time); },
      stop(time) {
        excite.setValueAtTime(0, time);
        run.setValueAtTime(0, time);
      },
    };
  }

  const factories = Object.freeze({
    sampler:(node, session) => root.FormantPatchState.isPiano(node) ? root.FormantPiano.create(node, session) : create(node, session),
    granular:create,
  });
  root.FormantSamples = Object.freeze({factories, supports:id => Object.hasOwn(factories, id)});
})(typeof window !== 'undefined' ? window : globalThis);
