# M0 — 레이아웃과 72종 설계 기준선

## 목표와 현재 상태

사용자가 파일을 열고 preset을 고른 뒤 모듈·연결·매크로 구성을 검토할 수 있는 **무음 프로토타입**을 제공한다. 이번 패키지가 담당하는 단계다. 전체 72종 DSP 구현의 완료 단계가 아니다. 아래 gate의 통과 여부는 최종 검증 기록과 실제 전달 파일에서 확인한다.

## 선행 조건

사용자 범위는 layout/module composition 및 milestone 문서다. 인덱스 파일 하나를 진입점으로 유지하고 JS/CSS/data/docs는 분리한다. 30개 preset recipe는 10개 소리 분류에서 탐색 가능해야 한다. 각 recipe가 어떤 module ID·파라미터·연결에 의존하는지 추적한다.

## 이번 단계의 작업

- 프리셋을 첫 화면으로 제공하고 beginner 설명·장르 필터·검색·선택 상태를 배치한다.
- preset의 모듈을 rack에 배치하고 실제 JSON 연결 관계를 cable로 그린다.
- module catalog를 단일 정의에서 72개 모두 조회한다.
- parameter와 macro를 변경하면 프로젝트 모델에 반영한다.
- patch JSON import/export, 로컬 저장, undo/redo의 범위와 실패 상태를 정의한다.
- 오디오 엔진 미연결 상태를 화면과 README에 일관되게 표시한다.
- 본 단계에서 소리가 없는 이유를 오류처럼 보이게 하지 않고 현재 검토 범위를 명시한다.

## 변경 대상 파일 체크리스트

- [ ] `index.html`, `css/`, `js/`의 정적 프로토타입
- [ ] `data/modules.json`, `data/presets.json` 및 직접 파일 열기용 script 데이터
- [ ] `schemas/`의 patch 구조
- [ ] README, AGENTS/CLAUDE 인수인계 문서
- [ ] 모듈별/장르별/마일스톤별 문서
- [ ] 구조 검증 도구와 실행 결과 기록

파일명은 전달 패키지의 실제 경로가 기준이다. 생성된 script 데이터와 JSON은 독립적으로 수동 편집하지 않고 같은 원본에서 동기화한다.

## 데이터 계약

module catalog의 고유 종류 합은 72다. patch `schemaVersion`은 `1.0.0`이며 `nodes`, `connections`, `macros`, `seed`, `bpm`, `key`를 보존한다. node는 runtime handle 대신 `moduleId`를 저장한다. macro 값은 [0,1]이다. 현재 graph는 DAG이며 입력 포트당 한 cable, output fan-out을 허용한다. 명시 adapter를 가진 clock/gate, CV range 변환만 통과시킨다.

## 수락 시험

1. `index.html`을 직접 열어 library와 studio로 이동한다. 외부 CDN/폰트 실패가 기능을 막지 않아야 한다.
2. ambient부터 sample 계열까지 preset을 열어 module ID 누락·정의되지 않은 port가 없어야 한다.
3. macro를 변경하고 JSON export/import를 왕복해 값과 좌표가 보존되는지 확인한다.
4. 알려지지 않은 module ID, 중복 cable, cycle, 잘못된 adapter의 입력을 거절한다.
5. 72개 count·category count·모든 참조를 구조 검사한다.
6. 스크린샷에서 clipping·가로 오버플로·클릭 불가 control을 검사한다.
7. 오디오 재생/녹음을 완료한 것으로 오해시키는 상태 표시가 없어야 한다.

## 범위 밖

실제 Tone.js/Worklet DSP, 음질 검증, WAV export, MIDI hardware, AudioContext 권한·autoplay 처리는 후속 단계다. 미구현 노브를 움직여 소리가 바뀌었다고 설명하지 않는다. 가짜 계측값·CPU·녹음 파일을 만들지 않는다.

## 인수인계 프롬프트

> README와 현재 patch schema, 이 M0 문서를 읽고 프로토타입을 실행하세요. UI의 실제 동작과 제안만 존재하는 audio 기능을 분리해 정리하세요. 72개 catalog와 preset 참조를 검증하고, 실패가 있으면 우선 수정하세요. M0 gate 통과 증거를 남긴 뒤 M1 문서의 범위만 진행하세요. 사용자 레이아웃을 이유 없이 전면 교체하지 마세요.

## 종료 gate

실행 가능한 정적 진입점, 정확한 72종 정의, preset recipe와 그래프 참조, 구조 검증 결과가 있어야 한다. M0 완료는 M1–M7 완료를 뜻하지 않는다.
