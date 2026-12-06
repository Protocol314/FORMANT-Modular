# M4 — 시퀀서·확률·음계·프리셋 동작

## 목표

생성형 음악, 신스웨이브·EDM의 시간 구조, 효과음의 트리거를 실제 event/DSP 경로로 만든다. 음악적 다양성은 preset recipe의 데이터로 표현하며 장르별로 별개 엔진을 하드코딩하지 않는다.

## 카탈로그 구현 범위

이 단계의 고유 모듈은 **13종**이다. 아래 ID는 실제 `data/modules.json`의 milestone 배정에서 가져왔다. 완료 상태는 구현·시험 후 별도로 갱신한다.

`random`, `chance`, `random-walk`, `clock-divider`, `bernoulli`, `clock`, `seq-step`, `seq-probability`, `quantizer`, `transpose`, `arpeggiator`, `euclidean`, `note-input`

## 선행 조건

M2/M3에서 audio·CV·gate가 동작하고 시간 기준이 안정적이다. `node.state`는 step pattern·확률·pitch list 등 편집 가능한 구조를 보존한다. 런타임의 현재 step index와 random generator state는 저장된 악보 상태와 별개다.

## 작업

1. clock/transport의 BPM·division·reset·pause 의미를 구현한다.
2. step/probability/euclidean sequencer, quantizer, transpose, arpeggiator를 stage 계획대로 추가한다.
3. random/chance/random walk/bernoulli에 node별 seeded PRNG를 사용한다.
4. cv-to-pitch adapter를 통해 난수 범위를 반음 domain으로 변환한 후 음계 제한을 적용한다.
5. note-input은 온스크린/키보드부터 연결하고 hardware MIDI는 별도 permission/지원 검사 후 추가한다.
6. preset별 tempo/key/density/variation/space 등의 macro를 actual parameters와 연결한다.
7. sequence edit·macro·bpm 변경을 음악 시간의 automation/event log로 기록하는 구조를 준비한다.
8. 현재 지원 모듈만 사용한 preset부터 actual audio 상태를 순차 승격한다.

## 예상 파일

- [ ] `js/music/transport.js`
- [ ] `js/music/sequence-model.js`
- [ ] `js/music/scale.js`
- [ ] `js/dsp/random.js`
- [ ] `js/dsp/kernels/sequencers/`
- [ ] `tests/music/` 및 seeded golden event fixtures
- [ ] preset listening notes와 아직 unsupported인 ID 목록

## 시간 계약

Tone Transport 예약에서는 callback `time`을 downstream source/envelope에 전달한다. trigger 순간을 `Date.now()`로 계산하지 않는다. seed reset, transport rewind, preset reload 시 sequence의 다음 note가 무엇인지 명시한다. main thread의 callback은 ahead-of-time scheduling에 사용하고 sample-edge level logic은 Worklet에 둔다. [Tone scheduling](https://tonejs.github.io/)

설계 프리셋 30개를 “완성된 소리 30개”로 자동 승격하지 않는다. macro 끝값에서 소리가 사라지거나 폭주하지 않는지, 음계와 박자·gate duration이 실제 결과에 반영되는지 확인한다.

## 수락 시험

- 동일 seed/patch/build에서 최초 1,000 trigger의 frame·pitch·gate sequence가 재현된다.
- 다른 unrelated node를 추가해도 기존 Random Walk stream은 바뀌지 않는다.
- 전체 scale preset에서 Quantizer 결과 pitch class가 허용 집합에 속한다.
- pause/resume/reset/BPM change에서 정의한 clock 동작이 유지된다.
- Euclidean N/K 경계(K=0,K=N 등), probability 0/1, divider=1을 검사한다.
- macro 0/0.5/1로 render한 짧은 fixture를 비교하고 targets 누락이 없다.
- 반응형 UI redraw가 note count를 바꾸지 않는다.
- 지원되는 Ambient/Generative/Synthwave/EDM 경로를 각각 실제 청취하고 preset별 노트를 남긴다.

## 범위 밖

AI 작곡·음성 모델·완전한 DAW timeline·고급 polyphonic MPE. 72종 목표에 포함된 note-input/seq를 제공하되 매개변수 하나로 완전한 곡이 자동 완성된다고 주장하지 않는다.

## 인수인계 프롬프트

> M4를 구현해 현재 preset recipe의 시간·음계·확률을 실제로 실행하세요. seed만 고정하지 말고 node별 random stream과 frame timestamp를 고정하세요. clock↔gate 및 cv-to-pitch adapter를 정확히 사용하고 sequence state를 JSON round trip에 포함하세요. 장르별 fixture와 청취 기록을 남기고, 아직 advanced effects 때문에 지원되지 않는 preset은 명확히 구분하세요.

## 종료 gate

event fixture 재현성, 음악적 제약, 실제 청취 결과가 모두 있어야 한다. 화면의 step LED만 움직이는 구현은 완료가 아니다.
