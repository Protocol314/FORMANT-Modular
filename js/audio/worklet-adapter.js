/* M3 Worklet ports are individual Web Audio connections in catalog order. */
(function (root) {
  'use strict';
  const name = 'formant-m3-control';
  const url = root.document?.currentScript?.src;
  const prepared = new WeakMap();
  const ids = [
    'env-ad', 'env-adsr', 'env-multi', 'lfo', 'lfo-quadrature', 'sample-hold', 'slew',
    'env-follower', 'macro', 'comparator', 'logic-and', 'logic-or', 'logic-xor',
    'gate-delay', 'attenuverter', 'offset', 'add', 'multiply', 'minmax', 'clamp', 'map', 'switch',
    'random', 'chance', 'random-walk', 'clock-divider', 'bernoulli', 'clock', 'seq-step',
    'seq-probability', 'quantizer', 'transpose', 'arpeggiator', 'euclidean', 'note-input'
  ];
  const supported = new Set(ids);

  function prepare({native}, plan) {
    if (!plan.nodes.some(node => supported.has(node.moduleId) || root.FormantAdvanced?.supports(node.moduleId) ||
      root.FormantSamples?.supports(node.moduleId))) return;
    if (!native.audioWorklet) throw new Error('M3 모듈에는 AudioWorklet이 필요합니다.');
    if (!prepared.has(native)) {
      const script = url ?? new URL('js/audio/worklet-adapter.js', root.document.baseURI);
      const loading = native.audioWorklet.addModule(new URL('control-worklet.js', script).href)
        .catch(error => {
          prepared.delete(native);
          throw new Error('M3 제어 Worklet을 불러오지 못했습니다. ' + error.message);
        });
      prepared.set(native, loading);
    }
    return prepared.get(native);
  }

  function boundary(native, channels) {
    const gain = native.createGain();
    gain.channelCount = channels;
    gain.channelCountMode = 'explicit';
    gain.channelInterpretation = 'speakers';
    return gain;
  }

  function create(node, {native, tone, revision, connectedPorts, seed, bpm, period, noteEvents, parameterEvents = []}) {
    const numericNames = Object.keys(node.params).filter(id => id !== 'seed' && typeof node.params[id] === 'number');
    const slots = new Map(numericNames.map((id, index) => [id, 'p' + index]));
    const parameterData = Object.fromEntries(numericNames.map(id => [slots.get(id), node.params[id]]));
    const processorOptions = {
      moduleId: node.moduleId, params: node.params, state: node.state,
      inputKinds: node.inputs.map(port => port.type), outputCount: node.outputs.length,
      connected: node.inputs.map(port => connectedPorts?.has(port.id) ?? false),
      revision, numericNames, seed, bpm, period, nodeId:node.id,
      noteEvents: ['note-input', 'arpeggiator'].includes(node.moduleId) ? noteEvents : undefined,
      parameterEvents:parameterEvents.filter(event => !slots.has(event.name)),
    };
    const processor = tone.createAudioWorkletNode(name, {
      numberOfInputs: node.inputs.length,
      numberOfOutputs: node.outputs.length,
      outputChannelCount: node.outputs.map(port => port.channels),
      channelCount: 2, channelCountMode: 'max', parameterData, processorOptions,
    });
    for (const {name:id, value, frame} of parameterEvents) {
      const slot = slots.get(id);
      if (slot) processor.parameters.get(slot).setValueAtTime(value, frame / native.sampleRate);
    }
    const inputs = Object.fromEntries(node.inputs.map((port, index) => {
      const input = boundary(native, port.channels);
      input.connect(processor, 0, index);
      return [port.id, input];
    }));
    const outputs = Object.fromEntries(node.outputs.map((port, index) => {
      const output = boundary(native, port.channels);
      processor.connect(output, index);
      return [port.id, output];
    }));

    return {
      inputs, outputs,
      note(command, frame) {
        processor.port.postMessage({...command, revision, frame});
      },
      setParameter(id, value, time = native.currentTime) {
        const slot = slots.get(id);
        if (slot) {
          processor.parameters.get(slot).setValueAtTime(value, time);
        } else {
          processor.port.postMessage({type:'parameter', name:id, value, revision, frame:Math.ceil(time * native.sampleRate)});
        }
      },
      start(time) { processor.parameters.get('run').setValueAtTime(1, time); },
      stop(time) { processor.parameters.get('run').setValueAtTime(0, time); },
      dispose() {
        processor.port.postMessage({type:'dispose', revision});
        processor.port.close();
        processor.disconnect();
        for (const endpoint of Object.values(inputs)) endpoint.disconnect();
        for (const endpoint of Object.values(outputs)) endpoint.disconnect();
      },
    };
  }

  const factories = Object.freeze(Object.fromEntries(ids.map(id => [id, create])));
  root.FormantWorklet = Object.freeze({prepare, factories});
})(typeof window !== 'undefined' ? window : globalThis);
