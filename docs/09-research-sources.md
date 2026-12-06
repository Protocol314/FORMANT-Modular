# 조사 근거 및 설계 판단의 출처

조사 기준일: **2026-11-26 (Asia/Seoul)**

## 1. 조사 범위와 방법

이 패키지는 앞선 가능성 조사에 이어 실제 개발에 넘길 설계·레이아웃을 준비한 결과다. 두 검색 플러그인에서 공식 문서·표준·저자의 DSP 교재를 중심으로 확인했다. Exa는 API/오디오 export/DSP allpass의 세 검색 경로에서 각 5개, 총 15개 결과를 요청했다. Parallel은 엔진 제약을 묶어 검색하고 관련 문서를 추가 추출했다. 검색 결과 수는 전문을 읽은 문서 수나 구현을 검증한 횟수가 아니다.

최종 설계의 직접 근거로 아래 **16개 주요 원문**을 선정했다. 오래된 Tone r12/r13 예시는 API 이름 혼용을 막기 위해 구현 기준에서 제외했다. `docs/latest`의 Recorder/Offline 추출은 빈 결과가 나와, 실제 확인되는 `15.1.22` 문서로 보강했다. 15.1.22가 모든 시점의 최신판이라는 주장은 하지 않는다.

## 2. 원문 목록

| ID | 원문 | 확인한 사항 | 설계에 미친 영향 |
|---|---|---|---|
| S01 | [Tone.js 공식 홈페이지](https://tonejs.github.io/) | `Tone.start()`, `getTransport()`, 예정된 callback time, graph 연결 | 사용자 클릭 시작, UI 시간과 음악 시간 분리 |
| S02 | [Tone Offline 15.1.22](https://tonejs.github.io/docs/15.1.22/functions/Offline.html) | callback 내부 노드와 예약, duration/channels/sampleRate | export에서 새 offline graph 생성 |
| S03 | [Tone Recorder 15.1.22](https://tonejs.github.io/docs/15.1.22/classes/Recorder.html) | MediaRecorder wrapper, encoded Blob, MIME | 간편 녹음과 PCM/WAV render 분리 |
| S04 | [Tone Signal 15.1.22](https://tonejs.github.io/docs/15.1.22/classes/Signal.html) | audio-rate parameter control, connect API | 단위가 있는 파라미터 adapter |
| S05 | [Tone PolySynth 15.1.22](https://tonejs.github.io/docs/15.1.22/classes/PolySynth.html) | 악기 voice 생성·배분 기능 | 임의 rack 다성화와 구분 |
| S06 | [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) | 별도 오디오 처리 스레드, secure context | 사용자 정의 DSP와 UI 분리 |
| S07 | [MDN AudioWorkletProcessor.process](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process) | 실제 배열 길이 확인, 빈 입력, a-rate 배열 1개 가능 | 128 고정 가정 배제, block fixture |
| S08 | [MDN AudioNode.connect](https://developer.mozilla.org/en-US/docs/Web/API/AudioNode/connect) | fan-out, cyclic graph, AudioParam mono downmix/intrinsic 합산 | 채널/파라미터 연결 규약 |
| S09 | [W3C Web Audio API](https://www.w3.org/TR/webaudio) | DelayNode cycle 최소 render quantum, a/k-rate | Worklet 내부 짧은 feedback 설계 |
| S10 | [MDN OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) | 장치 출력 대신 AudioBuffer 결과 | 실제 재생 없이 export 가능 |
| S11 | [MDN AudioBuffer](https://developer.mozilla.org/en-US/docs/Web/API/AudioBuffer) | non-interleaved 32bit float PCM | 길이별 메모리 예산 계산 |
| S12 | [MDN MediaRecorder.isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static) | MIME 검사, 자원 부족 시 실패 가능 | 실제 포맷 선택·완료 검사 |
| S13 | [MDN Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) | HTTPS·localhost·file의 trustworthy origin | file UI와 served audio 실행 구분 |
| S14 | [MDN Autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay) | 사용자 동작 및 정책에 따른 자동재생 제한 | 명확한 오디오 시작 동작 |
| S15 | [Julius O. Smith, Schroeder Allpass Sections](https://ccrma.stanford.edu/~jos/pasp/Schroeder_Allpass_Sections.html) | delay/allpass 기반 diffusion | All-pass Delay 모듈 목적 |
| S16 | [Julius O. Smith, Schroeder Reverberators](https://ccrma.stanford.edu/~jos/pasp/Schroeder_Reverberators.html) | 차분식·전달함수·serial allpass/parallel comb | DSP 기준 구현과 수치시험 |

## 3. 확인된 사실과 이번 설계 제안

**확인된 사실:** Tone.js/Web Audio는 실제 오디오 graph를 만들며, AudioWorklet은 사용자 정의 신호 처리에 쓰인다. Tone.Offline은 결과 버퍼를 만들 수 있다. 외부 feedback·채널·시간·브라우저 정책에는 제약이 있다. 위의 공식 문서들이 이를 뒷받침한다.

**이번 프로젝트의 선택:** 72종 분류, 30개 preset recipe, macro 구조, 연결 adapter 이름, 피드백의 단계적 도입, performance budget, local schema, UI 스타일, milestone 분할은 FORMANT의 설계 결정이다. 특정 상용 프로그램의 내부 설계와 일치한다는 뜻이 아니다. 추후 청취·성능 측정으로 조정할 수 있다.

**아직 검증하지 않은 항목:** 72개 실제 DSP 품질, 특정 기기에서의 최대 node/voice 수, 모든 브라우저의 offline Worklet 조합, 수시간 streaming export, 원본 영상과의 동일 음색. 현재 패키지는 이에 대한 acceptance test를 정의하며 완료했다고 주장하지 않는다.

## 4. 선행 설명에서 구현 시 바로잡을 점

1. “Tone.js만 있으면 모두 동일”이 아니라 기본 구성 요소와 custom DSP의 경계를 설계한다.
2. Web Audio block을 영원히 128이라고 하드코딩하지 않는다.
3. Recorder Blob을 WAV로 착각하지 않는다. 실제 인코딩된 형식을 확인한다.
4. sample-accurate feedback을 여러 native nodes의 단순 연결로 보장하지 않는다.
5. 스테레오 오디오 케이블과 stereo parameter modulation을 동일시하지 않는다.
6. 72개 모듈 종류와 동시 instance 수·voice 수·CPU 비용을 구분한다.
7. 랜덤 seed만으로 사용자의 모든 손 조작을 재현할 수 없다. automation 기록이 필요하다.
8. 청크별 새 offline context를 이어 붙이는 것만으로 리버브·delay history가 보존되지 않는다.

## 5. 후속 개발자의 자료 갱신 규칙

M2에서 실제 dependency를 선택할 때 버전, 고정 문서 URL, lockfile, 라이선스를 기록한다. dependency major update는 기존 preset fixture와 export 결과를 비교한다. 테스트 결과의 측정 날짜와 이 문서의 조사 날짜를 혼동하지 않는다. API 존재 여부는 기능 검사의 첫 단계이며, 짧은 실제 render 성공과 제품 수준 음질은 각각 별도의 검증이다.
