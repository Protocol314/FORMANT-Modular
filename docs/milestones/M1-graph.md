# M1 — 프로젝트 모델·검증·그래프 컴파일

## 목표

M0 편집 상태를 이후 real-time/offline 엔진이 공통으로 실행할 수 있는 안정적인 프로젝트 계약으로 만든다. 현재 `js/patch-core.js`와 schema 검사가 존재하면 그것을 확장하고, 동일 개념의 두 번째 모델을 별도로 만들지 않는다.

## 선행 조건

M0의 저장·내보내기 fixture와 정확한 catalog가 있다. `docs/06-dsp-contracts.md`, `docs/adr/002-patch-versions.md`를 읽는다. 아직 AudioContext가 없어도 테스트 가능한 pure model/compiler가 우선이다.

## 작업 분해

1. validate → normalize → plan → commit의 네 단계를 나눈다. validation 실패는 기존 프로젝트를 그대로 유지한다.
2. ID, parameter bounds, enum, node.state, asset references, macro target, adapter mapping을 검증한다.
3. directed graph의 topological order, upstream/downstream index, output reachability를 계산한다.
4. 입력 하나에 cable 하나, output fan-out, self-cycle 및 external cycle 거절을 통합한다.
5. preset clone, duplicate node, delete node, parameter change, macro apply를 명령으로 만들고 undo transaction 경계를 정한다.
6. 파일 import의 size/node/edge 상한과 사용자 오류 메시지를 구현한다.
7. browser storage version과 export schema version을 분리한다.
8. 정식 compile plan의 immutable snapshot과 revision 번호를 만든다.

## 예상 파일

- [ ] `js/patch-core.js`의 pure validation/commands
- [ ] `js/engine/graph-compiler.js`
- [ ] `js/engine/port-adapters.js`
- [ ] `schemas/patch.schema.json` 및 descriptor schema
- [ ] `tests/project/`의 valid/invalid fixture
- [ ] 실제 catalog와 preset에서 생성한 compilation report

신규 위치는 제안이다. 기존 UI에서 참조하는 public API를 유지하며 점진적으로 분리한다.

## 연결 계약

`connections[].kind`는 source port type이다. `adapter`는 `clock-to-gate`, `gate-to-clock`, `cv-range`, `cv-to-pitch`만 허용한다. 범위 adapter는 `mapping`이 필수이며 min/max가 finite, 입력 폭 양수, log 출력 범위 양수, `clamp:true`이어야 한다. 같은 `cv`라는 이유로 Hz와 normalized를 직접 연결하지 않는다. pitch는 semitone 도메인이다.

한 input을 여러 cable로 연결하는 경우 자동 합산하지 않는다. Mixer/Add/Logic을 사용한다. 여러 매크로가 동일 parameter를 absolute 제어하면 충돌을 보고한다. M0 UI와 compiler에서 규칙 차이를 발견하면 데이터 migration 또는 명시 오류로 해결하고 기존 데이터를 조용히 의미 변경하지 않는다.

## 수락 시험

- valid preset 전체가 compile된다. compile 순서는 같은 JSON에서 반복 실행해 동일하다.
- invalid ID/unknown module/unknown port/NaN/범위 밖 parameter/추가 input cable/cycle/누락 mapping을 거절한다.
- 여러 node를 삭제하면 해당 cable 및 macro target도 일관되게 정리된다.
- import 실패 10종 모두에서 현재 patch가 변하지 않는다.
- export→import에서 sound-setting fields, sequence state, macro values, assets 참조가 보존된다.
- undo 한 번이 slider 연속 drag 전체를 되돌리며, history 길이 상한이 있다.
- 오디오 객체를 모르는 순수 환경에서 compiler가 실행된다.

## 완료 산출물

정식 graph schema, command API, compiler plan, fixture 검사 결과. raw UI data를 향후 audio thread에 그대로 넘기는 구조 대신 필요한 DSP plan만 전달할 수 있어야 한다.

## 인수인계 프롬프트

> M1의 모델과 compiler를 구현하세요. 기존 프로토타입 UI는 유지하고 js/patch-core.js 및 schema를 기준으로 통합하세요. current presets가 모두 통과하는지 확인하고 invalid graph fixture를 포함하세요. 단위 adapter, one-input 규칙, cycle rejection, macro 충돌을 명시적으로 처리하세요. 아직 소리·Worklet·새 effects를 구현하지 말고, 통과한 compiler 계약과 M2가 받아야 할 runtime plan을 정리하세요.

## 종료 gate

schema와 semantic validation이 함께 작동하고 실제 preset 전체가 통과해야 한다. `JSON.parse()` 성공만으로 유효한 patch라 판단하지 않는다. 특정 preset만 하드코딩한 compiler도 통과하지 못한다.
