import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFile(resolve(root, name), 'utf8');
const project = JSON.parse(await read('package.json'));
const tone = JSON.parse(await read('node_modules/tone/package.json'));
if (tone.version !== project.dependencies.tone) throw new Error('Install the pinned Tone.js version with npm ci.');

const vendor = resolve(root, 'vendor/tone');
const result = await build({
  stdin: {
    contents: `
      export { getContext, setContext, start } from 'tone/build/esm/core/Global.js';
      export { Context } from 'tone/build/esm/core/context/Context.js';
      export { createOfflineAudioContext } from 'tone/build/esm/core/context/AudioContext.js';
      export { OfflineContext } from 'tone/build/esm/core/context/OfflineContext.js';
      export { Oscillator } from 'tone/build/esm/source/oscillator/Oscillator.js';
      export { PulseOscillator } from 'tone/build/esm/source/oscillator/PulseOscillator.js';
      export { FMOscillator } from 'tone/build/esm/source/oscillator/FMOscillator.js';
      export { Sampler } from 'tone/build/esm/instrument/Sampler.js';
      export { version } from 'tone/build/esm/version.js';`,
    resolveDir: root,
    sourcefile: 'formant-tone-entry.js'
  },
  bundle: true,
  format: 'iife',
  globalName: 'Tone',
  target: 'es2020',
  minify: true,
  banner: {js: '/* Tone.js ' + tone.version + ' for FORMANT Modular. See LICENSES.txt. */'},
  legalComments: 'eof',
  write: false
});

const licenses = [
  ['Tone.js ' + tone.version, 'tone/LICENSE.md'],
  ['standardized-audio-context', 'standardized-audio-context/LICENSE'],
  ['automation-events', 'automation-events/LICENSE'],
  ['@babel/runtime', '@babel/runtime/LICENSE'],
  ['tslib', 'tslib/LICENSE.txt'],
  ['tslib copyright', 'tslib/CopyrightNotice.txt']
];
const notices = await Promise.all(licenses.map(async ([label, path]) =>
  label + '\n' + (await read('node_modules/' + path)).trim() + '\n'
));
await mkdir(vendor, { recursive: true });
const bundle = result.outputFiles[0].contents;
await writeFile(resolve(vendor, 'Tone.js'), bundle);
await writeFile(resolve(vendor, 'LICENSES.txt'), notices.join('\n'));
console.log('Tone.js ' + tone.version + ' SHA-256 ' + createHash('sha256').update(bundle).digest('hex'));
