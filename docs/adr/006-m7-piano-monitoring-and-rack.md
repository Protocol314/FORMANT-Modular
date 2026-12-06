# ADR 006 · 피아노 프리셋과 라이브 작업 흐름

- 날짜 2026-12-04
- 상태 채택

## 피아노 프리셋과 패치 형식

**Quiet Architecture · Piano**를 공장 프리셋으로 추가한다. 기존 `sampler` 모듈에 내장 악기를 나타내는 선택적 `state.instrument`와 순서가 정해진 `state.pattern`을 둔다. 패치 속 악기 ID만 서버의 고정된 샘플 목록과 연결한다. 악보는 박과 길이, MIDI 음높이와 세기를 저장한다. 고정 샘플을 디코딩한 뒤 라이브와 오프라인 컨텍스트의 오디오 시계에 같은 Tone.js Sampler 음표를 예약한다. [Tone.js Sampler](https://tonejs.github.io/docs/15.1.22/classes/Sampler.html)

`sampler.state`의 확장은 패치 `1.0.0`의 선택적 상태 계약을 사용한다. 기존 `assetRef` 프로젝트는 기존 방식으로 연다. 새 피아노 버전을 JSON으로 저장하면 악기 ID와 악보가 포함되며, 이를 지원하는 빌드에서 재생한다. 원본 음원, 저작자, 변경 사항, 라이선스와 파일 해시는 [배포 샘플 고지](../../audio/salamander/ATTRIBUTION.txt)에 기록한다. [Salamander Grand Piano v3](https://github.com/sfzinstruments/SalamanderGrandPiano/blob/master/README.md#license) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

## 청취 레벨과 라이브 플레이어

프리셋의 측정값을 바탕으로 청취 시작 레벨을 정한다. 사용자가 조정한 값은 현재 탭에서 패치마다 유지한다. 청취 출력의 스테레오 채널에는 같은 피크 제한 게인을 적용한다. 패치의 Audio Out 설정, 오프라인 WAV와 PCM 녹음의 기준점은 마스터 버스에 유지한다.

프리셋 화면과 모듈 목록의 라이브 플레이어는 Studio와 같은 엔진과 재생 상태를 읽는다. 화면 이동 중에도 그래프와 오디오 시계를 이어받는다. 정지, 일시 정지, 재개는 같은 엔진에 요청한다.

## 케이블 표시와 편집

보이는 케이블의 경로와 마우스 선택 영역을 잭의 클릭 영역에서 분리한다. 입력 하나에 케이블 하나를 연결하는 컴파일러 계약을 유지하고, 이미 바인딩된 입력을 선택한 경우 해당 입력의 실제 출발점을 확인할 수 있게 표시한다.
