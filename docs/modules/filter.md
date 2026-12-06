# 필터 · 6개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## FLT-01 · Low-pass / 로우패스

**ID:** `filter-lowpass` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

고주파를 줄여 따뜻하고 어두운 음색을 만든다.

초보자 설명: 입력 소리의 주파수 성분을 골라내는 음색 조절 블록입니다.

**구현 방식:** Tone.Filter / BiquadFilterNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `cutoff` | CUTOFF | cv | hz | audio | 1 | frequency / absolute |
| 입력 | `resonance` | Q | cv | q | audio | 1 | q / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 차단 / 중심 주파수 | `1200` | 20…20000 · step 1 | Hz | log | 허용 |
| `q` | Q | `0.707` | 0.1…20 · step 0.01 | — | linear | 허용 |
| `rolloff` | 기울기 | `-12` | -12 (-12) / -24 (-24) / -48 (-48) | — | linear | 구조/설정 |

### 알고리즘 / 동작

기본 구현은 lowpass Biquad 단계이며 rolloff 옵션은 직렬 단계 수로 구현한다. frequency 입력은 Hz 단위로 대체되며 실제 값은 10 Hz…0.45×sampleRate 범위로 제한한다.

### 구현 주의점

톤 조절 노브와 CV 입력의 단위를 별도로 관리한다. Q의 UI 값과 네이티브 타입별 의미·스케일은 어댑터에서 검증한다. 프리셋은 sampleRate 의존 clamp를 저장하지 않는다.

### 수용 시험

- [ ] 정적 파라미터의 임펄스 응답 FFT를 이론적 Biquad 응답과 비교할 것.
- [ ] frequency를 빠르게 바꿔도 불연속 클릭이나 NaN을 만들지 않을 것.
- [ ] 모노 입력의 스테레오 업믹스와 스테레오 채널 독립 처리가 문서와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FLT-02 · High-pass / 하이패스

**ID:** `filter-highpass` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

저주파를 줄여 가볍고 얇은 음색을 만든다.

초보자 설명: 입력 소리의 주파수 성분을 골라내는 음색 조절 블록입니다.

**구현 방식:** Tone.Filter / BiquadFilterNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `cutoff` | CUTOFF | cv | hz | audio | 1 | frequency / absolute |
| 입력 | `resonance` | Q | cv | q | audio | 1 | q / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 차단 / 중심 주파수 | `1200` | 20…20000 · step 1 | Hz | log | 허용 |
| `q` | Q | `0.707` | 0.1…20 · step 0.01 | — | linear | 허용 |
| `rolloff` | 기울기 | `-12` | -12 (-12) / -24 (-24) / -48 (-48) | — | linear | 구조/설정 |

### 알고리즘 / 동작

기본 구현은 highpass Biquad 단계이며 rolloff 옵션은 직렬 단계 수로 구현한다. frequency 입력은 Hz 단위로 대체되며 실제 값은 10 Hz…0.45×sampleRate 범위로 제한한다.

### 구현 주의점

톤 조절 노브와 CV 입력의 단위를 별도로 관리한다. Q의 UI 값과 네이티브 타입별 의미·스케일은 어댑터에서 검증한다. 프리셋은 sampleRate 의존 clamp를 저장하지 않는다.

### 수용 시험

- [ ] 정적 파라미터의 임펄스 응답 FFT를 이론적 Biquad 응답과 비교할 것.
- [ ] frequency를 빠르게 바꿔도 불연속 클릭이나 NaN을 만들지 않을 것.
- [ ] 모노 입력의 스테레오 업믹스와 스테레오 채널 독립 처리가 문서와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FLT-03 · Band-pass / 밴드패스

**ID:** `filter-bandpass` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

중심 주파수 주변만 통과시킨다.

초보자 설명: 입력 소리의 주파수 성분을 골라내는 음색 조절 블록입니다.

**구현 방식:** Tone.Filter / BiquadFilterNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `cutoff` | CUTOFF | cv | hz | audio | 1 | frequency / absolute |
| 입력 | `resonance` | Q | cv | q | audio | 1 | q / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 차단 / 중심 주파수 | `1200` | 20…20000 · step 1 | Hz | log | 허용 |
| `q` | Q | `1` | 0.1…20 · step 0.01 | — | linear | 허용 |
| `rolloff` | 기울기 | `-12` | -12 (-12) / -24 (-24) / -48 (-48) | — | linear | 구조/설정 |

### 알고리즘 / 동작

기본 구현은 bandpass Biquad 단계이며 rolloff 옵션은 직렬 단계 수로 구현한다. frequency 입력은 Hz 단위로 대체되며 실제 값은 10 Hz…0.45×sampleRate 범위로 제한한다.

### 구현 주의점

톤 조절 노브와 CV 입력의 단위를 별도로 관리한다. Q의 UI 값과 네이티브 타입별 의미·스케일은 어댑터에서 검증한다. 프리셋은 sampleRate 의존 clamp를 저장하지 않는다.

### 수용 시험

