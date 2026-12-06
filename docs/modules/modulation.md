# 엔벌로프 / 모듈레이션 · 9개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## MOD-01 · AD Envelope / AD 엔벌로프

**ID:** `env-ad` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

트리거 뒤 상승과 감쇠를 수행한다.

초보자 설명: 소리가 천천히 피어나거나 짧게 튀도록 만드는 곡선입니다.

**구현 방식:** AudioWorklet · gate edge + envelope

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `attack` | 어택 | `0.1` | 0.001…20 · step 0.001 | s | log | 허용 |
| `decay` | 디케이 | `2` | 0.005…60 · step 0.005 | s | log | 허용 |
| `peak` | 피크 | `1` | 0…1 · step 0.01 | — | linear | 허용 |
| `curve` | 곡선 | `exponential` | linear (linear) / exponential (exponential) | — | linear | 구조/설정 |

### 알고리즘 / 동작

gate의 상승 에지에서 현재 값부터 attack를 시작한 후 decay로 0까지 이동한다. 재트리거는 현재 값에서 시작하는 soft retrigger를 기본으로 한다. 입력 펄스의 길이와 decay는 독립이다.

### 구현 주의점

네이티브 Tone.Envelope의 이벤트 방식도 쓸 수 있지만 케이블 gate를 메인 스레드에서 폴링하여 호출하지 않는다. gate→이벤트 변환이 없으면 worklet 내부에서 처리한다.

### 수용 시험

- [ ] 1샘플 gate 펄스를 놓치지 않을 것.
- [ ] 연속 재트리거에서 파형이 순간 0으로 떨어지지 않을 것.
- [ ] attack/decay 지정 시간 오차가 엔진 1샘플 이내일 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-02 · ADSR Envelope / ADSR 엔벌로프

**ID:** `env-adsr` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

게이트가 열려 있는 동안 유지하고 닫히면 릴리스한다.

초보자 설명: 건반을 누르고 있는 시간에 따라 소리의 길이가 달라집니다.

**구현 방식:** AudioWorklet · gate-driven ADSR

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `attack` | 어택 | `2` | 0.001…20 · step 0.001 | s | log | 허용 |
| `decay` | 디케이 | `1` | 0.005…30 · step 0.005 | s | log | 허용 |
| `sustain` | 서스테인 | `0.65` | 0…1 · step 0.01 | — | linear | 허용 |
| `release` | 릴리스 | `4` | 0.005…60 · step 0.005 | s | log | 허용 |

### 알고리즘 / 동작

상승 에지에서 attack→decay→sustain, 하강 에지에서 현재 값부터 release를 실행한다. voice별 독립 상태를 갖고 release 완료를 보이스 관리자에게 알려준다.

### 구현 주의점

음소거/정지/보이스 스틸링 시 릴리스 정책을 명시한다. sustain은 시간 단위가 아니라 유지 레벨이다.

### 수용 시험

- [ ] attack 도중 note-off가 와도 현재 레벨에서 release할 것.
- [ ] 보이스마다 gate 상태가 격리될 것.
- [ ] release 종료 후 0으로 수렴하고 보이스가 회수될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-03 · Multi Envelope / 다단 엔벌로프

**ID:** `env-multi` · **예정 단계:** M3 · **예상 비용:** 중간 · **상태:** specified

복수 구간을 연결한 자유 곡선을 재생한다.

초보자 설명: 한 번의 노트 동안 밝기나 음량이 복잡하게 변하도록 설계합니다.

**구현 방식:** AudioWorklet · breakpoint envelope

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `duration` | 전체 길이 | `8` | 0.01…120 · step 0.01 | s | log | 허용 |
| `depth` | 깊이 | `1` | 0…1 · step 0.01 | — | linear | 허용 |
| `loop` | 반복 | `False` | false / true | — | linear | 구조/설정 |

### 알고리즘 / 동작

정규화 시간·값·곡률의 breakpoint 배열을 node.state.shape 필드에 저장한다. 단조 증가 시간 좌표를 검증하고 각 구간을 샘플 카운터로 보간한다. 기본 shape는 rise/hold/fall 4점이다.

### 구현 주의점

점 편집 UI는 M3 후속 구현이다. 프로토타입의 duration/depth 조절만으로 실제 곡선 편집이 구현됐다고 간주하지 않는다.

### 수용 시험

