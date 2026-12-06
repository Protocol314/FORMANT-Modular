# 수학 / 유틸리티 · 10개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## UTL-01 · Constant / 상수

**ID:** `constant` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

일정한 제어 신호를 제공한다.

초보자 설명: 케이블로 고정 값을 전달할 때 사용합니다.

**구현 방식:** Tone.Signal / ConstantSourceNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 유효 단위는 `params.unit`에서 파생한다. 변환표: `{'normalized': 'normalized', 'Hz': 'hz', 'semitones': 'midi', 'seconds': 'seconds', 'volts': 'volts'}`. 연결 검증 전에 적용한다.

입력 포트 없음. 사용자 파라미터 또는 자체 발생 상태로 작동한다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `value` | 값 | `0.5` | -10000…10000 · step 0.01 | — | linear | 허용 |
| `unit` | 단위 | `normalized` | normalized (normalized) / Hz (Hz) / semitones (semitones) / seconds (seconds) / volts (V) | — | linear | 구조/설정 |

### 알고리즘 / 동작

선택한 unit을 포트의 런타임 단위 메타데이터로 반영한다. 값이 바뀌면 smoothing policy를 적용한다. 단위 변경은 연결 유효성 재검사를 수행한다.

### 구현 주의점

UI unit 표시만 바꾸고 수치 환산을 하지 않는다. unit 변경은 사용자가 의미를 바꾸는 동작이며 자동 환산은 edge adapter에 명시한다.

### 수용 시험

- [ ] 연결된 여러 목적지에 같은 값을 전달할 것.
- [ ] unit 변경으로 부적합해진 연결을 표시할 것.
- [ ] 삭제 시 ConstantSource가 중지될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-02 · Attenuverter / 감쇠·반전

**ID:** `attenuverter` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

제어 신호의 크기를 줄이거나 극성을 뒤집는다.

초보자 설명: 움직임이 너무 크면 줄이고 반대로 움직이게 할 수 있습니다.

**구현 방식:** Tone.Multiply / AudioWorklet scalar

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `amount` | 배율 | `0.5` | -2…2 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

out=in×amount이다. 단위는 입력을 보존한다. audio 신호에도 같은 곱셈을 적용하고 싶으면 VCA를 사용한다.

### 구현 주의점

연산 후 임의 클리핑하지 않는다. 목적지 허용 범위는 edge/destination 정책에서 처리한다.

### 수용 시험

- [ ] amount=0/1/−1에서 각각 0/원본/반전 결과일 것.
- [ ] 입력 단위를 유지할 것.
- [ ] 스무딩을 적용한 amount 변경이 클릭을 줄일 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-03 · Offset / 오프셋

**ID:** `offset` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

제어 신호에 고정 값을 더한다.

초보자 설명: 움직임의 중심점을 바꿉니다.

**구현 방식:** Tone.Add / AudioWorklet add

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `value` | 오프셋 | `0.5` | -10000…10000 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

out=in+value이다. 입력의 단위에 따라 value를 해석하며 자동으로 0…1에 제한하지 않는다.

### 구현 주의점

입력과 더하는 값의 단위가 일치해야 한다. 이조는 pitch 타입의 Transpose 모듈을 우선 사용한다.

### 수용 시험

- [ ] 상수·램프 입력의 출력이 이론식과 일치할 것.
- [ ] 음수와 1을 넘는 출력이 소실되지 않을 것.
- [ ] 파라미터 왕복에서 단위와 수치가 유지될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-04 · Add / 덧셈

**ID:** `add` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 연속 제어 신호를 수학적으로 결합한다.

초보자 설명: 여러 움직임을 합치거나 서로의 크기에 영향을 줍니다.

**구현 방식:** AudioWorklet · scalar arithmetic

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | cv | normalized | audio | 1 | — / signal |
| 입력 | `b` | B | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| — | 별도 노브 없음 | — | — | — | — | — |

### 알고리즘 / 동작

out=A+B이다. 두 입력의 단위가 같아야 하며 미연결 입력은 0이다.

### 구현 주의점

일반 오디오 합산은 Mixer, 진폭 곱셈은 VCA를 사용한다. 제어 연산기의 타입·단위 정책을 느슨한 전압 연결과 혼동하지 않는다.

