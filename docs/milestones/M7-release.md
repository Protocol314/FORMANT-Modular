# M7 — 72개 모듈 통합과 v1 릴리스

## 목표

첫 릴리스의 72종 모듈이 일관된 방식으로 작동하고, 프리셋·편집·재생·저장이 하나의 제품으로 이어지게 한다. v1은 특정 상용 DAW나 하드웨어 회로 전체의 동일 재현을 목표로 하지 않는다.

## 선행 조건

M1–M6의 각 gate와 남은 이슈가 기록되어 있다. 개별 모듈 문서의 acceptance와 실제 구현 상태가 일치한다. 모든 기능이 통과했다고 가정하지 않고 catalog별 증거를 모은다.

## 작업

1. 72개 ID 각각의 descriptor/UI/adapter/kernel/test/dispose/offline 상태를 matrix로 만든다.
2. stage 중 미완성된 module을 끝내거나 명시적으로 release blocker로 유지한다. placeholder로 완료 수를 채우지 않는다.
3. preset 30개의 실제 지원 module·asset·macro·청취 노트를 검토한다.
4. 초보자 경로와 전문가 patching 경로의 문구·기본값·도움말을 완성한다.
5. browser matrix, long-session, 반복 편집, memory, export regression을 수행한다.
6. sample rate·quality mode·CPU 한계에 맞는 engine degradation 정책을 정한다.
7. dependency lock, license notices, 버전 migration, release notes, 알려진 제약을 묶는다.
8. 설치/실행/배포 문서를 실제 clean environment에서 검증한다.

## 베타 산출물

- [모듈별 구현·검증 수락표](../module-implementation-matrix.md)
- [프리셋 왕복 검사](../../tests/integration/check-presets.py)와 [성능 시험](../performance-validation.md)
- [릴리스 노트](../release-notes.md), [알려진 제약](../known-limitations.md), [의존성 고지](../dependency-licenses.md)
- [사용 안내](../../README.md)와 [프리셋 청취 노트](../preset-listening-notes.md)

## 72종 수락표

각 ID에 다음 칸이 있어야 한다: spec version, runtime kind, audio test name, UI edit test, parameter extremes, reset/dispose, export support, known limits, reviewer/date. module count는 고유 catalog ID로 계산한다. 한 모듈을 여러 waveform 옵션으로 보여 주거나 같은 class를 여러 노드에서 쓴 사실을 임의로 추가 집계하지 않는다.

기본 UI와 module 설명을 바꾸지 않으면서 내부 DSP를 개선할 수 있으나, preset의 소리가 크게 달라지는 수정은 engine version 및 migration 정책을 적용한다. 모든 브라우저에서 bit-identical PCM이라는 목표는 설정하지 않는다.

## 대표 사용자 시나리오

- 초보자: Ambient 검색 → recipe 열기 → macro 2개 조절 → 재생 → WAV 저장.
- 생성형 제작: scale/seed/density 변경 → 결과 비교 → patch 저장 → 동일 seed 재생.
- 경험자: 새 module 추가 → 호환 cable 연결 → CV range 수정 → 불필요한 경로 삭제 → undo.
- 샘플 작업: 자기 파일 import → sample preset 연결 → root note/loop 조절 → missing asset 복구.
- 긴 연주: 일정 시간 재생 → UI 편집 → recorder 종료 → 파일 decode 확인.

## 수락 시험

`docs/08-qa-acceptance.md` 전체 matrix를 실제 결과로 채운다. reference desktop에서 60분 대표 patch, 100회 preset 교체, 500회 module 생성/삭제를 수행하고 브라우저/CPU/sample rate/node 수/voice/seed를 기록한다. 이 값은 계획된 시험이며 현재 패키지의 통과 결과가 아니다.

키보드 접근, 작은 화면 overflow, contrast, form label, focus 복원, undo·storage 실패도 검증한다. 가짜 loading·meter·dead button이 없고, 구현 안 된 기능은 실행되는 것처럼 보이지 않아야 한다. 오디오 오류 후 사용자 patch가 복구 가능해야 한다.

## 성능 판정

모듈 수만으로 CPU 비용을 추정하지 않는다. 각 graph의 processing deadline, dropout 관찰, peak memory를 측정한다. heavy preset이 저사양 기기에서 어려우면 정직한 quality preset·instance 한도·오디오 설정을 제공한다. 화면 animation을 줄이는 것과 DSP 품질을 낮추는 것을 별도로 제어한다.

## 인수인계 프롬프트

> M7 통합 검증을 수행하세요. 72개 ID를 실제 구현·음향시험·UI·dispose·offline 증거에 연결하고 누락을 찾으세요. 전체 preset을 대상으로 seed/asset/macro/export 회귀를 실행하세요. 실제 측정한 환경과 결과만 release notes에 적고 가상의 성능 숫자를 넣지 마세요. 미완성 항목은 release blocker 또는 알려진 제약으로 명시하며, 사용자 승인된 범위 안에서 완료까지 해결하세요.

## 종료 gate

72종의 필수 계약과 필수 사용자 시나리오를 통과해야 v1 완성을 선언한다. 구현된 수와 검증된 수를 나눠 보고한다. 이 단계의 배포 검증은 로컬 빌드와 드라이런으로 진행한다. 실제 판정과 환경은 [STATUS](../STATUS.md)를 따른다.
