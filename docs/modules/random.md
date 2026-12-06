# 랜덤 / 논리 · 10개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## RND-01 · Random Voltage / 랜덤 값

**ID:** `random` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

트리거마다 재현 가능한 난수를 생성한다.

초보자 설명: 같은 시드를 쓰면 같은 우연을 다시 들을 수 있습니다.

**구현 방식:** AudioWorklet · seeded PRNG

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: -1…1 (parameter-envelope).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `min` | 최소 | `0` | -1…1 · step 0.01 | — | linear | 허용 |
| `max` | 최대 | `1` | -1…1 · step 0.01 | — | linear | 허용 |
| `seed` | 시드 | `314` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

게이트 상승 에지마다 독립 PRNG 스트림을 한 번 소비해 [min,max] 구간에 사상한다. min≤max를 보장하며 노드 ID에 기반한 seed 파생 규칙을 버전화한다.

### 구현 주의점

오프라인과 실시간의 렌더 블록 분할이 바뀌어도 gate 순서가 같으면 결과가 같아야 한다.

### 수용 시험

- [ ] 동일 seed·gate 시퀀스에서 출력값 배열이 일치할 것.
- [ ] gate high 지속 중 RNG를 추가 소비하지 않을 것.
- [ ] min=max인 경우 상수 출력으로 동작할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-02 · Chance Gate / 확률 게이트

**ID:** `chance` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

확률에 따라 입력 게이트를 통과시킨다.

초보자 설명: 모든 박자에 소리가 나지 않도록 여백을 만듭니다.

**구현 방식:** AudioWorklet · seeded gate mask

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 입력 | `probability` | PROBABILITY | cv | normalized | audio | 1 | probability / absolute |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `probability` | 발생 확률 | `0.65` | 0…1 · step 0.01 | — | linear | 허용 |
| `seed` | 시드 | `521` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

상승 에지에서 한 번 추첨하고 그 gate가 내려올 때까지 통과 여부를 유지한다. probability는 연결 시 대체되며 0…1로 제한한다.

### 구현 주의점

트리거 펄스 생성기가 아니라 입력 gate의 폭을 보존하는 마스크다.

### 수용 시험

- [ ] 확률 0에서는 모두 차단하고 1에서는 모두 통과할 것.
- [ ] 통과된 gate의 길이가 원본과 같을 것.
- [ ] 고정 seed에서 이진 선택 결과를 재현할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-03 · Random Walk / 랜덤 워크

**ID:** `random-walk` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

직전 값에서 조금씩 이동하는 불규칙 곡선을 만든다.

초보자 설명: 갑자기 튀는 난수보다 유기적인 변화를 만듭니다.

**구현 방식:** AudioWorklet · bounded seeded walk

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `step` | 보폭 | `0.1` | 0.001…1 · step 0.001 | — | linear | 허용 |
| `initial` | 시작 값 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `glide` | 글라이드 | `1` | 0…20 · step 0.01 | s | linear | 허용 |
| `seed` | 시드 | `2101` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

상승 에지마다 ±step의 난수 증분을 더하고 0…1 경계에서 반사한다. glide는 목표값까지의 보간이며 RNG 소비와 분리한다.

### 구현 주의점

경계 클리핑으로 끝에 붙는 분포를 만들지 않도록 반사 규칙을 사용한다.

### 수용 시험

- [ ] 긴 시퀀스에서도 0…1 범위를 벗어나지 않을 것.
- [ ] step=0에 가까울수록 변화가 줄어들 것.
- [ ] 같은 seed에서 경계 반사까지 동일하게 재현할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-04 · Comparator / 비교기

**ID:** `comparator` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

입력이 임계값을 넘으면 게이트를 켠다.

초보자 설명: 특정 값에 도달했을 때만 이벤트를 발생시킵니다.

**구현 방식:** AudioWorklet · Schmitt comparator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 임계값 | `0.5` | -1…1 · step 0.01 | — | linear | 허용 |
| `hysteresis` | 히스테리시스 | `0.02` | 0…0.5 · step 0.001 | — | linear | 허용 |

### 알고리즘 / 동작

threshold±hysteresis/2의 상·하 임계로 상태를 전환한다. 초기 상태는 low이며 boundary 포함 규칙을 고정한다.

### 구현 주의점

히스테리시스는 경계 근처의 작은 흔들림으로 인한 불필요한 gate 토글을 억제한다.

### 수용 시험

- [ ] 임계 주변 작은 잡음에서 gate가 과도하게 떨리지 않을 것.
- [ ] 상승/하강 임계값이 구별될 것.
- [ ] 초기 상태가 저장된 입력 유무와 무관하게 결정적일 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-05 · AND / 논리 AND

**ID:** `logic-and` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 게이트 입력을 논리 연산한다.

초보자 설명: 두 리듬을 겹치거나 서로 다른 순간만 선택합니다.

**구현 방식:** AudioWorklet · sample logic

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | gate | boolean | audio | 1 | — / signal |
| 입력 | `b` | B | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 임계값 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

입력은 threshold 이상이면 high로 해석한다. 매 샘플 A && B을 계산하여 0 또는 1을 출력한다. 미연결 입력은 0이다.

### 구현 주의점

이벤트 목록의 논리와 지속 gate 신호의 논리가 다르다. 여기서는 매 샘플 gate 상태에 적용한다.

### 수용 시험

- [ ] 입력 00/01/10/11 진리표를 모두 만족할 것.
- [ ] 1샘플 펄스가 블록 경계에 있어도 보존할 것.
- [ ] 연결되지 않은 입력이 true로 취급되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-06 · OR / 논리 OR

