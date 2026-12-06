# 딜레이 / 공간 / 이펙트 · 12개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## FX-01 · Delay / 피드백 딜레이

**ID:** `delay` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

원음을 지연하고 일부를 되먹임한다.

초보자 설명: 반복되는 메아리를 만듭니다.

**구현 방식:** Tone.FeedbackDelay

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `time` | TIME | cv | seconds | audio | 1 | time / absolute |
| 입력 | `feedback` | FEEDBACK | cv | normalized | audio | 1 | feedback / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `time` | 지연 시간 | `0.6` | 0.01…8 · step 0.001 | s | log | 허용 |
| `feedback` | 피드백 | `0.35` | 0…0.95 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `0.35` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

입력과 지연 버퍼, 피드백 gain, wet/dry 블렌드를 구성한다. time 변조는 abrupt jump를 평활하거나 두 delay head를 crossfade하는 정책을 선택한다.

### 구현 주의점

feedback<1만으로 모든 비선형 네트워크의 안정성이 보장되는 것은 아니다. 출력 계측과 panic mute를 공통 계층에 둔다.

### 수용 시험

- [ ] 임펄스의 첫 echo가 지정 time에 나타날 것.
- [ ] feedback=0에서 반복 echo가 생기지 않을 것.
- [ ] 테일 종료까지 렌더해 잘림이 없는지 검증할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-02 · Ping-pong Delay / 핑퐁 딜레이

**ID:** `delay-pingpong` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

지연음이 좌우를 번갈아 이동한다.

초보자 설명: 메아리가 귀 사이를 왕복하며 공간을 넓힙니다.

**구현 방식:** Tone.PingPongDelay

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `time` | TIME | cv | seconds | audio | 1 | time / absolute |
| 입력 | `feedback` | FEEDBACK | cv | normalized | audio | 1 | feedback / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `time` | 지연 시간 | `0.375` | 0.01…4 · step 0.001 | s | log | 허용 |
| `feedback` | 피드백 | `0.4` | 0…0.95 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `0.4` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

좌우 delay line의 cross-feedback을 구성한다. 모노 입력의 첫 echo 방향을 고정하며 stereo 입력의 합산 정책은 공개한다.

### 구현 주의점

mono downmix 후 위상 상쇄·과도 레벨이 생기지 않는지 확인한다.

### 수용 시험

- [ ] 임펄스 echo가 좌우를 번갈아 이동할 것.
- [ ] dry=100%에서 채널 위치가 바뀌지 않을 것.
- [ ] 모노 합산에도 수용 가능한 레벨을 유지할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-03 · Modulated Delay / 변조 딜레이

**ID:** `delay-mod` · **예정 단계:** M5 · **예상 비용:** 중간 · **상태:** specified

지연 시간을 천천히 변화시켜 흔들림을 만든다.

초보자 설명: 테이프가 흔들리듯 부드러운 움직임을 더합니다.

**구현 방식:** Tone.Delay + LFO or AudioWorklet interpolated delay

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `time` | TIME | cv | seconds | audio | 1 | time / absolute |
| 입력 | `depth` | DEPTH | cv | normalized | audio | 1 | depth / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `time` | 기본 지연 | `0.08` | 0.005…1 · step 0.001 | s | log | 허용 |
| `rate` | 변조 속도 | `0.15` | 0.01…8 · step 0.01 | Hz | log | 허용 |
| `depth` | 변조 폭 | `0.005` | 0…0.05 · step 0.0001 | s | linear | 허용 |
| `feedback` | 피드백 | `0.25` | -0.9…0.9 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `0.4` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

fractional delay의 read position을 LFO로 변화시킨다. time−depth가 0 이하가 되지 않도록 clamp하고 보간을 적용한다. 변조로 생기는 도플러 피치 변화는 의도된 효과다.

### 구현 주의점

read head를 정수 샘플로만 이동하면 잡음이 생긴다. 내부 feedback은 명시한 안정 범위를 사용한다.

### 수용 시험

- [ ] time/depth 조합이 음의 read index를 만들지 않을 것.
- [ ] rate=낮음에서 주기적 변조가 연속적일 것.
- [ ] 32/44.1/48/96 kHz 지원 범위에서 시간 값이 동일할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-04 · All-pass Delay / 올패스 지연

**ID:** `allpass` · **예정 단계:** M5 · **예상 비용:** 중간 · **상태:** specified

