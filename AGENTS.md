# FORMANT Modular coding agent instructions

## Read before implementation

Read `START_HERE.md`, `docs/01-product-scope.md`, `docs/02-audio-architecture.md`, `docs/06-dsp-contracts.md`, and the requested milestone in `docs/milestones/`. Use `data/modules.json`, `data/presets.json`, and `schemas/patch.schema.json` as versioned contracts. The handoff UI is intentionally silent: the audio engine is future work.

## Work scope

Implement one explicitly selected milestone at a time. Keep the existing preset-first experience and offline M0 entry working. Do not mark later milestones complete because buttons or data structures exist. Do not convert the complete prototype into a single large HTML file. Keep UI, patch model, DSP, persistence, and export responsibilities separate.

## Engineering rules

- Use real Tone.js/Web Audio/AudioWorklet processing for audio. Do not substitute prerecorded tracks, sine-only demo playback, fake spectra, or random CPU meters for the specified patch graph.
- Pin the Tone.js dependency version at M1/M2 and commit the chosen lockfile. Check the pinned version's API; do not assume deprecated transport globals.
- A browser's audio clock is authoritative. UI timers and animation frames do not determine sample timing.
- Worklet processing reads actual buffer lengths. No allocations, logging, DOM, fetch, or blocking waits in the audio processing loop.
- `moduleId` identifies a type; node `id` identifies an instance. Never reuse one mutable DSP object across independent instances.
- Preserve port direction, signal kind, unit, channel policy, parameter ranges, adapter mapping, and graph version. Validate before replacing a live patch.
- Cross-node feedback is disallowed in M0. Implement feedback within documented DSP islands/modules in M5; do not silently replace it with a block-delayed graph and claim equivalence.
- Use seeded RNG and persist all stochastic state required for repeat rendering. Include IR/noise seeds and automation, not only note seeds.
- Do not rename a MediaRecorder blob to `.wav`. Encode PCM with a valid WAV header or use the actual returned format.
- Keep sample origin/license/hash metadata. Never include commercial music or copyrighted sample packs by assumption.
- Preserve the initial design assets and Korean labels unless the user requests a visual redesign.

## Validation and status

Run `node tools/validate-project.mjs` for catalog, preset and graph consistency. It validates design data; it does not certify DSP. Add the numerical/audio tests required by the selected milestone. Report what was implemented, how it was tested, remaining failures, and changed contracts. Update `docs/STATUS.md` with evidence and date; never pre-check future gates.

## Delivery

No external deployment, account integration, analytics, payment, or model API is required by the baseline. Provide reproducible local instructions and keep `index.html` available. Check broken links and imports after renames. Before changing the schema, supply a version migration and the corresponding tests. Scope additions require a written decision in `docs/adr/`.
