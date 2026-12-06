# 오디오 아키텍처: Tone.js + AudioWorklet

적용 범위 M1–M7 · 현재 구현 M7 통합 검증 베타

## 1. 이번 패키지와 완성 제품의 경계

`index.html`을 직접 열면 프리셋과 패치를 편집할 수 있다. 최신 빌드를 localhost 또는 HTTPS에서 열면 모듈 72종을 처리하고, 샘플을 연결한 뒤 실시간 녹음이나 WAV 렌더링을 할 수 있다. 스코프·스펙트럼·마스터 관측값은 실제 신호를 읽는 엔진 API로 제공한다. 프리셋의 SVG 아트는 정적이다.

완성 제품은 사용자의 브라우저가 DSP를 수행한다. 백엔드 음원 서버, 네이티브 VST 호스트, AI 추론 서버는 필수 요소가 아니다. Tone.js는 Web Audio를 음악 작업에 맞게 다루는 프레임워크이며, 사용자 정의 AudioWorklet은 같은 오디오 컨텍스트에서 추가 신호 처리를 맡는다. [Tone.js 공식 소개](https://tonejs.github.io/), [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

## 2. 책임을 나누는 세 계층

| 계층 | 소유 데이터 | 수행하는 일 | 수행하지 않는 일 |
|---|---|---|---|
| Project model | Patch JSON, 프리셋, 매크로, asset 참조, undo 이력 | 검증·직렬화·버전 변환 | AudioNode 객체 저장 |
| Audio runtime | 컨텍스트, 노드 핸들, DSP 상태, 예약 이벤트, voice | 연결 컴파일·렌더링·정지·녹음 | DOM 탐색, UI 상태 읽기 |
| View | 선택·포커스·패널·줌·드래그·현재 표시값 | 사용자 입력을 명령으로 변환 | 오디오 샘플 생성, DSP 시간 결정 |

`Project model`이 저장 가능한 사실의 기준이다. Audio runtime은 그 모델의 실행 결과이며, View는 그 모델의 편집기다. 화면을 접거나 모듈을 다른 위치로 옮겨도 소리가 변하지 않는다. 연결·파라미터·매크로 변경은 모델 명령을 거쳐 런타임으로 전달한다.

```mermaid
flowchart TD
    UI["프리셋 · 랙 · 매크로"] --> CMD["Patch commands"]
    CMD --> MODEL["검증된 프로젝트 모델"]
    MODEL --> SAVE["JSON · 로컬 저장"]
    MODEL --> COMP["Graph compiler"]
    COMP --> NATIVE["Tone · native nodes"]
    COMP --> DSP["AudioWorklet islands"]
    NATIVE --> BUS["Master bus"]
    DSP --> BUS
    BUS --> LIVE["실시간 출력"]
    BUS --> REC["PCM 녹음 · 파일 생성"]
```

## 3. 하이브리드 엔진의 구체적인 의미

모든 모듈을 처음부터 커스텀 DSP로 다시 만들지 않는다. M2에서는 Oscillator·Gain·기본 Filter 등의 native/Tone 어댑터로 첫 번째 실제 패치를 완성한다. M3에서 오디오 레이트 제어, M4에서 음악 이벤트, M5에서 작은 지연 피드백과 고급 합성을 추가한다.

| 실행 영역 | 예시 | 경계 규칙 |
|---|---|---|
| Tone/native graph | 기본 파형, gain, biquad, 일반 delay, pan | AudioNode·AudioParam과 명시적인 port adapter 사용 |
| Worklet island | sample-and-hold, comparator, 정확한 트리거, allpass delay, wavefolder, 피드백 네트워크 | Float32 채널·파라미터·frame timestamp만 교환 |
| Main/worker control | JSON 검사, topological sort, asset decode 준비, WAV 인코딩 | 오디오의 매 샘플마다 호출하지 않음 |

**Tone.js 객체를 AudioWorkletProcessor 안에서 생성하는 구조는 채택하지 않는다.** Worklet island 내부의 모듈은 별도의 순수 DSP 커널이다. Tone 어댑터와 커널 어댑터 모두 동일한 module descriptor를 구현하되, 내부 객체까지 같을 필요는 없다. M5의 피드백 강연결요소(SCC)는 하나의 Worklet island 안에 배치한다. 같은 루프가 Tone/native 영역을 왕복하면 샘플 단위 피드백으로 간주하지 않는다.

M3는 각 제어 모듈 인스턴스에 독립 Worklet 커널을 두고 M1 포트 순서로 신호를 연결한다. 범위 변환과 네이티브 파라미터의 오디오 레이트 합성은 별도의 파라미터 Worklet에서 처리한다. 숫자 파라미터는 AudioParam 시계를 사용하며, 이산 변경과 reset은 `frame`과 그래프 `revision`을 담은 명령으로 적용한다. 처리 프레임은 AudioWorklet의 `currentFrame`에서 읽는다. [Web Audio AudioWorkletGlobalScope](https://www.w3.org/TR/webaudio/#AudioWorkletGlobalScope)

M4의 클록·시퀀서는 같은 Worklet 경로에서 프레임 단위 펄스를 주고받는다. 패치 장르마다 엔진을 분리하지 않는다. 브라우저 재생과 오프라인 렌더는 각자의 컨텍스트 시계로 같은 그래프를 실행한다. 일시 정지는 라이브 컨텍스트를 멈추고 재개 시 노드 상태와 위상을 보존한다. 정지 후 다시 재생하면 새 그래프의 첫 프레임과 시드 상태에서 시작한다. [Web Audio AudioContext.suspend](https://www.w3.org/TR/webaudio/#dom-audiocontext-suspend)

Web Audio의 외부 노드 순환에서 DelayNode는 최소 한 render quantum의 지연을 갖는다. 이 제약 때문에 단순 `.connect()`만으로 임의의 짧은 피드백 회로를 복제할 수 없다. [Web Audio 표준](https://www.w3.org/TR/webaudio), [AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)

M5는 검증된 피드백 묶음의 경계 포트만 Web Audio에 연결한다. Worklet은 완전 wet Modulated Delay의 history를 읽고, 믹서와 diffuser를 정렬 순서대로 계산한 후 현재 샘플을 기록한다. 정상 CV 배선은 매 샘플 읽고, UI 파라미터 변경은 revision과 목표 오디오 프레임을 가진 메시지로 처리한다. 이미 지나간 프레임을 지정한 변경은 다음 처리 샘플에 반영된다. [M5 실행 결정](adr/004-m5-feedback-dsp.md)

M6은 IndexedDB에서 해시를 확인한 샘플을 받아 재생 그래프를 만든다. 실시간 녹음은 청취 볼륨 이전 마스터를 사용하며, 오프라인 렌더는 새 컨텍스트에서 조작 기록과 잔향을 계산한다. WAV 인코딩은 별도 Worker에서 수행한다. [M6 실행 결정](adr/005-m6-local-audio-export.md)

M7의 라이브 그래프 교체는 오디오 출력과 분석기에 도달하는 노드·배선, 참조 자산과 시드를 비교한다. 연결되지 않은 일반 모듈의 생성·삭제는 편집 상태에 반영하고, 실행 중인 연결과 음향 상태를 유지한다. 분석기 화면은 선택한 모듈의 측정값만 읽는다.

## 4. 엔진 API 제안

아래는 M1–M7 전체를 위한 장기 인터페이스다. M2의 `FormantAudio.createEngine()`는 `loadPatch(plan)`, `start(plan)`, `stop()`, `panic()`, `setParameter()`, `applyParameters(plan)`, `render(plan, {duration, sampleRate})`, `measure()` 및 `dispose()`를 제공한다. 계획은 M1 `FormantCore.compilePatch()`가 만든다. 라이브와 오프라인은 같은 모듈 어댑터를 사용하며 컨텍스트와 그래프 인스턴스는 따로 생성한다.

```ts
interface AudioEngine {
  initialize(options: EngineOptions): Promise<EngineCapabilities>;
  loadPatch(patch: PatchV1): Promise<GraphRevision>;
  applyCommands(commands: PatchCommand[], baseRevision: number): Promise<GraphRevision>;
  setParameter(nodeId: string, parameterId: string, value: number, atFrame?: number): void;
  start(options: { reset: boolean; seed: number }): Promise<void>;
  stop(options: { tail: 'keep' | 'cut' }): Promise<void>;
  panic(): void;
  render(request: RenderRequest): Promise<RenderResult>;
  dispose(): Promise<void>;
}
```

`initialize`는 사용자 재생 동작 안에서 컨텍스트를 시작한다. `loadPatch`는 완전 검증 후 새 그래프를 준비하고 master gain을 짧게 내린 상태에서 교체한다. 실패 시 기존 그래프와 프로젝트를 보존한다. `applyCommands`는 이미 적용한 revision을 다시 적용하지 않으며, ack에 오류 node/port를 포함한다. `dispose`는 노드 정지·연결 해제·리스너 해제·asset 참조 감소까지 담당한다.

## 5. 그래프 컴파일 및 수정

1. JSON 구조와 버전, module ID, 파라미터 범위, 필수 asset을 검사한다.
2. port 방향·종류·단위·채널 수를 검증한다. 암묵적 음높이/Hz 변환을 넣지 않는다.
3. 출력이 실제 destination까지 도달하는지 분석한다. 비연결 모듈은 화면에 남아도 오디오 계산에서 비활성화할 수 있다.
4. 피드백을 검사하고 영역별로 정렬한다. 컴파일러는 검증된 강연결요소의 배선과 순서를 `islands`에 기록한다.
5. 필요한 버퍼와 노드를 준비하고 새 graph revision을 적용한다.
6. 성공 ack 후 UI의 실행 상태를 갱신한다. UI 이동 중에는 이 과정을 다시 실행하지 않는다.

첫 버전은 전체 그래프를 매 프레임 재생성하지 않는다. 파라미터 값만 바뀌면 파라미터 명령만 보낸다. 구조 변경은 편집 동작의 완료 시점에 배치하고, 클릭 방지를 위해 old/new master 간 짧은 교차 페이드를 사용한다. 곡 중간의 재패치가 내부 delay history를 보존하는지는 모듈별 정책으로 정한다.

## 6. 시간과 스레드

음악 시간의 기준은 AudioContext 시계다. Tone 공식 예제는 `Tone.getTransport()`와 콜백의 `time` 인자를 사용한다. `setInterval`, DOM animation frame, UI 프레임 수를 음표 시작의 기준으로 삼지 않는다. [Tone.js Scheduling](https://tonejs.github.io/)

Worklet의 `process()`에서는 입력·출력 채널 배열의 실제 길이를 읽는다. 현재의 일반적 128 프레임을 상수로 박아 넣지 않는다. a-rate 파라미터도 값이 일정한 블록에는 배열 길이가 1일 수 있으므로 `p.length === 1 ? p[0] : p[i]`를 처리한다. [MDN process](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process)

오디오 콜백에는 DOM, 네트워크, promise 대기, console spam, 가변 크기의 객체 생성, 파일 인코딩을 넣지 않는다. ring buffer와 TypedArray를 재사용한다. UI 계측은 최대 20–30Hz의 요약값으로 전달하고 실제 신호 속도와 화면 갱신 속도를 분리한다. 이 숫자는 초기 설계 예산이며 성능 측정으로 조정한다.

## 7. 채널과 다성음 범위

v1은 모노 소스와 스테레오 effects/master를 기본으로 한다. CV·gate·pitch·clock은 단일 채널이다. stereo CV는 이후 별도 포트 계약으로 확장한다. Web Audio AudioParam은 연결된 신호를 모노로 downmix하므로 단순 stereo cable 하나로 좌우 독립 제어가 된다고 표시하지 않는다. [AudioParam 연결 규칙](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect)

`72개 모듈`은 제품이 제공하는 **고유 모듈 종류**의 수다. 패치에 동시에 72개가 있어야 한다는 뜻이나 72 voice라는 뜻이 아니다. 기본 rack은 단일 연속 처리 그래프다. 화음은 여러 pitch/oscillator 경로 또는 지정된 voice group으로 구성한다. `Tone.PolySynth`는 지원하는 악기 voice의 할당기이며 임의의 사용자 rack 전체를 자동 다성화하지 않는다. [PolySynth 문서](https://tonejs.github.io/docs/15.1.22/classes/PolySynth.html)

M7에서 voice group을 도입한다면 공유 effects와 per-voice 경로를 분리하고, voice stealing·release tail·최대 voice를 프로젝트에 명시한다. 그 기능이 없으면 polyphony 기능을 UI에서 주장하지 않는다.

## 8. 실행·배포·버전 고정

M0는 일반 script 태그로 데이터와 UI를 읽어 `index.html` 직접 열기를 지원한다. 후속 오디오 개발은 `http://localhost` 또는 HTTPS로 제공한다. `file:`이 항상 비보안이라는 이유가 아니라, module fetching·origin·CORS 및 브라우저 차이를 관리하기 위한 실행 기준이다. [Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts), [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

M2는 Tone.js `15.1.22`를 `package-lock.json`에 고정한다. 로컬 번들은 필요한 클래스를 노출하고 `getContext()`와 `start()`를 재생 버튼의 사용자 동작에서 호출한다. 버전·라이선스·번들 해시와 재현 명령은 [구현 상태](STATUS.md)에 있다. [Tone.js 15.1.22 시작 API](https://tonejs.github.io/docs/15.1.22/functions/start.html)

SharedArrayBuffer는 첫 실행의 필수 조건으로 만들지 않는다. 초기 메시지·파라미터 교환은 MessagePort와 AudioParam으로 시작한다. 장시간 PCM 전송 성능 때문에 공유 메모리를 도입할 때 cross-origin isolation 헤더·호환성·fallback을 별도 ADR과 테스트로 추가한다.

## 9. 오류 상태와 관측

엔진 상태는 `idle → initializing → ready → playing → stopped`, 오류는 별도의 `error` 상세를 가진다. `suspended`나 `interrupted` 컨텍스트는 재개가 필요한 상태로 보여 준다. 아직 구현되지 않은 모듈이 포함된 패치는 누락 모듈 목록을 보여 주고 재생을 막는다. 이를 조용히 기본 oscillator로 바꾸지 않는다.

AudioWorklet 오류, NaN/Infinity, peak 폭주, decode 실패, recorder 종료 실패를 별개의 코드로 보고한다. 사용자 메시지는 “어떤 모듈을 확인할지”를 알려 주고, 개발 로그에는 patch revision·브라우저·sample rate·seed를 남긴다. 새 샘플을 불러오거나 프리셋을 전환한 뒤에도 다른 객체의 연결과 상태를 임의로 공유하지 않는다.
