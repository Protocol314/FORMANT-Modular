import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const output = join(root, '.formant-workers');
const browserFiles = [
  'css/styles.css',
  'css/arrangement.css',
  'js/assets/asset-store.js',
  'js/assets/asset-ui.js',
  'js/app.js',
  'js/modules-data.js',
  'js/presets-data.js',
  'js/patch-schema-data.js',
  'js/patch-schema.js',
  'js/patch-state.js',
  'js/patch-core.js',
  'js/engine/graph-compiler.js',
  'js/export/export-ui.js',
  'js/export/offline-renderer.js',
  'js/export/recorder.js',
  'js/export/wav-encoder.js',
  'js/export/wav-zip.js',
  'js/music/timeline.js',
  'js/music/song.js',
  'js/music/song-recovery.js',
  'js/music/song-audio.js',
  'js/music/arrangement-ui.js',
  'js/audio/audio-engine.js',
  'js/audio/advanced-adapter.js',
  'js/audio/analyser-ui.js',
  'js/audio/audio-ui.js',
  'js/audio/context-manager.js',
  'js/audio/mix-adapters.js',
  'js/audio/note-controls.js',
  'js/audio/parameter-router.js',
  'js/audio/preview-presets.js',
  'js/audio/registry.js',
  'js/audio/source-effect-adapters.js',
  'js/audio/piano-adapter.js',
  'js/audio/sample-adapters.js',
  'js/audio/worklet-adapter.js',
  'vendor/tone/Tone.js',
];

const html = readFileSync(join(root, 'index.html'), 'utf8');
const references = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"|<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)]
  .map(match => match[1] ?? match[2]);
if (new Set(references).size !== browserFiles.length || references.some(file => !browserFiles.includes(file))) {
  throw new Error('Review changes to the HTML scripts and stylesheets in the Workers asset list.');
}

const assets = new Map([
  ...['index.html', ...browserFiles, 'js/audio/compressor-processor.js', 'js/audio/control-worklet.js',
    'js/audio/pcm-tap.js', 'js/export/wav-worker.js',
    'js/audio/parameter-processor.js', 'vendor/tone/LICENSES.txt'].map(file => [file, file]),
  ['tools/workers-headers', '_headers'],
  ...['C2', 'Fs2', 'C3', 'Fs3', 'C4', 'Fs4', 'C5', 'Fs5'].map(name => 'audio/salamander/' + name + '.mp3').map(file => [file, file]),
  ['audio/salamander/ATTRIBUTION.txt', 'audio/salamander/ATTRIBUTION.txt'],
]);
for (const source of assets.keys()) {
  const path = join(root, source);
  if (realpathSync(path) !== path) throw new Error('Expected a project file at ' + source);
}
if (existsSync(output)) {
  if (realpathSync(output) !== output) throw new Error('Expected a local Workers staging directory.');
  rmSync(output, { recursive: true });
}
for (const [source, target] of assets) {
  const destination = join(output, target);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(join(root, source), destination);
}
console.log(`Staged ${assets.size - 1} browser assets for formant-modular.`);