지연 기반 위상 확산으로 반향의 밀도를 높인다.

초보자 설명: 여러 개를 연결하면 소리의 시작이 퍼지고 잔향이 복잡해집니다.

**구현 방식:** AudioWorklet · Schroeder delay allpass

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `time` | TIME | cv | seconds | audio | 1 | time / absolute |
| 입력 | `coefficient` | G | cv | normalized | audio | 1 | coefficient / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `time` | 지연 시간 | `0.017` | 0.0001…0.25 · step 0.0001 | s | log | 허용 |
| `coefficient` | 계수 g | `0.6` | -0.95…0.95 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `1` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

고정 정수 지연에서 y[n]=−g·x[n]+x[n−M]+g·y[n−M]를 구현한다. |g|<1로 제한하고 내부 상태를 보존한다. 분수 지연·시간 변조를 추가하면 정적 이상 allpass 성질과의 차이를 측정한다.

### 구현 주의점

BiquadFilterNode(type='allpass')는 같은 모듈이 아니다. 변조 중 또는 dry/wet 혼합 상태에서는 전체 출력이 평탄하다고 보장하지 않는다.

### 수용 시험

- [ ] wet=1·고정 정수 M에서 주파수 응답 크기가 허용 오차 안에서 평탄할 것.
- [ ] |g|<1의 무입력 꼬리가 감쇠할 것.
- [ ] 1샘플보다 짧은 지연은 금지하거나 명확한 보간 정책을 둘 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-05 · Reverb / 리버브

**ID:** `reverb` · **예정 단계:** M2 · **예상 비용:** 높음 · **상태:** specified

잔향으로 가상의 공간을 만든다.

초보자 설명: 소리가 방 안이나 넓은 홀에서 울리는 느낌을 줍니다.

**구현 방식:** Tone.Reverb / ConvolverNode + pinned IR generation

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `decay` | 잔향 시간 | `8` | 0.1…30 · step 0.1 | s | log | 허용 |
| `preDelay` | 프리딜레이 | `0.04` | 0…0.3 · step 0.001 | s | linear | 허용 |
| `wet` | 효과 비율 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

초기 버전은 Tone.Reverb의 준비 완료를 기다린 뒤 그래프를 활성화한다. 재현 가능한 export를 위해 생성 IR의 seed/알고리즘 또는 고정된 IR asset을 패치와 연계한다.

### 구현 주의점

IR 재생성 비용이 크므로 decay를 오디오 레이트로 변조하지 않는다. 준비 도중 노브를 연속 변경하면 이전 생성 작업을 취소/대체한다.

### 수용 시험

- [ ] ready 이전 재생 시 무음 원인을 감추지 않고 준비 상태를 표시할 것.
- [ ] 비동기 IR 교체가 클릭 없이 이루어질 것.
- [ ] export 길이에 preDelay·잔향 테일이 반영될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-06 · Shimmer Reverb / 쉬머 리버브

**ID:** `reverb-shimmer` · **예정 단계:** M5 · **예상 비용:** 높음 · **상태:** specified

피치가 올라간 잔향을 되먹임해 밝은 공간을 만든다.

초보자 설명: 반짝이는 높은 잔향이 원음 뒤로 번집니다.

**구현 방식:** AudioWorklet delay network + pitch shift

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `feedback` | FEEDBACK | cv | normalized | audio | 1 | feedback / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `decay` | 잔향 길이 | `10` | 0.5…30 · step 0.1 | s | log | 허용 |
| `shift` | 이동 반음 | `12` | -12…24 · step 1 | st | linear | 허용 |
| `feedback` | 피드백 | `0.25` | 0…0.75 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `0.45` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

확산/잔향 네트워크의 내부 피드백 일부에 pitch shift를 삽입하고 damping·gain compensation을 적용한다. 전체 루프 경로를 같은 worklet island에서 처리한다.

### 구현 주의점

고음 누적과 무한 테일을 막기 위해 피드백 경로의 대역 제한 및 에너지 모니터가 필요하다. 단순 Reverb 프리셋을 쉬머로 이름만 바꾸지 않는다.

### 수용 시험

- [ ] shift=12에서 잔향의 옥타브 상승 성분을 확인할 것.
- [ ] feedback 최대치에서 수 분 무입력 안정성을 검증할 것.
- [ ] 무음·정지·panic 시 내부 버퍼가 안전하게 정리될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-07 · Chorus / 코러스

**ID:** `chorus` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

