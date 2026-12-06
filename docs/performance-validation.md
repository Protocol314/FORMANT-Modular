# M7 실시간 성능 검증

2026-12-03 (Asia/Seoul) · Windows 11 `10.0.26300` · Intel Core i7-13620H, 논리 코어 16개 · Chrome `158.0.8127.89` headless · Tone.js `15.1.22`

## 대표 패치와 콜백 계측

검증 패치는 Orbital Bloom의 Shimmer Reverb 뒤에 Granular Cloud를 연결한 **M7 Orbital Grains**다. 노드 13개, 독립 발진기 보이스 1개, 패치 시드 `328640`을 사용한다. 그래뉼러는 4초 실시간 버퍼와 밀도 24 grains/s, 그레인 길이 0.25초를 사용한다. 48kHz 스테레오 컨텍스트에서 렌더 블록은 128프레임(2.667ms), 플랫폼 콜백 버퍼는 480프레임(10ms)이었다.

Chrome DevTools Protocol에서 0.5초 간격으로 수집한 콜백 처리 비율 `renderCapacity` 20개는 `0.1776–0.3238`(중앙값 `0.2361`)였다. 기록한 콜백 간격 평균의 중앙값은 9.999ms, 표준편차의 중앙값은 0.225ms였다. Chromium이 반환한 비율은 렌더 시간과 콜백 간격을 비교한 값이다. 샘플 사이의 순간 지연과 물리 출력 장치의 underrun은 이 측정에서 관측하지 않는다. [Chromium 콜백 계측 구현](https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/platform/audio/audio_callback_metric_reporter.h) · [DevTools 원시 반환 경로](https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/modules/webaudio/inspector_web_audio_agent.cc)

## 반복 편집과 리소스 정리

- 샘플 연결 없이 재생 가능한 프리셋 27개를 순회해 실제 화면에서 **100회 전환 및 재생**했다.
- Studio에서 미연결 Ladder Filter를 **500회 추가·삭제**했다. 1,000번의 편집에서 편집 리비전이 반영됐고 각 삭제 뒤 패치 JSON이 원래 내용으로 돌아왔다. 이 편집 중 오디오 그래프 재생성은 0회였다.
- 그래프 변경 조건을 보완한 뒤 전환과 편집은 70.307초, 초기 재생 이후 그래프 생성은 100회였다. 10회 전환 또는 25회 편집 묶음에서는 최대 1개의 그래프를 관찰했다. 종료 뒤 컨텍스트·리스너·그래프·어댑터와 채널 어댑터 잔류 수는 모두 0이었다. 수정 전 같은 순서는 115.562초와 1,100회 그래프 생성이었고, 활성·정리 중인 그래프 합계는 최대 2였다.
- 보완 후 세션 프로세스의 private memory는 기준 753,311,744바이트, 프리셋 전환 중 표본 최고 1,514,184,704바이트, 100회 전환 뒤 903,659,520바이트, 편집 완료 시 943,386,624바이트였다. 빠른 전환 시 브라우저 힙·가비지 컬렉션·오디오 버퍼를 합한 프로세스 메모리가 여전히 일시 증가했다.

## 샘플 레이트와 Ladder 품질

같은 패치의 기본 필터를 Ladder Filter로 바꾸고 속성 `quality`를 변경해 2초 스테레오 PCM을 각 3회 렌더했다. 모든 조합에서 길이와 채널이 맞았고 유한한 출력 신호를 확인했다. 아래는 오프라인 컨텍스트 준비를 포함한 경과 시간 중앙값이다. 다른 브라우저 검증과 일부 겹쳤으므로 모드 사이의 속도 차이나 실시간 처리 한도를 이 측정만으로 정하지 않는다.

| 샘플 레이트 | Standard | High |
|---|---:|---:|
| 32kHz | 421ms | 539ms |
| 44.1kHz | 719ms | 529ms |
| 48kHz | 810ms | 648ms |
| 96kHz | 3,820ms | 7,309ms |

