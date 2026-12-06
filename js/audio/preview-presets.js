/* M2 playable examples. The 30 design presets remain in presets-data.js. */
(function (root) {
  'use strict';
  const core = root.FormantCore;

  function preview(id, name, subtitle, genre, description, definitions, cables, options = {}) {
    const nodes = definitions.map(([instance, moduleId, params], index) => {
      const x = 40 + (index % 4) * 250;
      const y = 40 + Math.floor(index / 4) * 405;
      const node = core.createNode(moduleId, instance, x, y);
      Object.assign(node.params, params);
      return node;
    });
    const patch = {
      schemaVersion: core.VERSION, id: 'patch-' + id, name, presetId: id,
      bpm: 60, key: options.key ?? 'A minor', seed: options.seed ?? 2002,
      nodes, connections: [], macros: options.macros ?? []
    };
    for (const [source, port, target, input] of cables) {
      const from = {node:source, port}, to = {node:target, port:input};
      const check = core.connectionCheck(patch, from, to);
      if (!check.valid) throw new Error(id + ': ' + check.error);
      const {valid, ...contract} = check;
      patch.connections.push({id:'edge-' + (patch.connections.length + 1), from, to, ...contract});
    }
    return {
      id, name, subtitle, genre, genreLabel: 'M2 오디오', description,
      bpm: patch.bpm, key: patch.key, tags: ['M2', 'drone'], difficulty: 'beginner',
      guide: ['재생을 눌러 실제 신호를 들어보세요.', '매크로를 움직이거나 케이블을 편집하며 변화를 확인해 보세요.'],
      patch
    };
  }

  const linear = (id, name, node, param, min, max) => ({
    id, name, value:.5, targets:[{node, param, min, max, curve:'linear'}]
  });

  root.FORMANT_AUDIO_PRESETS = [
    preview('m2-harmonic-drift', 'Harmonic Drift', '천천히 겹치는 삼각파', 'ambient',
      '두 삼각파가 좌우로 퍼지고, 코러스와 잔향을 거쳐 부드럽게 이어지는 지속음입니다.',
      [
        ['low', 'osc-triangle', {frequency:110, volume:-16}],
        ['high', 'osc-triangle', {frequency:164.814, volume:-22}],
        ['sum', 'mixer', {master:.85}],
        ['air', 'filter-lowpass', {frequency:1250, q:.7}],
        ['motion', 'chorus', {rate:.4, depth:.35, delayTime:5, wet:.25}],
        ['space', 'reverb', {decay:4, preDelay:.025, wet:.25}],
        ['safety', 'limiter', {threshold:-4}],
        ['main', 'output', {volume:-8}],
        ['trace', 'scope', {}],
        ['bands', 'spectrum', {}]
      ], [
        ['low','out','sum','in1'], ['high','out','sum','in2'], ['sum','out','air','in'],
        ['air','out','motion','in'], ['motion','out','space','in'], ['space','out','safety','in'],
        ['safety','out','main','in'], ['safety','out','trace','in'], ['safety','out','bands','in']
      ], {
        macros:[
          linear('brightness','밝기','air','frequency',350,2150),
          linear('space','공간','space','wet',.05,.45),
          linear('motion','움직임','motion','depth',.05,.65),
          linear('level','존재감','main','volume',-14,-2)
        ]
      }),
    preview('m2-low-ember', 'Low Ember', '톱니파와 노이즈의 어두운 결', 'dark-ambient',
      '낮은 톱니파와 작은 노이즈를 섞고, 로우패스와 교차 딜레이로 거친 잔향을 만듭니다.',
      [
        ['osc', 'osc-saw', {frequency:65.406, volume:-12}],
        ['grain', 'noise', {volume:-30, seed:7889}],
        ['sum', 'mixer', {level1:.7, level2:.45, master:.8}],
        ['cut', 'filter-lowpass', {frequency:740, q:.85}],
        ['echo', 'delay-pingpong', {time:.4, feedback:.3, wet:.28}],
        ['balance', 'vca', {gain:.6}],
        ['main', 'output', {volume:-8}]
      ], [
        ['osc','out','sum','in1'], ['grain','out','sum','in2'], ['sum','out','cut','in'],
        ['cut','out','echo','in'], ['echo','out','balance','in'], ['balance','out','main','in']
      ], {
        key:'C minor', seed:9332,
        macros:[
          linear('brightness','밝기','cut','frequency',180,1300),
          linear('echo','잔향','echo','wet',.06,.5),
          linear('feedback','반복','echo','feedback',.1,.5),
          linear('level','존재감','balance','gain',.3,.9)
        ]
      })
  ];
})(typeof window !== 'undefined' ? window : globalThis);
