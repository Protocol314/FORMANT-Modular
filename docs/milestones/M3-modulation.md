# M3 — CV·엔벌로프·AudioWorklet 기반 제어

## 목표

노브 자동 변화, gate, sample-and-hold 등 모듈러 신디사이저의 제어 신호를 실제 오디오 시간으로 처리한다. UI 프레임에 의존하는 모의 modulation을 제거한다.

## 카탈로그 구현 범위

이 단계의 고유 모듈은 **22종**이다. 아래 ID는 실제 `data/modules.json`의 milestone 배정에서 가져왔다. 완료 상태는 구현·시험 후 별도로 갱신한다.

`env-ad`, `env-adsr`, `env-multi`, `lfo`, `lfo-quadrature`, `sample-hold`, `slew`, `env-follower`, `macro`, `comparator`, `logic-and`, `logic-or`, `logic-xor`, `gate-delay`, `attenuverter`, `offset`, `add`, `multiply`, `minmax`, `clamp`, `map`, `switch`

## 선행 조건

M2 소리 경로와 adapter lifecycle이 검증되어 있다. `docs/06-dsp-contracts.md`의 unit, time, smoothing, macro 우선순위가 코드에 반영되어 있다. 현재 node ID와 port 정의를 새 DSP 명칭으로 임의 변경하지 않는다.

## 작업

1. 하나의 AudioContext에 Worklet module을 등록하고 bootstrap failure를 처리한다.
2. 순수 kernel의 processBlock 인터페이스, state 초기화, dispose를 정한다.
3. LFO·AD/ADSR·S/H·slew·comparator·utility의 stage 해당 항목을 구현한다.
4. CV→native parameter와 native→Worklet의 bridge를 명시한다.
5. 목적지 descriptor의 absolute/offset/multiply/signal mode를 구분하고 base parameter가 중복 합산되지 않도록 한다.
6. frame timestamp와 revision을 가진 command protocol을 만든다.
7. 계측값은 downsample하여 UI로 보내되 실제 DSP source가 되지 않게 한다.
8. 블록 내 gate edge와 reset, parameter smoothing을 검증한다.

## 예상 파일

- [ ] `worklets/formant-processor.js`
- [ ] `js/dsp/kernels/`의 제어 커널
- [ ] `js/audio/worklet-adapter.js`
- [ ] `js/audio/parameter-router.js`
- [ ] `tests/dsp/modulation.*`
- [ ] compiler의 native/worklet partition metadata

위 파일은 새 구현을 위한 제안 경로다. Worklet thread 내부에서 Tone 객체·DOM·네트워크를 사용하지 않는다. runtime source를 UI script의 전역 객체에 기대지 않도록 한다.

## 처리 계약

`process()`의 input/output sample 배열 길이를 매번 사용한다. a-rate parameter도 length 1인 constant block이 가능하다. input 비연결 시 empty array가 가능하다. pulse width 최소 1 sample, threshold 0.5, 이전 블록 마지막 gate 상태를 유지한다. [AudioWorklet process](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process)

AudioParam의 mono downmix를 받아들이는 단일-channel CV를 v1 기본으로 한다. 좌우 독립 CV가 필요하면 두 포트/두 처리 경로를 명시한다. [AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)

## 수락 시험

- 느린 LFO 0.05Hz를 cutoff에 연결해 20초 주기가 음향과 파라미터 로그에 일치한다.
- 파라미터 range adapter가 −1..1 CV를 지정 Hz 범위로 변환하고 초과값을 clamp한다.
- gate edge가 블록 마지막/첫 sample에 걸려도 AD/ADSR retrigger가 누락되지 않는다.
- S/H는 gate 사이에 출력이 고정이고 slew는 설정한 응답 시간과 맞는다.
- 커널은 64/128/256 block fixture와 parameter length 1/N을 처리한다.
- main thread를 잠깐 바쁘게 해도 이미 시작한 oscillator/LFO 계산이 UI animation 시간으로 변하지 않는다. 이 시험만으로 모든 scheduling dropout을 보장하지 않는다.
- 오디오 처리 루프에 지속적 allocation·console·promise가 없음을 검토한다.

## 인수인계 프롬프트

> M3의 단위가 있는 modulation과 Worklet adapter를 구현하세요. AudioParam으로 들어가는 absolute/offset/multiply의 의미를 검증하고 128 고정 가정을 제거하세요. gate boundary, a-rate constant array, disconnected input을 실제 fixture로 검사하세요. 미구현 DSP를 fake waveform으로 대체하지 마세요. 이번 변경에서 UI 레이아웃이나 preset 카테고리는 유지하세요.

## 종료 gate

CV의 값뿐 아니라 시점·단위·범위가 검증되고, 최소 하나의 preset 경로가 실제 modulation으로 변화해야 한다. 모든 변조 신호를 setInterval로 흉내 낸 구현은 통과하지 못한다.
