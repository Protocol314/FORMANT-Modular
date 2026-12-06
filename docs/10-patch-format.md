# 10 — 패치 JSON과 그래프 계약

## 역할과 정본

패치는 UI에서 편집하는 **프로젝트 설정**이다. JSON에는 모듈 종류·인스턴스·파라미터·배선·시퀀스·매크로가 들어간다. PCM 오디오, AudioNode 객체, 살아 있는 Worklet processor, 이전 재생의 delay line과 oscillator phase를 직렬화하지 않는다. JSON 저장만으로 녹음·WAV 출력이 완료되지는 않는다.

구조 계약은 [patch.schema.json](../schemas/patch.schema.json), 카탈로그는 [modules.json](../data/modules.json), 모델은 [patch-core.js](../js/patch-core.js)다. 스키마 버전은 `1.0.0`이다. 파일을 열 때는 **구조 검증과 의미 검증**을 모두 거친다.

`FormantCore.validatePatch`는 정본에서 생성한 로컬 스키마 데이터를 사용한다. 구조 검사기는 이 정본이 사용하는 JSON Schema 키워드에 한정된다. 의미 검증은 카탈로그, 포트 방향·단위·채널 수, 중첩 상태와 자산 참조를 확인한다. 둘 다 브라우저의 파일 직접 열기와 Node 검증에서 실행된다.

## 최상위 필드

| 필드 | 형식 / 범위 | 의미 |
|---|---|---|
| `schemaVersion` | `"1.0.0"` | 지원하지 않는 버전은 임의 해석하지 않는다. |
| `id` | ID 규칙 | 패치 자체의 ID. 모듈 인스턴스 ID와 구별한다. |
| `name` | 1..120자 | 표시 이름. Core는 공백뿐인 이름을 거절한다. |
| `presetId` | string 또는 null | 출발 프리셋 참조. 프리셋이 없는 사용자 패치는 null. |
| `bpm` | number, 20..300 | 프로젝트 템포. `patch.transport.bpm` 필드는 사용하지 않는다. |
| `key` | string, 최대 48자 | 표시·레시피 조성. 문자열만 바꿔 저장된 steps가 자동 전조되지는 않는다. |
| `seed` | uint32, 0..4294967295 | 재현을 위한 프로젝트 seed. 모듈 인스턴스별 RNG stream을 파생해야 한다. |
| `nodes` | array, 최대 256 | 모듈 인스턴스. 같은 moduleId를 여러 번 놓을 수 있다. |
| `connections` | array, 최대 1024 | 방향을 가진 포트 연결. |
| `macros` | array, 최대 32 | 매크로와 numeric target 매핑. 프리셋은 각각 4개. |
| `assets` | 선택 array, 최대 64 | 오디오 자산 메타데이터와 참조. 바이너리는 별도. |
| `performance` | 선택 object | 렌더·trigger 의도. M0에서 실행되지 않는다. |

ID 규칙은 `^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$`다. 각 해당 컬렉션 안에서 인스턴스 ID·연결 ID·매크로 ID가 중복되면 오류다. 현재 256/1024 제한은 편집기 보호 한도이며 그 크기의 오디오 패치가 어떤 기기에서도 실시간 동작한다는 성능 보증이 아니다.

## 모듈 인스턴스

| 필드 | 계약 |
|---|---|
| `id` | 이 패치에서 고유한 인스턴스 ID. 예: `n01`. |
| `moduleId` | 72종 카탈로그 중 한 종류의 ID. 예: `osc-sine`. |
| `x`, `y` | 랙 내부 절대 좌표, 0..100000. zoom/scroll과 독립적이다. |
| `params` | 해당 moduleId의 모든 기본 파라미터를 포함한다. 임의 파라미터·누락·잘못된 타입·허용 범위 밖 값을 거절한다. |
| `state` | 선택 object. step 배열, sampler 참조 등 파라미터 외 직렬화 설정. runtime history와 구분한다. |

`FormantCore.createNode(moduleId, id, x, y)`로 카탈로그 기본값을 채운다. UI에서 하나의 노드를 추가해도 다른 동일 종류 노드의 params나 DSP 객체를 공유해서는 안 된다. 파라미터 타입은 number, boolean, select이며 select는 카탈로그 `options[].value`와 일치해야 한다. 수치 `step`은 편집 양자화 기준이며 모든 실수 import에 강제되는 등간격 조건은 아니다.

