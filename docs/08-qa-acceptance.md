# 품질 검증과 수락 기준

아래는 제품 수락 기준이다. 현재 빌드에서 실제로 관측한 결과는 [M7 검증](#9-m7-검증-결과)에 기록한다.

## 1. 검증 수준

| 수준 | 대상 | 증거 |
|---|---|---|
| M0 structural/UI | 72 catalog, preset graph, 사용 흐름, 파일 열기 | 자동 데이터 검사, 브라우저 수동/자동 결과 |
| Unit DSP | 수학·신호 커널의 결정적 결과 | 고정 fixture, FFT/impulse, 수치 허용오차 |
| Engine integration | context·node lifecycle·scheduling·bridge | 실제 browser render, 오류/누수 로그 |
| Product audio | 프리셋, 손 조작, 긴 세션, export | 렌더 WAV, 청취 노트, 성능 메타데이터 |

UI snapshot만으로 오디오 구현을 완료 처리하지 않는다. 역으로 파형이 맞더라도 preset 입문 흐름이 막히면 제품 gate를 통과하지 못한다.

## 2. M0 검증

- [ ] category별 count 합이 72이고 모든 ID가 고유하다.
- [ ] 각 모듈에 설명·입출력·parameters·engine 제안·milestone·acceptance가 있다.
- [ ] 모든 preset의 moduleId/port/parameter 참조가 실제 catalog에 있다.
- [ ] 매크로 target의 min/max가 parameter 허용 범위 안에 있다.
- [ ] 그래프를 여는 것과 선택만 하는 것을 구별하고, 초보자가 기본 화면에서 preset을 찾을 수 있다.
- [ ] parameter 값 변경 후 내보낸 JSON에 변경이 남는다.
- [ ] 알 수 없는 moduleId·깨진 JSON 가져오기는 현재 작업을 파괴하지 않는다.
- [ ] 레이아웃-only·audio 미구현 상태가 화면/README에서 일치한다.
- [ ] `index.html` 직접 열기와 로컬 서버 실행에서 외부 의존성 없는 UI가 작동한다.
- [ ] 터치·키보드 대체 동작으로 핵심 navigation을 사용할 수 있다.

## 3. 신호 기준 시험

다음 수치들은 초기 acceptance target이며 알고리즘 선택·sample rate에 따른 근거가 있으면 ADR에서 수정할 수 있다. 기준만 낮춰 실패를 통과시키지 않는다.

| ID | 시험 | 합격 기준 초안 |
|---|---|---|
| DSP-001 | 440Hz sine 1초, 48kHz, 단일 channel | FFT 정수 bin 또는 phase 기반 측정으로 목표 주파수 확인, NaN 0 |
| DSP-002 | gate 상승/하강, 블록 경계 trigger | event 차이 0 sample의 커널 fixture; external timing 별도 기록 |
| DSP-003 | Gain 0/0.5/1 | 지정 입력과 출력의 배율 허용오차 1e-6 수준 |
| DSP-004 | 2ch pan/width | L/R 라우팅·mono fold-down·극값이 정의와 일치 |
| DSP-005 | quantizer 전 음계/경계/negative | 모든 결과가 허용 pitch class, 동률 규칙 일치 |
| DSP-006 | sample-and-hold | trigger 사이 출력 일정, trigger sample에서만 갱신 |
| DSP-007 | allpass 고정 M/g impulse | 기준 차분식과 max abs error 1e-5 이하, 충분한 tail/FFT에서 magnitude 확인 |
| DSP-008 | delay ring wrap | 여러 wrap 후 위치·채널 오염 없음, 정확한 integer delay |
| DSP-009 | RNG 반복 | seed/node/build 동일 시 event·난수 stream 동일 |
| DSP-010 | parameters 배열 길이 | 1 및 blockFrames 길이 모두 처리, 64/128/256 커널 fixture |
| DSP-011 | block 빈 입력 | silence 또는 명시된 unpatched default, 예외 없음 |
| DSP-012 | compressor/limiter | threshold/ratio/attack/release, lookahead 포함 지연 기록 |

native/Tone 알고리즘은 브라우저 간 bit-perfect 결과를 합격 기준으로 두지 않는다. 수치 오차·RMS·peak·스펙트럼 차이를 측정하고 음악적 차이가 큰 회귀를 검토한다. FFT 비교는 window, 길이, normalization, leakage 처리를 함께 고정한다.

## 4. 성능 검증

기준 프로필 예시: desktop 48kHz stereo, 16/32/64/128 node instances, voice 1/4/8, basic/generative/heavy-diffusion patch. 이는 보장 성능이 아니라 시험 축이다. 같은 72 종류를 가진 제품이라도 노드 수·voice·긴 delay·granular density에 따라 비용이 크게 달라진다.

각 결과에는 OS, browser 전체 버전, CPU, 출력 장치, sample rate, 실제 quantum, Tone/DSP 버전, patch hash, seed를 포함한다. render quantum이 128이고 48kHz이면 블록 시간 예산은 약 2.667ms지만 이 수치를 모든 browser/장치의 고정값으로 쓰지 않는다. [process 실제 블록 처리](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process)

측정 목표는 audio block deadline의 안정적인 준수다. 사용자에게 보여 주는 load 값은 측정 방법을 설명할 수 있을 때만 제공한다. UI animation 지연을 audio dropout 수치로 사용하지 않는다. 10분 smoke, 60분 연속 실행, preset 100회 교체, node 500회 add/remove 시험을 단계적으로 실시한다. 큰 리버브·granular를 포함한 대표 patch에 실제 청취 검증을 붙인다.

## 5. 브라우저 지원 매트릭스

| 플랫폼 | M0 목표 | Audio v1 목표 | 필수 관찰 |
|---|---|---|---|
| 최신 desktop Chromium | 지원 | 1차 기준 | user activation, Worklet load, WAV export |
| desktop Firefox | 지원 | 교차 검증 | timing, recorder MIME, offline Worklet |
| desktop Safari | 지원 검증 | 교차 검증 | suspended/interrupted, asset decode, download |
| iOS Safari/Android Chrome | 탐색·설정 검토 | 성능 프로필 검증 후 | background suspension, memory, 터치 patching |

상기 표는 검증 목표다. “최신 브라우저 전부 지원”이라고 구현 전에 표시하지 않는다. 실제 지원 버전은 test run 결과로 갱신한다. API 존재 검사와 실제 짧은 audio render 검사 둘 다 한다.

## 6. 프리셋 청취 gate

각 preset은 추천 tempo/key, source 종류, 사용 module list, macro 네 개 이상의 음악적 의미, 필요 asset, 예상 tail을 가진다. 불필요하게 복잡한 패치보다 명확한 목표 소리를 만든다. Ambient는 느린 변화와 tail, Dark Ambient는 저역 headroom, Space Ambient는 shimmer feedback, Drone은 장시간 안정성, Generative는 scale·seed·density, Synthwave는 rhythmic articulation, EDM은 kick/bass headroom·pumping을 확인한다. 샘플/효과음은 누락 asset·one-shot length·stop tail을 확인한다.

M0의 preset 수는 **설계 recipe 수**다. 음질 검증된 factory sound의 수와 같지 않다. M7 출시 시 accepted listening notes가 없는 recipe는 beta label을 유지한다.

## 7. import/export 및 복구

손상 JSON, 과도한 node 수, huge string, prototype pollution key, nonfinite number, path-like asset reference를 검사한다. UI에 import text를 HTML로 삽입하지 않는다. 한 번의 실패가 기존 patch를 삭제하지 않도록 validate → prepare → commit 순서를 유지한다. undo/redo·autosave·export의 round trip은 임의 drag 좌표까지 보존해야 한다.

PCM export는 외부 decoder로 열어 frames/channels/rate/format을 확인한다. recording/dropout이 있었다면 완료 파일과 함께 기록한다. chunk 기록 중 오류가 났을 때 partial 파일을 완성된 음원처럼 표시하지 않는다. random seed 및 automation log가 다른 상태로 render된 결과에는 정확 재현이라는 이름을 붙이지 않는다.

## 8. 릴리스 판정표

각 모듈은 `specified → prototype → implemented → verified`의 증거를 남긴다. 72개의 verified가 필요하면 하나라도 누락된 모듈을 placeholder로 채우지 않는다. 릴리스 보고서는 완료/미완료·재현 절차·영향·우회법을 적고, 현재 스크린샷과 patch fixture를 특정 commit에 묶는다. CPU나 음질을 추정치로 채우지 않는다.

## 9. M7 검증 결과

### 구조·UI와 저장

설계 294건에서 고유 ID 72개, 프리셋 30개, 매크로 120개와 JSON 복제본을 확인했다. 카탈로그 파라미터 212개의 스키마 경계와 개별 UI 편집 경로는 [모듈 수락표](module-implementation-matrix.md)에 기록했다. Chrome·Edge·Firefox에서 파일로 직접 열어 편집과 JSON 왕복을 확인했다.

Chrome과 Firefox에서 프리셋 검색과 키보드 이동, 매크로 두 개, 재생·정지와 WAV 저장을 연결해 검사했다. 320·390·768·1024·1440px에서 세 화면에 가로 넘침이 없었다. 대표 텍스트 쌍 6개의 최소 대비는 6.36:1이었다. Studio에서 모듈 카드 72종을 추가·편집·삭제하고 각 컨트롤의 레이블을 확인했다. CV 범위 변경·실패·삭제와 되돌리기, 랙 좌표, 프로젝트 시드와 JSON 복구를 확인했다. 저장 용량 부족과 지연된 파일 읽기 중에도 작업 내용의 수동 다운로드가 가능했다. [Studio 시험](../tests/integration/check-studio.py) · [W3C 대비 기준](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

Chance Garden에서 음계·시드·밀도를 바꾸자 PCM이 달라졌고, 저장한 패치를 다시 열면 창별 RMS 차이는 `1e−6` 이하였다. 390px와 1440px의 프리셋·Studio·모듈 화면 캡처는 `check-studio.py --screenshots .wrangler/m7-studio-evidence`로 재현할 수 있다.

### 신호·DSP

| 기준 | 관측 | 증거 |
|---|---|---|
| DSP-001, 003, 004 | 48kHz 440Hz PCM, VCA 배율과 절대 CV, 좌우 패닝·폭·라우팅 검사 | [기본 PCM](../tests/audio/basic-render.js), [CV 브리지](../tests/audio/parameter-routing.js) |
| DSP-002, 006, 010, 011 | 블록 경계의 트리거와 S/H, 실제 프레임 길이와 빈 입력, 35개 실행 어댑터의 정지·재시작 | [Worklet 경계 시험](../tests/dsp/worklet-timing.js), [제어 모듈 브라우저 시험](../tests/integration/check-control-modules.py) |
| DSP-005, 009 | 음계·동률·경계, 시드와 1,000개 생성형 이벤트의 반복 | [음계 시험](../tests/music/music.test.mjs), [생성형 브라우저 시험](../tests/audio/generative-render.js) |
| DSP-007, 008 | All-pass 기준 임펄스와 주파수 응답, 링 랩 및 40프레임 피드백 | [딜레이 시험](../tests/dsp/advanced-delay.test.mjs), [고급 브라우저 시험](../tests/audio/advanced-render.js) |
| DSP-012 | Chrome·Edge·Firefox에서 컴프레서와 리미터의 억제 기준·릴리스·스테레오 연동을 확인했다. 48kHz 임펄스에서 컴프레서 0프레임, 네이티브 리미터 288프레임(6ms)의 지연을 관측했다. | [다이내믹스 시험](../tests/integration/dynamics.js) |

리미터의 억제 기준을 −6dB로 설정했다. 임펄스·440Hz 사각파·55Hz 서브베이스의 독립 FFmpeg true peak는 차례로 Chrome·Edge에서 −1.2/0.0/−0.8dBTP, Firefox에서 −8.3/−12.2/−1.9dBTP였다. 이 차이는 브라우저 네이티브 다이내믹스의 관측값이다. 인스펙터는 이 설정을 **억제 기준**으로 표시한다.

Wavefolder 4×는 48kHz의 5.1kHz 고정 시험에서 1×보다 기음과 허용 고조파 밖 전력을 20.35dB 낮췄다. 17.9kHz에서 25% 듀티 펄스는 DC를 제외한 잔여 성분이 기음 대비 Chrome −2.01dBc, Firefox −3.36dBc였다. 정확한 시험 조건과 모듈별 남은 스윕은 [모듈 수락표](module-implementation-matrix.md)에 있다.

### 브라우저

| 환경 | 관측 결과 |
|---|---|
| Chrome 158.0.8127.89 / Windows | 파일 편집, 재생, 제어 Worklet, 샘플, 실시간 녹음, WAV와 프리셋 30개 왕복 |
| Edge 158.0.4370.45 / Windows | 파일 편집, 재생, 제어 Worklet, 샘플, 실시간 녹음과 WAV 회귀 |
| Firefox 155.0 / Windows | 파일 편집, 재생, 제어 Worklet, 샘플, 실시간 녹음, WAV와 프리셋 30개 왕복. 네이티브 파형·일부 이펙트의 중간 변경은 오프라인 재생 제약이 있다. |
| Playwright WebKit 26.0 / Windows | 이 빌드에는 `AudioContext`가 제공되지 않았다. localhost에서 편집과 JSON 저장, 오디오 제한 안내를 확인했다. 이 환경의 `file://` 탐색은 내부 오류가 발생했다. |
| macOS Safari·iOS Safari·Android Chrome | 실기기 오디오 및 중단 복구 시험 대기 |

Windows Playwright WebKit과 Apple 기기의 Safari 결과는 따로 판정한다. [Playwright 브라우저 안내](https://playwright.dev/python/docs/browsers)

### 프리셋·파일·성능

- Chrome과 Firefox에서 각각 공장 프리셋 30개의 Studio JSON 저장·복원과 샘플 누락·연결을 확인했다. 프리셋마다 12초 곡과 2초 잔향을 렌더해 24kHz PCM24 스테레오 336,000프레임을 외부 디코더로 확인했다. 두 브라우저의 최고 true peak는 −28.0dBTP였다. 매크로는 각 범위의 저장 변경과 네 매크로를 함께 조정했을 때의 PCM 변화를 검증했다. 개별 청감과 권장 길이 전체의 잔향은 [프리셋 청취 노트](preset-listening-notes.md)에 남아 있다.
- M6의 48kHz 60초+1.25초 WAV, 포맷 세 종류와 독립 디코딩, 실시간 간편 녹음과 PCM 탭, 렌더 취소를 브라우저 회귀 시험에 유지한다. 10분 WAV와 메모리 관측은 [M6 검증 기록](STATUS.md#m6-검증-기록)에 있다.
- 실제 프리셋 전환 100회와 미연결 Ladder Filter의 추가·삭제 500회를 Chrome에서 완료했다. 13노드 대표 패치에서 출력 Worklet의 연속 60분을 관측하고 마지막 49.832초를 PCM16으로 녹음해 독립 디코딩했다. 별도 60초 브라우저 출력 통계에서는 언더런 2회가 보고됐다. [성능 시험](performance-validation.md)
- 새 폴더에 ZIP을 추출해 Edge로 `index.html`의 오프라인 패치 편집과 JSON을 확인했다. 로컬 Workers의 CSP가 적용된 브라우저에서 Worklet 재생·정지와 48kHz 240,000프레임 WAV를 검증했다. [빌드 재현](release-notes.md#배포-파일과-재현)

공개 v1의 완전 검증에는 모듈별 남은 DSP 경계, 프리셋의 청취 승인, 플랫폼과 물리 출력 장치 검증이 남아 있다. 현재 증거로 **M7 통합 검증 베타**로 판정한다. [릴리스 노트](release-notes.md) · [알려진 제약](known-limitations.md)