**ID:** `logic-or` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 게이트 입력을 논리 연산한다.

초보자 설명: 두 리듬을 겹치거나 서로 다른 순간만 선택합니다.

**구현 방식:** AudioWorklet · sample logic

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | gate | boolean | audio | 1 | — / signal |
| 입력 | `b` | B | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 임계값 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

입력은 threshold 이상이면 high로 해석한다. 매 샘플 A || B을 계산하여 0 또는 1을 출력한다. 미연결 입력은 0이다.

### 구현 주의점

이벤트 목록의 논리와 지속 gate 신호의 논리가 다르다. 여기서는 매 샘플 gate 상태에 적용한다.

### 수용 시험

- [ ] 입력 00/01/10/11 진리표를 모두 만족할 것.
- [ ] 1샘플 펄스가 블록 경계에 있어도 보존할 것.
- [ ] 연결되지 않은 입력이 true로 취급되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-07 · XOR / 논리 XOR

**ID:** `logic-xor` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 게이트 입력을 논리 연산한다.

초보자 설명: 두 리듬을 겹치거나 서로 다른 순간만 선택합니다.

**구현 방식:** AudioWorklet · sample logic

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | gate | boolean | audio | 1 | — / signal |
| 입력 | `b` | B | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `threshold` | 임계값 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

입력은 threshold 이상이면 high로 해석한다. 매 샘플 A !== B을 계산하여 0 또는 1을 출력한다. 미연결 입력은 0이다.

### 구현 주의점

이벤트 목록의 논리와 지속 gate 신호의 논리가 다르다. 여기서는 매 샘플 gate 상태에 적용한다.

### 수용 시험

- [ ] 입력 00/01/10/11 진리표를 모두 만족할 것.
- [ ] 1샘플 펄스가 블록 경계에 있어도 보존할 것.
- [ ] 연결되지 않은 입력이 true로 취급되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-08 · Gate Delay / 게이트 지연

**ID:** `gate-delay` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

게이트의 시작과 끝을 함께 지연한다.

초보자 설명: 같은 리듬이 조금 뒤따라 나오게 만듭니다.

**구현 방식:** AudioWorklet · gate ring buffer

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `time` | 지연 시간 | `0.125` | 0…4 · step 0.001 | s | linear | 허용 |
| `changeMode` | 시간 변경 | `nextGate` | nextGate (다음 게이트부터) / immediate (즉시) | — | linear | 구조/설정 |

### 알고리즘 / 동작

gate의 양 에지를 일정 시간 지연해 폭을 보존한다. 기본 모드에서는 현재 high pulse의 delay를 유지하며 새 delay는 다음 상승 에지부터 적용한다.

### 구현 주의점

단순 setTimeout으로 구현하지 않는다. 엔진 샘플 카운터 기준으로 지연 이벤트나 신호 버퍼를 관리한다.

### 수용 시험

- [ ] 지연 후 gate 폭이 입력과 같을 것.
- [ ] 0초와 최대 지연에서 버퍼 경계가 정상일 것.
- [ ] 정지·리셋 때 대기 gate가 해제될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-09 · Clock Divider / 클록 분주기

**ID:** `clock-divider` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

N번의 입력 클록 중 한 번씩 펄스를 출력한다.

초보자 설명: 빠른 리듬에서 느린 리듬을 얻습니다.

**구현 방식:** AudioWorklet · edge counter

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `clock` | CLOCK | clock | boolean | audio | 1 | — / signal |
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | clock | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `division` | 분주 | `4` | 1…32 · step 1 | — | linear | 구조/설정 |
| `offset` | 오프셋 | `0` | 0…31 · step 1 | — | linear | 구조/설정 |
| `width` | 펄스 폭 | `0.01` | 0.001…0.1 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

clock 상승 에지를 센다. count mod division=offset mod division에서 pulse를 출력한다. 리셋은 다음 clock을 0번째로 처리하며 동시에 reset/clock이면 reset이 먼저다.

### 구현 주의점

듀티를 반으로 나누는 frequency divider와 구분한다. 출력은 명시된 짧은 트리거 펄스다.

### 수용 시험

- [ ] division=4에서 16개 clock에 4개 펄스를 생성할 것.
- [ ] reset과 clock 동시 도착의 우선순위가 결정적일 것.
- [ ] offset이 division 이상이어도 정의된 modulo 결과를 낼 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## RND-10 · Bernoulli Gate / 베르누이 게이트

**ID:** `bernoulli` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

각 게이트를 A 또는 B 출력으로 확률 분배한다.

초보자 설명: 같은 시작점에서 서로 다른 두 흐름을 만듭니다.

**구현 방식:** AudioWorklet · seeded route switch

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 입력 | `probability` | P(B) | cv | normalized | audio | 1 | probability / absolute |
| 출력 | `a` | A | gate | boolean | audio | 1 | — / output |
| 출력 | `b` | B | gate | boolean | audio | 1 | — / output |

`a` 출력 외곽: 0…1 (guaranteed).

`b` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `probability` | B 확률 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `seed` | 시드 | `813` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

상승 에지마다 한 출력을 선택하고 입력 gate가 low가 될 때까지 선택을 유지한다. 선택하지 않은 출력은 0이다.

### 구현 주의점

두 출력의 OR는 입력 gate와 일치해야 하며 동시에 high가 되는 상태를 만들지 않는다.

### 수용 시험

- [ ] a OR b가 입력 gate와 같고 a AND b는 항상 0일 것.
- [ ] 확률 0/1이 항상 A/B로 라우팅할 것.
- [ ] 원래 gate 길이와 seed 재현성을 보존할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
