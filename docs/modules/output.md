# 믹서 / 출력 / 분석 · 9개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## OUT-01 · VCA / 진폭 제어기

**ID:** `vca` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

제어 신호로 오디오 크기를 바꾼다.

초보자 설명: 엔벌로프를 연결하면 소리의 시작과 끝이 생깁니다.

**구현 방식:** Tone.Gain / GainNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `gain` | GAIN | cv | normalized | audio | 1 | gain / multiply |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `gain` | 게인 | `0.7` | 0…2 · step 0.01 | — | linear | 허용 |
| `smoothing` | 평활 | `0.005` | 0…0.1 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

gain 입력이 연결되면 effectiveGain=clamp(baseGain×CV,0,2)로 적용한다. 미연결 CV의 곱셈 항등값은 1이다. 오디오×gain 연산은 audio-rate이며 노브 변경만 smoothing한다. envelope 파형에 추가 smoothing을 무조건 중첩하지 않는다.

### 구현 주의점

VCA를 Ring Modulator와 구분하기 위해 v1 기본은 음수 gain을 허용하지 않는다. 다른 GainNode 경로의 연결 정책과 일관되게 만든다. gain CV는 baseGain의 곱셈 배율이다. macro가 baseGain을 바꾸면 엔벌로프 연결 상태에서도 음량 변화가 반영된다.

### 수용 시험

- [ ] CV 미연결에서 gain=0이면 무음, gain=1이면 원본일 것.
- [ ] baseGain=0.5, CV=0.4일 때 effectiveGain=0.2일 것.
- [ ] CV 연결 시 기본 gain이 가산되거나 대체되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-02 · Mixer 4 / 4채널 믹서

**ID:** `mixer` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

네 개 오디오 입력을 레벨별로 합친다.

초보자 설명: 여러 소리 층을 하나로 모읍니다.

