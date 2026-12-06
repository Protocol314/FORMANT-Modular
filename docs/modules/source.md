# 음원 / 오실레이터 · 8개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## SRC-01 · Sine VCO / 사인파 발진기

**ID:** `osc-sine` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

사인파 발진기로 지속적인 원음을 만든다.

초보자 설명: 다른 모듈을 거치지 않아도 소리의 재료가 되는 블록입니다.

**구현 방식:** Tone.Oscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `detune` | DETUNE | cv | cents | audio | 1 | frequency / offset |
| 입력 | `fm` | LINEAR FM | cv | volts | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

`detune` 변환: `cents-detune`. fEffective = fPitch * 2 ** (cents / 1200) 최종 적용 모드: `offset`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |
| `phase` | 시작 위상 | `0` | 0…360 · step 1 | deg | linear | 구조/설정 |

### 알고리즘 / 동작

Tone.Oscillator의 sine 파형을 사용한다. pitch 입력이 연결되면 f = 440 × 2^((p−69)/12)로 변환하고 기본 frequency를 대체한다. detune은 cents 단위로 더한다.

### 구현 주의점

배음이 적은 베이스·드론의 출발점. phase 리셋은 재트리거 정책과 함께 구현한다.

### 수용 시험

- [ ] 48 kHz / 1초 렌더에서 440 Hz 출력의 주파수 추정 오차가 0.1% 이내일 것.
- [ ] pitch 69와 81 입력의 주파수 비가 1:2일 것.
- [ ] 생성·삭제 후 잔존 연결이나 실행 중인 노드가 남지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-02 · Triangle VCO / 삼각파 발진기

**ID:** `osc-triangle` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

삼각파 발진기로 지속적인 원음을 만든다.

초보자 설명: 다른 모듈을 거치지 않아도 소리의 재료가 되는 블록입니다.

**구현 방식:** Tone.Oscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `detune` | DETUNE | cv | cents | audio | 1 | frequency / offset |
| 입력 | `fm` | LINEAR FM | cv | volts | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

`detune` 변환: `cents-detune`. fEffective = fPitch * 2 ** (cents / 1200) 최종 적용 모드: `offset`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |
| `phase` | 시작 위상 | `0` | 0…360 · step 1 | deg | linear | 구조/설정 |

### 알고리즘 / 동작

Tone.Oscillator의 triangle 파형을 사용한다. pitch 입력이 연결되면 f = 440 × 2^((p−69)/12)로 변환하고 기본 frequency를 대체한다. detune은 cents 단위로 더한다.

### 구현 주의점

홀수 배음이 약하게 포함되는 기본 파형. 고역 에일리어싱은 네이티브 오실레이터 구현을 먼저 사용한다.

### 수용 시험

- [ ] 48 kHz / 1초 렌더에서 440 Hz 출력의 주파수 추정 오차가 0.1% 이내일 것.
- [ ] pitch 69와 81 입력의 주파수 비가 1:2일 것.
- [ ] 생성·삭제 후 잔존 연결이나 실행 중인 노드가 남지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-03 · Saw VCO / 톱니파 발진기

**ID:** `osc-saw` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

톱니파 발진기로 지속적인 원음을 만든다.

초보자 설명: 다른 모듈을 거치지 않아도 소리의 재료가 되는 블록입니다.

**구현 방식:** Tone.Oscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `detune` | DETUNE | cv | cents | audio | 1 | frequency / offset |
| 입력 | `fm` | LINEAR FM | cv | volts | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

`detune` 변환: `cents-detune`. fEffective = fPitch * 2 ** (cents / 1200) 최종 적용 모드: `offset`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |
| `phase` | 시작 위상 | `0` | 0…360 · step 1 | deg | linear | 구조/설정 |

### 알고리즘 / 동작

Tone.Oscillator의 sawtooth 파형을 사용한다. pitch 입력이 연결되면 f = 440 × 2^((p−69)/12)로 변환하고 기본 frequency를 대체한다. detune은 cents 단위로 더한다.

### 구현 주의점

패드·리드·베이스에 쓰는 풍부한 배음. 비선형 후단을 추가하면 별도의 에일리어싱 시험이 필요하다.

### 수용 시험

