# M7 모듈 수락표

2026-12-03 (Asia/Seoul) · 검토 Codex · 카탈로그 및 패치 스키마 `1.0.0`, Tone.js `15.1.22`. 날짜와 검토자는 아래 72개 행 전체에 적용된다. ID와 명세 번호는 [카탈로그 원본](../data/modules.json)에서 가져왔다. 예상 구현과 실제 런타임의 차이는 각각 모듈 명세와 이 표에서 확인할 수 있다.

## 결과 읽기

- **UI**에서 `일반`은 공통 모듈 추가·선택·상세와 카탈로그 기반 파라미터 편집 경로다. [UI 모델 시험](../tools/verify-ui-model.cjs)은 모듈 72개의 추가와 상세를 확인한다. Chrome 158의 [`check_catalog`](../tests/integration/check-studio.py)는 모듈 72개를 Studio에서 하나씩 추가·삭제하고, 모든 파라미터의 이름표와 첫 번째 파라미터의 편집을 검사했다. 별도 상태 편집이나 모니터 화면은 해당 행에 기록했다.
- **경곗값**은 [패치 모델 시험](../tests/project/verify-graph.mjs)의 카탈로그 파라미터 212개 수치 경계·선택지에 더해, DSP에서 검증한 대표 입력을 기록한다. 수치 범위 검증과 오디오 수치 검증은 각각 적용 범위가 다르다.
- **해제**에서 `그래프`는 `render()`의 정리 경로 및 100회 교체 후 컨텍스트·그래프·어댑터 카운터를 확인한 `check_live`를 뜻한다. `재시작`은 개별 제어 어댑터에서 정지 구간의 무음과 재시작 후 같은 출력까지 비교한 시험이다. 카운터는 브라우저 내부 자원과 장기 메모리의 직접 측정과 구분한다.
- **오프라인**에서 `PCM`은 Audio Out을 통한 경로를 뜻한다. `제어`는 downstream 모듈의 PCM에 기여하는 CV·게이트·피치 출력을 뜻한다. `관측`은 PCM을 변경하지 않는 계측 종단이다. 독립 파일 디코딩은 [WAV 통합 시험](../tests/audio/check-browser.py)의 별도 단계에서 확인한다.
- `—`는 해당 행에 개별 DSP 경계 시험이 없음을 뜻한다. 프리셋에서 신호가 나온 모듈도 개별 기능·경곗값·청취 검사를 남겨 두었다. 공개 v1 판정에는 [전체 수락 기준](08-qa-acceptance.md)을 적용한다.

## 시험 이름과 파일

| 시험 이름 | 증거 |
|---|---|
| 기본 PCM, 관측·교체 | [`runFormantPCMTests`](../tests/audio/basic-render.js), [`check_live`](../tests/audio/check-browser.py) |
| 다이내믹스·독립 true peak | [`measureFormantDynamics`](../tests/integration/dynamics.js), [`check_dynamics`](../tests/audio/check-browser.py) |
| 네이티브 CV | [`runFormantRoutingTests`](../tests/audio/parameter-routing.js) |
| 제어 어댑터, Studio 계측 | [`runFormantControlModuleChecks`](../tests/integration/control-modules.js), [`check_analysers`](../tests/integration/check-control-modules.py) |
| 변조 타이밍·그래프 | [`runFormantWorkletTiming`](../tests/dsp/worklet-timing.js), [`runFormantModulationRender`](../tests/audio/modulation-render.js) |
| 변조·연산 커널 | [Modulation](../tests/dsp/modulation-kernels.mjs), [Utilities](../tests/dsp/utilities.test.mjs) |
| 음악·시퀀서·건반 커널 | [Music](../tests/music/music.test.mjs), [Sequencing](../tests/music/sequencing.test.mjs), [Note Input](../tests/music/note-input.test.mjs) |
| 생성형 PCM | [`runFormantGenerativeRender`](../tests/audio/generative-render.js) |
| 고급 PCM·피드백 | [`runFormantAdvancedRender`](../tests/audio/advanced-render.js), [지연 커널](../tests/dsp/advanced-delay.test.mjs), [파형 커널](../tests/dsp/advanced-shaping.test.mjs), [피치 커널](../tests/dsp/advanced-pitch.test.mjs) |
| 샘플 PCM | [`runFormantSampleRenders`](../tests/audio/samples-render.js), [샘플 커널](../tests/dsp/samples.test.mjs), [파일 연결·복원](../tests/assets/check-assets.py) |

