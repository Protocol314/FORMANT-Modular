# 문서 지도

## 시작과 현재 상태

| 문서 | 읽는 목적 |
|---|---|
| [README](../README.md) | 실행 방법·구성·범위 |
| [START_HERE](../START_HERE.md) | 화면 검토 경로와 코딩 에이전트 인수인계 |
| [STATUS](STATUS.md) | 실제 완료/미완료 상태 |
| [DAW 확장 계획과 진행상황](../plan.md) | 랙에서 작곡·편곡·내보내기로 확장하는 단계와 수락 기준 |
| [DAW 설계와 조사 근거](modular-daw-roadmap.md) | 가상 랙과 편곡 화면의 설계 기준, 음향 품질 및 성능 |
| [검증 기록](11-validation-report.md) | 수행한 검사와 미검증 영역 |

## 제품과 기술 설계

| 문서 | 내용 |
|---|---|
| [01 제품 범위](01-product-scope.md) | 초보자 흐름, 1차 제품, 비목표 |
| [02 오디오 아키텍처](02-audio-architecture.md) | 모델·뷰·Tone/native·Worklet 경계 |
| [03 모듈 카탈로그](03-module-catalog.md) | 72종 등록표와 공통 계약 |
| [04 UI/UX](04-ui-ux.md) | 세 화면, 매크로, 배선, 접근성 |
| [05 프리셋](05-presets.md) | 31개 레시피, 실제 구성, 자산 의존성 |
| [06 DSP 계약](06-dsp-contracts.md) | 단위, 속도, 채널, 피드백, 파라미터 |
| [07 녹음·자산](07-recording-assets.md) | PCM/WAV, 샘플, tail, 메모리 |
| [08 QA 수락 기준](08-qa-acceptance.md) | 단계별 수치·음질·브라우저 시험 |
| [09 조사 출처](09-research-sources.md) | 공식 원문 16개와 설계 판단 |
| [10 패치 포맷](10-patch-format.md) | 실제 JSON·어댑터·매크로·검증 경계 |

## 모듈별 상세 명세

[음원 8종](modules/source.md) · [필터 6종](modules/filter.md) · [변조 9종](modules/modulation.md) · [랜덤·논리 10종](modules/random.md) · [피치·시퀀서 8종](modules/sequencer.md) · [효과 12종](modules/effects.md) · [유틸리티 10종](modules/utility.md) · [출력 9종](modules/output.md)

## 마일스톤

| 단계 | 문서 |
|---|---|
| M0 | [레이아웃·72종 설계](milestones/M0-layout.md) |
| M1 | [프로젝트 모델·검증·그래프 컴파일](milestones/M1-graph.md) |
| M2 | [실제 오디오·기본 27종](milestones/M2-audio-core.md) |
| M3 | [CV·변조·연산 22종](milestones/M3-modulation.md) |
| M4 | [시퀀싱·생성형 13종](milestones/M4-generative.md) |
| M5 | [고급 DSP 8종](milestones/M5-advanced-dsp.md) |
| M6 | [샘플·그래뉼러 2종·음원 출력](milestones/M6-assets-export.md) |
| M7 | [72종 제품 수락·릴리스](milestones/M7-release.md) |
| DAW1 | [Eurorack 랙과 가상 전압](milestones/DAW1-eurorack-rack.md) |
| DAW2 | [트랙과 편곡](milestones/DAW2-arrangement.md) |
| DAW3 | [녹음과 편곡](milestones/DAW3-recording-editing.md) |
| DAW4 | [믹스와 스템](milestones/DAW4-mix-and-stems.md) |
| DAW5 · P0 | [곡 복구와 실행 취소](milestones/DAW5-song-recovery.md) |
| DAW5 · P1 | [루프 녹음과 편집](milestones/DAW5-loop-recording-editing.md) |
| DAW5 · P1 | [믹스 계측과 납품](milestones/DAW5-mix-delivery.md) |
| DAW6 · P0 | [트랙 안에서 테이크 녹음과 채택](milestones/DAW6-in-track-takes.md) |

각 문서는 목표, 선행 조건, 작업, 변경 대상, 계약, 수락 시험, 종료 조건, 에이전트 프롬프트를 포함한다. 미구현 단계를 미리 완료 처리하지 않는다.

## 결정 기록과 작업 프롬프트

- [ADR 001: 하이브리드 엔진](adr/001-hybrid-engine.md)
- [ADR 002: 패치 버전·이관](adr/002-patch-versions.md)
- [ADR 007 · 모듈러 DAW 제품 범위](adr/007-modular-daw-transition.md)
- [ADR 009 · 편곡 믹서와 스템](adr/009-daw4-mix-and-stems.md)
- [ADR 010 · 곡 자동 복구와 편곡 이력](adr/010-daw5-song-recovery.md)
- [ADR 011 · 루프 테이크와 비파괴 클립 편집](adr/011-daw5-loop-takes-and-clip-editing.md)
- [ADR 012 · 믹스 계측과 구간 납품](adr/012-daw5-mix-delivery.md)
- [ADR 013 · 트랙 안의 테이크 그룹](adr/013-daw6-in-track-takes.md)
- [ADR 014 · 재생 중 편곡 편집](adr/014-daw6-live-arrangement-edits.md)
- [ADR 015 · 타임라인 클립 배치](adr/015-daw6-timeline-placement.md)
- [ADR 016 · 앞 마디 상태를 유지하는 구간 내보내기](adr/016-daw6-contextual-range-export.md)
- [첫 단계 시작](prompts/01-start-next-milestone.md)
- [중단된 작업 이어가기](prompts/02-continue-work.md)
- [마일스톤 완료 검토](prompts/03-review-milestone.md)

기계 판독 기준: [modules.json](../data/modules.json), [presets.json](../data/presets.json), [patch.schema.json](../schemas/patch.schema.json). UI에서 열 수 있는 개별 예시는 `examples/*.patch.json`이다.
