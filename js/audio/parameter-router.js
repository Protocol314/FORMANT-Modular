/* Audio-rate bridges. The project compiler decides which conversion each edge needs. */
(function (root) {
  'use strict';

  const scriptUrl = root.document?.currentScript?.src;
  const registered = new WeakMap();
  const processor = 'formant-m3-parameter';

  function prepare({native}, plan) {
    const typeByNode = new Map(plan.nodes.map(node => [node.id, node.moduleId]));
    const nativeTypes = new Set(root.FORMANT_MODULES.filter(module => module.milestone === 'M2').map(module => module.id));
    const needsBridge = plan.connections.some(edge => {
      if (edge.voltage) return true;
      if (edge.kind === 'audio') return false;
      const nativeTarget = nativeTypes.has(typeByNode.get(edge.to.node));
      const staticSource = typeByNode.get(edge.from.node) === 'constant';
      if (edge.kind === 'cv' && nativeTarget && staticSource) return false;
      return edge.mapping || edge.adapter === 'gate-to-clock' || nativeTarget;
    });
    if (!needsBridge) return;
    if (!native.audioWorklet) throw new Error('AudioWorklet을 시작할 수 없어 오디오 레이트 제어를 사용할 수 없습니다.');
    if (registered.has(native)) return registered.get(native);
    const base = scriptUrl || new URL('js/audio/parameter-router.js', root.document.baseURI);
    const pending = native.audioWorklet.addModule(new URL('parameter-processor.js', base).href).catch(error => {
      registered.delete(native);
      throw error;
    });
    registered.set(native, pending);
    return pending;
  }

  function create({native, tone}, config, inputCount = 1, channels = [1], parameterData = {}) {
    const options = {
      numberOfInputs: inputCount, numberOfOutputs: channels.length, outputChannelCount: channels,
      channelCount: Math.max(...channels), channelCountMode: 'clamped-max',
      processorOptions: config, parameterData
    };
    const node = tone ? tone.createAudioWorkletNode(processor, options)
      : new root.AudioWorkletNode(native, processor, options);
    return {
      node,
      dispose() {
        node.port.postMessage(false);
        node.port.close();
        node.disconnect();
      }
    };
  }

  function transform(session, source, config, channels, parameterData) {
    const bridge = create(session, config, 1, channels, parameterData);
    source.connect(bridge.node);
    return bridge;
  }

  function map(session, output, edge) {
    const config = edge.voltage ? {kind:'voltage', ...edge.voltage}
      : edge.mapping ? {kind:'map', mapping:edge.mapping}
      : edge.adapter === 'gate-to-clock' ? {kind:'edge'} : null;
    if (!config) return {output, dispose() {}};
    const bridge = transform(session, output, config);
    return {output:bridge.node, dispose:bridge.dispose};
  }

  function bind(signal, param, channel = 0) {
    // Tone's documented input chain ends at the native AudioParam or input node.
    param.value = 0;
    let destination = param;
    while (destination.input) destination = destination.input;
    signal.connect(destination, channel);
  }

  root.FormantParameterRouter = Object.freeze({prepare, create, transform, map, bind});
})(typeof window === 'undefined' ? globalThis : window);