짧은 변조 딜레이를 혼합해 여러 소리처럼 만든다.

초보자 설명: 얇은 소리를 두껍고 넓게 만듭니다.

**구현 방식:** Tone.Chorus

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `rate` | 속도 | `0.7` | 0.01…10 · step 0.01 | Hz | log | 허용 |
| `depth` | 깊이 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |
| `delayTime` | 지연 | `3.5` | 1…20 · step 0.1 | ms | linear | 허용 |
| `wet` | 효과 비율 | `0.35` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

Tone.Chorus의 내부 LFO를 명시적으로 start/stop한다. delayTime의 UI 단위는 ms이며 다른 delay 노드의 s 단위와 어댑터에서 구분한다.

### 구현 주의점

stereo 확장이 mono fold-down에서 과도하게 사라지지 않도록 프리셋 값과 검사 범위를 정한다.

### 수용 시험

- [ ] start 누락으로 효과가 정지한 채 보이지 않을 것.
- [ ] wet=0에서 입력이 유지될 것.
- [ ] 모노 합산 시 위상·레벨 특성을 기록할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-08 · Phaser / 페이저

**ID:** `phaser` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

여러 위상 필터를 움직여 스펙트럼의 골을 만든다.

초보자 설명: 소리가 회전하거나 물결치는 느낌을 만듭니다.

**구현 방식:** Tone.Phaser

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `rate` | 속도 | `0.2` | 0.01…8 · step 0.01 | Hz | log | 허용 |
| `baseFrequency` | 중심 기준 | `400` | 40…4000 · step 1 | Hz | log | 허용 |
| `octaves` | 변조 범위 | `3` | 0.5…6 · step 0.1 | oct | linear | 허용 |
| `wet` | 효과 비율 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

여러 allpass biquad의 중심 주파수를 LFO로 변조하고 원음과 합친다. 이 allpass는 지연 확산용 allpass 모듈과 용도가 다르다.

### 구현 주의점

stage 수는 v1에서 고정하여 CPU·음질 기준을 명확히 한다.

### 수용 시험

- [ ] 정적 설정에서 comb-like notch 구조를 측정할 것.
- [ ] baseFrequency×범위가 Nyquist 안전 범위를 넘지 않도록 제한할 것.
- [ ] wet=0의 원음 무변화 시험을 통과할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-09 · Distortion / 디스토션

**ID:** `distortion` · **예정 단계:** M2 · **예상 비용:** 중간 · **상태:** specified

비선형 포화로 배음을 추가한다.

초보자 설명: 소리를 거칠고 밀도 있게 바꿉니다.

**구현 방식:** Tone.Distortion / WaveShaperNode

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `drive` | DRIVE | cv | normalized | audio | 1 | drive / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `drive` | 드라이브 | `0.2` | 0…1 · step 0.01 | — | linear | 허용 |
| `output` | 출력 보정 | `-6` | -24…6 · step 0.1 | dB | linear | 허용 |
| `oversample` | 오버샘플 | `2x` | none (none) / 2x (2x) / 4x (4x) | — | linear | 구조/설정 |
| `wet` | 효과 비율 | `0.5` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

선택한 waveshaper transfer curve에 drive를 적용하고 oversample 설정을 노드에 전달한다. 출력 gain을 따로 두어 단순 음량 차이로 음색을 평가하지 않게 한다.

### 구현 주의점

WaveShaper의 oversampling은 해당 노드 범위다. 전체 그래프 4배 처리라고 표시하지 않는다.

### 수용 시험

- [ ] 0 입력의 DC 오프셋이 허용 오차 이내일 것.
- [ ] drive sweep의 출력값이 유한하고 상한이 정의될 것.
- [ ] oversample 옵션별 에일리어싱과 처리시간을 기록할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-10 · Wavefolder / 웨이브폴더

**ID:** `wavefolder` · **예정 단계:** M5 · **예상 비용:** 높음 · **상태:** specified

파형을 접어 풍부하고 복잡한 배음을 만든다.

초보자 설명: 사인파처럼 단순한 소리를 복잡한 질감으로 바꿉니다.

**구현 방식:** AudioWorklet · folding curve + optional oversampling

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `fold` | FOLD | cv | normalized | audio | 1 | fold / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `fold` | 접힘 깊이 | `2` | 1…10 · step 0.01 | — | linear | 허용 |
| `bias` | 바이어스 | `0` | -1…1 · step 0.01 | — | linear | 허용 |
| `output` | 출력 | `-12` | -30…0 · step 0.1 | dB | linear | 허용 |
| `wet` | 효과 비율 | `1` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