### 수용 시험

- [ ] 양수·음수·0의 기준 벡터가 기대 수치와 일치할 것.
- [ ] 입력 비유한 값이 엔진 전체에 전파되지 않을 것.
- [ ] 작은 CV 값이 UI 반올림으로 소실되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-05 · Multiply / 곱셈

**ID:** `multiply` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 연속 제어 신호를 수학적으로 결합한다.

초보자 설명: 여러 움직임을 합치거나 서로의 크기에 영향을 줍니다.

**구현 방식:** AudioWorklet · scalar arithmetic

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | cv | normalized | audio | 1 | — / signal |
| 입력 | `b` | B | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `gain` | 미연결 B 값 | `1` | -10…10 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

out=A×B이다. v1은 B를 무차원 배율로 제한하며 A의 단위를 유지한다. 미연결 B는 기본 gain을 사용한다.

### 구현 주의점

일반 오디오 합산은 Mixer, 진폭 곱셈은 VCA를 사용한다. 제어 연산기의 타입·단위 정책을 느슨한 전압 연결과 혼동하지 않는다.

### 수용 시험

- [ ] 양수·음수·0의 기준 벡터가 기대 수치와 일치할 것.
- [ ] 입력 비유한 값이 엔진 전체에 전파되지 않을 것.
- [ ] 작은 CV 값이 UI 반올림으로 소실되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-06 · Min / Max / 최솟값·최댓값

**ID:** `minmax` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 입력 중 더 작거나 큰 값을 선택한다.

초보자 설명: 두 움직임을 비교해 한쪽 경계를 따라갑니다.

**구현 방식:** AudioWorklet · min/max

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | cv | normalized | audio | 1 | — / signal |
| 입력 | `b` | B | cv | normalized | audio | 1 | — / signal |
| 출력 | `min` | MIN | cv | normalized | audio | 1 | — / output |
| 출력 | `max` | MAX | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| — | 별도 노브 없음 | — | — | — | — | — |

### 알고리즘 / 동작

매 샘플 min(A,B), max(A,B)를 두 포트에 출력한다. 같은 단위의 신호만 비교한다. 미연결 입력은 0이다.

### 구현 주의점

out이라는 단일 기본 포트가 없으므로 UI와 serializer가 명시 포트 ID를 사용해야 한다.

### 수용 시험

- [ ] 두 출력의 합이 A+B와 일치할 것.
- [ ] A=B일 때 두 출력이 같을 것.
- [ ] 단위 불일치 연결을 차단하거나 어댑터를 요구할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-07 · Clamp / 범위 제한

**ID:** `clamp` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

제어값을 최소·최대 범위 안으로 제한한다.

초보자 설명: 노브가 지나치게 움직이지 않도록 경계를 둡니다.

**구현 방식:** AudioWorklet · clamp

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `min` | 최소 | `0` | -10000…10000 · step 0.01 | — | linear | 허용 |
| `max` | 최대 | `1` | -10000…10000 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

out=min(max(in,min),max)이며 min≤max를 검증한다. 단위는 입력을 보존하고 bounds도 같은 단위를 사용한다.

### 구현 주의점

이 모듈은 오디오 피크 limiter를 대체하지 않는다. 신호를 잘라내므로 모듈레이션 곡선의 모양이 바뀐다.

### 수용 시험

- [ ] 경계 아래/내부/위 입력이 정확히 처리될 것.
- [ ] min=max에서 상수 출력이 될 것.
- [ ] 역전 경계는 import 및 UI 모두에서 거부될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-08 · Range Map / 범위 매핑

**ID:** `map` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

입력 범위를 다른 단위·범위로 바꾼다.

초보자 설명: 0~1 움직임을 실제 음높이나 필터 주파수로 바꿉니다.

**구현 방식:** AudioWorklet · unit-aware range map

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | CV | cv | normalized | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

