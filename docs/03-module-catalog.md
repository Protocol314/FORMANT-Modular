# 72개 모듈 카탈로그

> 이 문서는 모듈의 설계 기준을 담고 있다. 실제 실행·음향 검증은 [M7 모듈 수락표](module-implementation-matrix.md)에서 확인한다.

등록 메타데이터의 원본은 `tools/generate_catalog.py`, 생성 결과는 `data/modules.json`과 `js/modules-data.js`다. 수정 후 생성기를 실행하여 JSON·UI·문서를 함께 갱신한다.

## 범위와 분류

| 분류 | 수 | 상세 문서 |
|---|---:|---|
| 음원 / 오실레이터 | 8 | [음원 / 오실레이터](modules/source.md) |
| 필터 | 6 | [필터](modules/filter.md) |
| 엔벌로프 / 모듈레이션 | 9 | [엔벌로프 / 모듈레이션](modules/modulation.md) |
| 랜덤 / 논리 | 10 | [랜덤 / 논리](modules/random.md) |
| 피치 / 시퀀서 | 8 | [피치 / 시퀀서](modules/sequencer.md) |
| 딜레이 / 공간 / 이펙트 | 12 | [딜레이 / 공간 / 이펙트](modules/effects.md) |
| 수학 / 유틸리티 | 10 | [수학 / 유틸리티](modules/utility.md) |
| 믹서 / 출력 / 분석 | 9 | [믹서 / 출력 / 분석](modules/output.md) |
| **합계** | **72** | 기능 단위의 고유 ID 72개 |

서로 다른 파형을 제공하는 VCO 4종은 초보자의 발견성과 학습을 위해 별도 모듈로 센다. 같은 모듈을 여러 번 배치해도 카탈로그 개수는 늘지 않는다. 파생 프리셋·매크로 노브·패치 인스턴스는 모듈 수에 추가하지 않는다.

## 공통 신호 계약

| 항목 | v1 정의 |
|---|---|
| audio | 부동소수점 PCM, 권장 기준 −1…1, 내부 합산은 이를 넘을 수 있음. 모노/스테레오 명시 |
| cv | 기본은 정규화 제어값. Hz·초·반음 등을 쓰는 포트에는 unit을 명시 |
| pitch | 실수 MIDI 반음. 69=440 Hz, f=440×2^((p−69)/12). Bitwig의 0.1/옥타브를 사용하지 않음 |
| gate | 0/1 연속 신호. 기본 high 판단 ≥0.5, 상승 에지 0→1 감지 |
| clock | 반복되는 0/1 펄스. gate 목적지에는 명시된 clock→gate 호환 연결 허용 |
| 제어 채널 | 기본 1채널. stereo CV는 v1 범위 밖이며 명시적인 두 경로로 구성 |
| 오디오 채널 | 소스는 1 또는 2채널, 후단은 기본 stereo. mono→stereo 복제, stereo→mono는 목적지 규칙 명시 |
| AudioParam 연결 | 네이티브 입력의 downmix/base-value 합산과 별개로 목적지 inputs[].mode(absolute/offset/multiply/signal)를 어댑터에서 구현 |
| 미연결 입력 | audio=0, control은 모듈 기본값, gate/clock=low. Multiply의 미연결 B=기본 gain 등 예외는 개별 명세 |
| 시간 | 초 단위가 기본. Chorus.delayTime만 ms로 명시. BPM·MIDI 반음·Hz 혼동 금지 |
| 범위 변경 | min/max는 초기 UI 허용 범위. sampleRate, 상호 제약, 안정 범위는 runtime 검증이 추가로 필요 |

### 타입 간 연결