Windows Chrome `158.0.8127.89`과 Firefox `155.0`에서 제어 어댑터 35종의 8kHz PCM을 모듈당 1,152프레임 확인했다. 정지 구간 128프레임은 무음이었고 재시작 뒤 같은 입력의 모든 출력 포트가 2e−6 오차 범위에서 일치했다. 두 브라우저의 Studio는 40ms 스코프 파형을 그렸고 48kHz·4,096점 FFT에서 440Hz·1kHz 입력을 각각 445Hz·996Hz로 표시했다. 일시 정지하거나 Studio를 벗어나면 분석기 조회가 정지했다.

고역 비교는 오실레이터 볼륨 −6dB와 Audio Out 0dB에서 17.9kHz의 48kHz 렌더를 사용했다. 0.1초에서 시작한 24,000프레임의 전력과 17.9kHz 사인·코사인 투영의 기음 전력을 비교했다. 기음 밖 전력은 사인·삼각·톱니 순으로 Chrome에서 각각 약 −81.26dBc, Firefox에서 −69.99·−62.80·−62.80dBc였다. 폭 설정 25%의 펄스에서 DC를 빼고도 기음 밖 전력이 Chrome −2.01dBc, Firefox −3.36dBc였다. 이 측정은 지정한 고음과 설정에서 확인한 값이다.

## 음원 8종