- [ ] 정적 파라미터의 임펄스 응답 FFT를 이론적 Biquad 응답과 비교할 것.
- [ ] frequency를 빠르게 바꿔도 불연속 클릭이나 NaN을 만들지 않을 것.
- [ ] 모노 입력의 스테레오 업믹스와 스테레오 채널 독립 처리가 문서와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FLT-04 · Notch / 노치 필터

**ID:** `filter-notch` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

중심 주파수 주변의 좁은 대역을 줄인다.

초보자 설명: 입력 소리의 주파수 성분을 골라내는 음색 조절 블록입니다.

**구현 방식:** Tone.Filter / BiquadFilterNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `cutoff` | CUTOFF | cv | hz | audio | 1 | frequency / absolute |
| 입력 | `resonance` | Q | cv | q | audio | 1 | q / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 차단 / 중심 주파수 | `1200` | 20…20000 · step 1 | Hz | log | 허용 |
| `q` | Q | `1` | 0.1…20 · step 0.01 | — | linear | 허용 |
| `rolloff` | 기울기 | `-12` | -12 (-12) / -24 (-24) / -48 (-48) | — | linear | 구조/설정 |

### 알고리즘 / 동작

기본 구현은 notch Biquad 단계이며 rolloff 옵션은 직렬 단계 수로 구현한다. frequency 입력은 Hz 단위로 대체되며 실제 값은 10 Hz…0.45×sampleRate 범위로 제한한다.

### 구현 주의점

톤 조절 노브와 CV 입력의 단위를 별도로 관리한다. Q의 UI 값과 네이티브 타입별 의미·스케일은 어댑터에서 검증한다. 프리셋은 sampleRate 의존 clamp를 저장하지 않는다.

### 수용 시험

- [ ] 정적 파라미터의 임펄스 응답 FFT를 이론적 Biquad 응답과 비교할 것.
- [ ] frequency를 빠르게 바꿔도 불연속 클릭이나 NaN을 만들지 않을 것.
- [ ] 모노 입력의 스테레오 업믹스와 스테레오 채널 독립 처리가 문서와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FLT-05 · Ladder Filter / 래더 필터

**ID:** `filter-ladder` · **예정 단계:** M5 · **예상 비용:** 높음 · **상태:** specified

공진과 포화가 결합된 4단 로우패스 필터.

초보자 설명: 공진을 올리면 필터 자체의 울림이 강해집니다.

**구현 방식:** AudioWorklet · nonlinear ladder model

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `cutoff` | CUTOFF | cv | hz | audio | 1 | frequency / absolute |
| 입력 | `resonance` | RESONANCE | cv | normalized | audio | 1 | resonance / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 차단 / 중심 주파수 | `900` | 20…20000 · step 1 | Hz | log | 허용 |
| `resonance` | 공진 | `0.2` | 0…0.95 · step 0.01 | — | linear | 허용 |
| `drive` | 입력 드라이브 | `1` | 0.1…5 · step 0.01 | — | linear | 허용 |
| `quality` | 품질 | `standard` | standard (standard) / high (high) | — | linear | 구조/설정 |

### 알고리즘 / 동작

4단 비선형 래더의 선택한 이산화 모델을 구현하고 적분기 상태를 보존한다. high 품질 모드에 선택적 오버샘플링을 적용한다. 모델과 안정성 경계를 ADR로 확정한다.

### 구현 주의점

Tone.Filter를 연결한 근사 모델을 동일한 회로 에뮬레이션이라고 표기하지 않는다. 특정 하드웨어 브랜드와 동일한 음색은 목표가 아니다.

### 수용 시험

- [ ] 입력 레벨·cutoff·resonance 전 범위의 impulse/sweep 시험에서 발산하지 않을 것.
- [ ] high/standard 모드의 에일리어싱과 CPU 비용을 함께 보고할 것.
- [ ] 두 스테레오 채널의 상태가 의도치 않게 공유되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FLT-06 · Comb Resonator / 콤 공진기

**ID:** `filter-comb` · **예정 단계:** M5 · **예상 비용:** 중간 · **상태:** specified

짧은 지연 피드백으로 현·관 같은 공진을 만든다.

초보자 설명: 짧은 소리를 길게 울리는 공명체처럼 사용할 수 있습니다.

**구현 방식:** AudioWorklet · fractional-delay comb

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `feedback` | FEEDBACK | cv | normalized | audio | 1 | feedback / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `110` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `feedback` | 피드백 | `0.75` | -0.98…0.98 · step 0.01 | — | linear | 허용 |
| `damping` | 고역 감쇠 | `0.3` | 0…1 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `0.75` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

주파수에서 fractional delay 길이를 구하고 피드백 경로의 감쇠 필터와 함께 샘플 단위로 처리한다. 블록 지연에 맡기지 않고 내부 ring buffer로 작은 지연을 구현한다.

### 구현 주의점

분수 지연 보간은 튜닝 정확도와 감쇠율에 영향을 준다. UI feedback 한계는 완전한 안정성 증명이 아니며 경계조건 시험이 필요하다.

### 수용 시험

- [ ] pitch 57/69/81에서 지정한 튜닝 오차 목표를 검증할 것.
- [ ] 입력이 끝난 후 feedback 절댓값<1에서 에너지가 감소할 것.
- [ ] 작은 지연이 렌더 quantum 길이로 강제 양자화되지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