UI 선과 오디오 선을 동일시하지 않는다. 연결마다 `{id,from:{node,port},to:{node,port},kind,adapter?,mapping?}`를 저장하고 목적지 type/unit을 검증한다. 예를 들어 LFO의 0…1을 cutoff 200…2000 Hz로 보내려면 연결의 범위 매핑이 필요하다. pitch→Hz는 목적지 pitch 입력의 변환 계약을 따르고, normalized→pitch와 clock→gate는 연결에 명시된 어댑터로 처리한다. native AudioParam은 stereo CV를 자동 보존하지 않는다.

`rate: audio`는 예정된 DSP 신호의 처리 계약이다. 현재 정적 프로토타입이 audio-rate 계산을 한다는 뜻이 아니다. 이벤트 기반 Tone.Transport와 케이블로 흐르는 clock/gate 신호 사이에는 스케줄러·worklet 어댑터가 필요하다.

### CV 적용 모드

목적지 입력의 `parameter`는 적용 대상이며 `mode`는 연산 규칙이다. `absolute`: 연결된 CV가 기본값을 대체, `offset`: 같은 단위로 변환한 CV를 기본값에 더함, `multiply`: 기본값×CV, `signal`: 일반 신호/논리 입력으로 전달. 각 모드는 목적지 입력에 저장되며 케이블 색상이나 Tone 기본 동작으로 추측하지 않는다. 미연결 시 absolute/offset/multiply 모두 원래 기본 파라미터로 되돌아간다. 제한(clamp)은 목적지의 범위 계약에 따른다.

| 입력 | 대상 | 규칙 |
|---|---|---|
| filter.cutoff | frequency | absolute: Hz CV가 기본 cutoff를 대체 |
| osc.pitch | frequency | absolute: MIDI 반음을 Hz로 변환하여 대체 |
| osc.detune | frequency | offset: 0 cents 기준 detune를 더한 뒤 f×2^(cents/1200), pitch 변환 뒤 적용 |
| vca.gain | gain | multiply: baseGain×CV; CV 미연결의 항등 배율은 1 |
| chance/bernoulli.probability | probability | absolute: CV가 확률을 대체하고 0…1 clamp |
| macro.in | value | offset: 기본 매크로 값에 CV를 더해 0…1 clamp |
| transpose.mod | semitones | offset: 기본 이조량에 반음 CV를 더함 |

연결된 absolute 대상의 기본 노브는 케이블 연결 동안 유효값을 직접 바꾸지 않는다. 프리셋 매크로가 연결된 cutoff를 움직여야 한다면 cutoff 기본값 대신 상류 LFO의 offset/depth 또는 연결 어댑터 범위를 목표로 지정한다.

### 출력 범위와 파생 단위

`outputs[].range`는 값이 증명 가능한 경우에만 제공한다. `basis=guaranteed`는 고정 범위다. `basis=parameter-envelope`는 카탈로그 전체 허용 파라미터에서의 최외곽이며 실제 노드의 정상 범위로 자동 사용하지 않는다. LFO는 실제로 offset−depth…offset+depth이고 허용 파라미터 전체 외곽은 −2…2다. 범위 매핑은 프리셋/연결에 명시한 inMin/inMax를 우선한다. audio 출력이나 일반 CV에 무조건 −1…1을 가정하지 않는다.

Constant.out의 유효 단위는 params.unit, Map.out은 params.outputUnit에서 `unitMapping`으로 해석한다. 예: outputUnit=semitones이면 실제 단위는 midi이고 기본 descriptor.unit=normalized는 최종 단위가 아니다. compiler/validator는 인스턴스 기본값까지 병합한 뒤 파생 단위를 먼저 해결한다. 단위 변경 시 모든 기존 연결을 재검증한다. Map으로 이미 반음 범위에 사상한 다음 Quantizer에 연결할 때는 cv→pitch identity 태그 변환만 사용하여 두 번 스케일하지 않는다.

### 파라미터와 확장 데이터

