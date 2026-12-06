# 신호·DSP·프로젝트 실행 계약

적용 범위 M1–M7 · 실제 구현의 [모듈별 검증 범위](module-implementation-matrix.md)

DAW1에서 추가한 전압 단위와 지원 연결은 [Eurorack 랙 전압 규격](milestones/DAW1-eurorack-rack.md#이-단계의-전압-규격)에 있다. 아래 내용은 기존 M7 프리셋의 신호 계약이다.

이 문서는 모듈 카탈로그의 `inputs`, `outputs`, `parameters`가 런타임에서 뜻하는 바를 정한다. 포트와 파라미터의 구체적인 수치 범위는 `data/modules.json` 및 개별 모듈 문서가 기준이다. 화면 색상은 신호 이해를 돕지만 데이터 검증을 대체하지 않는다.

## 1. 신호 도메인

| kind | 값의 의미 | 기본 채널 | 처리 계약 |
|---|---|---:|---|
| `audio` | 선형 진폭, 정상 기준 ±1 | 1 또는 2 | Float32 버스. 내부 합산은 ±1을 넘을 수 있음 |
| `cv` | descriptor에 선언한 제어 단위 | 1 | normalized/bipolar/Hz/seconds/gain 등 단위 확인 |
| `pitch` | MIDI note 기준의 연속 반음 값 | 1 | 69 = 440Hz. 소수부는 미세 음정 |
| `gate` | low/high 상태 | 1 | 출력 0/1, 입력 임계 0.5, 상승·하강 에지 구분 |
| `clock` | 반복적인 시간 기준 트리거 | 1 | event/frame 또는 0/1 pulse, reset 의미 별도 |

기본 연결은 **같은 kind 및 호환 단위**를 요구한다. `clock → gate`는 `clock-to-gate`, `gate → clock`은 `gate-to-clock`으로 기록한다. 서로 다른 CV 단위는 `cv-range`, CV에서 pitch로의 변환은 `cv-to-pitch`로 기록한다. 두 범위 변환 모두 `mapping: {inMin,inMax,outMin,outMax,curve,clamp:true}`가 필수다. 예를 들어 Random의 −1..1을 MIDI 48..72로 매핑한 뒤 Quantizer에 넣는다. `audio → cv`나 `pitch → audio`의 자동 변환은 허용하지 않는다. M0에서 보이는 케이블 호환 검사는 구조 설계를 위한 최소 검사이며, 실제 채널·범위 컴파일러를 대신하지 않는다.

Map/Constant처럼 unit이 파라미터에서 파생되는 모듈은 `outputs[].unitFromParameter`가 지정한 필드(Map의 `outputUnit`, Constant의 `unit`)를 읽어 effective unit을 계산한 후 연결을 검증한다. 이미 반음으로 변환한 Map의 출력에 또 48..72 같은 범위 변환을 적용하지 않는다. cv→pitch의 의미 태그만 바꾸는 연결과 normalized→semitone 스케일링은 구분한다. 현재 schema adapter 표현이 identity mapping을 요구하면 입력/출력 범위를 동일하게 기록한다.

native AudioParam은 intrinsic 값과 입력을 합산하는데 Tone.Signal의 연결 래퍼는 타깃 파라미터를 덮어쓰기 위한 동작이 포함될 수 있다. 따라서 포트 adapter가 `absolute`와 `offset`을 구분해야 한다. 코드 구현 전 고정한 Tone 버전의 동작을 검증하고, base 값이 이중으로 더해지는 회귀시험을 둔다. [AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect), [Signal 문서](https://tonejs.github.io/docs/15.1.22/classes/Signal.html)

## 2. 단위 변환

음높이 반음값 `m`을 Hz로 옮기는 공식은 `f = 440 × 2^((m − 69)/12)`다. Hz 파라미터와 semitone 신호는 같은 데이터가 아니다. 1옥타브 transpose는 pitch에 12를 더하고, 주파수에는 2를 곱한다. sampler의 pitch는 저장된 rootNote에 대한 `2^((note−rootNote)/12)` 재생률 배율로 해석한다. raw MIDI 숫자를 playbackRate에 직접 곱하지 않는다. oscillator detune은 `transform: cents-detune`을 적용하여 pitch→Hz 이후 `fEffective=fPitch×2^(cents/1200)`로 처리한다. Bitwig 고유 pitch 정규화와 이 프로젝트의 pitch 표현을 섞지 않는다.

정규화 값 `u ∈ [0,1]`의 선형 매핑은 `y = min + (max−min)u`다. 로그 매핑은 `min>0, max>0`에서 `y = min × (max/min)^u`를 사용한다. 0을 포함한 gain·bipolar CV에는 로그 매핑을 자동 적용하지 않는다. dB와 linear gain은 `gain = 10^(dB/20)`로 명시 변환한다.

`Pitch Quantizer`는 선택된 scale pitch-class와 octave 범위에서 가장 가까운 note를 고른다. 동률이면 낮은 note를 택한다. scale에 없는 입력의 처리, negative pitch, 음계 변경 직후 이미 울리는 음의 처리 방식을 테스트에 포함한다. 이들은 제품 설계 결정이며 음악적으로 유일한 정답은 아니다.

## 3. 시간·에지·예약

- 오디오 절대 시간은 정수 `frame` 또는 컨텍스트 초로 유지한다. 사용자에게 보이는 bars/beats는 변환값이다.
- `rising = current >= 0.5 && previous < 0.5`; `falling`은 반대다. 블록 시작에서 이전 블록의 마지막 상태를 잃지 않는다.
- clock 출력 pulse의 최소 폭은 커널 내 한 샘플이다. UI animation으로 생성하지 않는다.
- 운송 시작, 정지, reset, pause 재개, BPM 변화에서 시퀀서 step index가 어떻게 이동하는지 모듈별로 명시한다.
- 반복 이벤트는 예약 callback의 예정된 time을 downstream에 전달한다. main thread가 늦었을 때 과거 timestamp를 무조건 현재로 옮기지 말고 late event 정책과 카운터를 둔다.

Worklet 입력이 비연결이면 빈 채널 배열이 될 수 있고 a-rate 파라미터가 한 값만 전달될 수 있다. 블록 길이·채널 수·배열 길이를 모두 검사한다. [AudioWorkletProcessor.process](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process)

## 4. 파라미터·매크로·오토메이션 우선순위

파라미터에는 UI base 값, 저장된 매크로의 매핑값, 시간 오토메이션, CV modulation이 있을 수 있다. v1 계산 순서는 다음과 같이 고정한다.

1. base parameter 또는 해당 파라미터에 연결된 단일 macro absolute mapping을 읽는다.
2. 예약 automation이 존재하면 그 시점의 absolute value로 치환한다.
3. 목적지 포트의 `mode`를 적용한다. `absolute`는 연결된 CV가 base/automation 값을 대체하고, `offset`은 단위를 맞춰 더하며, `multiply`는 base/automation과 CV를 곱한다. `signal`은 파라미터가 아닌 커널 신호 입력이다.
4. 모듈의 안전 범위로 clamp하고 필요한 smoothing을 적용한다.

예를 들어 oscillator.detune은 offset, VCA.gain은 multiply, filter.cutoff는 absolute다. filter cutoff를 LFO가 absolute 제어 중이면 cutoff base를 바꾸는 매크로는 소리에 영향을 주지 않는다. 그 preset의 밝기 매크로는 LFO offset/range를 제어하거나 연결된 제어원을 바꾸도록 설계한다. 이 동작을 M1 preset 검증과 M3 실제 음향시험에 포함한다. descriptor의 `inputs[].parameter`가 가리키는 대상과 `mode`가 런타임의 기준이다.

M3에서 `absolute` 파라미터의 내재값은 0으로 두고 변환된 CV만 연결한다. cents 오프셋은 `2^(cents/1200)` 비율로 피치에 합성하고, VCA는 base gain과 매 샘플 CV를 곱한다. `signal` 포트에는 샘플이 그대로 전달되며, 엔벌로프 추종기는 스테레오 입력의 채널별 절댓값 중 큰 값을 사용한다.

M1의 정식 compiler에서는 하나의 parameter를 여러 매크로가 동시에 absolute 제어하는 패치를 검증 오류로 처리한다. M0는 매크로 변경 시 대상 `node.params`를 즉시 갱신하는 편집용 동작이며, 음악 시간에 따른 automation 합성은 아직 없다. 매크로를 움직인 뒤 base 값을 갱신할지는 UI 선택에 맡기지 말고 모델에서 일관되게 결정한다. `macro.value`는 [0,1]이며 target은 `{node,param,min,max,curve}`로 저장한다.

gain·filter cutoff 등의 노브는 초기 제안 5–20ms smoothing을 적용한다. gate·clock·정량화된 pitch trigger까지 무조건 smoothing하면 timing이 달라지므로 제외한다. glide는 사용자 선택 기능이다. 계수/지연시간을 급변할 때 double-buffer나 crossfade가 필요한 모듈은 별도 처리한다.

## 5. 그래프 연결과 상태

연결은 `{id, from:{node,port}, to:{node,port}, kind}`를 저장한다. `id`는 UI 선택·삭제의 기준이며 runtime 객체 주소가 아니다. 한 output에서 여러 input으로 분기하는 것은 지원한다. 현재 v1은 **입력당 케이블 하나**를 허용한다. 여러 source를 합치려면 Mixer/Add/Logic 등 명시적인 모듈을 거친다. 하나의 입력을 암묵적으로 합산하거나 기존 케이블을 조용히 교체하지 않는다.

M1–M4: algebraic cycle·임의 외부 feedback을 거절한다. `delay.feedback`처럼 내부적으로 정의된 loop만 허용한다. M5: SCC 분석 후 nonzero delay state를 포함하고 동일 Worklet island에 들어가는 loop만 지원한다. 0-delay algebraic loop는 오류다. native DelayNode의 외부 루프 최소 지연은 render quantum이며 이를 한 샘플 delay와 동일시하지 않는다. [Web Audio 표준](https://www.w3.org/TR/webaudio)

Modulated Delay의 Depth CV 범위 0–1은 0–0.05초로, Wavefolder의 Fold CV 범위 0–1은 1–10으로 변환한다. 두 입력은 노브 값에 대해 absolute로 동작한다. 피드백 경계 안에서 Modulated Delay의 wet 값은 1이다. [지원되는 피드백 배선](adr/004-m5-feedback-dsp.md)

delay line, oscillator phase, PRNG state, envelope phase, filter history는 audio runtime 상태다. UI undo는 patch 설정을 되돌리는 것이며 과거 audio history를 되돌리는 기능이 아니다. 동일 preset을 새로 재생하는 `reset`은 이 상태를 정해진 값으로 초기화한다.

## 6. All-pass Delay 기준 알고리즘

정수 지연 `M ≥ 1`, 고정 실수 계수 `|g| < 1`의 기준 커널:

`y[n] = −g x[n] + x[n−M] + g y[n−M]`

전달함수는 `H(z) = (−g + z^(−M)) / (1 − g z^(−M))`다. 좌우 delay line은 독립 상태를 갖는다. v1 UI의 안정 범위 제안은 `−0.95 ≤ g ≤ 0.95`이며 부호는 위 식을 기준으로 한다. 인터폴레이션이나 time modulation을 추가하면 정적인 이상적 allpass magnitude 성질을 그대로 주장하지 않는다. [Julius O. Smith, Schroeder Reverberators](https://ccrma.stanford.edu/~jos/pasp/Schroeder_Reverberators.html)

Biquad의 `allpass` 종류는 전역통과 성질을 갖지만 이 지연 기반 커널과 같은 회로가 아니다. `All-pass Delay` 구현을 biquad allpass 하나로 대체한 뒤 완료 처리하지 않는다. 고정 M/g impulse response, 에너지·주파수 응답, serial diffuser의 tail을 테스트한다.

## 7. 난수와 재현성

project seed와 안정적인 node ID에서 모듈별 PRNG 스트림을 만든다. `Math.random()` 호출 순서를 전체 패치에 공유하지 않는다. visual effect, UI 카드 순서, 다른 모듈의 추가가 기존 Random Walk의 결과를 바꾸지 않아야 한다. 샘플 기반 랜덤 위치와 stochastic trigger도 같은 정책을 쓴다.

동일 engine build·sample rate·seed·event timeline의 자체 DSP는 반복 결과가 재현되어야 한다. 브라우저가 제공하는 리샘플링·필터·부동소수점 구현은 브라우저 간 bit-identical을 보장하지 않으므로 타 플랫폼 비교는 허용 오차를 쓴다. real-time improvisation 재현에는 UI automation 기록도 필요하다. seed만으로 손으로 조작한 모든 결과가 복원되지는 않는다.

## 8. 레벨·수치 안정성

패치 내부는 headroom을 유지하고 master에서 사용자가 최종 레벨을 조절한다. 일반 audio bus의 ±1 초과만으로 즉시 clamp하지 않는다. 한 모듈의 NaN/Infinity는 해당 출력의 다음 블록을 silence 처리하고 사용자에게 node ID를 보고한다. master limiter와 panic은 별개의 보호 기능이며 잘못된 내부 피드백 계산을 고치는 기능이 아니다.

sample rate는 컨텍스트 실제 값을 사용한다. Nyquist 근처 파형·FM·비선형 처리에는 aliasing 회귀시험을 둔다. 자동 4× oversampling이나 Bitwig와 동일한 아날로그 모델을 보장하지 않는다. oversampling은 이득이 측정된 모듈에 선택적으로 적용하고 resampler 지연까지 기록한다.

## 9. 구현 완료의 정의

각 모듈은 (a) descriptor, (b) UI edit, (c) runtime adapter/kernel, (d) 음향 결과 시험, (e) state 초기화·dispose, (f) offline 지원 여부가 모두 있어야 `implemented`로 바꾼다. 카드나 노브가 보이는 것은 `specified`/`prototype` 상태다. 현재 카탈로그의 72개는 설계된 종류의 수이며 DSP 완료 수가 아니다.