[음원 명세](modules/source.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `osc-sine` SRC-01 | Tone Oscillator | 기본 PCM 440Hz, 변조 220→440Hz | 일반 | 오프라인 위상 변경 | 그래프 | PCM | Firefox의 중간 위상 변경 자동화 제한 |
| `osc-triangle` SRC-02 | Tone Oscillator | 기본 PCM | 일반 | — | 그래프 | PCM | 고역 파형·위상 스윕 미측정 |
| `osc-saw` SRC-03 | Tone Oscillator | 기본 PCM, 필터 비교 | 일반 | — | 그래프 | PCM | 고역 alias 스윕 미측정 |
| `osc-pulse` SRC-04 | Tone PulseOscillator | 기본 PCM, 네이티브 CV, 고역 비교 | 일반 | 듀티 약 25%·75%, 17.9kHz 관찰 | 그래프 | PCM | 고음 펄스에서 DC를 제외해도 기음 밖 전력이 큼 |
| `osc-wavetable` SRC-05 | AudioWorklet 테이블 | 고급 PCM, 파형 커널 | 일반 | bank 보간, 17.9kHz에서 단순 샘플링 톱니파 대비 기음 밖 전력 −116.37dB | 그래프, 커널 반복 | PCM | 전 bank의 전체 주파수별 청취 대기 |
| `osc-fm` SRC-06 | Tone FMOscillator | 기본 PCM, 네이티브 CV | 일반 | 인덱스 변조의 zero crossing 변화 | 그래프 | PCM | 극단 인덱스와 고역 alias 미측정 |
| `noise` SRC-07 | Web Audio 버퍼·seeded 필터 | 기본 PCM, 노이즈·IR 반복 | 일반 | 같은 시드와 다른 시드 비교 | 그래프, 반복 | PCM | 4초 버퍼 반복, 색상별 주파수 기울기 미측정 |
| `sampler` SRC-08 | AudioWorklet·로컬 샘플 | 샘플 PCM, 샘플 커널 | 일반, 파일 연결·기준 음 | +12반음, 영역 경계·루프·게이트 | 그래프, 트리거 | PCM, 샘플 필요 | 원본 해시 복원, 자산과 샘플 길이 제한 적용 |

## 필터 6종

[필터 명세](modules/filter.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `filter-lowpass` FLT-01 | Web Audio Biquad 직렬 | 기본 PCM, 변조 그래프 | 일반 | 20Hz·18kHz, CV clamp, base 치환 | 그래프 | PCM | 전체 Q·rolloff 조합의 주파수 응답 미측정 |
| `filter-highpass` FLT-02 | Web Audio Biquad 직렬 | 기본 PCM | 일반 | — | 그래프 | PCM | Q·rolloff 조합의 차단 곡선 미측정 |
| `filter-bandpass` FLT-03 | Web Audio Biquad 직렬 | 기본 PCM | 일반 | — | 그래프 | PCM | 대역폭·Q 전 범위 응답 미측정 |
| `filter-notch` FLT-04 | Web Audio Biquad 직렬 | 기본 PCM | 일반 | — | 그래프 | PCM | notch depth·Q 전 범위 응답 미측정 |
| `filter-ladder` FLT-05 | AudioWorklet 비선형 래더 | 고급 PCM, 파형 커널 | 일반 | 공진·드라이브, 10.8kHz 입력의 기음 밖 전력 High 대 Standard −14.63dB, 600초 독립 커널 | 그래프, 커널 상태 | PCM | High 모드 부하는 장치와 패치에 따라 다름 |
| `filter-comb` FLT-06 | AudioWorklet 분수 지연 | 고급 PCM, 지연 커널 | 일반 | 공진 MIDI 57·69·81, 최대 양·음 feedback | 그래프, 커널 | PCM | 의도된 분수 지연 오차가 큰 고역의 청취 대기 |

## 변조 9종

[변조 명세](modules/modulation.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `env-ad` MOD-01 | AudioWorklet | 제어 어댑터, 변조 타이밍·커널 | 일반 | 프레임 127·128·255·256, 두 곡선 | 재시작 | 제어 | 긴 attack·decay 조합의 청취 대기 |
| `env-adsr` MOD-02 | AudioWorklet | 제어 어댑터, 변조 타이밍·커널 | 일반 | 1프레임 gate, 중도 release·재트리거 | 재시작 | 제어 | 동시 다성 envelope는 인스턴스별 패치 필요 |
| `env-multi` MOD-03 | AudioWorklet 보간 | 제어 어댑터, 변조 커널 | 일반, 점 배열은 JSON | 곡률·loop·gate-off | 재시작 | 제어 | Studio 점 배열 편집 대기 |
| `lfo` MOD-04 | AudioWorklet 위상 | 제어 어댑터, 변조 그래프·타이밍 | 일반 | 0.05Hz, 정확한 reset | 재시작 | 제어 | 파형별 전체 속도 스윕 미측정 |
| `lfo-quadrature` MOD-05 | AudioWorklet 공통 위상 | 제어 어댑터, 변조 커널 | 일반 | 0/90/180/270도, 동시 reset | 재시작 | 제어 | — |
| `sample-hold` MOD-06 | AudioWorklet latch | 제어 어댑터, 변조 타이밍·커널 | 일반 | 1프레임 edge, 초기값·glide | 재시작 | 제어 | — |
| `slew` MOD-07 | AudioWorklet 보간 | 제어 어댑터, 변조 타이밍·커널 | 일반 | 상승·하강 시간 상수 | 재시작 | 제어 | — |
| `env-follower` MOD-08 | AudioWorklet 전파 정류·평활 | 제어 어댑터, 변조 타이밍·그래프 | 일반 | 오른쪽 채널·역위상, attack/release | 재시작 | 제어 | L/R peak 기준 단일 envelope |
| `macro` MOD-09 | AudioWorklet 평활 | 제어 어댑터, 변조 그래프·커널 | 일반, 프리셋 매크로 | CV clamp·offset·중간 자동화 | 재시작 | 제어 | — |

## 랜덤·논리 10종

[랜덤·논리 명세](modules/random.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `random` RND-01 | AudioWorklet seeded hold | 제어 어댑터, 음악 커널 | 일반 | 상승 시 한 번, 같은 min/max | 재시작 | 제어 | min ≤ max |
| `chance` RND-02 | AudioWorklet gate mask | 제어 어댑터, 음악 커널 | 일반 | 확률 0·1, gate 폭 유지 | 재시작 | 제어 | 확률은 상승 샘플에서 읽음 |
| `random-walk` RND-03 | AudioWorklet seeded walk | 제어 어댑터, 음악 커널 | 일반 | 반사 경계·glide, 1,000회 이동 | 재시작 | 제어 | — |
| `comparator` RND-04 | AudioWorklet Schmitt | 제어 어댑터, 연산 커널 | 일반 | hysteresis 0·0.2, reset low | 재시작 | 제어 | — |
| `logic-and` RND-05 | AudioWorklet 논리 | 제어 어댑터, 연산 커널 | 일반 | 진리표·한 프레임·비연결 | 재시작 | 제어 | — |
| `logic-or` RND-06 | AudioWorklet 논리 | 제어 어댑터, 연산 커널 | 일반 | 진리표·한 프레임·비연결 | 재시작 | 제어 | — |
| `logic-xor` RND-07 | AudioWorklet 논리 | 제어 어댑터, 연산 커널 | 일반 | 진리표·한 프레임·비연결 | 재시작 | 제어 | — |
| `gate-delay` RND-08 | AudioWorklet gate 지연 | 제어 어댑터, 변조 타이밍·연산 커널 | 일반 | 0·4초, 변경 모드, 중첩 | 재시작 | 제어 | — |
| `clock-divider` RND-09 | AudioWorklet edge counter | 제어 어댑터, 시퀀서 커널 | 일반 | division 1, offset 나머지, 동시 reset | 재시작 | 제어 | — |
| `bernoulli` RND-10 | AudioWorklet seeded 분기 | 제어 어댑터, 음악 커널 | 일반 | 확률 0·1, 상보 출력 | 재시작 | 제어 | 확률은 상승 샘플에서 읽음 |

## 음높이·시퀀서 8종

[음높이·시퀀서 명세](modules/sequencer.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `clock` SEQ-01 | AudioWorklet 샘플 클록 | 제어 어댑터, 생성형 PCM, 시퀀서 커널 | 일반, 프로젝트 BPM | 1,000틱, swing, 비정수 간격 | 재시작 | 제어 | 화면 타이머와 오디오 시간 분리 |
| `seq-step` SEQ-02 | AudioWorklet 스텝 | 제어 어댑터, 시퀀서 커널 | 일반, 스텝 배열은 JSON | tie, 빈 슬롯, 빠른 재트리거 | 재시작 | 제어 | Studio 스텝 배열 편집 대기 |
| `seq-probability` SEQ-03 | AudioWorklet seeded 스텝 | 제어 어댑터, 생성형 PCM, 시퀀서 커널 | 일반, 확률 배열은 JSON | 확률·밀도 0/1, 1,000틱 | 재시작 | 제어 | Studio 스텝별 확률 편집 대기 |
| `quantizer` SEQ-04 | AudioWorklet 반음 양자화 | 제어 어댑터, 음악 커널 | 일반 | 6개 음계·12개 root·음수·동률 | 재시작 | 제어 | — |
| `transpose` SEQ-05 | AudioWorklet 피치 합산 | 제어 어댑터, 음악 커널 | 일반 | 부호·소수 반음 CV | 재시작 | 제어 | 피치 범위 clamp는 목적지 계약을 따름 |
| `arpeggiator` SEQ-06 | AudioWorklet chord 상태 | 제어 어댑터, 음악 커널 | 일반, 화음 배열은 JSON, 건반 연결 | 음 중복, 빠른 clock, 빈 화음 | 재시작 | 제어 | Studio 고정 화음 배열 편집 대기 |
| `euclidean` SEQ-07 | AudioWorklet 패턴 | 제어 어댑터, 시퀀서 커널 | 일반 | pulse 0·전체·초과, rotation | 재시작 | 제어 | — |
| `note-input` SEQ-08 | 키보드·포인터 → AudioWorklet | 제어 어댑터, 건반 커널, 브라우저 키·포인터 | 일반, 화면 건반 | 역할 순위, legato, 동음 ID, all-notes-off | 재시작, 입·퇴장 | 제어, 저장한 이벤트 | 출력은 설정한 우선순위의 음 한 개 |

## 이펙트 12종

[이펙트 명세](modules/effects.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `delay` FX-01 | Web Audio DelayNode | 기본 PCM, 60초 WAV 뒤 잔향 | 일반 | 곡 종료 후 실제 잔향 | 그래프 | PCM | 내부 피드백은 native 블록 규칙, 전 범위 impulse 미측정 |
| `delay-pingpong` FX-02 | Web Audio 지연·양 채널 | 기본 PCM | 일반 | — | 그래프 | PCM | 내부 피드백 블록 규칙, 좌우 impulse 대조 미측정 |
| `delay-mod` FX-03 | AudioWorklet 분수 지연·피드백 영역 | 고급 PCM·피드백, 지연 커널 | 일반 | 32/44.1/48/96kHz, 최대 양·음 feedback | 그래프, 커널 상태 | PCM | 영역 내부 wet 100%, 정의된 피드백 배선만 지원 |
| `allpass` FX-04 | AudioWorklet Schroeder delay | 고급 PCM·피드백, 지연 커널 | 일반 | 차분식·unity magnitude·분수 지연 | 그래프, 커널 | PCM | 고정 정수 지연의 magnitude 기준 적용 |
| `reverb` FX-05 | Web Audio Convolver·seeded IR | 기본 PCM, 노이즈·IR 반복 | 일반 | 같은 시드·다른 시드 | 그래프, 반복 | PCM | Firefox의 중간 IR 변경 자동화 제한 |
| `reverb-shimmer` FX-06 | AudioWorklet 피치·확산 피드백 | 고급 PCM, 피치 커널 | 일반 | wet 매크로 끝값, 600초 최대 feedback | 그래프, 커널 반복 | PCM | 여러 장르의 잔향 청취 대기 |
| `chorus` FX-07 | Web Audio LFO·스테레오 지연 | 기본 PCM | 일반 | — | 그래프 | PCM | depth와 stereo 이동의 전 범위 검증 대기 |
| `phaser` FX-08 | Web Audio LFO·Biquad allpass | 기본 PCM | 일반 | — | 그래프 | PCM | notch sweep 계측 대기, Firefox에서 일부 자동화 제한 |
| `distortion` FX-09 | Web Audio WaveShaper·CV 경로 | 기본 PCM, 네이티브 CV | 일반 | 구동 0.25→약 0.995 | 그래프 | PCM | CV 모드의 고역 alias·품질 비교 대기 |
| `wavefolder` FX-10 | AudioWorklet 비선형 접기 | 고급 PCM, 파형 커널 | 일반 | wet 0·연속성·DC, 5.1kHz 입력 시 4× 대 1×의 5.1/15.3kHz 밖 전력 −20.35dB, 선형 임펄스 6샘플 지연 | 그래프, 커널 상태 | PCM | 오버샘플링에 따른 지연·부하 |
| `pitch-shift` FX-11 | AudioWorklet 이중 지연 헤드 | 고급 PCM, 피치 커널 | 일반 | ±12반음, 600초 최대 feedback, 중립 지연 | 그래프, 커널 상태 | PCM | 설정·입력에 따른 지연과 음색 변화 |
| `granular` FX-12 | AudioWorklet 그레인 풀 | 샘플 PCM, 샘플 커널 | 일반, 파일 연결 | 위치 RMS 차이, 밀도 상한, Freeze | 그래프, 시드 반복 | PCM, asset/live | 최대 64그레인·라이브 버퍼 4초 |

## 수학·유틸리티 10종

[수학·유틸리티 명세](modules/utility.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `constant` UTL-01 | ConstantSourceNode·CV 라우팅 | 기본 PCM, VCA 0.5×0.4 | 일반, 단위 변경 가드 | 0.4 CV, 배선 단위 충돌 거절 | 그래프 | 제어 | 활성 배선 단위를 바꾸려면 해제 필요 |
| `attenuverter` UTL-02 | AudioWorklet scalar | 제어 어댑터, 연산 커널 | 일반 | -1/0/1, 변경 평활 | 재시작 | 제어 | — |
| `offset` UTL-03 | AudioWorklet scalar | 제어 어댑터, 변조 타이밍·연산 커널 | 일반 | 음수, 프레임 127·129 자동화 | 재시작 | 제어 | — |
| `add` UTL-04 | AudioWorklet scalar | 제어 어댑터, 연산 커널 | 일반, 포트 | 작은 CV, 비유한 값·overflow | 재시작 | 제어 | — |
| `multiply` UTL-05 | AudioWorklet scalar | 제어 어댑터, 연산 커널 | 일반 | 부호, 비연결 B의 gain 대체 | 재시작 | 제어 | B 연결 시 gain 대신 B 사용 |
| `minmax` UTL-06 | AudioWorklet scalar | 제어 어댑터, 연산 커널 | 일반, 포트 | 순서·음수·같은 입력 | 재시작 | 제어 | — |
| `clamp` UTL-07 | AudioWorklet 경계제한 | 제어 어댑터, 연산 커널 | 일반 | 상·하한·같은 경계 | 재시작 | 제어 | min ≤ max |
| `map` UTL-08 | AudioWorklet 선형·지수 매핑 | 제어 어댑터, 연산 커널 | 일반 | 반전·양끝 clamp·지수 중간값 | 재시작 | 제어 | 입력 폭 0 거절, 지수는 양수 출력 경계 |
| `crossfade` UTL-09 | Web Audio Gain·CV 라우팅 | 기본 PCM, 네이티브 CV | 일반 | 양 끝값의 좌우 PCM | 그래프 | PCM | 곡선별 중간 에너지 전 범위 검증 대기 |
| `switch` UTL-10 | AudioWorklet selector | 제어 어댑터, 연산 커널 | 일반 | 기본 입력, fade 0, 재타깃 | 재시작 | 제어 | — |

## 믹서·출력 9종

[믹서·출력 명세](modules/output.md)

| ID / 명세 | 실제 런타임 | 음향·수치 시험 | UI | 경곗값 | 해제 | 오프라인 | 남은 검증·제약 |
|---|---|---|---|---|---|---|---|
| `vca` OUT-01 | Web Audio Gain·CV 라우팅 | 기본 PCM, 변조 그래프 | 일반 | gain 0·0.5, CV 곱셈 | 그래프 | PCM | — |
| `mixer` OUT-02 | Web Audio Gain / 피드백 AudioWorklet | 기본 PCM, 고급 피드백 | 일반 | 양의 피드백 섬 40프레임 검사 | 그래프 | PCM | 피드백 영역 조건과 합산 헤드룸 적용 |
| `pan` OUT-03 | Web Audio StereoPanner | 기본 PCM, WAV 스테레오 | 일반 | 왼쪽 출력 및 오른쪽 무음 | 그래프 | PCM | 음원·채널 정책 조합 전수 시험 대기 |
| `width` OUT-04 | Web Audio 중·측 기저 | 기본 PCM, 네이티브 CV | 일반 | 0·1 설정, 채널 분리 | 그래프 | PCM | — |
| `compressor` OUT-05 | AudioWorklet 다이내믹 | 기본 PCM, 관측 | 일반 | 5ms·2초 release | 그래프 | PCM | 비율·knee 전 범위와 지연 계측 대기 |
| `limiter` OUT-06 | Web Audio 고비율 DynamicsCompressor | 기본 PCM, 다이내믹스·독립 true peak | 일반 | 기준 −6/−12dB와 20/800ms 릴리스, 288프레임 지연 | 그래프 | PCM | 기준 −6dB에서 Chromium 사각파 0.0dBTP, 엄격한 true-peak 상한은 별도 처리 |
| `output` OUT-07 | Web Audio 출력 마스터 | 기본 PCM·관측·교체, 녹음·WAV | 일반, 레벨 미터·긴급 음소거 | 무음·청취 경로 제한·61.25초 WAV | 그래프 | PCM, 출력 대상 | 청취 볼륨과 프로젝트 마스터는 별도 |
| `scope` OUT-08 | Web Audio AnalyserNode 3개 | 관측·교체, 메인 스레드 부하, Studio 계측 | 일반, 실제 파형·피크 표시 | 사인파 440Hz 주기와 40ms 창 | 그래프, 비활성 표시 해제 | 관측 | 최대 관측 버퍼 32,768프레임, 표시한 실제 창 길이 참조 |
| `spectrum` OUT-09 | Web Audio AnalyserNode | 관측·교체, Studio 계측 | 일반, 실제 주파수·레벨 표시 | 440Hz·1kHz 피크 오차 1 bin 이내 | 그래프, 비활성 표시 해제 | 관측 | FFT 관측값에 분석 창과 해상도 적용 |