`parameters`는 일반 노브·선택·토글 UI에 표시할 수 있는 값이다. `steps`, `shape`, `notes`, `assetRef`, `rootNote`는 모듈 인스턴스의 `state` 객체에 저장한다. 매크로 target은 패치의 `macros` 필드에 저장한다. 이를 문자열 노브나 임의 수치로 위장하지 않는다. 아직 UI가 없는 확장 데이터는 프리셋의 선언된 값과 schema validation으로 유지한다.

### 생명주기

모든 실제 모듈은 create → prepare → connect → start → update → disconnect → stop → dispose를 가진다. prepare는 샘플 decode·IR 준비 등 비동기 작업을 포함한다. audio thread에서는 객체/배열 할당, 네트워크 호출, 무한 loop를 금지한다. 프리셋 전환은 그래프 검증과 준비를 마친 후 짧은 gain ramp로 교체하고 기존 tail 정책을 적용한다.

## 전체 등록표

| 코드 | ID | 모듈 | 구현 대상 | 마일스톤 |
|---|---|---|---|---|
| SRC-01 | `osc-sine` | Sine VCO / 사인파 발진기 | Tone.Oscillator | M2 |
| SRC-02 | `osc-triangle` | Triangle VCO / 삼각파 발진기 | Tone.Oscillator | M2 |
| SRC-03 | `osc-saw` | Saw VCO / 톱니파 발진기 | Tone.Oscillator | M2 |
| SRC-04 | `osc-pulse` | Pulse VCO / 펄스파 발진기 | Tone.PulseOscillator | M2 |
| SRC-05 | `osc-wavetable` | Wavetable VCO / 웨이브테이블 발진기 | AudioWorklet · band-limited table bank | M5 |
| SRC-06 | `osc-fm` | FM Voice / FM 발진기 | Tone.FMOscillator | M2 |
| SRC-07 | `noise` | Noise / 노이즈 생성기 | AudioWorklet · seeded PRNG + color filter | M2 |
| SRC-08 | `sampler` | Sampler / 샘플 플레이어 | Tone.Player / Tone.Sampler + asset registry | M6 |
| FLT-01 | `filter-lowpass` | Low-pass / 로우패스 | Tone.Filter / BiquadFilterNode | M2 |
| FLT-02 | `filter-highpass` | High-pass / 하이패스 | Tone.Filter / BiquadFilterNode | M2 |
| FLT-03 | `filter-bandpass` | Band-pass / 밴드패스 | Tone.Filter / BiquadFilterNode | M2 |
| FLT-04 | `filter-notch` | Notch / 노치 필터 | Tone.Filter / BiquadFilterNode | M2 |
| FLT-05 | `filter-ladder` | Ladder Filter / 래더 필터 | AudioWorklet · nonlinear ladder model | M5 |
| FLT-06 | `filter-comb` | Comb Resonator / 콤 공진기 | AudioWorklet · fractional-delay comb | M5 |
| MOD-01 | `env-ad` | AD Envelope / AD 엔벌로프 | AudioWorklet · gate edge + envelope | M3 |
| MOD-02 | `env-adsr` | ADSR Envelope / ADSR 엔벌로프 | AudioWorklet · gate-driven ADSR | M3 |
| MOD-03 | `env-multi` | Multi Envelope / 다단 엔벌로프 | AudioWorklet · breakpoint envelope | M3 |
| MOD-04 | `lfo` | LFO / 저주파 발진기 | Tone.LFO / AudioWorklet adapter | M3 |
| MOD-05 | `lfo-quadrature` | Quadrature LFO / 직교 LFO | AudioWorklet · shared phase oscillator | M3 |
| MOD-06 | `sample-hold` | Sample & Hold / 샘플 앤 홀드 | AudioWorklet · sample latch | M3 |
| MOD-07 | `slew` | Slew Limiter / 슬루 리미터 | AudioWorklet · asymmetric slew | M3 |
| MOD-08 | `env-follower` | Envelope Follower / 엔벌로프 추적기 | AudioWorklet · rectifier + follower | M3 |
| MOD-09 | `macro` | Macro Control / 매크로 컨트롤 | Tone.Signal / graph macro mapper | M3 |
| RND-01 | `random` | Random Voltage / 랜덤 값 | AudioWorklet · seeded PRNG | M4 |
| RND-02 | `chance` | Chance Gate / 확률 게이트 | AudioWorklet · seeded gate mask | M4 |
| RND-03 | `random-walk` | Random Walk / 랜덤 워크 | AudioWorklet · bounded seeded walk | M4 |
| RND-04 | `comparator` | Comparator / 비교기 | AudioWorklet · Schmitt comparator | M3 |
| RND-05 | `logic-and` | AND / 논리 AND | AudioWorklet · sample logic | M3 |
| RND-06 | `logic-or` | OR / 논리 OR | AudioWorklet · sample logic | M3 |
| RND-07 | `logic-xor` | XOR / 논리 XOR | AudioWorklet · sample logic | M3 |
| RND-08 | `gate-delay` | Gate Delay / 게이트 지연 | AudioWorklet · gate ring buffer | M3 |
| RND-09 | `clock-divider` | Clock Divider / 클록 분주기 | AudioWorklet · edge counter | M4 |
| RND-10 | `bernoulli` | Bernoulli Gate / 베르누이 게이트 | AudioWorklet · seeded route switch | M4 |
| SEQ-01 | `clock` | Clock / 마스터 클록 | AudioWorklet clock + Tone.Transport boundary adapter | M4 |
| SEQ-02 | `seq-step` | Step Sequencer / 스텝 시퀀서 | AudioWorklet · step state machine | M4 |
| SEQ-03 | `seq-probability` | Probability Sequencer / 확률 시퀀서 | AudioWorklet · seeded probability steps | M4 |
| SEQ-04 | `quantizer` | Pitch Quantizer / 음계 양자화기 | AudioWorklet · semitone scale quantizer | M4 |
| SEQ-05 | `transpose` | Transpose / 이조 | AudioWorklet · pitch adder | M4 |
| SEQ-06 | `arpeggiator` | Arpeggiator / 아르페지에이터 | AudioWorklet · chord event state | M4 |
| SEQ-07 | `euclidean` | Euclidean Rhythm / 유클리드 리듬 | AudioWorklet · Euclidean pattern table | M4 |
| SEQ-08 | `note-input` | Note Input / 노트 입력 | Main-thread event queue → AudioWorklet voice input | M4 |
| FX-01 | `delay` | Delay / 피드백 딜레이 | Tone.FeedbackDelay | M2 |
| FX-02 | `delay-pingpong` | Ping-pong Delay / 핑퐁 딜레이 | Tone.PingPongDelay | M2 |
| FX-03 | `delay-mod` | Modulated Delay / 변조 딜레이 | Tone.Delay + LFO or AudioWorklet interpolated delay | M5 |
| FX-04 | `allpass` | All-pass Delay / 올패스 지연 | AudioWorklet · Schroeder delay allpass | M5 |
| FX-05 | `reverb` | Reverb / 리버브 | Tone.Reverb / ConvolverNode + pinned IR generation | M2 |
| FX-06 | `reverb-shimmer` | Shimmer Reverb / 쉬머 리버브 | AudioWorklet delay network + pitch shift | M5 |
| FX-07 | `chorus` | Chorus / 코러스 | Tone.Chorus | M2 |
| FX-08 | `phaser` | Phaser / 페이저 | Tone.Phaser | M2 |
| FX-09 | `distortion` | Distortion / 디스토션 | Tone.Distortion / WaveShaperNode | M2 |
| FX-10 | `wavefolder` | Wavefolder / 웨이브폴더 | AudioWorklet · folding curve + optional oversampling | M5 |
| FX-11 | `pitch-shift` | Pitch Shift / 피치 시프트 | Tone.PitchShift; advanced windowed DSP later | M5 |
| FX-12 | `granular` | Granular Cloud / 그래뉼러 클라우드 | AudioWorklet · bounded grain pool | M6 |
| UTL-01 | `constant` | Constant / 상수 | Tone.Signal / ConstantSourceNode | M2 |
| UTL-02 | `attenuverter` | Attenuverter / 감쇠·반전 | Tone.Multiply / AudioWorklet scalar | M3 |
| UTL-03 | `offset` | Offset / 오프셋 | Tone.Add / AudioWorklet add | M3 |
| UTL-04 | `add` | Add / 덧셈 | AudioWorklet · scalar arithmetic | M3 |
| UTL-05 | `multiply` | Multiply / 곱셈 | AudioWorklet · scalar arithmetic | M3 |
| UTL-06 | `minmax` | Min / Max / 최솟값·최댓값 | AudioWorklet · min/max | M3 |
| UTL-07 | `clamp` | Clamp / 범위 제한 | AudioWorklet · clamp | M3 |
| UTL-08 | `map` | Range Map / 범위 매핑 | AudioWorklet · unit-aware range map | M3 |
| UTL-09 | `crossfade` | Crossfade / 크로스페이드 | Tone.CrossFade | M2 |
| UTL-10 | `switch` | Signal Switch / 신호 스위치 | AudioWorklet · control selector | M3 |
| OUT-01 | `vca` | VCA / 진폭 제어기 | Tone.Gain / GainNode | M2 |
| OUT-02 | `mixer` | Mixer 4 / 4채널 믹서 | Tone.Gain buses / native AudioNode summing | M2 |
| OUT-03 | `pan` | Stereo Pan / 스테레오 팬 | Tone.Panner / StereoPannerNode | M2 |
| OUT-04 | `width` | Stereo Width / 스테레오 폭 | Tone.StereoWidener / explicit M/S matrix | M2 |
| OUT-05 | `compressor` | Compressor / 컴프레서 | Tone.Compressor / DynamicsCompressorNode | M2 |
| OUT-06 | `limiter` | Limiter / 리미터 | Web Audio DynamicsCompressorNode; measured peak/true-peak policy | M2 |
| OUT-07 | `output` | Master Output / 마스터 출력 | Tone.Destination + master safety bus | M2 |
| OUT-08 | `scope` | Oscilloscope / 오실로스코프 | AnalyserNode / AudioWorklet decimated telemetry | M2 |
| OUT-09 | `spectrum` | Spectrum / 스펙트럼 분석기 | Tone.FFT / AnalyserNode | M2 |