- [ ] 48 kHz / 1초 렌더에서 440 Hz 출력의 주파수 추정 오차가 0.1% 이내일 것.
- [ ] pitch 69와 81 입력의 주파수 비가 1:2일 것.
- [ ] 생성·삭제 후 잔존 연결이나 실행 중인 노드가 남지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-04 · Pulse VCO / 펄스파 발진기

**ID:** `osc-pulse` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

펄스 폭으로 배음 구성을 바꾸는 발진기.

초보자 설명: 폭을 줄이면 얇고 날카로운 음색이 됩니다.

**구현 방식:** Tone.PulseOscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `width` | WIDTH | cv | normalized | audio | 1 | width / absolute |
| 입력 | `fm` | LINEAR FM | cv | volts | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `width` | 펄스 폭 | `0.5` | 0.05…0.95 · step 0.01 | — | linear | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |

### 알고리즘 / 동작

UI의 width는 듀티 비율 0.05…0.95이다. Tone 버전의 width 파라미터 범위를 확인하여 어댑터에서 변환한다. 0 또는 1 듀티에 가까운 퇴화 상태는 차단한다.

### 구현 주의점

Tone의 width 값에 UI 값을 그대로 대입하지 않는다. 오디오 레이트 PWM의 음질은 별도 측정하며 처음부터 아날로그 회로 동일성을 주장하지 않는다.

### 수용 시험

- [ ] width=0.5에서 대칭 펄스이고 DC 성분이 허용 범위 안일 것.
- [ ] width 스윕이 범위 밖 듀티나 비유한 값을 만들지 않을 것.
- [ ] pitch 변환 규칙이 다른 VCO와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-05 · Wavetable VCO / 웨이브테이블 발진기

**ID:** `osc-wavetable` · **예정 단계:** M5 · **예상 비용:** 중간 · **상태:** specified

여러 단일 주기 파형 사이를 부드럽게 이동한다.

초보자 설명: 파형을 고르는 것에 더해 파형 사이를 움직이며 음색을 바꿉니다.

**구현 방식:** AudioWorklet · band-limited table bank

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `position` | POSITION | cv | normalized | audio | 1 | position / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `position` | 테이블 위치 | `0.3` | 0…1 · step 0.001 | — | linear | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |
| `bank` | 파형 뱅크 | `harmonic` | harmonic (harmonic) / hollow (hollow) / metallic (metallic) | — | linear | 구조/설정 |

### 알고리즘 / 동작

MIP 또는 대역 제한 테이블 뱅크에서 주파수에 맞는 테이블을 고르고 주기 내 선형/고차 보간 및 테이블 간 크로스페이드를 수행한다. assetRef가 없는 기본 뱅크는 수학적으로 생성한다.

### 구현 주의점

Tone.Oscillator의 partials 지정만으로 연속 웨이브테이블 스캐닝이 완성되는 것은 아니다. 테이블 생성·정규화와 전환 매끄러움이 수용 기준에 포함된다.

### 수용 시험

- [ ] position 0…1 스캔 중 클릭·NaN이 발생하지 않을 것.
- [ ] 동일 뱅크·seed·주파수로 같은 버전에서 재현할 수 있을 것.
- [ ] 최고 음역에서 에일리어싱 성분을 측정하고 기본 VCO와 비교 기록할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-06 · FM Voice / FM 발진기

**ID:** `osc-fm` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

캐리어와 모듈레이터의 비율·깊이로 금속성 음색을 만든다.

초보자 설명: 부드러운 종부터 날카로운 금속성 톤까지 만드는 소리 재료입니다.

**구현 방식:** Tone.FMOscillator

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | frequency / absolute |
| 입력 | `index` | INDEX | cv | normalized | audio | 1 | modulationIndex / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

`pitch` 변환: `midi-to-hz`. MIDI 69=440 Hz로 변환한다. 최종 적용 모드: `absolute`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `frequency` | 주파수 | `220` | 20…18000 · step 0.01 | Hz | log | 허용 |
| `harmonicity` | 주파수 비 | `2` | 0.125…16 · step 0.125 | — | linear | 허용 |
| `modulationIndex` | 변조 지수 | `2` | 0…20 · step 0.1 | — | linear | 허용 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |

### 알고리즘 / 동작

캐리어 주파수의 harmonicity 배로 모듈레이터 주파수를 정하고 modulationIndex를 제한·평활한다. 초기 구현은 두 사인파 연산자만 제공한다.