- [ ] 정렬되지 않은 시간 좌표·빈 곡선이 가져오기에서 거부될 것.
- [ ] 마지막 점에서 loop 시작점으로 넘어가는 정책이 명시될 것.
- [ ] shape와 duration이 JSON 왕복에서 보존될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-04 · LFO / 저주파 발진기

**ID:** `lfo` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

규칙적으로 움직이는 제어 신호를 만든다.

초보자 설명: 필터나 팬 노브를 자동으로 천천히 움직이는 손과 같습니다.

**구현 방식:** Tone.LFO / AudioWorklet adapter

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: -2…2 (parameter-envelope). 실제 범위: offset - depth…offset + depth.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 속도 | `0.05` | 0.001…40 · step 0.001 | Hz | log | 허용 |
| `depth` | 깊이 | `0.6` | 0…1 · step 0.01 | — | linear | 허용 |
| `offset` | 중심 | `0.5` | -1…1 · step 0.01 | — | linear | 허용 |
| `shape` | 파형 | `sine` | sine (sine) / triangle (triangle) / sawtooth (sawtooth) / square (square) | — | linear | 구조/설정 |
| `phase` | 위상 | `0` | 0…360 · step 1 | deg | linear | 허용 |

### 알고리즘 / 동작

출력은 offset+depth×wave이다. 연결 시 대상 단위로 바꾸는 edge adapter를 둔다. reset 게이트를 사용할 경우 해당 신호 경로는 sample-accurate phase reset을 지원해야 한다.

### 구현 주의점

여기서 cv는 정규화 값이며 Hz가 아니다. 필터 cutoff에 직접 연결할 때 예를 들어 200…2000 Hz의 매핑을 연결 속성으로 저장한다.

### 수용 시험

- [ ] 0.05 Hz 출력의 20초 주기가 sampleRate와 일치할 것.
- [ ] 프로토타입에 저장된 depth/offset/phase가 로드 후 유지될 것.
- [ ] 정규화 CV를 Hz로 해석하지 않고 어댑터를 통해 변환할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-05 · Quadrature LFO / 직교 LFO

**ID:** `lfo-quadrature` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

90도 차이의 네 개 변조 신호를 제공한다.

초보자 설명: 여러 소리가 서로 다른 타이밍으로 움직이게 합니다.

**구현 방식:** AudioWorklet · shared phase oscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | 0° | cv | normalized | audio | 1 | — / output |
| 출력 | `q90` | 90° | cv | normalized | audio | 1 | — / output |
| 출력 | `q180` | 180° | cv | normalized | audio | 1 | — / output |
| 출력 | `q270` | 270° | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: -2…2 (parameter-envelope). 실제 범위: offset - depth…offset + depth.

`q90` 출력 외곽: -2…2 (parameter-envelope). 실제 범위: offset - depth…offset + depth.

`q180` 출력 외곽: -2…2 (parameter-envelope). 실제 범위: offset - depth…offset + depth.

`q270` 출력 외곽: -2…2 (parameter-envelope). 실제 범위: offset - depth…offset + depth.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 속도 | `0.03` | 0.001…40 · step 0.001 | Hz | log | 허용 |
| `depth` | 깊이 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `offset` | 중심 | `0.5` | -1…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

하나의 phase accumulator에서 0,¼,½,¾ 주기 오프셋을 읽는다. 네 개를 독립 clock으로 실행하여 시간이 지나며 어긋나게 만들지 않는다.

### 구현 주의점

out 외 3개 출력은 별도 포트다. 완전한 스테레오 CV 규격을 뜻하는 것은 아니다.

### 수용 시험

- [ ] 4개 출력의 상대 위상 오차가 1샘플 이내일 것.
- [ ] 리셋 시 4개 위상이 함께 이동할 것.
- [ ] 4개 LFO 인스턴스 대비 비용을 측정할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-06 · Sample & Hold / 샘플 앤 홀드

**ID:** `sample-hold` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

게이트 순간 입력값을 포착해 다음 게이트까지 유지한다.

초보자 설명: 계속 바뀌는 값을 일정한 계단형 값으로 바꿉니다.

**구현 방식:** AudioWorklet · sample latch

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `initial` | 초기 값 | `0.5` | -1…1 · step 0.01 | — | linear | 허용 |
| `glide` | 글라이드 | `0` | 0…5 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