현재 M0에서는 모듈과 연결·매크로 설정이 즉시 변한다. `state.steps`, 다단 엔벌로프 shape 등 모든 상세 musical state의 전용 편집 UI가 완료되었다는 뜻은 아니다. 해당 상태는 JSON에 보존되며 전용 편집기는 후속 단계의 범위다.

## 연결과 신호

DAW1의 `volts` 단위와 VCO의 FM 포트는 같은 `1.0.0` 구조의 연결로 저장한다. 이 경로의 변환은 두 포트에서 계산하며, 저장된 기존 연결의 어댑터와 매핑은 그대로 적용한다. [Eurorack 랙 전압 규격](milestones/DAW1-eurorack-rack.md#이-단계의-전압-규격)

연결은 `from: {node, port}`가 출력, `to: {node, port}`가 입력이다. `kind`는 **출력 측 신호 종류**를 기록한다. `clock-to-gate`인 연결의 kind는 `clock`, `cv-to-pitch`인 연결의 kind는 `cv`다. 입력 종류를 kind에 복사하지 않는다.

| 종류 | 기본 단위 / 용도 | 변환 예 |
|---|---|---|
| `audio` | amplitude, 실제 오디오 채널 | 오디오 처리 입력으로 연결. audio→cv 직접 변환 없음. |
| `cv` | normalized, hz, cents, seconds 등 | 단위가 다르면 명시적인 범위 변환. |
| `pitch` | midi, 연속 MIDI 반음 값 | 69는 440 Hz. oscillator/sampler adapter가 해석. |
| `gate` | boolean, 0/1 상태·상승 edge | AD/ADSR trigger. |
| `clock` | boolean, 반복 시간 기준 pulse | sequencer/divider 등 구동. |

입력 하나에는 하나의 연결만 허용한다. 여러 신호는 Mixer 또는 Add 등의 명시적 모듈로 합친다. 출력 하나의 fan-out은 허용한다. 중복 배선, 없는 포트, 역방향, 자기 연결, 외부 그래프 cycle은 현재 거절한다. Delay의 `feedback` 등 내부 정의된 반복은 이 그래프 cycle과 다르다. 외부 feedback 확장은 [DSP 계약](06-dsp-contracts.md)의 M5 gate를 만족해야 하며 일반 Web Audio 연결을 임의로 허용하지 않는다.

### 입력 mode와 파라미터 소유권

카탈로그의 입력 포트에는 `parameter`와 `mode`가 있다. mode는 케이블의 시각적 종류가 아니라 파라미터에 신호를 적용하는 연산이다.

| mode | 적용 의미 | 예 |
|---|---|---|
| `signal` | 해당 신호 자체를 처리 입력으로 사용 | 필터 audio in, envelope gate, sequencer clock |
| `absolute` | 연결 신호가 유효 값을 지정 | 필터 cutoff의 Hz, oscillator pitch의 MIDI→Hz |
| `offset` | base에 offset을 합성하되 지정 transform/단위를 따른다 | transpose의 반음 offset; detune의 cents 변환 |
| `multiply` | base에 정의된 배율을 적용 | VCA `gainBase × CV`; Sampler rootNote 기준 pitch 재생률 |

필터 cutoff가 absolute CV에 연결되면 base frequency 노브만 바꿔도 효과가 나타나지 않을 수 있다. 그래서 제공 프리셋의 밝기 매크로 대부분은 cutoff를 구동하는 LFO offset을 바꾼다. oscillator detune은 Hz에 cents를 더하는 연산이 아니다. pitch가 주파수를 만든 뒤 `fEffective = fPitch × 2^(cents/1200)`을 적용한다. Sampler는 `rateBase × 2^((pitch−rootNote)/12)`를 사용한다. 이 계약을 native AudioParam의 기본 덧셈 동작에 그대로 맡기지 말고 adapter로 구현한다.

### adapter와 mapping

| adapter | 조건 | mapping |
|---|---|---|
| 없음 | 같은 종류와 호환 단위 | 일반적으로 불필요 |
| `clock-to-gate` | Clock 출력 → Gate 입력 | 없음; pulse/edge 의미 보존 |
| `gate-to-clock` | Gate 출력 → Clock 입력 | 없음; 상승 edge 기준 |
| `cv-range` | CV 간 단위 차이 | 필수 |
| `cv-to-pitch` | normalized 또는 midi 단위 CV → Pitch 입력 | 필수 |

범위 변환은 `inMin < inMax`, `outMin < outMax`, `curve: linear|log`, `clamp: true`를 요구한다. log는 양수 outMin이 필요하다. 역전이 필요하면 현재의 증가형 매핑에 몰래 역범위를 넣지 말고 Attenuverter/Map의 명시적 처리를 사용한다.

```json
{
  "id": "c03",
  "from": {"node": "n04", "port": "out"},
  "to": {"node": "n02", "port": "cutoff"},
  "kind": "cv",
  "adapter": "cv-range",
  "mapping": {
    "inMin": -1, "inMax": 1,
    "outMin": 200, "outMax": 3600,
    "curve": "linear", "clamp": true
  }
}
```

위는 Quiet Architecture의 실제 연결 발췌다. 단위 normalized인 LFO를 Hz인 cutoff에 연결한다. `t = clamp((x−inMin)/(inMax−inMin), 0, 1)`을 만들고 linear는 `outMin + t × (outMax−outMin)`, log는 `outMin × (outMax/outMin)^t`로 변환한다. 이 단계는 파라미터 smoothing 및 최종 안전 한도 처리와 구별한다.

Map과 Constant의 출력 단위는 각각 `params.outputUnit`, `params.unit`에서 해석한다. 카탈로그 기본 문자열만 보지 말고 `resolvePort`의 `unitFromParameter`/`unitMapping`을 반영한다. 예를 들어 Map이 이미 MIDI 48..72를 출력한다면 Pitch 입력에 연결할 때 다음처럼 **수치가 유지되는** cv-to-pitch mapping을 사용한다.

```json
{
  "inMin": 48, "inMax": 72,
  "outMin": 48, "outMax": 72,
  "curve": "linear", "clamp": true
}
```

이미 MIDI인 값을 다시 −1..1 또는 0..1로 간주해 48..72로 스케일하지 않는다. 반대로 normalized Random 출력은 원하는 MIDI 범위로 실제 변환해야 한다. LFO 범위는 인스턴스의 `offset ± depth`로 계산하며 카탈로그 범위 객체를 무조건 `[min,max]` 배열로 읽지 않는다. 기존 mapping은 저장된 계약이므로 연결 이후 LFO 깊이를 움직일 때 자동 재정규화하여 사용자의 의도를 바꾸지 않는다.

## 매크로

```json
{
  "id": "movement",
  "name": "움직임",
  "value": 0.35,
  "targets": [
    {"node": "n04", "param": "frequency", "min": 0.008, "max": 0.25, "curve": "log"},
    {"node": "n04", "param": "depth", "min": 0.05, "max": 0.45, "curve": "linear"}
  ]
}
```

`value`는 0..1, target은 존재하는 numeric parameter여야 하며 매핑 끝점은 그 파라미터 허용 범위 안에 있어야 한다. 매크로당 target은 최대 64개다. 같은 parameter를 중복 소유하는 여러 매크로는 거절한다. M0의 `applyMacro`는 현재 params를 바꾼다. 뒤이어 사용자가 대상 파라미터를 직접 수정하면 params가 현재 설정이고 macro.value가 대상 값에서 역산되지는 않는다. 다시 매크로를 움직이면 그 매핑이 적용된다. 실시간 automation 녹음·재생은 별도 계약으로 구현해야 한다.

## state, assets, performance

| 저장 위치 | 현재 예 | 후속 구현 시 확인 |
|---|---|---|
| `node.state.steps` | `{pitch, enabled, velocity, tie}` 배열 | length와 배열 길이, pitch/velocity 범위, tie 해석, 결정적 reset |
| `node.state.notes` | Arpeggiator용 note 설정 | 정렬·중복·note-on/off 수명·voice 정책 |
| `node.state.shape` | `{time,value}` 배열 | 시간 단조 증가·보간·gate/retrigger·끝점 |
| Sampler `node.state` | `assetRef`, `rootNote` | 자산 존재·해시·decode·rootNote 범위 |
| 내장 피아노 Sampler `node.state` | `instrument: "salamander-grand-v3"`, `pattern: {beats, notes}` | 고정 녹음 ID와 박 기준 악보. 각 음표는 `{beat,pitch,velocity,duration}` |
| Granular `node.state` | `sourceMode: live`, `bufferSeconds: 4`, `seed` | buffer 채움, grains, seed 파생, 재시작 |
| `assets[]` | id/name/required/role/license/sha256 | 현재 sha256 null은 미연결 자산. 실제 바이너리와 일치 검증 |
| `performance` | strategy/renderSeconds/tailSeconds/trigger/audioStatus | 실제 renderer scheduling, tail 종료, cancel, 자원 정리 |

M1은 위에 정의된 확장 필드의 형태와 범위를 검증한다. 시퀀서의 저장 스텝 배열과 `params.length`가 다르면 경고하고 두 값을 보존한다. `assetRef`를 지정하면 `assets[]`에 동일한 ID가 있어야 한다. 자산의 `sha256: null`은 준비가 필요한 상태를 나타내며 실제 파일 확인과 decode는 M6의 범위다. 저장된 출처·라이선스·해시는 JSON 왕복에서 보존한다.

`bpm`과 Clock 노드의 `params.bpm`을 각각 저장한다. M4에서 클록은 자신의 BPM을 사용한다. 스튜디오의 템포를 바꾸면 변경 전 패치 BPM과 같았던 클록만 새 BPM을 따른다. 값이 다른 클록은 로컬 템포를 보존한다. `performance.trigger`는 Note Input이 있는 패치에서 지정한 초의 프레임에 노트를 예약한다. `key`는 표시용이며 스텝을 자동 전조하지 않는다.

`FormantUI.eventLog()`는 그래프 시작 시의 실행 계획과 샘플 레이트, 상대 프레임으로 기록된 파라미터·노트 편집을 직렬화 가능한 객체로 반환한다. 시작 계획이 시퀀서 패턴과 시드를 보존하고, 노트 이벤트는 `render(plan, {notes, sampleRate})`로 다시 예약할 수 있다. 라이브 그래프를 교체하면 새 기록을 시작한다. 모든 파라미터와 그래프 교체를 잇는 장시간 오토메이션 재생은 후속 범위다.

M5 컴파일 계획의 `islands`에는 피드백 영역별 `order`(실행 순서의 노드 ID), `delays`(읽기·쓰기를 분리한 노드 ID), `edges`(영역 내부 케이블 ID)가 담긴다. 기존 패치 JSON의 노드와 케이블에서 다시 생성하므로 패치 스키마 `1.0.0`에는 별도 필드를 추가하지 않는다. Modulated Delay가 영역에 참여하는 동안 wet 100% 조건은 케이블 생성, 파일 불러오기, 파라미터 편집에서 적용된다. [피드백 실행 결정](adr/004-m5-feedback-dsp.md)

M6은 기존 `assets[]`와 `node.state.assetRef`의 참조를 사용한다. Sampler의 `start < end`를 검증하고 `state.rootNote`를 기준으로 입력 피치를 배율로 바꾼다. 샘플 원본은 해시로 연결한 IndexedDB에 보관한다. WAV 렌더 대화상자에서 최근 연주를 선택하면 시작 계획과 프레임 이벤트를 사용한다. 정지한 마지막 유효 연주 기록은 현재 브라우저의 별도 저장소에서 복원하며 패치 JSON 형식은 유지한다. [샘플·내보내기 결정](adr/005-m6-local-audio-export.md)

## 최소 완전 패치 예

다음 객체는 현재 스키마와 의미 검증을 통과하는 3노드 지속 사인파 설계다. M0는 이 패치를 표시·편집할 뿐 실제 소리를 생성하지 않는다. 출력 gain 제안은 청취/마스터링 검증 결과가 아니다.

```json
{
  "schemaVersion": "1.0.0",
  "id": "patch-minimal",
  "name": "Minimal signal path",
  "presetId": null,
  "bpm": 60,
  "key": "C major",
  "seed": 281126,
  "nodes": [
    {
      "id": "source",
      "moduleId": "osc-sine",
      "x": 40,
      "y": 40,
      "params": {
        "frequency": 130.8127826502993,
        "volume": -30,
        "phase": 0
      }
    },
    {
      "id": "limit",
      "moduleId": "limiter",
      "x": 290,
      "y": 40,
      "params": {
        "threshold": -1,
        "release": 0.1
      }
    },
    {
      "id": "master",
      "moduleId": "output",
      "x": 540,
      "y": 40,
      "params": {
        "volume": -12,
        "muted": false
      }
    }
  ],
  "connections": [
    {
      "id": "c1",
      "from": {
        "node": "source",
        "port": "out"
      },
      "to": {
        "node": "limit",
        "port": "in"
      },
      "kind": "audio"
    },
    {
      "id": "c2",
      "from": {
        "node": "limit",
        "port": "out"
      },
      "to": {
        "node": "master",
        "port": "in"
      },
      "kind": "audio"
    }
  ],
  "macros": [],
  "assets": []
}
```

## import, export, migration 순서

1. UI는 최대 2 MiB (`2 × 1024 × 1024 bytes`) JSON을 읽는다. parse나 Core 검증이 실패하면 기존 패치와 이력을 유지하고 오류를 표시한다.
2. `FormantCore.compilePatch`는 구조 검사 → 카탈로그·포트·상태·자산 참조 검사 → 분리된 JSON 스냅샷 → 실행 계획의 순서로 처리한다. 편집기는 준비가 끝난 결과만 적용한다.
3. 성공한 patch 교체는 undo history와 선택 상태·연결 중 상태를 함께 정리한다. 외부 자산을 못 찾으면 필요한 자산을 명시하며 다른 파일로 조용히 대체하지 않는다.
4. export는 `schemaVersion`과 현재 params·state·mapping·매크로·asset metadata를 보존한다. 일시적 DOM 상태, browser 객체, AudioContext/Worklet 인스턴스는 넣지 않는다.
5. breaking 변경은 버전과 migration을 함께 제공한다. 이전 파일을 임의로 현재 버전으로 덮어쓰거나 알 수 없는 모듈/필드를 조용히 버리지 않는다. [ADR 002](adr/002-patch-versions.md)를 따른다.

브라우저 localStorage 저장은 복구 편의 기능이다. 비활성화되거나 `file://` 처리 정책이 다를 수 있으므로 중요한 편집은 JSON으로 다운로드한다. JSON import는 오디오 파일 import와 다르다.

## M1 컴파일과 편집 API

- `FormantCore.compilePatch(patch, revision = 0)`은 검증 결과 `{ valid, errors, warnings }`를 반환한다. 성공하면 원본과 분리된 편집용 `patch`와 깊게 동결한 `plan`도 반환한다.
- `plan.order`는 인스턴스 ID로 동률을 해소하는 위상 순서다. `upstream`·`downstream`은 노드별 인접 인덱스이며, `outputs`는 출력 인스턴스, `activeNodeIds`는 출력과 그 상류 노드를 위상 순서로 담는다. 연결이 끊긴 모듈도 `plan.nodes`에 남는다.
- 계획에는 입력의 `mode`·`parameter`와 유효 포트 단위, 연결별 `adapter`·`mapping`과 `channelPolicy`가 들어 있다. 프로젝트 seed, 모듈별 파라미터·상태, 매크로, 자산과 렌더 설정도 전달한다. 랙 좌표는 편집용 패치에 저장한다.
- `FormantCore.commands`는 프리셋 복제, 노드 복제·일괄 삭제, 파라미터 편집, 매크로 적용을 제공한다. 노드를 삭제하면 연결과 매크로 대상도 제거한다. 포트 단위를 바꾸는 편집은 기존 연결을 검증한 다음 적용한다.
- UI에서 완료한 편집과 undo/redo는 새 revision을 부여한다. `FormantUI.compile()`로 현재 커밋된 패치의 계획을 조회할 수 있다. revision과 로컬 저장 키는 export 스키마 버전과 독립적이다.

## 실행 환경의 구별

`index.html`은 classic script와 로컬 자산을 읽는다. 전체 폴더 구조를 유지하면 파일을 직접 열어 패치를 편집할 수 있다. 실제 Tone.js와 AudioWorklet 실행은 localhost 또는 HTTPS에서 로컬 번들로 제공한다. 브라우저 오디오 시작과 지원 범위는 [오디오 아키텍처](02-audio-architecture.md), 검증 범위는 [QA](08-qa-acceptance.md)를 따른다.

## 완료 전 확인

`node tools/validate-project.mjs`는 모듈 72종, 프리셋 30개, 복제 데이터, 그래프, 매크로 경계, 오류 fixture를 검사한다. `node --test tests/project/verify-graph.mjs`로 M1 실행 계획과 상태·자산 계약을 검증한다. 브라우저 파일 왕복과 후속 DSP 시험은 [구현 상태](STATUS.md)에 기록한다.
