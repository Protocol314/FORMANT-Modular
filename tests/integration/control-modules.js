/* Check each M3/M4 adapter through its real offline Worklet and catalog port order. */
(function (root) {
  'use strict';
  const sampleRate = 8000;
  const stopFrame = 512;
  const restartFrame = 640;
  const length = restartFrame + stopFrame;
  const pulse = (frame, width = 1) => i => Number(i >= frame && i < frame + width);
  const clock = frame => Number(frame % 64 === 0);
  const steps = [60, 64].map(pitch => ({pitch, velocity:1, enabled:true, tie:false}));

  // Each expectation contains a frame followed by the output ports in catalog order.
  const fixtures = {
    'env-ad': {params:{attack:.001, decay:.005, curve:'linear'}, inputs:{gate:pulse(127)},
      expected:[[126,0],[127,.125],[134,1],[174,0]]},
    'env-adsr': {params:{attack:.001, decay:.005, release:.005}, inputs:{gate:pulse(127,16)},
      expected:[[126,0],[127,.125],[134,1],[182,0]]},
    'env-multi': {params:{duration:.01, depth:.5}, inputs:{gate:pulse(127)},
      state:{shape:[{time:0,value:0},{time:.5,value:1},{time:1,value:0}]},
      expected:[[127,0],[147,.25],[167,.5],[207,0]]},
    lfo:{params:{frequency:10, depth:.5, offset:.25}, inputs:{reset:pulse(127)},
      expected:[[0,.25],[127,.25],[327,.75]]},
    'lfo-quadrature':{params:{frequency:10, depth:.5, offset:.5}, inputs:{reset:pulse(127)},
      expected:[[127,.5,1,.5,0],[327,1,.5,0,.5]]},
    'sample-hold':{params:{initial:-.25}, inputs:{in:frame=>frame/256, gate:pulse(128)},
      expected:[[127,-.25],[128,.5],[511,.5]]},
    slew:{params:{rise:.001,fall:.002}, inputs:{in:pulse(128,8)},
      expected:[[127,0],[135,1-Math.exp(-1)],[151,(1-Math.exp(-1))*Math.exp(-1)]]},
    'env-follower':{params:{attack:.001,release:.002}, inputs:{in:[()=>.25,()=>-.5]},
      expected:[[7,.5*(1-Math.exp(-1))],[511,.5]]},
    macro:{params:{value:.25,smoothing:.001},inputs:{in:()=>1}, expected:[[7,1-.75*Math.exp(-1)],[511,1]]},
    random:{params:{min:.25,max:.75}, inputs:{gate:pulse(127,16)}, expected:[[126,.25]],
      range:[.25,.75], holds:[[127,511]]},
    chance:{params:{probability:0}, inputs:{gate:pulse(127,4),probability:pulse(127)},
      expected:[[126,0],[127,1],[130,1],[131,0]]},
    'random-walk':{params:{step:.25,glide:0}, inputs:{gate:pulse(127,16)}, expected:[[126,.5]],
      range:[.25,.75], holds:[[127,511]]},
    comparator:{params:{threshold:.5,hysteresis:.2}, inputs:{in:frame=>frame===127?.75:frame===255?.25:.5},
      expected:[[126,0],[127,1],[254,1],[255,0]]},
    'logic-and':{inputs:{a:pulse(127,2),b:pulse(128,2)}, expected:[[126,0],[127,0],[128,1],[129,0]]},
    'logic-or':{inputs:{a:pulse(127,2),b:pulse(128,2)}, expected:[[126,0],[127,1],[128,1],[129,1],[130,0]]},
    'logic-xor':{inputs:{a:pulse(127,2),b:pulse(128,2)}, expected:[[126,0],[127,1],[128,0],[129,1]]},
    'gate-delay':{params:{time:.001}, inputs:{gate:pulse(127,3)}, expected:[[134,0],[135,1],[137,1],[138,0]]},
    'clock-divider':{params:{division:2,offset:1,width:.001}, inputs:{clock},
      expected:[[0,0],[63,0],[64,1],[71,1],[72,0],[128,0],[192,1]]},
    bernoulli:{inputs:{gate:pulse(127,4),probability:pulse(127)},
      expected:[[126,0,0],[127,0,1],[130,0,1],[131,0,0]]},
    clock:{params:{bpm:300,division:16,width:.001}, expected:[[0,1],[7,1],[8,0],[99,0],[100,1]]},
    'seq-step':{params:{length:2,transpose:12,gateLength:.5},state:{steps},inputs:{clock},
      expected:[[0,72,1],[31,72,1],[32,72,0],[64,76,1],[128,72,1]]},
    'seq-probability':{params:{length:2,density:1,gateLength:.5},
      state:{steps:steps.map((step,index)=>({...step,probability:index}))},inputs:{clock},
      expected:[[0,60,0],[64,64,1],[95,64,1],[96,64,0],[128,64,0]]},
    quantizer:{params:{root:0,scale:'major',hysteresis:0}, inputs:{in:frame=>frame<128?61:66},
      expected:[[127,60],[128,65]]},
    transpose:{params:{semitones:-1,octaves:1},inputs:{in:()=>60,mod:()=>.25}, expected:[[0,71.25]]},
    arpeggiator:{params:{octaves:1,gateLength:.5},state:{notes:[64,60]}, inputs:{clock},
      expected:[[0,60,1],[32,60,0],[64,64,1],[128,60,1]]},
    euclidean:{params:{steps:4,pulses:2,gateLength:.5},inputs:{clock},
      expected:[[0,1],[31,1],[32,0],[64,0],[128,1]]},
    'note-input':{params:{octave:1}, notes:[
      {type:'note',pitch:57,velocity:.75,down:true,frame:127},
      {type:'note',pitch:57,velocity:0,down:false,frame:130},
    ], expected:[[127,69,1,.75],[129,69,1,.75],[130,69,0,0]]},
    attenuverter:{params:{amount:-1}, inputs:{in:()=>.5}, expected:[[0,-.5]]},
    offset:{params:{value:-.25}, inputs:{in:()=>.5}, expected:[[0,.25]]},
    add:{inputs:{a:()=>.25,b:()=>-.5}, expected:[[0,-.25]]},
    multiply:{params:{gain:2}, inputs:{a:()=>.5,b:()=>-.5}, expected:[[0,-.25]]},
    minmax:{inputs:{a:()=>.75,b:()=>-.25}, expected:[[0,-.25,.75]]},
    clamp:{inputs:{in:frame=>frame<128?-1:2}, expected:[[127,0],[128,1]]},
    map:{inputs:{in:frame=>frame<128?-.5:frame<256?.5:2}, expected:[[127,48],[128,60],[256,72]]},
    switch:{params:{fade:0},inputs:{a:()=>.25,b:()=>.75,select:pulse(127,2)},
      expected:[[126,.25],[127,.75],[128,.75],[129,.25]]},
  };

  function near(actual, expected, location) {
    if (!Number.isFinite(actual) || Math.abs(actual - expected) > 2e-6) {
      throw new Error(`${location}: ${actual} vs ${expected}`);
    }
  }

  async function verify(module, fixture) {
    const node = root.FormantCore.createNode(module.id, module.id);
    Object.assign(node.params, fixture.params);
    Object.assign(node, fixture.state ? {state:fixture.state} : {});
    node.inputs = module.inputs;
    node.outputs = module.outputs;
    const native = root.Tone.createOfflineAudioContext(node.outputs.length, length, sampleRate);
    const tone = new root.Tone.OfflineContext(native);
    const sources = [], attenuators = [];
    const merger = native.createChannelMerger(node.outputs.length);
    let adapter;
    try {
      const session = {native,tone};
      await root.FormantWorklet.prepare(session, {nodes:[node]});
      const inputs = Object.entries(fixture.inputs ?? {});
      adapter = root.FormantAudioRegistry.factory(module.id)(node, {...session, seed:99, revision:1,
        bpm:120, period:64 / sampleRate, connectedPorts:new Set(inputs.map(([id])=>id)), noteEvents:fixture.notes});
      for (const [port, signal] of inputs) {
        const waves = Array.isArray(signal) ? signal : [signal];
        const buffer = native.createBuffer(waves.length, length, sampleRate);
        waves.forEach((wave, channel) => {
          buffer.copyToChannel(Float32Array.from({length}, (_, i)=>wave(i % restartFrame)), channel);
        });
        const source = native.createBufferSource();
        sources.push(source);
        source.buffer = buffer;
        source.connect(adapter.inputs[port]);
        source.start(0);
      }
      node.outputs.forEach((port, index) => {
        const gain = native.createGain();
        attenuators.push(gain);
        gain.gain.value = 1 / 128;
        adapter.outputs[port.id].connect(gain).connect(merger, 0, index);
      });
      merger.connect(native.destination);
      adapter.start(0);
      adapter.stop(stopFrame / sampleRate);
      adapter.start(restartFrame / sampleRate);
      const pcm = await native.startRendering();
      const outputs = node.outputs.map((_,channel)=>pcm.getChannelData(channel));
      for (const [frame, ...samples] of fixture.expected) {
        samples.forEach((value,channel)=>near(outputs[channel][frame] * 128, value, `${module.id} port ${channel} frame ${frame}`));
      }
      if (fixture.range) {
        const [min,max] = fixture.range;
        if (outputs[0].subarray(0,stopFrame).some(sample=>sample * 128 < min || sample * 128 > max)) {
          throw new Error(`${module.id} exceeded its random range`);
        }
      }
      for (const [first,last] of fixture.holds ?? []) {
        const signal = outputs[0];
        if (signal[first] === signal[first-1]) throw new Error(`${module.id} did not advance on trigger`);
        for (let frame=first+1; frame<=last; frame++) near(signal[frame] * 128,signal[first] * 128,`${module.id} hold`);
      }
      for (const samples of outputs) {
        for (let frame=0; frame<stopFrame; frame++) {
          near(samples[frame+restartFrame] * 128,samples[frame] * 128,`${module.id} restart frame ${frame}`);
        }
        if (samples.subarray(stopFrame,restartFrame).some(value=>value!==0)) {
          throw new Error(`${module.id} produced output while stopped`);
        }
      }
    } finally {
      for (const node of [...sources,...attenuators,merger]) node.disconnect();
      try { adapter?.dispose(); } finally { tone.dispose(); }
    }
  }

  root.runFormantControlModuleChecks = async function () {
    const catalog = root.FORMANT_MODULES.filter(module=>['M3','M4'].includes(module.milestone));
    if (catalog.length !== Object.keys(fixtures).length) throw new Error('Control fixture coverage differs from the catalog');
    for (const module of catalog) {
      if (!Object.hasOwn(fixtures,module.id)) throw new Error(`Missing fixture for ${module.id}`);
      await verify(module,fixtures[module.id]);
    }
    return {sampleRate, framesPerFixture:length, covered:catalog.map(module=>module.id)};
  };
})(window);