`out` 유효 단위는 `params.outputUnit`에서 파생한다. 변환표: `{'normalized': 'normalized', 'Hz': 'hz', 'semitones': 'midi', 'seconds': 'seconds', 'volts': 'volts'}`. 연결 검증 전에 적용한다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `inMin` | 입력 최소 | `0` | -10000…10000 · step 0.01 | — | linear | 허용 |
| `inMax` | 입력 최대 | `1` | -10000…10000 · step 0.01 | — | linear | 허용 |
| `outMin` | 출력 최소 | `48` | -10000…20000 · step 0.01 | — | linear | 허용 |
| `outMax` | 출력 최대 | `72` | -10000…20000 · step 0.01 | — | linear | 허용 |
| `curve` | 곡선 | `linear` | linear (linear) / exponential (exponential) | — | linear | 구조/설정 |
| `outputUnit` | 출력 단위 | `semitones` | normalized (normalized) / Hz (Hz) / semitones (semitones) / seconds (seconds) / volts (V) | — | linear | 구조/설정 |

### 알고리즘 / 동작

입력을 정규화 후 clamp하여 출력 범위로 사상한다. exponential은 양의 출력 경계만 허용한다. outputUnit=semitones이면 어댑터가 pitch 입력과 호환되도록 명시한다.

### 구현 주의점

input span=0을 금지한다. 출력 min>max는 반전 매핑으로 허용한다. 연결 타입 전환은 명시된 unit adapter를 통해 처리한다.

### 수용 시험

- [ ] 입력 양 끝점이 출력 양 끝점으로 정확히 매핑될 것.
- [ ] 0 폭 입력·부적합 지수 범위에서 오류를 표시할 것.
- [ ] 반전 매핑과 MIDI pitch 변환이 JSON에 보존될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-09 · Crossfade / 크로스페이드

**ID:** `crossfade` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

두 오디오 경로의 비율을 연속 조절한다.

초보자 설명: 두 음색 사이를 자연스럽게 이동합니다.

**구현 방식:** Tone.CrossFade

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | audio | amplitude | audio | 2 | — / signal |
| 입력 | `b` | B | audio | amplitude | audio | 2 | — / signal |
| 입력 | `mix` | MIX | cv | normalized | audio | 1 | mix / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `mix` | 혼합 비율 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `curve` | 혼합 법칙 | `equalPower` | equalPower (equalPower) / linear (linear) | — | linear | 구조/설정 |

### 알고리즘 / 동작

equalPower는 cos/sin 계열 gain, linear는 1−mix/mix gain을 사용한다. UI curve 지원 여부에 따라 Tone 래퍼 또는 Gain 조합으로 구현한다.

### 구현 주의점

동일 상관 신호는 equalPower 중앙에서 레벨이 올라갈 수 있다. 믹서가 이를 몰래 정규화하지 않는다.

### 수용 시험

- [ ] mix=0/1에서 A/B만 출력할 것.
- [ ] linear 중앙에서 동일 입력 레벨이 유지될 것.
- [ ] equalPower가 비상관 입력의 에너지 균형 목표를 만족할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## UTL-10 · Signal Switch / 신호 스위치

**ID:** `switch` · **예정 단계:** M3 · **예상 비용:** 낮음 · **상태:** specified

두 제어 입력 중 하나를 선택한다.

초보자 설명: 게이트로 서로 다른 움직임을 전환합니다.

**구현 방식:** AudioWorklet · control selector

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `a` | A | cv | normalized | audio | 1 | — / signal |
| 입력 | `b` | B | cv | normalized | audio | 1 | — / signal |
| 입력 | `select` | SELECT | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | cv | normalized | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `default` | 기본 입력 | `a` | a (a) / b (b) | — | linear | 구조/설정 |
| `fade` | 전환 시간 | `0.005` | 0…0.1 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

select가 연결되어 있으면 low=A, high=B이다. 미연결이면 default를 사용한다. fade는 CV 전환의 램프 길이이며 0이면 즉시 전환한다.

### 구현 주의점

audio 신호를 교체하려면 Crossfade를 사용한다. gate 길이 보존이 필요한 경우 fade를 0으로 둔 별도 gate 라우팅을 선택한다.

### 수용 시험

- [ ] 미연결 select에서 default가 적용될 것.
- [ ] select의 low/high와 A/B 매핑이 일치할 것.
- [ ] fade 도중 재전환이 현재 출력에서 시작할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
