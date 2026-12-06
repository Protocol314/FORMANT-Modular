/* Registration and eligibility for the audio adapters. */
(function (root) {
  'use strict';

  function factory(moduleId) {
    for (const registry of [root.FormantSourceEffects, root.FormantMixAdapters,
      root.FormantWorklet?.factories, root.FormantAdvanced?.factories, root.FormantSamples?.factories]) {
      if (registry && Object.hasOwn(registry, moduleId)) return registry[moduleId];
    }
    return null;
  }

  function unsupported(plan) {
    return plan.nodes.filter(node => !factory(node.moduleId)).map(({id, moduleId}) => ({id, moduleId}));
  }

  function supportedModules() {
    return (root.FORMANT_MODULES ?? []).filter(module => factory(module.id)).map(module => module.id);
  }

  function sampleRequirements(plan, included = new Set(plan.activeNodeIds)) {
    const assets = new Map((plan.assets ?? []).map(asset => [asset.id, asset]));
    return plan.nodes.filter(node => included.has(node.id) && !root.FormantPatchState.isPiano(node) && (node.moduleId === 'sampler' ||
      (node.moduleId === 'granular' && node.state?.sourceMode === 'asset'))).map(node => {
      const asset = assets.get(node.state?.assetRef);
      return {asset, nodeId:node.id, name:asset?.name ?? node.id};
    });
  }

  function missingAssets(plan, included) {
    return sampleRequirements(plan, included).filter(({asset}) => !asset || !root.FormantAssets?.available(asset));
  }

  async function loadAssets(plan, included, sampleRate) {
    const assets = new Map();
    let bytes = plan.nodes.some(node => included.has(node.id) && root.FormantPatchState.isPiano(node))
      ? root.FormantPiano.pcmBytes(sampleRate) : 0;
    for (const {asset, name} of sampleRequirements(plan, included)) {
      const data = asset && (assets.get(asset.id) ?? await root.FormantAssets?.load(asset));
      if (!data) throw new Error('샘플 파일을 연결하세요. ' + name);
      assets.set(asset.id, data);
      bytes += data.channels.reduce((sum, channel) => sum + channel.byteLength, 0);
      if (bytes > 96 * 1024 ** 2) throw new Error('이 그래프는 샘플 PCM 예산 96 MiB를 초과합니다.');
    }
    for (const node of plan.nodes) {
      if (included.has(node.id) && node.moduleId === 'granular' && node.state?.sourceMode !== 'asset') {
        bytes += Math.ceil(Math.min(node.state?.bufferSeconds ?? 4, 4) * sampleRate) * 8;
      }
    }
    if (bytes > 96 * 1024 ** 2) throw new Error('이 그래프는 샘플 PCM 예산 96 MiB를 초과합니다.');
    return {assets, bytes};
  }

  function prepare(session, plan, included = new Set(plan.activeNodeIds)) {
    return Promise.all([
      root.FormantMixPreparation?.prepare(session.native, plan),
      root.FormantWorklet?.prepare(session, plan),
      root.FormantPiano?.prepare(session, plan, included),
      root.FormantParameterRouter?.prepare(session, plan)
    ]);
  }

  root.FormantAudioRegistry = Object.freeze({factory, unsupported, supportedModules, missingAssets, loadAssets, prepare});
})(typeof window !== 'undefined' ? window : globalThis);