상승 에지의 입력 샘플을 latch에 저장한다. glide=0이면 즉시, 그 외에는 고정한 시간 동안 이전 값에서 새 값으로 보간한다. 입력이 없으면 initial을 유지한다.

### 구현 주의점

랜덤 생성기 자체가 아니다. 무작위 계단 신호는 Random 또는 Noise의 제어 변환과 함께 구성한다.

### 수용 시험

- [ ] 정해진 샘플의 입력값을 오차 없이 포착할 것.
- [ ] gate high가 유지되어도 매 샘플 재포착하지 않을 것.
- [ ] glide 중 재트리거의 출발값은 현재 출력일 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-07 · Slew Limiter / 슬루 리미터

**ID:** `slew` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

급격한 제어값 변화를 부드럽게 연결한다.

초보자 설명: 계단형 움직임을 미끄러지듯 바꿉니다.

**구현 방식:** AudioWorklet · asymmetric slew

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `rise` | 상승 시간 | `0.2` | 0.001…20 · step 0.001 | s | log | 허용 |
| `fall` | 하강 시간 | `0.4` | 0.001…20 · step 0.001 | s | log | 허용 |

### 알고리즘 / 동작

상승·하강 방향에 따라 서로 다른 시간 상수를 적용한다. v1은 1차 지수 응답으로 정의하고 UI 시간은 63.2% 도달 시정수로 문서화한다.

### 구현 주의점

피치 포르타멘토에 쓰려면 pitch↔cv 어댑터로 반음 단위를 보존한다. 시간 의미를 선형 full-scale ramp와 혼동하지 않는다.

### 수용 시험

- [ ] 단위 계단 응답의 시정수가 지정값과 일치할 것.
- [ ] 극단 rise/fall 설정에서 overshoot가 없을 것.
- [ ] sampleRate 변경 시 시간 거동이 유지될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-08 · Envelope Follower / 엔벌로프 추적기

**ID:** `env-follower` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

입력 소리의 크기를 제어 신호로 추출한다.

초보자 설명: 소리가 커질수록 다른 효과도 강해지게 만들 수 있습니다.

**구현 방식:** AudioWorklet · rectifier + follower

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `attack` | 추적 어택 | `0.01` | 0.001…1 · step 0.001 | s | log | 허용 |
| `release` | 추적 릴리스 | `0.2` | 0.005…5 · step 0.005 | s | log | 허용 |
| `sensitivity` | 민감도 | `1` | 0.1…10 · step 0.1 | — | linear | 허용 |

### 알고리즘 / 동작

좌우 입력의 peak 절댓값을 합의된 방식(max)으로 통합하고 attack/release 지수 추적을 적용한다. sensitivity 후 0…1로 제한한다.

### 구현 주의점

FFT 시각화 프레임에서 RMS를 읽어 제어하지 않는다. 신호 처리 경로에 있어 샘플 시점과 독립 상태가 유지되어야 한다.

### 수용 시험

- [ ] 동일 진폭의 좌우 반대 위상 신호가 합산 소거되지 않을 것.
- [ ] 무음에서 잔류 출력이 허용 epsilon 이하로 감소할 것.
- [ ] attack/release 응답 시간이 명세와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## MOD-09 · Macro Control / 매크로 컨트롤

**ID:** `macro` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

하나의 값으로 여러 파라미터를 함께 조절한다.

초보자 설명: 초보자는 밝기·밀도·공간 같은 큰 손잡이부터 사용할 수 있습니다.

**구현 방식:** Tone.Signal / graph macro mapper

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | MOD | cv | normalized | audio | 1 | value / offset |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `value` | 값 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `smoothing` | 평활 | `0.05` | 0.001…2 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

매크로 기본값과 CV 변조를 합산·클램프·평활한 뒤 내보낸다. 각 목적지의 단위·min/max·곡선·극성은 patch.macros[].targets에 따로 저장한다.

### 구현 주의점

모듈 수가 추가되지 않는 UI 매크로와 실제 macro 노드를 구분한다. preset 상단 매크로도 동일한 매핑 계약을 공유한다.

### 수용 시험

- [ ] 하나의 매크로가 여러 대상에 정해진 범위·곡선으로 적용될 것.
- [ ] 대상 모듈 삭제 시 dangling target을 검출할 것.
- [ ] macro.value 변경이 패치 저장·undo에 포함될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
