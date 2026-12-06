# ADR 002 — 버전이 있는 patch 모델을 유일한 저장 기준으로 둔다

- 날짜: 2026-11-26
- 상태: 설계 채택, M0 모델 제공·M1 정식 compiler 확장
- 관련 단계: M0–M7

## 결정

patch는 `schemaVersion: "1.0.0"`인 JSON 문서로 저장한다. AudioNode·Tone 객체·DOM·Blob URL은 patch의 영구 상태가 아니다. `nodes[].moduleId`는 module descriptor를 참조하고 `params`와 편집 가능한 `state`를 저장한다. `connections`는 from/to node+port, source kind, 필요한 adapter/mapping을 저장한다.

## 소유권

| 데이터 | 저장 위치 | 예 |
|---|---|---|
| 작품 설정 | Patch | tempo/key/seed, module params, sequence steps, macro targets |
| graph UI 배치 | Patch | node x/y, 이름, 편집 좌표 |
| 영구 audio asset | 별도 asset store + Patch 참조 | hash, assetRef, rootNote |
| 현재 DSP 상태 | Runtime | phase, filter history, delay buffer, RNG cursor |
| 일시적인 UI | View | hover, drag 중 위치, dialog 열림, 현재 focus |

사용자가 scene을 pause한 시점의 DSP 상태 snapshot은 별도 기능이다. 저장한 patch를 여는 것은 설정과 지정 seed로 재구성하는 것이며, 과거 스피커 출력의 특정 sample로 돌아가는 기능이 아니다.

## 구조 변경과 호환성

major version이 다른 patch는 migration 함수가 없으면 읽기 오류로 처리하고 현재 작품을 보존한다. minor/patch schema 변경은 필드 기본값과 의미 변경 여부를 명시한다. 같은 schemaVersion으로 parameter unit이나 port 의미를 바꾸지 않는다. catalogVersion·engineVersion이 필요한 시점에는 schema migration을 통해 추가한다.

현재 `state`는 sequence steps, arpeggio note list, multi-envelope shape, sampler asset/root note를 위한 예약 구조다. M1에서 module별 state schema를 강화한다. 단계가 진행되었다고 state 객체를 버리거나 numeric params로만 저장하지 않는다.

## adapter 표현

- `clock-to-gate`, `gate-to-clock`: 의미를 가진 에지 변환.
- `cv-range`: source/target CV 단위 또는 범위 변환.
- `cv-to-pitch`: CV 값을 semitone pitch 의미로 변환.
- 범위 변환에는 `{inMin,inMax,outMin,outMax,curve,clamp:true}`를 저장한다.

Map/Constant의 outputUnit 파라미터로 effective unit이 달라질 수 있으므로 두 번 스케일하지 않게 검사한다. native AudioParam의 기본 처리에 맡긴 implicit unit conversion을 영구 계약으로 삼지 않는다.

## 실패 원자성

import 흐름은 parse → 구조 검증 → semantic 검증 → asset 확인 → 후보 model/runtime 준비 → commit이다. 실패가 기존 patch나 undo 이력을 삭제하지 않아야 한다. 알 수 없는 moduleId는 임의의 fallback module로 치환하지 않는다. 오류 목록은 node/port ID와 사용자가 취할 수 있는 다음 동작을 포함한다.

## 저장 동작

M0의 localStorage autosave는 편의를 위한 보조 수단이며 JSON export가 다른 도구로 옮기는 경로다. 브라우저 file URL별 저장 정책이나 저장소 삭제 때문에 영속성을 절대 보장하지 않는다. 후속 indexed asset store 및 project bundle 역시 quota/permission 실패를 처리한다. undo/redo는 설정 변경을 되돌리며 과거 오디오 상태를 복구하지 않는다.

## 수락 근거

72종 catalog·30 preset recipe를 valid fixture로 사용한다. unknown module, duplicate ID, cycle, missing mapping, unknown param, invalid state, missing asset의 invalid fixture를 둔다. valid patch round trip에서 값·연결·state가 유지되고 invalid import에서 기존 작품이 보존되면 이 결정을 구현한 것으로 판정한다.