## 장시간 재생

**60분 Chrome 세션을 완료했다.** 벽시계는 3,634.578초, AudioContext는 측정 시작부터 3,600.901초 진행했다. 브라우저 출력 버스의 Worklet은 **172,800,000프레임**을 128프레임 블록 1,350,000개로 관측했다. 프레임 간격 이상·무음 블록·비유한 샘플은 모두 0이었고 피크는 `0.0102461`이었다. 동시에 실행한 브라우저 검증이 있던 구간에 벽시계와 오디오 시계의 진행 차이가 발생했다. 장시간 실행은 출력 장치의 underrun 수를 수집하기 전 계측 버전에서 시작했다.

가운데 시점에 Studio의 공간 매크로를 바꿨고 전체 실행에서 오디오 그래프 생성은 1회였다. 마지막 49.832초를 녹음해 48kHz 스테레오 PCM16 **2,391,936프레임**을 FFmpeg로 디코딩했다. PCM 탭 누락은 0프레임이었다. 종료 뒤 컨텍스트·리스너·그래프·어댑터와 채널 어댑터 수는 모두 0이었다.

브라우저 세션 프로세스의 private memory는 기준 534,396,928바이트, 관측 최고 774,500,352바이트, 최종 표본 539,287,552바이트였다. 표본 213개에서 첫 표본을 제외한 CPU 사용 시간 중앙값은 경과 1초당 0.212 CPU초였다.

별도 20초 시험을 20.162초에 마쳤다. Worklet 기준 20초 동안 프레임 간격 이상·무음·비유한 샘플은 모두 0이었다. 48kHz 스테레오 PCM 탭이 누락 0으로 기록한 782,335프레임을 FFmpeg에서 디코딩했다. 패치의 정렬 JSON SHA-256은 `dc7b81da4b8e5ad3d900f9aac1f00e723fac49b708f01c1a4db642e90adcd923`, DSP Worklet SHA-256은 `41405c090a4990cae5dd454e29c40d8b1f8cca760788aeb6da0b1ae1270bafbb`다.

