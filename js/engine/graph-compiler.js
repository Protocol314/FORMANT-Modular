/* Compile a validated patch into an audio-independent execution plan. */
(function (root) {
  'use strict';

  const voltsPerUnit = 5;
  const pitchReference = 60;
  const gateHigh = 2;
  const gateLow = .5;

  function voltageProfile(port) {
    if (port.type === 'pitch' && port.unit === 'midi') {
      return {kind:'pitch', unit:'V/oct', label:'1 V/oct · 0 V = C4', reference:pitchReference};
    }
    if (port.type === 'gate' || port.type === 'clock') {
      return {kind:port.type, unit:'V', label:'0 / +5 V', high:gateHigh, low:gateLow, scale:voltsPerUnit};
    }
    if (port.unit === 'volts') {
      return {kind:'cv', unit:'V', label:port.id === 'fm' ? '선형 FM · 100 Hz/V' : '전압 CV'};
    }
    if (port.unit === 'normalized' || (port.type === 'audio' && port.unit === 'amplitude')) {
      return {kind:port.type, unit:'V', label:'5 V / 단위값', scale:voltsPerUnit};
    }
    return null;
  }

  function voltageRoute(output, input) {
    if (output.channels !== 1 || input.channels !== 1) return null;
    if (input.unit === 'volts' && input.id === 'fm') {
      if (output.unit === 'volts') return {scale:1, offset:0};
      if (output.unit === 'normalized' || output.type === 'audio') return {scale:voltsPerUnit, offset:0};
    }
    if (output.unit !== 'volts') return null;
    if (input.type === 'pitch' && input.unit === 'midi') return {scale:12, offset:pitchReference};
    if (input.type === 'gate' || input.type === 'clock') return {scale:1, offset:0, high:gateHigh, low:gateLow};
    if (input.type === 'cv' && input.unit === 'normalized') return {scale:1 / voltsPerUnit, offset:0};
    return null;
  }

  function channelPolicy(output, input) {
    const sourceChannels = output.channels, targetChannels = input.channels;
    if (output.type === 'audio' && input.type === 'audio') {
      if (![1, 2].includes(sourceChannels) || ![1, 2].includes(targetChannels)) return null;
    } else if (sourceChannels !== 1 || targetChannels !== 1) {
      return null;
    }
    let mode = 'direct';
    if (sourceChannels < targetChannels) mode = 'mono-to-stereo';
    if (sourceChannels > targetChannels) mode = 'stereo-to-mono';
    return { sourceChannels, targetChannels, mode };
  }

  function freeze(value) {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }

  const islandTypes = new Set(['mixer', 'delay-mod', 'allpass']);
  const MAX_ISLAND_NODES = 8;

  function components(ids, next) {
    const groups = [], stack = [], active = new Set(), ranks = new Map(), lows = new Map();
    function visit(id) {
      const rank = ranks.size;
      ranks.set(id, rank);
      lows.set(id, rank);
      stack.push(id);
      active.add(id);
      for (const target of next.get(id)) {
        if (!ranks.has(target)) {
          visit(target);
          lows.set(id, Math.min(lows.get(id), lows.get(target)));
        } else if (active.has(target)) lows.set(id, Math.min(lows.get(id), ranks.get(target)));
      }
      if (lows.get(id) === rank) {
        const group = [];
        let member;
        do {
          member = stack.pop();
          active.delete(member);
          group.push(member);
        } while (member !== id);
        groups.push(group.sort());
      }
    }
    for (const id of ids) if (!ranks.has(id)) visit(id);
    return groups;
  }

  function schedule(patch, connections = patch.connections) {
    const byId = new Map(patch.nodes.map(node => [node.id, node]));
    const ids = [...byId.keys()].sort();
    const full = new Map(ids.map(id => [id, new Set()]));
    for (const edge of connections) full.get(edge.from.node).add(edge.to.node);

    const cutEdges = new Set();
    const islands = [];
    for (const members of components(ids, full)) {
      if (members.length === 1 && !full.get(members[0]).has(members[0])) continue;
      const set = new Set(members);
      const internal = connections.filter(edge => set.has(edge.from.node) && set.has(edge.to.node));
      const delays = members.filter(id => byId.get(id).moduleId === 'delay-mod');
      const edgeNames = internal.map(edge => edge.id).filter(Boolean).sort();
      const name = members.join(', ') + (edgeNames.length ? ' (' + edgeNames.join(', ') + ')' : '');
      if (members.length > MAX_ISLAND_NODES || members.some(id => !islandTypes.has(byId.get(id).moduleId)) ||
          internal.some(edge => edge.kind !== 'audio')) {
        throw new Error('순환 연결이 지원되는 단일 DSP 영역을 벗어났습니다. ' + name);
      }
      const invalidMacro = patch.macros?.some(macro => macro.targets.some(target =>
        delays.includes(target.node) && target.param === 'wet' && target.min !== 1));
      if (!delays.length || delays.some(id => byId.get(id).params.wet !== 1) || invalidMacro) {
        throw new Error('순환 연결에는 wet 100%로 고정한 Modulated Delay가 필요합니다. ' + name);
      }
      for (const edge of internal) if (delays.includes(edge.to.node)) cutEdges.add(edge);
      islands.push({members, delays, edges:internal.map(edge => edge.id).sort()});
    }

    const next = new Map(ids.map(id => [id, new Set()]));
    const indegree = new Map(ids.map(id => [id, 0]));
    for (const edge of connections) {
      if (cutEdges.has(edge)) continue;
      const targets = next.get(edge.from.node);
      if (targets.has(edge.to.node)) continue;
      targets.add(edge.to.node);
      indegree.set(edge.to.node, indegree.get(edge.to.node) + 1);
    }
    const ready = ids.filter(id => indegree.get(id) === 0), order = [];
    while (ready.length) {
      const id = ready.shift();
      order.push(id);
      for (const target of next.get(id)) {
        const remaining = indegree.get(target) - 1;
        indegree.set(target, remaining);
        if (remaining === 0) ready.push(target);
      }
      ready.sort();
    }
    if (order.length !== ids.length) throw new Error('순환 연결에 0 지연 경로가 남아 있습니다.');
    islands.sort((a, b) => a.members[0] < b.members[0] ? -1 : 1);
    return {order, islands: islands.map(({members, delays, edges}) => ({
      order: order.filter(id => members.includes(id)), delays, edges,
    }))};
  }

  function build(patch, getModule, resolvePort, revision) {
    const patchNodes = new Map(patch.nodes.map(node => [node.id, node]));
    const ids = [...patchNodes.keys()].sort();
    const upstream = new Map(ids.map(id => [id, new Set()]));
    const downstream = new Map(ids.map(id => [id, new Set()]));
    for (const edge of patch.connections) {
      upstream.get(edge.to.node).add(edge.from.node);
      downstream.get(edge.from.node).add(edge.to.node);
    }

    const {order, islands} = schedule(patch);

    const outputs = ids.filter(id => patchNodes.get(id).moduleId === 'output');
    const reachable = new Set(), pending = outputs.slice();
    while (pending.length) {
      const id = pending.pop();
      if (reachable.has(id)) continue;
      reachable.add(id);
      pending.push(...upstream.get(id));
    }

    const nodes = order.map(id => {
      const node = patchNodes.get(id);
      const descriptor = getModule(node.moduleId);
      const projectPort = port => {
        const { label, formula, unitResolution, ...contract } = resolvePort(node, port);
        const voltage = voltageProfile(contract);
        return voltage ? { ...contract, voltage } : contract;
      };
      return {
        id, moduleId: node.moduleId, params: node.params, state: node.state,
        inputs: descriptor.inputs.map(projectPort), outputs: descriptor.outputs.map(projectPort)
      };
    });
    const byId = new Map(nodes.map(node => [node.id, node]));
    const edges = new Map(patch.connections.map(edge => [edge.id, edge]));
    const connections = [...edges.keys()].sort().map(id => {
      const edge = edges.get(id);
      const output = byId.get(edge.from.node).outputs.find(port => port.id === edge.from.port);
      const input = byId.get(edge.to.node).inputs.find(port => port.id === edge.to.port);
      const channel = channelPolicy(output, input), voltage = voltageRoute(output, input);
      return voltage ? { ...edge, channelPolicy:channel, voltage } : { ...edge, channelPolicy:channel };
    });

    const index = neighbors => Object.fromEntries(ids.map(id => [id, [...neighbors.get(id)].sort()]));
    const plan = {
      schemaVersion: patch.schemaVersion, revision, patchId: patch.id,
      bpm: patch.bpm, key: patch.key, seed: patch.seed,
      order, islands, upstream: index(upstream), downstream: index(downstream),
      outputs, activeNodeIds: order.filter(id => reachable.has(id)), nodes, connections,
      macros: patch.macros, assets: patch.assets, performance: patch.performance
    };
    return freeze(JSON.parse(JSON.stringify(plan)));
  }

  root.FormantGraphCompiler = Object.freeze({ build, channelPolicy, schedule, voltageProfile, voltageRoute });
})(typeof window !== 'undefined' ? window : globalThis);
