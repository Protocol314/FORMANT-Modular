# ADR 001 — Tone/native와 AudioWorklet island를 결합한다

- 날짜: 2026-11-26
- 상태: 설계 채택, 구현 검증 예정
- 관련 단계: M2–M7

## 맥락

제품은 초보자용 preset workflow와 실제 patch graph를 함께 제공해야 한다. 단순 재생기와 달리 parameter/CV 연결·일부 feedback이 소리에 반영되어야 한다. 그러나 첫 버전의 모든 oscillator/filter/effect를 직접 DSP로 다시 쓰면 기본 기능 검증까지 늦어진다.

## 결정

기본 native node와 음악 예약은 Tone.js 어댑터를 사용하고, 사용자 정의 신호 처리·작은 feedback loop는 AudioWorklet island로 구현한다. project descriptor와 graph compiler가 두 영역을 묶는다. 같은 node는 UI의 display name이 아니라 moduleId/port descriptor로 연결한다. custom kernel은 Tone 객체를 내부에서 생성하지 않는다.

M1–M4에는 외부 순환 cable을 거절하고 module 내부의 정의된 feedback만 사용한다. M5에서 명시적으로 지원된 SCC를 한 Worklet island에 넣어야 sample-accurate feedback을 허용한다. native graph 경계를 왕복하는 루프는 한 sample 정확성을 주장하지 않는다. [DelayNode cycle 규칙](https://www.w3.org/TR/webaudio), [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

## 비교한 대안

| 대안 | 이점 | 채택하지 않은 이유 |
|---|---|---|
| Tone.js 표준 노드만 사용 | 빠른 기본 구현, 기존 음악 API | 임의 sample-level logic·짧은 feedback·정밀 커널의 제약 |
| 패치 전체 자체 Worklet | 일관된 DSP kernel, 결정적 실행 제어 | 72종 전체를 직접 구현·품질 보증하는 비용 |
| 처음부터 WASM 전체 엔진 | 검증된 DSP 포팅 가능, 특정 계산 최적화 | toolchain·상태·메모리·디버깅 복잡도가 아직 정당화되지 않음 |
| 네이티브 플러그인/서버 | 기존 engine 재사용 가능 | 독립 브라우저 정적앱 목표와 다른 배포·실행 요구 |

## 결과와 비용

hybrid 경계에 unit/channel/time adapter가 필요하다. native AudioParam은 모노 제어이고 intrinsic 합산을 하므로 카탈로그 mode와 그대로 같다고 가정하지 않는다. source port type·effective unit·destination mode를 컴파일러가 처리한다. [AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)

offline export는 각 context에서 별도 graph를 만들며 live 객체를 재사용하지 않는다. native/Tone 내부 상태를 일반적으로 snapshot할 수 있다고 가정하지 않아, chunk offline export는 제한된다. profile 결과 custom DSP가 필요한 부분만 추가로 옮긴다.

## 재검토 조건

(1) island crossing이 실제 병목, (2) native API로 요구 tone quality를 충족하지 못함, (3) 장시간 stateful offline export가 핵심 제품 요구가 됨, (4) cross-browser variation이 preset 의미를 바꿈. 변경 시 측정치와 migration 계획을 ADR로 추가한다. “WASM이 항상 빠르다”거나 “native가 항상 충분하다”는 전제로 결정하지 않는다.
