# 피치 / 시퀀서 · 8개 모듈

[전체 카탈로그](../03-module-catalog.md)

> 아래는 개발 예정인 DSP·신호·검증 계약이다. 현재 제공되는 프로토타입의 구현 상태는 UI와 패치 데이터 수준이다.

## SEQ-01 · Clock / 마스터 클록

**ID:** `clock` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

템포에 맞춘 샘플 정확한 클록 펄스를 만든다.

초보자 설명: 모든 시퀀서가 함께 움직이는 박자입니다.

**구현 방식:** AudioWorklet clock + Tone.Transport boundary adapter

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | clock | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `bpm` | 템포 | `72` | 20…300 · step 0.1 | BPM | linear | 허용 |
| `division` | 비트당 펄스 | `4` | 1…16 · step 1 | — | linear | 구조/설정 |
| `swing` | 스윙 | `0` | 0…0.5 · step 0.01 | — | linear | 허용 |
| `width` | 펄스 폭 | `0.01` | 0.001…0.1 · step 0.001 | s | linear | 허용 |

### 알고리즘 / 동작

worklet의 frame counter에서 BPM과 pulses-per-beat를 누적 위상으로 변환한다. Tone.Transport는 UI/타임라인 이벤트의 기준이며 직접 오디오 케이블을 내보내지 않는다. 두 시계의 시작 frame과 tempo map을 공유한다.

### 구현 주의점

한 패치의 tempo owner는 하나다. 여러 clock 노드가 있어도 patch.bpm을 따르는 동기 모드와 local/free mode를 구분하며 임의로 전역 BPM을 덮어쓰지 않는다.

### 수용 시험

- [ ] 60 BPM·division=4에서 펄스 간격이 0.25초일 것.
- [ ] 템포 변경에서 위상 연속 정책이 유지될 것.
- [ ] 오프라인과 실시간의 같은 tempo map에서 펄스 frame 목록이 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-02 · Step Sequencer / 스텝 시퀀서

**ID:** `seq-step` · **예정 단계:** M4 · **예상 비용:** 중간 · **상태:** specified

정해진 음높이와 게이트 패턴을 순차 재생한다.

초보자 설명: 반복되는 베이스나 멜로디를 구성합니다.

**구현 방식:** AudioWorklet · step state machine

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `clock` | CLOCK | clock | boolean | audio | 1 | — / signal |
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `pitch` | PITCH | pitch | midi | audio | 1 | — / output |
| 출력 | `gate` | GATE | gate | boolean | audio | 1 | — / output |

`gate` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `length` | 스텝 수 | `8` | 1…32 · step 1 | — | linear | 구조/설정 |
| `gateLength` | 게이트 비율 | `0.5` | 0.05…0.95 · step 0.01 | — | linear | 허용 |
| `transpose` | 전체 이조 | `0` | -36…36 · step 1 | st | linear | 허용 |

### 알고리즘 / 동작

node.state.steps에 {pitch,enabled,velocity,tie} 배열을 저장한다. clock 상승 에지마다 스텝을 진행하고 pitch는 MIDI 반음으로 출력한다. gateLength는 직전 클록 간격 기준이며 첫 pulse의 기본 간격은 tempo map에서 얻는다.

### 구현 주의점

velocity는 v1 데이터 계약에 저장하되 출력 포트 확장 전에는 amplitude 매핑으로 적용한다. step 데이터가 없는 시제품은 지정 기본 패턴을 사용한다.

### 수용 시험

- [ ] 32스텝까지 저장·로드 시 내용이 손실되지 않을 것.
- [ ] tie와 비활성 스텝의 gate 처리를 검증할 것.
- [ ] reset 후 첫 출력 스텝이 명세와 일치할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-03 · Probability Sequencer / 확률 시퀀서

**ID:** `seq-probability` · **예정 단계:** M4 · **예상 비용:** 중간 · **상태:** specified

스텝마다 발생 확률을 가진 반복 패턴.

초보자 설명: 반복되는 틀 안에서 조금씩 다른 음악을 만듭니다.

**구현 방식:** AudioWorklet · seeded probability steps

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `clock` | CLOCK | clock | boolean | audio | 1 | — / signal |
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `pitch` | PITCH | pitch | midi | audio | 1 | — / output |
| 출력 | `gate` | GATE | gate | boolean | audio | 1 | — / output |

`gate` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `length` | 스텝 수 | `8` | 1…32 · step 1 | — | linear | 구조/설정 |
| `density` | 전체 밀도 | `0.7` | 0…1 · step 0.01 | — | linear | 허용 |
| `gateLength` | 게이트 비율 | `0.4` | 0.05…0.95 · step 0.01 | — | linear | 허용 |
| `seed` | 시드 | `101` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

node.state.steps의 probability와 density를 곱해 각 스텝 발생 확률을 결정한다. gate를 생략해도 위치 카운터는 진행하고 RNG 소비 규칙은 고정한다.

### 구현 주의점