**구현 방식:** Tone.Gain buses / native AudioNode summing

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in1` | IN 1 | audio | amplitude | audio | 2 | — / signal |
| 입력 | `in2` | IN 2 | audio | amplitude | audio | 2 | — / signal |
| 입력 | `in3` | IN 3 | audio | amplitude | audio | 2 | — / signal |
| 입력 | `in4` | IN 4 | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `level1` | 채널 1 | `0.5` | 0…1.5 · step 0.01 | — | linear | 허용 |
| `level2` | 채널 2 | `0.5` | 0…1.5 · step 0.01 | — | linear | 허용 |
| `level3` | 채널 3 | `0.5` | 0…1.5 · step 0.01 | — | linear | 허용 |
| `level4` | 채널 4 | `0.5` | 0…1.5 · step 0.01 | — | linear | 허용 |
| `master` | 마스터 | `0.7` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

out=master×Σ(level_i×in_i)이다. 각 입력은 mono/stereo를 받아 프로젝트의 stereo bus 규칙으로 확장하고 합한다. v1은 자동 정규화하지 않는다.

### 구현 주의점

동일 신호를 여러 입력에 연결하면 레벨이 합산된다. 헤드룸과 peak meter를 제공하며 limiter는 별도 모듈이다.

### 수용 시험

- [ ] 입력 4개에 동일 사인파를 넣었을 때 예측 합산 gain과 일치할 것.
- [ ] 미연결 채널이 0으로 처리될 것.
- [ ] 채널 레벨을 바꿔도 다른 채널의 상태를 재시작하지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-03 · Stereo Pan / 스테레오 팬

**ID:** `pan` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

소리를 좌우 사이에 배치한다.

초보자 설명: 소리가 어느 방향에서 들릴지 정합니다.

**구현 방식:** Tone.Panner / StereoPannerNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `pan` | PAN | cv | normalized | audio | 1 | pan / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `pan` | 팬 | `0` | -1…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

mono 입력에는 equal-power panning을 적용하고 stereo 입력은 네이티브 stereo panning 규칙을 사용한다. pan 범위는 −1…1이다.

### 구현 주의점

스테레오 폭을 줄이거나 넓히는 Width와 다르다. 입력 채널 구성이 바뀌면 공간 인식이 달라진다.

### 수용 시험

- [ ] 모노 입력에서 pan=−1/1은 좌/우에만 나타날 것.
- [ ] 중앙 팬의 gain 법칙을 측정할 것.
- [ ] 빠른 pan 변조에서 클릭이 없을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-04 · Stereo Width / 스테레오 폭

**ID:** `width` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

Mid/Side 비율로 좌우 폭을 조절한다.

초보자 설명: 공간감을 좁히거나 넓히면서 중앙 소리를 유지합니다.

**구현 방식:** Tone.StereoWidener / explicit M/S matrix

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `width` | WIDTH | cv | normalized | audio | 1 | width / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `width` | 폭 | `0.65` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

Tone의 width 범위와 center 의미를 버전 검증 후 어댑터에 고정한다. 직접 구현이면 M=(L+R)/2, S=(L−R)/2, L'=M+kS, R'=M−kS와 UI→k 맵을 명시한다.

### 구현 주의점

mono 입력에서 없던 공간 정보가 생긴다고 표현하지 않는다. 최대 폭의 mono compatibility를 측정한다.

### 수용 시험

- [ ] width=0에서 좌우가 동일한 mono가 될 것.
- [ ] 동일 좌우 입력이 width 변경으로 불필요하게 이동하지 않을 것.
- [ ] 설정값에 따른 mono sum·상관도를 기록할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-05 · Compressor / 컴프레서

**ID:** `compressor` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

큰 소리의 다이내믹을 줄인다.

초보자 설명: 소리 층이 겹칠 때 레벨 변화를 정돈합니다.

**구현 방식:** Tone.Compressor / DynamicsCompressorNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 임계값 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |
| `ratio` | 압축비 | `3` | 1…20 · step 0.1 | — | linear | 허용 |
| `attack` | 어택 | `0.01` | 0.001…1 · step 0.001 | s | log | 허용 |
| `release` | 릴리스 | `0.25` | 0.005…2 · step 0.005 | s | log | 허용 |
| `knee` | 니 | `12` | 0…40 · step 0.1 | dB | linear | 허용 |

### 알고리즘 / 동작

native compressor를 래핑하고 입력/출력 및 reduction 계측을 제공한다. 내장 파라미터의 automation rate를 확인해 지원 범위만 노출한다.

### 구현 주의점

v1은 sidechain 입력이 없다. future ducking을 가짜 external sidechain 기능으로 표기하지 않는다.

### 수용 시험

- [ ] 정적 입력 레벨 sweep에서 threshold/ratio의 예상 변화가 나타날 것.
- [ ] attack/release 단위가 초로 올바르게 매핑될 것.
- [ ] 변경 가능한 파라미터와 k-rate 제한을 문서화할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-06 · Limiter / 리미터

**ID:** `limiter` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

출력의 큰 피크를 억제한다.

초보자 설명: 억제 기준과 릴리스로 피크의 크기와 회복 시간을 조절합니다.

**구현 방식:** Web Audio DynamicsCompressorNode; measured peak/true-peak policy

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 억제 기준 | `-1` | -12…0 · step 0.1 | dB | linear | 허용 |
| `release` | 릴리스 | `0.1` | 0.01…1 · step 0.01 | s | linear | 허용 |

### 알고리즘 / 동작

고정 20:1 비율과 1ms 어택의 네이티브 다이내믹스가 신호를 압축한다. threshold와 release는 브라우저 오디오 파라미터에 반영한다.

### 구현 주의점

억제 기준은 압축이 시작되는 레벨이다. 샘플 피크와 보간 true peak는 시험에서 따로 기록한다. 마스터의 비유한 값 차단·panic mute와 역할을 분리한다.

### 수용 시험

- [ ] 임펄스·사각파·서브베이스로 실제 sample/true peak를 측정할 것.
- [ ] threshold 변경 후 출력 gain이 예상 범위로 회복할 것.
- [ ] UI release가 동작하지 않는 장식 파라미터로 남지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-07 · Master Output / 마스터 출력

**ID:** `output` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

최종 오디오 버스와 렌더 대상을 정의한다.

초보자 설명: 이 블록까지 연결된 소리가 최종 결과가 됩니다.

**구현 방식:** Tone.Destination + master safety bus

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |

출력 포트 없음. 오디오 목적지 또는 관측 종단이다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `volume` | 마스터 레벨 | `-6` | -60…0 · step 0.1 | dB | linear | 허용 |
| `muted` | 음소거 | `False` | false / true | — | linear | 구조/설정 |

### 알고리즘 / 동작

패치당 활성 출력은 하나다. 클릭 이후 AudioContext를 시작하고 gain ramp·DC/비유한 값 대응·출력 meter를 거쳐 destination 또는 recorder로 전달한다. 렌더 시 speaker destination 대신 OfflineContext destination을 쓴다.

### 구현 주의점

프로토타입은 오디오 엔진이 연결되지 않으며 움직이는 가짜 meter를 표시하지 않는다. M2에서 실제 오디오를 연결할 때 status를 전환한다.

### 수용 시험

- [ ] 사용자 gesture 이전 자동 소리 재생이 발생하지 않을 것.
- [ ] panic mute가 모든 활성 voice와 tail에 적용될 것.
- [ ] 출력 누락·중복은 패치 validation에서 명확히 보고할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-08 · Oscilloscope / 오실로스코프

**ID:** `scope` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

연결된 오디오 또는 CV 파형을 관찰한다.

초보자 설명: 소리가 어떤 모양인지 눈으로 확인합니다.

**구현 방식:** AnalyserNode / AudioWorklet decimated telemetry

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |

출력 포트 없음. 오디오 목적지 또는 관측 종단이다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `window` | 시간 창 | `0.04` | 0.001…1 · step 0.001 | s | log | 허용 |
| `gain` | 표시 배율 | `1` | 0.1…10 · step 0.1 | — | linear | 허용 |
| `channel` | 채널 | `left` | left (left) / right (right) / mono (mono) | — | linear | 구조/설정 |

### 알고리즘 / 동작

audio 포트가 기본이고 CV 검사에는 명시적 probe adapter를 사용한다. DSP에서는 작은 일정 크기의 snapshot만 전송하고 UI는 별도 프레임 속도로 그린다. 관측기는 audio graph를 변경하지 않는다.

### 구현 주의점

프로토타입은 실제 데이터가 없으므로 empty state 또는 '예시 파형'만 사용한다. canvas 그림을 실제 계측값처럼 표기하지 않는다.

### 수용 시험

- [ ] 알려진 사인파의 주기/진폭 표시가 입력과 일치할 것.
- [ ] 스코프를 여러 개 열어도 오디오 출력이 달라지지 않을 것.
- [ ] 탭 비활성화 시 UI 그리기만 줄이고 DSP 상태를 흔들지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## OUT-09 · Spectrum / 스펙트럼 분석기

**ID:** `spectrum` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

오디오의 주파수별 크기를 보여준다.

초보자 설명: 저음·중음·고음이 얼마나 포함되는지 확인합니다.

**구현 방식:** Tone.FFT / AnalyserNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |

출력 포트 없음. 오디오 목적지 또는 관측 종단이다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `fftSize` | FFT 크기 | `2048` | 1024 (1024) / 2048 (2048) / 4096 (4096) / 8192 (8192) | — | linear | 구조/설정 |
| `smoothing` | 표시 평활 | `0.8` | 0…0.99 · step 0.01 | — | linear | 허용 |
| `floor` | 표시 하한 | `-90` | -120…-30 · step 1 | dB | linear | 허용 |

### 알고리즘 / 동작

실제 sampleRate로 bin 주파수를 계산하고 로그 주파수 축에 표시한다. 입력 채널의 downmix 정책을 명시하고 dBFS amplitude 기준과 window 보정을 정의한다.

### 구현 주의점

FFT 크기는 주파수 해상도와 시간 관측 길이의 tradeoff다. 스펙트럼 표시를 실시간 정밀 loudness 측정기로 소개하지 않는다.

### 수용 시험

- [ ] 440 Hz와 1 kHz 사인파의 peak bin이 해상도 이내에 위치할 것.
- [ ] sampleRate 변경 후 축이 올바르게 갱신될 것.
- [ ] 무음에서 -Infinity를 UI 오류 없이 표시할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