### 구현 주의점

이것은 다중 연산자 FM 신디사이저 전체가 아니다. 고역·큰 변조에서의 에일리어싱이 개별 검증 대상이다.

### 수용 시험

- [ ] modulationIndex=0에서 캐리어 사인파로 수렴할 것.
- [ ] harmonicity를 바꾸어도 캐리어 기준 pitch가 정의된 규칙을 유지할 것.
- [ ] 모듈레이션 지수 변경 시 출력이 유한하며 레벨 급증 기준을 만족할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-07 · Noise / 노이즈 생성기

**ID:** `noise` · **예정 단계:** M2 · **예상 비용:** 낮음 · **상태:** specified

백색·분홍·갈색 노이즈를 만든다.

초보자 설명: 바람, 파도, 타격음의 재료를 만듭니다.

**구현 방식:** AudioWorklet · seeded PRNG + color filter

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 출력 | `out` | OUT | audio | amplitude | audio | 1 | — / output |

입력 포트 없음. 사용자 파라미터 또는 자체 발생 상태로 작동한다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `color` | 색상 | `pink` | white (white) / pink (pink) / brown (brown) | — | linear | 구조/설정 |
| `volume` | 출력 레벨 | `-30` | -60…0 · step 0.1 | dB | linear | 허용 |
| `seed` | 랜덤 시드 | `42` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

노드 ID와 패치 seed에서 고유한 난수 스트림을 파생한다. 백색 노이즈에 색상 필터를 적용하고 버퍼 경계에서도 난수와 필터 상태를 보존한다.

### 구현 주의점

Tone.Noise도 시제품에 쓸 수 있으나 v1의 재현성 계약에는 명시적 seed 제어가 필요하다. Math.random()의 전역 순서에 의존하지 않는다.

### 수용 시험

- [ ] 같은 seed와 버전의 오프라인 두 출력이 일치할 것.
- [ ] white/pink/brown의 평균 스펙트럼 기울기를 측정하고 경향을 기록할 것.
- [ ] 장시간 동작 중 DC와 RMS가 정의한 범위를 벗어나지 않을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SRC-08 · Sampler / 샘플 플레이어

**ID:** `sampler` · **예정 단계:** M6 · **예상 비용:** 중간 · **상태:** specified

사용자가 선택한 오디오 자산을 음높이·속도와 함께 재생한다.

초보자 설명: 직접 녹음한 소리나 보유한 파일을 음원 재료로 사용합니다.

**구현 방식:** Tone.Player / Tone.Sampler + asset registry

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `pitch` | PITCH | pitch | midi | audio | 1 | rate / multiply |
| 입력 | `gate` | GATE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

`pitch` 변환: `relative-midi-to-ratio`. rateEffective = baseRate * 2 ** ((pitch - state.rootNote) / 12) 최종 적용 모드: `multiply`.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `rate` | 재생 속도 | `1` | 0.125…4 · step 0.001 | — | linear | 허용 |
| `start` | 시작 위치 | `0` | 0…0.99 · step 0.001 | — | linear | 허용 |
| `end` | 종료 위치 | `1` | 0.01…1 · step 0.001 | — | linear | 허용 |
| `loop` | 루프 | `False` | false / true | — | linear | 구조/설정 |
| `volume` | 출력 레벨 | `-18` | -60…0 · step 0.1 | dB | linear | 허용 |

### 알고리즘 / 동작

assetRef로 AudioBuffer를 참조한다. start/end는 자산 길이의 비율이며 start<end를 보장한다. pitch 입력은 rootNote에 상대적인 재생 속도로 변환한다. 파일 데이터는 파라미터 JSON에 넣지 않는다.

### 구현 주의점

원본 파일을 선택하지 않은 프리셋은 '샘플 필요' 상태다. 단순 rate 변경은 길이도 바꾼다. 고품질 독립 시간 신축은 v1 기본 범위 밖이다.

### 수용 시험

- [ ] 자산 누락 시 원인을 표시하고 임의 대체 소리를 재생하지 않을 것.
- [ ] 루프 경계 페이드가 적용되고 start/end 역전이 거부될 것.
- [ ] 패치 내보내기·불러오기에서 assetRef와 rootNote가 유지될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
