# M5 — 고급 DSP와 정밀 피드백

## 목표

allpass diffusion·비선형 합성·변조 delay·복잡한 effects를 구현해 엠비언트·드론의 핵심 질감을 만든다. 상용 하드웨어/Bitwig 내부 회로의 완전 복제는 목표가 아니다. 각 모듈의 공개된 자체 수학 모델과 음향 특성을 검증한다.

## 카탈로그 구현 범위

이 단계의 고유 모듈은 **8종**이다. 아래 ID는 실제 `data/modules.json`의 milestone 배정에서 가져왔다. 완료 상태는 구현·시험 후 별도로 갱신한다.

`osc-wavetable`, `filter-ladder`, `filter-comb`, `delay-mod`, `allpass`, `reverb-shimmer`, `wavefolder`, `pitch-shift`

## 선행 조건

Worklet adapter와 신호 단위·block tests가 통과했다. 기본 모듈을 최적화하기 전에 필요 커널을 지정한다. 이 단계에서는 engine이 수용할 수 있는 graph 종류를 명시적으로 늘리고 M1의 cycle rejection을 무작정 제거하지 않는다.

## 작업

1. integer/fractional delay, reusable ring buffer, smoothing, wet/dry 정책을 공통화한다.
2. allpass delay와 comb, ladder 또는 다른 모델링 filter를 각각 자체 kernel로 구현한다.
3. distortion/wavefolder 및 필요 모듈에 선택적 oversampling을 도입한다.
4. pitch shift/shimmer/chorus/mod delay의 latency·tail·modulation artifact를 기록한다.
5. SCC 분석 결과 nonzero state delay가 있는 feedback island만 허용한다.
6. same island 안에서는 sample iteration 순서와 feedback state의 read/write 시점을 고정한다.
7. native/Tone 영역을 지나는 feedback은 block 지연으로 표시하거나 지원하지 않는다.
8. 모델별 품질/CPU trade-off를 실제 측정한 뒤 preset에 적합한 기본값을 정한다.

## 예상 파일

- [ ] `js/dsp/kernels/allpass.js`, `comb.js`, `ladder.js`
- [ ] `js/dsp/delay-line.js`, `resampler.js`
- [ ] `js/engine/feedback-compiler.js`
- [ ] `worklets/`의 island execution path
- [ ] `tests/dsp/impulse/`, `spectrum/`, `feedback/`
- [ ] module notes의 알고리즘·latency·tail 항목

## 기준식과 제한

All-pass Delay는 `y[n]=−g*x[n]+x[n−M]+g*y[n−M]` 기준에서 구현하고 `M>=1`, `|g|<1`을 지킨다. 정적 계수/정수 지연의 특성과 time-varying/fractional delay 특성은 구분한다. Biquad allpass 하나로 같은 기능을 구현했다고 판단하지 않는다. [Schroeder reverberators](https://ccrma.stanford.edu/~jos/pasp/Schroeder_Reverberators.html)

Web Audio의 외부 DelayNode feedback 최소 지연은 render quantum이다. 48kHz/128 frame의 2.667ms 예시는 특정 설정의 계산 결과이며, worklet 내부의 한 샘플 delay와 다르다. [Web Audio API](https://www.w3.org/TR/webaudio)

## 수락 시험

- allpass/comb impulse를 독립 기준 구현과 비교한다. tail을 충분히 포함한 주파수 분석을 수행한다.
- ring buffer가 긴 반복 후에도 wrap/채널 섞임 없이 동작한다.
- 0-delay algebraic cycle과 island boundary를 왕복하는 unsupported loop를 거절한다.
- 각 feedback 최대 UI값에서 10분 이상 nonfinite·발산이 없는지 검사한다.
- 비선형 모듈의 고주파 입력에서 aliasing 비교를 하고 oversampling CPU 비용도 함께 기록한다.
- pitch shift±12 semitone, shimmer macro 극값, delay time 이동에서 pops·clipping·tail 잘림을 청취한다.
- runtime bypass/disable이 state를 유지하는지 또는 reset하는지 명세와 일치한다.

## 장르 검증

Dark Ambient는 낮은 대역이 과잉 축적되지 않도록 gain staging을 확인한다. Space Ambient는 shimmer 재순환이 발산하지 않아야 한다. Drone은 긴 steady input에서 beat·drift·filter state가 유한하게 유지되어야 한다. 각 preset은 딜레이 케이블 수보다 목표 소리와 조작 범위를 우선 평가한다.

## 인수인계 프롬프트

> M5의 advanced DSP를 모듈별로 구현하세요. 먼저 allpass/comb의 독립 reference fixture를 만들고 실제 kernel과 비교하세요. feedback SCC는 단일 Worklet island 내부만 허용하고 native 노드 경계를 넘는 샘플 정확도를 주장하지 마세요. 소리가 비슷하다는 청취만으로 수학 검증을 생략하지 말고 latency·tail·aliasing·실제 CPU 결과를 기록하세요.

## 종료 gate

고급 모듈의 수치시험 및 대표 preset의 청취 결과가 모두 있다. 필요한 알고리즘이 없을 때 기본 reverb로 조용히 치환하는 구현은 완료가 아니다.