## 완료 판정

카탈로그 등록만으로 완료되지 않는다. 각 모듈은 (1) API/파라미터 어댑터, (2) 오디오 또는 제어 처리, (3) 직렬화와 자원 해제, (4) 개별 수용 시험, (5) 최소 한 개 smoke patch를 통과한 뒤에만 `implemented` 상태가 된다. 최종 72개 완료는 M7 통합 검사에서 확인한다.

선택적 AudioWorklet 구현은 같은 island 안에서 순환 피드백을 처리한다. 서로 다른 AudioNode 사이 순환 연결의 block delay와 worklet 내부 샘플 피드백을 구별한다. 전체 그래프의 4× oversampling을 v1 기본 기능으로 약속하지 않는다.

## 기술 근거

- [Tone.js 공식 소개와 연결·Signal·Transport](https://tonejs.github.io/)
- [Tone.js API](https://tonejs.github.io/docs/latest/index.html)
- [MDN AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)
- [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet)
- [Web Audio API 표준](https://www.w3.org/TR/webaudio/)

라이브러리 버전에 따라 API의 파라미터명·단위·지원 범위가 달라질 수 있다. 실제 구현 시작 때 패키지를 고정하고 위 설계 파라미터와 API 사이 어댑터를 검증한다. 특정 버전을 '최신'이라고 가정하지 않는다.