연속적인 folding transfer curve를 정의하고 fold/bias를 평활한다. 선택적 oversampling과 다운샘플 lowpass는 DSP 내부 구현이며 필터 지연을 보고한다.

### 구현 주의점

curve를 급히 갈아 끼우는 UI 방식은 클릭을 만들 수 있다. 모듈 자체가 DC를 만들 수 있어 출력 경로의 DC 대책이 필요하다.

### 수용 시험

- [ ] 입력 sweep에서 transfer curve와 수치 출력이 일치할 것.
- [ ] bias=0의 대칭성이 정의된 오차 이내일 것.
- [ ] 고주파 입력의 alias spectrum을 기록할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-11 · Pitch Shift / 피치 시프트

**ID:** `pitch-shift` · **예정 단계:** M5 · **예상 비용:** 높음 · **상태:** specified

오디오의 음높이를 이동한다.

초보자 설명: 이미 만들어진 소리를 더 높거나 낮게 옮깁니다.

**구현 방식:** Tone.PitchShift; advanced windowed DSP later

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `shift` | SHIFT | cv | midi | audio | 1 | shift / absolute |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `shift` | 이동 반음 | `7` | -24…24 · step 0.1 | st | linear | 허용 |
| `windowSize` | 윈도 크기 | `0.1` | 0.02…0.3 · step 0.001 | s | linear | 허용 |
| `feedback` | 피드백 | `0` | 0…0.7 · step 0.01 | — | linear | 허용 |
| `wet` | 효과 비율 | `1` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

초기 Tone.PitchShift 래퍼는 windowSize와 pitch를 매핑한다. 알고리즘의 지연·주기적 아티팩트를 문서화하고 필요하면 windowed/granular worklet으로 교체한다.

### 구현 주의점

보컬 폼ант 보존·스튜디오급 시간 신축을 기본 보장하지 않는다. Transpose의 제어값 이동과 구분한다.

### 수용 시험

- [ ] 사인파 입력의 출력 주파수 비가 2^(shift/12)에 근접할 것.
- [ ] 실제 지연과 과도 신호 아티팩트를 측정할 것.
- [ ] shift=0의 드라이/웨트 경로 레벨을 검증할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## FX-12 · Granular Cloud / 그래뉼러 클라우드

**ID:** `granular` · **예정 단계:** M6 · **예상 비용:** 높음 · **상태:** specified

짧은 음 조각을 겹쳐 질감을 재구성한다.

초보자 설명: 원음을 안개처럼 흩뿌려 새로운 질감을 만듭니다.

**구현 방식:** AudioWorklet · bounded grain pool

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | audio | amplitude | audio | 2 | — / signal |
| 입력 | `position` | POSITION | cv | normalized | audio | 1 | position / absolute |
| 입력 | `freeze` | FREEZE | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | audio | amplitude | audio | 2 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `grainSize` | 그레인 길이 | `0.15` | 0.01…1 · step 0.001 | s | log | 허용 |
| `density` | 초당 그레인 | `12` | 1…64 · step 1 | grains/s | linear | 허용 |
| `position` | 버퍼 위치 | `0.5` | 0…1 · step 0.001 | — | linear | 허용 |
| `spread` | 흩어짐 | `0.3` | 0…1 · step 0.01 | — | linear | 허용 |
| `pitch` | 피치 | `0` | -24…24 · step 0.1 | st | linear | 허용 |
| `wet` | 효과 비율 | `0.6` | 0…1 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

v1은 실시간 4초 rolling buffer 또는 assetRef의 read-only 버퍼를 입력 재료로 쓴다. 최대 동시 grain 수를 고정하고 Hann window·seeded offset·보간으로 합성한다. freeze high에서 쓰기를 중지한다.

### 구현 주의점

새 grain마다 객체 할당하지 않고 풀을 재사용한다. density×grainSize와 overlap으로 연산량이 달라진다. 자산이 없고 입력도 없으면 무음이 정상이다.

### 수용 시험

- [ ] 최대 grain 수를 초과해도 메모리가 증가하지 않을 것.
- [ ] freeze에서 read/write 버퍼 상태가 안정적으로 유지될 것.
- [ ] 동일 seed·재료·event log로 grain 시작 시점을 재현할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