브라우저 재생 출력 통계를 추가한 60초 시험에서는 `AudioContext.playbackStats`가 출력 기간 60.1034초 동안 **underrun 2회, 합계 19.8ms**를 보고했다. 첫 번째는 5.62초 표본까지, 두 번째는 35.13초 표본까지 나타났다. 같은 시험에서 Worklet의 간격 이상·무음·비유한 샘플은 0이었다. PCM 탭은 누락 없이 966,655프레임을 녹음했고 FFmpeg에서 동일 길이로 열었다. 출력 통계는 브라우저 기본 싱크가 제공한 값이다. 물리 장치에서 들리는 결과는 별도 청취 대상으로 남는다. [Web Audio 재생 통계](https://www.w3.org/TR/webaudio/#AudioPlaybackStats)

## Fractal Steps 출력 언더런 · 2026-12-04

Windows의 Intel Core i7-13620H에서 Edge `158.0.4370.45`를 헤드리스·`--mute-audio`로 실행했다. 48kHz 기본 출력 장치에서 `AudioContext.playbackStats`의 구간별 차이, CDP의 출력 콜백 크기, 리미터 뒤 Worklet의 프레임 연속성을 수집했다. Fractal Steps의 기본 +22dB, 최대 +42dB, Studio와 프리셋 화면의 반복 전환, 메인 스레드를 125ms씩 반복 점유한 구간은 기존 10ms 설정에서 각각 약 10초 동안 출력 언더런이 없었다. 최대 음량의 샘플 피크가 제한값인 −4dBFS에 도달했다.

테스트 전용 Worklet으로 렌더 스레드에 약 1초마다 연산 부하를 추가하면 언더런이 반복됐다. 10ms와 20ms 버퍼를 각각 두 번 번갈아 약 10초씩 시험했다. 10ms의 480프레임 버퍼에서는 17회와 18회, 20ms의 960프레임 버퍼에서는 0회와 8회였다. 누적 부족 시간은 345.5ms에서 77.5ms로 줄었다. `balanced`는 이 환경에서 480프레임을 선택했고 별도 시험에서 21회였다. 각 부하 구간에서 관측한 Worklet 480,000프레임에는 프레임 번호 불연속, 무음 블록 또는 비유한 샘플이 없었다.

릴리스 코드로 `app,interactive,app` 순서로 약 12초씩 재시험했다. 현재 코드의 20ms 버퍼에서 10회(117.1ms)와 8회(73.5ms), 대조군 10ms에서 32회(305ms)를 관측했다. 세 시험에서 480,000프레임씩 관측했으며 리미터 뒤 샘플 피크는 약 0.177이었다.

별도 Chromium 추적에서 강제 렌더 부하의 이벤트는 `AudioDestination::Render`에서 출력 FIFO가 비었을 때 기록됐다. 시작 직후 이벤트는 Windows 오디오 출력 콜백에서 `OsGlitchDetected`로 기록됐다. 브라우저의 `playbackStats`에는 두 경로가 함께 반영된다. 라이브 컨텍스트 생성 시 `latencyHint: 'playback'`을 사용해 첫 번째 경로에 여유를 줬다. 이 장치에서 출력 기본 지연이 10ms 늘어나 건반 모니터링에도 적용된다. 실제 버퍼 크기는 브라우저와 장치가 결정한다. [Chromium 출력 구현](https://chromium.googlesource.com/chromium/src/%2B/500947f508e484696c809b5ea84568bfd51b320a/third_party/blink/renderer/platform/audio/audio_destination.cc#218) · [Web Audio 지연 힌트](https://www.w3.org/TR/webaudio/#dom-audiocontextoptions-latencyhint)

Playwright Edge에서 `python tests/performance/check-fractal-playback.py --hints interactive,app --phases render-load --seconds 12 --observe`로 재현한다. 일상 조작은 `--phases studio,navigation,maximum,main-stall`로 측정한다. 출력 장치 초기화 시점의 이벤트는 별도로 기록한다. 실제 스피커 청취는 별도 확인이 필요하다.

### 첫 재생과 정지 후 재시작

음소거 Edge에서 `audio,webaudio,disabled-by-default-audio,blink.user_timing`의 CDP 추적을 비교했다. 기존 첫 재생은 `WASAPIAudioOutputStream::Start`가 2회였다. 처음 실행 중이던 물리 출력은 AudioWorklet 준비 시 정지했다가 Worklet 스레드로 다시 시작했다. 한 추적에서는 Windows `OsGlitchDetected` 이벤트가 두 시작 구간에서 각각 3건 발생했다. 브라우저 `playbackStats`가 보고하는 값과 추적에서 세는 전체 장치 이벤트는 갱신 시점과 경로가 다르다. [Chromium Worklet 준비 시점](https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/modules/webaudio/base_audio_context.cc#978)

패치나 Worklet이 없는 대조군에서도 기본 Windows 장치가 처음 시작할 때 2~3건을 기록했다. 앱을 변경하지 않고 40ms 출력 버퍼로 늘리는 실험에서도 첫 재생당 3건이 남았다. 수정본은 브라우저가 무음 임시 출력과 기본 장치 전환을 지원하는 경우 Worklet을 가상 출력에서 먼저 준비하고, 실제 기본 출력 장치로 전환한 뒤 패치의 연주를 시작한다. 추적 2회에서 물리 출력 시작은 각 1회였다. 남은 OS 이벤트의 마지막 기록은 리미터 뒤 분석기에 첫 유효 신호가 관측되기 각각 92ms와 233ms 전이었다. 소프트웨어의 분석기와 Windows 출력 추적을 비교한 값이다. [Chromium 기본 장치 전환 API](https://developer.chrome.com/blog/audiocontext-setsinkid)

`python tests/performance/check-fractal-startup.py`는 새 페이지 5개의 첫 재생과 정지 후 재시작 15회를 음소거 상태에서 측정한다. 지원 브라우저에서는 실제 기본 출력이 선택됐는지 확인한다. 재시작마다 같은 컨텍스트와 새 패치 그래프 하나를 확인하고, 정지하면 신호와 그래프가 사라지는지 검사한다. 공개 빌드는 `--url https://formant-modular.jtech-co.workers.dev/`, 장시간 정지 후에는 `--trials 1 --restarts 1 --idle-seconds 32`를 사용한다.

공개 빌드의 일반 정지·재시작은 15회 모두 언더런이 없었다. 32초 정지 후 재시작에서는 3건이 재현됐다. 추가 추적에서 약 30초 무음 뒤 Chromium이 가상 출력으로 전환하며 WASAPI를 중단했고, 다음 재생 클릭 약 94ms 후 WASAPI를 한 번 다시 시작했다. 이후 108·119·129ms에 장치 이벤트가 기록됐고, 첫 유효 신호는 약 128ms에 분석기에서 관측됐다. 이 시험은 출력 장치의 무음 후 복귀 경계를 확인했다. [Chromium 무음 출력 타임아웃](https://chromium.googlesource.com/chromium/src/+/HEAD/content/renderer/media/renderer_webaudiodevice_impl.cc#376)

### 장시간 정지 뒤 첫 음 보호

Chromium은 가상 출력에서 값이 0이 아닌 PCM을 만나면 실제 출력 장치로 복귀한다. 이번 수정은 기본 출력에서 약 30초간 정지한 뒤 사용자가 재생을 요청할 때만 150ms 동안 `1e−12` 크기(−240dBFS)의 짧은 ConstantSource를 실제 출력으로 보낸다. 이 수준은 32비트 정수 PCM의 한 양자화 단계보다 작다. 오디오 클록으로 그 신호의 종료를 확인한 뒤 패치의 첫 음을 예약한다. 연결은 출력 장치로 직접 이어지고 마스터·녹음 경로와 분리된다. [Chromium 무음 판정](https://chromium.googlesource.com/chromium/src/+/10300ac7da93a7e322274f1e/media/base/silent_sink_suspender.cc#91)

로컬 Edge `158.0.4370.45`의 기본 Windows 출력과 `--mute-audio` 상태에서 같은 컨텍스트를 32초씩 정지했다가 재생하는 시험 3회를 완료했다. 매회 Windows 장치 복귀 시 이벤트 3건을 기록했으나 모두 첫 신호보다 앞섰다. 마지막 글리치와 측정한 첫 신호 사이의 간격은 223~269ms였다. 48kHz 분석기 창 1,024프레임과 폴링 4ms를 추가로 빼서 보수적으로 판정해도 마지막 글리치 뒤 무음 구간의 여유는 최소 54ms였다. 각 시험에서 장치가 한 번 시작됐고, 정지하면 신호와 그래프가 사라졌다.

배포 후 공개 기본 출력에서도 32초 정지·재시작을 두 번 시험했다. 장치 복귀의 이벤트는 각각 1건(6.0ms·5.7ms)이었고, 첫 분석기 신호보다 각각 248ms와 264ms 앞섰다. 로컬에서 녹음 중 동일한 정지·재시작을 진행한 별도 시험은 34.28초 PCM16 WAV의 1,645,440프레임을 FFmpeg로 읽었고 중간 무음과 프레임 누락 0을 확인했다.

재현 명령은 `python tests/performance/check-fractal-startup.py --trials 1 --restarts 3 --idle-seconds 32 --trace-idle`이다. `--trace-idle`은 실제 기본 출력이 시작됐는지와 장치·FIFO 글리치가 보수적으로 잡은 첫 신호 경계보다 앞섰는지 확인한다. Windows 장치가 보고하는 복귀 구간 이벤트 수는 첫 음과 겹친 이벤트 수와 분리해 기록한다.

### 32초 정지 후 장치 재시작 방지

배포 전 파일과 동일한 대조군을 로컬 기본 장치에서 `--mute-audio`로 재생했다. 32초 정지 뒤 WASAPI가 한 번 멈췄다가 다시 시작했고, 복귀 구간에서 `OsGlitchDetected` 3건이 합계 28.6ms로 기록됐다. Windows 출력 경로는 WASAPI의 장치 프레임 위치와 고해상도 시계의 진행을 비교해 이 이벤트를 보고한다. [Chromium의 WASAPI 글리치 검출](https://chromium.googlesource.com/chromium/src/media/+/master/audio/win/audio_low_latency_output_win.cc)

일반 정지 직전 기본 출력에 실제 신호가 있는 경우 오디오 시계에서 12초 뒤 −240dBFS, 50ms의 출력 전용 신호를 한 번 예약한다. 이 신호로 Chromium의 30초 무음 타이머가 갱신되어 기본 출력은 약 42초에 다시 절전 대상이 된다. 재생을 먼저 요청하거나 긴급 정지하면 예정된 신호를 취소한다. 150ms 첫 음 보호 경로도 사용한다. [Chromium 무음 타이머](https://chromium.googlesource.com/chromium/src/+/10300ac7da93a7e322274f1e/media/base/silent_sink_suspender.cc#91)

로컬 수정본을 32초 정지 후 두 번 재생했다. 전체 정지 구간에서 매회 실제 WASAPI 렌더 콜백 3,232개가 관측됐고, 콜백 간격의 최댓값은 각각 25.74ms와 13.14ms였다. 장치 재시작, 가상 출력 전환, 언더런과 첫 음 중첩은 모두 0건이었다. 시작 전후 AudioContext와 기본 출력이 유지됐다.

46초 정지 시험에서는 약 42초에 가상 출력으로 전환했고, 다음 재생 요청에서 실제 장치가 한 번 시작됐다. 이때 Windows 이벤트 2건(합계 20.0ms)이 마지막으로 기록된 시점은 첫 유효 분석기 신호보다 246ms 앞섰다. 따라서 유예가 지난 뒤에는 장치가 저전력 상태로 돌아가고, 복귀 구간이 첫 음보다 앞서는 것을 확인했다.

공개 빌드에서도 전체 32초 정지 구간을 두 번 추적했다. WASAPI 렌더 콜백이 각각 3,262개와 3,235개 이어졌고, 콜백 간격의 최댓값은 13.45ms와 12.10ms였다. 브라우저 카운터와 추적 모두 언더런 0건이었으며, 가상 출력 전환이나 장치 재시작도 없었다. 실제 첫 신호와 이후 약 2초의 출력을 관측했다.

정지 구간 전체를 검증하려면 `python tests/performance/check-fractal-startup.py --trials 1 --restarts 2 --idle-seconds 32 --trace-idle --require-continuous-output`을 사용한다. `--require-continuous-output`에는 실제 출력 스레드의 콜백 연속성 측정, 장치·가상 출력 전환 집계 및 브라우저 카운터와 추적의 언더런 검사가 포함된다. 장시간 경계는 이 플래그 없이 `--idle-seconds 46 --trace-idle`로 재현한다.

### 46초 정지 뒤 Windows 장치 복귀 비교 · 2026-12-05

Windows Edge `158.0.4370.45`를 헤드리스·`--mute-audio`로 실행하고 48kHz 기본 출력에서 46초 정지 후 재시작을 비교했다. Chromium의 `OsGlitchDetected`와 Web Audio의 명시적인 FIFO 누락 이벤트를 별도로 집계한다. 여러 콜백 계층에 전달되는 `Glitch!`는 타임스탬프 확인에만 사용하고 중복 집계하지 않는다.

| 경로 | 실제 절전 후 물리 장치 시작 | 보고된 언더런 |
|---|---:|---:|
| 현재 앱의 출력 준비 신호 | 1회 | 3건 · 29.2ms |
| 기본 출력 장치를 다시 연결 | 1회 | 3건 · 30.6ms |
| 컨텍스트 일시 중단 후 재개 | 1회 | 2건 · 19.0ms |
| 패치·AudioWorklet 없는 Web Audio 대조군 | 1회 | 3건 · 26.1ms |
| 패치·AudioWorklet 없는 고정 20ms 분석기 트리거 | 1회 | 3건 · 27.1ms |
| 기존 앱을 고정 20ms로 구성 | 0회. 정지 구간에 실제 콜백 4,631개가 이어짐 | 0건. 절전 조건 미충족 |

일시 중단·재개의 관측값은 앞선 현재 앱 시험의 2건·20ms와 같은 범위이며 안정적인 감소로 검증되지 않았다. 패치 없는 두 대조군의 이벤트도 장치 시작 12~38ms 뒤에 나타났다. Chromium은 공유 모드의 WASAPI 버퍼를 무음으로 먼저 채우고 실제 장치를 시작하며, 장치 프레임 위치와 Windows 고해상도 시계의 차이로 장치 이벤트를 판정한다. 앱의 출력 준비 시간은 첫 음 시점을 보호할 수 있다. 장치의 초기 버퍼와 시작 스케줄은 브라우저·운영체제가 관리한다. [Chromium WASAPI 준비와 시작](https://chromium.googlesource.com/chromium/src/media/+/master/audio/win/audio_low_latency_output_win.cc#701) · [장치 클록 비교](https://chromium.googlesource.com/chromium/src/media/+/master/audio/win/audio_low_latency_output_win.cc#238)

순서를 바꿔 재개→기존→기존→재개의 교차 시험을 했다. 네 시험에서 실제 절전 후 WASAPI가 한 번 복귀했고, 매회 Windows 이벤트 3건과 FIFO 누락 0프레임을 기록했다. 기존 경로는 27.3ms·26.7ms, 일시 중단 후 재개는 26.9ms·26.8ms였다. 보고된 시간 차이는 이 시험에서 일관적인 개선으로 확인되지 않았다.

`python tests/performance/check-fractal-startup.py --trials 1 --restarts 2 --idle-seconds 46 --trace-idle --require-device-wake`로 실제 절전과 한 번의 기본 장치 복귀를 검증한다. 이 옵션은 실제 Windows 출력 콜백이 분석기의 보수적인 첫 신호 경계보다 앞서는지 확인한다. 명시적인 브라우저 FIFO 이벤트와 누락 프레임을 출력 장치 이벤트와 분리해 보고한다.

`--url https://formant-modular.jtech-co.workers.dev/`를 지정해 공개 버전에서 같은 정지·재시작을 두 번 반복했다. 두 정지 구간 모두 약 42초에 실제 장치가 멈췄고 재생 요청에서 한 번 복귀했다. Windows 이벤트는 각각 3건(27.0ms), 4건(37.5ms)이었고, 브라우저 FIFO 누락은 0프레임이었다. 마지막 이벤트가 기록된 시점과 첫 분석기 신호의 간격은 각각 228ms, 225ms였다.

## 재현 명령

Python Playwright, psutil, FFmpeg와 설치된 데스크톱 Chrome을 사용한다. 데스크톱 런타임에서 직접 측정할 때는 `--headed`를 지정할 수 있다.

```powershell
python -u tests/performance/check-cycles.py
python -u tests/performance/check-live.py --seconds 20 --interval 2 --out .wrangler/m7-live-smoke.json
python -u tests/performance/check-live.py --seconds 60 --interval 5 --out .wrangler/m7-playback-statistics.json
python -u tests/performance/check-live.py --seconds 3600
```

기본 측정 JSON은 `.wrangler/m7-cycle-result.json`, `.wrangler/m7-live-result.json`에 저장된다. 장시간 측정은 주기별 Worklet 프레임과 private memory, 브라우저 프로세스의 경과 시간당 CPU 사용 시간을 기록한다. 절대값은 해당 환경의 관측치이며 플랫폼 전체의 성능 보장은 아니다.
