/* Stereo AudioWorklet boundary for M5 modules and compiled feedback islands. */
(function (root) {
  'use strict';

  const ids = ['osc-wavetable', 'filter-ladder', 'filter-comb', 'delay-mod',
    'allpass', 'reverb-shimmer', 'wavefolder', 'pitch-shift'];
  const supported = new Set(ids);
  const noop = () => {};

  function boundary(native, channels) {
    const node = native.createGain();
    node.channelCount = channels;
    node.channelCountMode = 'explicit';
    node.channelInterpretation = 'speakers';
    return node;
  }

  function build(nodes, {native, tone, revision, parameters}, connectedPorts, delays = [], connections = []) {
    const indexById = new Map(nodes.map((node, index) => [node.id, index]));
    const inside = new Map(connections.map(edge => [edge.to.node + ':' + edge.to.port, indexById.get(edge.from.node)]));
    const catalog = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
    const inputs = [], outputs = nodes.map(node => node.outputs[0]);
    const records = nodes.map(node => {
      const {id, moduleId, params} = node;
      const audio = [], controls = [];
      for (const port of node.inputs) {
        const source = inside.get(id + ':' + port.id);
        const index = source === undefined ? inputs.push({id, port}) - 1 : undefined;
        if (port.type === 'audio') {
          const level = moduleId === 'mixer' ? 'level' + port.id.slice(2) : undefined;
          audio.push({source, index, level});
        } else if (connectedPorts.get(id).has(port.id)) {
          const {min, max} = catalog.get(moduleId).parameters.find(param => param.id === port.parameter);
          const scaled = (moduleId === 'delay-mod' && port.id === 'depth') || moduleId === 'wavefolder';
          controls.push({index, parameter:port.parameter, min, max,
            transform:scaled ? 'normalized-range' : port.transform});
        }
      }
      return {moduleId, params, audio, controls, delayed:delays.includes(id), edits:parameters?.get(id)};
    });

    const processor = tone.createAudioWorkletNode('formant-m5-advanced', {
      numberOfInputs: inputs.length, numberOfOutputs: outputs.length,
      outputChannelCount: outputs.map(port => port.channels),
      channelCount: 2, channelCountMode: 'max', processorOptions: {records, revision},
    });
    const run = processor.parameters.get('run');
    const boundaries = [];
    const adapters = new Map(nodes.map(({id}, index) => [id, {
      inputs: {}, outputs: {}, dispose: noop,
      setParameter(name, value, time = native.currentTime) {
        processor.port.postMessage({type:'parameter', node:index, revision, name, value,
          frame:Math.ceil(time * native.sampleRate)});
      },
    }]));
    const shared = adapters.get(nodes[0].id);
    shared.start = time => run.setValueAtTime(1, time);
    shared.stop = time => run.setValueAtTime(0, time);
    shared.dispose = () => {
      processor.port.postMessage({type:'dispose', revision});
      processor.port.close();
      processor.disconnect();
      for (const entry of boundaries) entry.disconnect();
    };
    try {
      inputs.forEach(({id, port}, index) => {
        const entry = boundary(native, port.channels);
        boundaries.push(entry);
        entry.connect(processor, 0, index);
        adapters.get(id).inputs[port.id] = entry;
      });
      outputs.forEach((port, index) => {
        const entry = boundary(native, port.channels);
        boundaries.push(entry);
        processor.connect(entry, index);
        adapters.get(nodes[index].id).outputs[port.id] = entry;
      });
    } catch (error) {
      shared.dispose();
      throw error;
    }
    return adapters;
  }

  function single(node, session) {
    const connected = new Map([[node.id, session.connectedPorts]]);
    const parameters = new Map([[node.id, session.parameterEvents]]);
    return build([node], {...session, parameters}, connected).get(node.id);
  }

  root.FormantAdvanced = Object.freeze({
    factories: Object.freeze(Object.fromEntries(ids.map(id => [id, single]))),
    supports: id => supported.has(id),
    build,
  });
})(typeof window !== 'undefined' ? window : globalThis);