랜덤 pitch를 생성하는 블록이 아니라 지정 음표의 발생 여부를 바꾸는 시퀀서다. pitch가 필요하면 Random→Map→Quantizer 경로를 사용한다.

### 수용 시험

- [ ] density=0/1에서 정의된 확률 동작을 만족할 것.
- [ ] 게이트 생략 후에도 스텝 길이가 바뀌지 않을 것.
- [ ] 동일 seed·step table로 생성한 frame/음표 로그를 재현할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-04 · Pitch Quantizer / 음계 양자화기

**ID:** `quantizer` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

입력 음높이를 지정 음계의 가까운 음으로 맞춘다.

초보자 설명: 우연한 값도 선택한 조성 안에서 음악적으로 움직이게 합니다.

**구현 방식:** AudioWorklet · semitone scale quantizer

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | pitch | midi | audio | 1 | — / signal |
| 출력 | `out` | OUT | pitch | midi | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `root` | 루트 | `0` | 0…11 · step 1 | pitch class | linear | 구조/설정 |
| `scale` | 음계 | `minorPentatonic` | chromatic (반음계) / major (장음계) / minor (자연 단음계) / majorPentatonic (장조 오음계) / minorPentatonic (단조 오음계) / dorian (도리안) | — | linear | 구조/설정 |
| `hysteresis` | 히스테리시스 | `0.05` | 0…0.49 · step 0.01 | st | linear | 허용 |

### 알고리즘 / 동작

입력은 Hz가 아니라 실수 MIDI 반음이다. 루트와 음계의 pitch-class 집합으로 후보를 만들고 가장 가까운 음을 고른다. 동일 거리이면 낮은 음을 선택하며 경계 떨림에 히스테리시스를 적용한다.

### 구현 주의점

0…1 CV는 Map(outputUnit=semitones)으로 MIDI 반음 범위에 사상한 뒤, 동일 수치를 보존하는 cv→pitch 타입 태그 어댑터를 거쳐 연결한다. 이 경우 두 번째 범위 매핑은 하지 않는다. 또는 Random 출력에서 직접 cv-to-pitch 범위 어댑터 하나로 변환할 수 있다.

### 수용 시험

- [ ] 음계 밖 입력이 항상 허용 pitch class로 이동할 것.
- [ ] 음수 MIDI 값과 octave 경계에서도 모듈로 연산이 정확할 것.
- [ ] 동률·히스테리시스 경계의 결과가 결정적일 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-05 · Transpose / 이조

**ID:** `transpose` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

반음과 옥타브 단위로 음높이를 이동한다.

초보자 설명: 멜로디를 유지하면서 전체 높이만 바꿉니다.

**구현 방식:** AudioWorklet · pitch adder

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `in` | IN | pitch | midi | audio | 1 | — / signal |
| 입력 | `mod` | MOD | cv | midi | audio | 1 | semitones / offset |
| 출력 | `out` | OUT | pitch | midi | audio | 1 | — / output |

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `semitones` | 반음 | `0` | -24…24 · step 1 | st | linear | 허용 |
| `octaves` | 옥타브 | `0` | -4…4 · step 1 | oct | linear | 구조/설정 |

### 알고리즘 / 동작

out=in+semitones+12×octaves+mod이다. MIDI 범위로 무조건 clamp하지 않고 출력 단계의 악기 pitch 한계에서 clamp한다.

### 구현 주의점

음성·샘플의 주파수 스펙트럼을 옮기는 Pitch Shift 이펙트와 구분한다.

### 수용 시험

- [ ] octaves=1이 정확히 12반음 이동할 것.
- [ ] 소수 반음의 mod 입력을 보존할 것.
- [ ] 음계 양자화기 전/후 배치의 차이가 일관될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-06 · Arpeggiator / 아르페지에이터

**ID:** `arpeggiator` · **예정 단계:** M4 · **예상 비용:** 중간 · **상태:** specified

코드의 음들을 클록에 맞춰 한 음씩 나열한다.

초보자 설명: 코드 하나로 흐르는 멜로디를 만듭니다.

**구현 방식:** AudioWorklet · chord event state

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `clock` | CLOCK | clock | boolean | audio | 1 | — / signal |
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `pitch` | PITCH | pitch | midi | audio | 1 | — / output |
| 출력 | `gate` | GATE | gate | boolean | audio | 1 | — / output |

`gate` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `mode` | 순서 | `up` | up (up) / down (down) / upDown (upDown) / random (random) | — | linear | 구조/설정 |
| `octaves` | 옥타브 범위 | `2` | 1…4 · step 1 | — | linear | 구조/설정 |
| `gateLength` | 게이트 비율 | `0.5` | 0.05…0.95 · step 0.01 | — | linear | 허용 |
| `seed` | 시드 | `510` | 1…2147483647 · step 1 | — | linear | 구조/설정 |

### 알고리즘 / 동작

