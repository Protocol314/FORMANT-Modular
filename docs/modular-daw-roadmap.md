# FORMANT Modular DAW 설계와 조사 근거

단계별 수락 기준과 진행상황은 [plan.md](../plan.md), 실제 검증 결과는 [STATUS.md](STATUS.md)에서 확인한다.

## 목표

랙에서 만든 악기를 트랙에 배치해 연주하고, 녹음한 노트나 오디오를 편곡한 뒤 WAV와 스템으로 내보낸다. 공장 프리셋은 탐색과 악기 시작점으로 제공한다. 패치와 곡의 범위는 [ADR 007](adr/007-modular-daw-transition.md)에 정의한다.

## 음향 품질과 성능

피아노의 타건별 샘플, 생성형 프리셋의 길이별 전개, 초기 반사와 후기 잔향은 대표 패치로 비교한다. 회로 특성이 중요한 오실레이터·필터·VCA는 튜닝, 드라이브 배음, 공명, 제어 곡선과 고역 앨리어싱을 측정한다. 노멀 배선, 짧은 피드백과 다성 보이스는 필요한 패치에서 단계별로 확장한다. 실제 장치의 CV 입출력은 지원 오디오 인터페이스와 전압 교정이 필요한 별도 단계로 둔다. [프리셋 청취 기록](preset-listening-notes.md) · [성능 검증](performance-validation.md) · [Doepfer A-100](https://doepfer.de/a100_man/a100t_e.htm)

## 조사에서 적용한 기준

- **랙과 신호.** VCV Rack의 전압·포트·타이밍 규칙과 Cardinal의 브라우저 랙을 기준 자료로 사용한다. 전압 기준과 케이블 지연은 FORMANT의 모듈 계약과 시험에서 결정한다. [VCV Rack 전압 규칙](https://vcvrack.com/manual/VoltageStandards) · [Cardinal](https://cardinal.kx.studio/about.php)
- **배선 가독성과 편곡.** 선택한 케이블과 잭의 상태를 추적하는 흐름은 Reason과 Bitwig, 웹에서 랙과 MIDI·오디오 편집기를 함께 제공하는 방식은 Audiotool을 참고한다. [Reason 배선](https://docs.reasonstudios.com/rackplugin12/routing-audio-and-cv) · [Bitwig Grid](https://www.bitwig.com/userguide/latest/welcome_to_the_grid/) · [Audiotool 편집](https://www.audiotool.com/help/editing)
