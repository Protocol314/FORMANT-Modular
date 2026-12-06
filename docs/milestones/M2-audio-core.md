# M2 — 실제 오디오 시작과 기본 모듈

## 목표

프리셋·node graph가 브라우저에서 실제 소리를 내도록 첫 경로를 완성한다. 지원한 모듈만 `implemented`로 표시한다. 72개 카드가 존재해도 나머지 DSP를 구현된 것처럼 표시하지 않는다.

## 카탈로그 구현 범위

이 단계의 고유 모듈은 **27종**이다. 아래 ID는 실제 `data/modules.json`의 milestone 배정에서 가져왔다. 완료 상태는 구현·시험 후 별도로 갱신한다.

`osc-sine`, `osc-triangle`, `osc-saw`, `osc-pulse`, `osc-fm`, `noise`, `filter-lowpass`, `filter-highpass`, `filter-bandpass`, `filter-notch`, `delay`, `delay-pingpong`, `reverb`, `chorus`, `phaser`, `distortion`, `constant`, `crossfade`, `vca`, `mixer`, `pan`, `width`, `compressor`, `limiter`, `output`, `scope`, `spectrum`

## 선행 조건

M1 compiler와 invalid-graph test를 통과했다. localhost/HTTPS preview를 준비하고 Tone 버전을 lockfile로 고정한다. 조사 기준의 공식 API는 `Tone.start()`, `Tone.getTransport()`, `.toDestination()`이다. 버전이 바뀌면 문서·동작을 다시 확인한다. [Tone.js](https://tonejs.github.io/)

## 작업

1. ContextManager를 만들어 사용자 동작으로 초기화/재개한다. initialization 중 재생 중복 클릭을 병합한다.
2. descriptor → native/Tone node adapter registry를 만든다.
3. 기본 oscillator, noise, gain/VCA, 기본 filters, mixer, pan, output의 최소 구현을 완성한다. 정확한 stage 배정은 catalog를 따른다.
4. `audio-engine.loadPatch`가 현재 compiler plan을 실제 node와 연결로 만든다.
5. master mute·gain ramp·panic·stop·dispose를 구현한다.
6. parameter를 바꿀 때 node 전체를 재생성하지 않고 실제 AudioParam을 갱신한다.
7. unsupported module 포함 preset의 재생은 구체적 목록을 보여 주고 막는다. 현재 단계 전용 test preset은 원래 preset을 덮어쓰지 않는다.
8. source와 master의 실제 신호를 검사하고 필요할 때만 meter UI를 연결한다.

## 예상 파일

- [ ] `js/audio/context-manager.js`
- [ ] `js/audio/audio-engine.js`
- [ ] `js/audio/native-adapters.js`
- [ ] `js/audio/registry.js`
- [ ] `tests/audio/basic-render.*`
- [ ] package/lockfile 및 vendor license 기록

UI prototype은 file mode에서도 정보를 확인할 수 있도록 유지할 수 있지만 audio의 공식 실행 환경은 served origin이다. `file:`이 무조건 insecure라는 메시지는 사용하지 않는다. Worklet module loading·origin 정책을 고려한 실행 지원 범위다. [Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts)

## 라이프사이클 계약

state는 idle/initializing/ready/playing/stopped/error를 구분한다. start 전에 source scheduling을 실행하지 않는다. 브라우저 suspended/interrupted 이벤트는 재개 필요 상태로 보여 준다. 모든 Source는 start/stop 규칙을 지키고, native oscillator 재시작 시 새 객체가 필요한 경우 adapter가 책임진다. master ramp 후 graph dispose하여 pop을 줄인다.

## 수락 시험

- 클릭 한 번으로 초기화되고 autoplay 실패·permission 불가가 명시 오류로 표시된다.
- sine→gain→output, saw→lowpass→gain→output의 실제 파형이 출력된다.
- 지정 Hz, gain 0/0.5, 필터 cutoff 극값을 offline fixture로 확인한다.
- 같은 patch를 100회 교체해 context/node/listener 수가 계속 증가하지 않는다.
- output cable 제거/재연결이 실제 소리에 반영되고 숨은 direct destination 연결이 없다.
- stop·panic 후 지정 짧은 구간 내 master 출력이 0으로 돌아간다.
- GUI를 움직이는 동안 오디오 객체를 전체 rebuild하지 않는다는 코드 검토·간단 실행 증거가 있다.

## 범위 밖

full rack polyphony, custom allpass, 임의 feedback, long export, 모든 preset의 완성 음질. 기본 경로에서 필요한 limiter는 이번 단계에 최소 구현해도 좋지만 최종 dynamic/peak 정확성 검증은 M7까지 남는다.

## 인수인계 프롬프트

> M1 graph plan에 Tone.js 기반 audio adapter를 연결해 M2를 구현하세요. 사용자 클릭 시작, context lifecycle, master panic, unsupported module 표시부터 만드세요. 지정된 basic patch의 소리를 실제 브라우저/오프라인 buffer에서 검증하세요. UI 수치와 실제 PCM을 구분하고, 검증된 module ID 목록·재현 명령·남은 제약을 보고하세요. M3 커스텀 modulation 작업은 이번 범위 밖입니다.

## 종료 gate

실제 소리·파형·lifecycle 증거가 있어야 한다. source를 미리 녹음한 MP3로 대신하는 방식은 이 gate를 만족하지 않는다. audio가 재생된다는 관찰 없이 API를 호출했다는 이유로 완료 처리하지 않는다.