node.state.notes의 MIDI 반음 배열 또는 Note Input의 큐 이벤트로 코드를 받는다. clock마다 순서 규칙에 맞는 한 음과 gate를 출력한다. note 배열은 적어도 하나이고 중복 제거·정렬 정책을 고정한다.

### 구현 주의점

단일 pitch 케이블로 코드 전체를 전송하지 않는다. 복수 note 이벤트와 연속 pitch 신호는 별도 계약이다.

### 수용 시험

- [ ] up/down/upDown의 종단 반복 정책을 확인할 것.
- [ ] 빈 코드에서 gate를 내리지 않은 채 유지하지 않을 것.
- [ ] random 모드의 note 순서를 seed로 재현할 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-07 · Euclidean Rhythm / 유클리드 리듬

**ID:** `euclidean` · **예정 단계:** M4 · **예상 비용:** 낮음 · **상태:** specified

정해진 스텝 수에 펄스를 고르게 분배한다.

초보자 설명: 몇 개의 타격만 정하면 균등한 리듬을 만듭니다.

**구현 방식:** AudioWorklet · Euclidean pattern table

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 입력 | `clock` | CLOCK | clock | boolean | audio | 1 | — / signal |
| 입력 | `reset` | RESET | gate | boolean | audio | 1 | — / signal |
| 출력 | `out` | OUT | gate | boolean | audio | 1 | — / output |

`out` 출력 외곽: 0…1 (guaranteed).

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `steps` | 스텝 | `16` | 1…32 · step 1 | — | linear | 구조/설정 |
| `pulses` | 펄스 수 | `5` | 0…32 · step 1 | — | linear | 구조/설정 |
| `rotation` | 회전 | `0` | 0…31 · step 1 | — | linear | 구조/설정 |
| `gateLength` | 게이트 비율 | `0.3` | 0.05…0.95 · step 0.01 | — | linear | 허용 |

### 알고리즘 / 동작

pulses≤steps를 보장하고 E(k,n) 패턴을 사전 계산한다. rotation은 modulo steps이며 파라미터 변경은 다음 스텝 경계에 적용한다.

### 구현 주의점

패턴 알고리즘의 시작점/회전은 구현마다 다를 수 있으므로 golden pattern 배열을 저장한다.

### 수용 시험

- [ ] E(0,n)은 무음, E(n,n)은 매 스텝 gate일 것.
- [ ] 한 주기 펄스 수가 정확히 k일 것.
- [ ] 정지·재시작 후 rotation과 reset 정책이 유지될 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---

## SEQ-08 · Note Input / 노트 입력

**ID:** `note-input` · **예정 단계:** M4 · **예상 비용:** 중간 · **상태:** specified

화면 건반·키보드·선택적 MIDI 입력을 pitch/gate로 바꾼다.

초보자 설명: 직접 연주하거나 외부 MIDI 건반으로 패치를 조절합니다.

**구현 방식:** Main-thread event queue → AudioWorklet voice input

### 포트

| 방향 | ID | 표시 | 타입 | 단위 | 처리 | 채널 | 대상 / 모드 |
|---|---|---|---|---|---|---:|---|
| 출력 | `pitch` | PITCH | pitch | midi | audio | 1 | — / output |
| 출력 | `gate` | GATE | gate | boolean | audio | 1 | — / output |
| 출력 | `velocity` | VELOCITY | cv | normalized | audio | 1 | — / output |

`gate` 출력 외곽: 0…1 (guaranteed).

`velocity` 출력 외곽: 0…1 (guaranteed).

입력 포트 없음. 사용자 파라미터 또는 자체 발생 상태로 작동한다.

### 파라미터

| ID | 표시 | 기본값 | 범위 / 선택지 | 단위 | 스케일 | 변조 |
|---|---|---|---|---|---|---|
| `octave` | 옥타브 이동 | `0` | -3…3 · step 1 | oct | linear | 구조/설정 |
| `priority` | 모노 우선순위 | `last` | last (last) / low (low) / high (high) | — | linear | 구조/설정 |
| `legato` | 레가토 | `True` | false / true | — | linear | 구조/설정 |

### 알고리즘 / 동작

사용자 이벤트의 시점을 audio frame으로 매핑해 큐에 넣는다. 노트 ID별 note-on/off를 추적하고 pitch/gate/velocity를 출력한다. v1 mono 우선순위가 기본이며 다성 처리는 voice allocator 경계에서 이루어진다.

### 구현 주의점

Web MIDI는 지원 여부·권한을 런타임 검사한다. 화면 건반과 QWERTY 입력은 외부 장치 없이도 사용할 수 있어야 한다.

### 수용 시험

- [ ] 브라우저 포커스 상실과 all-notes-off에서 stuck note가 없을 것.
- [ ] 동일 음높이의 복수 note-on을 식별할 것.
- [ ] MIDI 미지원 브라우저에서도 화면 건반을 사용할 수 있을 것.
- [ ] 파라미터와 연결의 JSON 왕복, undo/redo, 자원 해제 시험을 통과한다.

---
