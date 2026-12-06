# 실제 구현 상태

갱신일 **2026-12-06 (Asia/Seoul)** · 로컬·공개 DAW6 P0–P2 · 패치 `1.0.0` · 곡 `1.3.0`

현재 단계와 다음 작업은 [plan.md](../plan.md)에서 확인한다.

## DAW6 공개 배포

- **배포.** 2026-12-06 22:23:30 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `5cb68dfa-ab05-4acd-93d8-7bd24d030a9c`, 버전 `03e4d5a1-71ec-4871-a902-c2554ab10172`이 공개 트래픽 100%를 처리한다. 직전 버전은 `616c9041-629a-4d84-9056-d8635a227be3`이다. [배포 소스](https://github.com/Protocol314/FORMANT-Modular/commit/4550343f106d38a38d05dab0bb626bc61983ee15) · [공개 앱](https://formant-modular.jtech-co.workers.dev/)
- **공개 자산.** 배포 전 자동 검사에서 중간 이상 항목과 런타임 의존성 권고는 각각 0건이었다. 배포 후 HTTPS 브라우저 자산 53개의 SHA-256, CSP·HSTS·MIME·프레임·Referrer Policy·`noindex`, 쿼리를 보존하는 HTTPS 308과 Orbit 원본을 포함한 내부 경로 다섯 곳의 404를 확인했다.
- **테이크와 복구.** 공개 Orbit 5–8마디에서 노트·랙 PCM 각각 세 번을 녹음하며 4트랙 유지, 비교·채택, 이력을 확인했다. 선택 구간 PCM의 기준 대비 차이와 검사한 구간 밖 차이는 각각 0이었다. 강제 종료 검사 중 Windows Edge가 전용 프로필 캐시 잠금을 유지해 재실행이 중단됐다. 별도 노트·랙 PCM 각 한 번 회차에서는 전용 Edge를 정상 종료하고 새 프로세스로 열어 곡, 두 채택 선택, 이력과 내장 WAV 두 개의 SHA-256을 복원했다. [브라우저 시험](../tests/integration/check-daw6-takes.py)
- **재생과 배치.** 음소거 Edge `158.0.4370.61`에서 재생 중 이름 변경, 각 편집의 실행 취소·다시 실행, 양자화와 같은 트랙의 5→6마디 이동을 확인했다. 루프 4회의 플레이헤드 표본 1,314개와 PCM 블록 8,656개를 대조했다. 브라우저의 중복 프레임 표기 3개를 실제 콜백 길이와 앞뒤 프레임으로 보정한 뒤 프레임 불연속 0건을 확인했다. 다른 트랙으로 이동·복사, 미리보기, 120틱 방향키 이동, 한 단계 실행 취소도 통과했다. [공개 검증과 재현 명령](../plan.md#daw6-공개-배포-검증)
- **구간 출력.** 공개 페이지에서 받은 9–16마디 ZIP에는 48 kHz 스테레오 Float32 WAV 6개가 공통 시작점과 1,217,143프레임 길이로 들어 있었다. 드라이 4개와 리턴 합산의 마스터 대비 최대 오차는 `6.89e−8`이었다. 전곡과의 음악 구간 대조, 별도의 컷오프 기준과 2.5초 잔향 대조를 통과했다. [브라우저 시험](../tests/integration/check-daw6-context-export.py)

## DAW6 P2 전곡 문맥 구간 출력

- **전곡 대조.** 음소거 Edge에서 Orbit of Afterglow의 9–16마디 WAV를 전곡 오프셋 1,097,143프레임부터 이어지는 1,097,143프레임과 대조했다. 최대 오차는 마스터 `5.96e−8`, 리턴 `3.73e−8`이며 드라이 네 개는 샘플 단위로 일치했다. 9마디 전 오디오만 사용한 검사의 첫 프레임 리턴은 `0.0013945`, 드라이 피크는 `0`이었다. [음소거 Edge 검사](../tests/integration/check-daw6-context-export.py)
- **잔향과 ZIP.** 16마디에서 새 입력을 끊은 별도 곡으로부터 렌더한 120,000프레임은 여섯 파일 모두 일치했다. ZIP의 WAV 여섯 개는 모두 같은 시작점의 48 kHz 스테레오 Float32·1,217,143프레임이며, 드라이와 리턴의 합산 오차는 `6.71e−8`이었다. [컷오프와 프레임 결정](adr/016-daw6-contextual-range-export.md)
- **회귀.** 음소거 Edge에서 템포 전환이 있는 페이드 중간의 컷을 전곡과 대조한 최대 오차는 `0`이었다. 랙 캡처, 채널 지연 보상, 정수 WAV 클리핑 승인·취소, 9–16마디 ZIP, 강제 재시작 뒤 테이크 채택과 내장 WAV의 복원을 확인했다. `FORMANT_LONG_DSP=1`로 설계 검사 300건과 Node 시험 199건이 통과했다.

## DAW6 P1 타임라인 배치

- **이동과 복사.** 음소거 Edge에서 Orbit of Afterglow의 Glass lead 7,680틱 클립을 Tidal bass 9,600틱으로 옮겼다. 드롭 전에 대상 레인·위치·모드를 확인했고, 한 번의 실행 취소로 원래 편곡을 복원했다. Alt 복사는 11,520틱에 새 ID를 부여하고 원본을 보존했다. 오디오 트랙 사이 복사본은 같은 WAV를 참조했으며 원본 SHA-256과 곡 파일이 일치했다. [브라우저 검사](../tests/integration/check-daw6-timeline-placement.py)
- **키보드와 취소.** 24마디·1,440px에서 좌우 방향키로 120틱씩 옮겼고, 이동 뒤에도 클립 초점이 유지됐다. Alt를 놓거나 다시 누르면 위치가 고정된 상태에서 미리보기 모드가 바뀌었다. 비호환 드롭과 Escape 취소는 이력에 항목을 추가하지 않았다. [배치 방식](adr/015-daw6-timeline-placement.md)
- **회귀.** 음소거 Edge에서 같은 트랙의 재생 중 편집, 내장 WAV가 포함된 32마디 곡 저장과 다시 열기, `file://`의 프리셋 31개를 확인했다. 재생 시험에서 프레임 표기가 한 블록 늦었다가 즉시 복귀한 두 건을 별도 집계했고, 플레이헤드와 패드 PCM 검사를 통과했다. `FORMANT_LONG_DSP=1`로 설계 검사 300건과 Node 시험 199건이 통과했다. [Chromium의 Worklet 프레임 표기 갱신](https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/modules/webaudio/base_audio_context.cc)

## DAW6 P1 재생 중 편집과 이력

- **편집과 이력.** 음소거 Edge의 Orbit of Afterglow 5–6마디 루프에서 곡·클립 이름, Glass lead 노트 양자화와 클립 5→6마디 드래그의 편집·실행 취소·다시 실행을 검증했다. 4회 반복 동안 재생 상태와 믹서 1개가 유지됐다. [브라우저 검사](../tests/integration/check-daw6-live-editing.py)
- **오디오 시계와 신호.** 플레이헤드 표본 1,361개의 인접 진행 오차는 최대 1.81틱이었다. 오디오 블록 8,688개는 연속이었고, 편집 전 활성 패드 비교 구간 126개와 각 편집 동작 전후 12곳에서 신호가 이어졌다. 양자화 직후 다음 반복의 리드 온셋은 5마디 기준 53.33틱에서 1.62틱으로 바뀌었다. 경계 147.9ms 전에 클립 이동을 다시 실행한 직후에는 다음 반복의 1,921.10틱에서 리드가 시작했다. [예약 방식과 경계 처리](adr/014-daw6-live-arrangement-edits.md)
- **선형 재생과 일시 정지.** 음소거 Edge에서 루프를 끄고 리드 클립을 5→6마디로 이동하며 패드와 플레이헤드가 이어지는지 확인했다. 일시 정지 중에는 실행 취소·다시 실행 뒤에도 위치가 7,918.54틱이었고, 재개 후 플레이헤드가 전진하며 복원된 리드 신호가 돌아왔다.
- **회귀.** 음소거 Edge에서 DAW3 선형 녹음·오토메이션, DAW4 마스터·스템 WAV 시작점, DAW6 P0 테이크 6개와 강제 재시작 후 내장 WAV 4개의 SHA-256 복원을 확인했다. `FORMANT_LONG_DSP=1`로 설계 검사 300건과 Node 시험 196건이 통과했다.

## DAW6 P0 트랙 내 테이크

- **녹음.** 음소거 Edge에서 Orbit of Afterglow의 5–8마디를 리드 노트와 베이스 랙 PCM으로 각각 3회 녹음했다. 모든 테이크는 7,680틱에서 시작해 7,680틱이었고 편곡은 4트랙을 유지했다. 세 PCM16 스테레오 WAV는 각각 48 kHz·548,572프레임이었다. [테이크 브라우저 검사](../tests/integration/check-daw6-takes.py)
- **비교와 채택.** 비교는 다른 트랙의 출력을 유지하고 곡의 채택 상태를 바꾸지 않았다. 채택한 두 트랙의 구간 PCM은 각각 동일한 일반 노트·PCM 클립의 기준 렌더와 최대 차이 0이었다. 구간 밖 베이스는 양 경계의 20ms를 뺀 검사 범위에서 최대 차이 0이었다.
- **복구와 이관.** 브라우저를 강제 재시작해 두 채택 선택과 내장 WAV 4개의 SHA-256을 복원했고 실행 취소·다시 실행 이력이 이어졌다. 곡 `1.3.0`은 기존 `1.0.0`–`1.2.0` 곡의 편곡·믹스·자산을 이관한다. [테이크 저장 방식](adr/013-daw6-in-track-takes.md)
- **회귀.** 음소거 Edge에서 선형 녹음, 곡 복구, 카운트인·양자화·트림, 믹서·스템 정렬, 9–16마디 ZIP과 클리핑 경고, 32마디 편곡과 오프라인 프리셋 31개를 확인했다. `FORMANT_LONG_DSP=1`로 설계 검사 300건과 Node 시험 196건이 통과했다.

## DAW5 공개 배포

- **배포.** 2026-12-06 18:12:05 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 `formant-modular` 워커를 갱신했다. 배포 ID는 `b08bb579-8321-4a68-8553-30408638f25b`이며 버전 `616c9041-629a-4d84-9056-d8635a227be3`에 트래픽 100%를 할당했다. 직전 버전은 `0a6bbd87-9de8-49a7-934f-671142f14188`이다. [배포 소스](https://github.com/Protocol314/FORMANT-Modular/commit/553c3011186364edfd4832f416b77c700c017241) · [공개 앱](https://formant-modular.jtech-co.workers.dev/)
- **공개 자산.** 브라우저 파일 53개를 HTTPS 응답에서 받아 스테이징 SHA-256과 대조했다. 공개 페이지의 CSP, HSTS, 프레임 차단, MIME 스니핑 차단, Referrer Policy, `noindex`를 확인했다. 환경 파일, 내부 문서·테스트, Orbit 로컬 경로를 포함한 5개 요청은 404였다.
- **곡 복구.** 음소거 Edge에서 〈Orbit of Afterglow〉에 노트·PCM 테이크를 추가하고 브라우저를 강제 재시작했다. 곡과 WAV 2개의 SHA-256이 같았으며 삭제한 트랙을 재시작 후 Undo로 복구했을 때 8 kHz 스템 91,428프레임이 삭제 전 PCM과 일치했다. 다시 실행 이력도 재시작을 거쳐 유지됐다. [복구 검사](../tests/integration/check-daw5-recovery.py)
- **루프 녹음.** 음소거 Edge `158.0.4370.61`에서 Orbit의 5–8마디 노트·랙 PCM을 각각 두 번 녹음했다. 시작과 길이는 각각 7,680틱이었고 랙 WAV의 길이는 모두 48 kHz 스테레오 PCM16·548,572프레임이었다. 이전 테이크 음소거와 Undo/Redo, 카운트인 취소를 확인했다. 모니터에서 클릭을 감지한 무음 랙 검사의 WAV 피크는 0이었다. [루프 녹음 검사](../tests/integration/check-daw5-loop-editing.py)
- **구간 스템.** 9–16마디와 2.5초 잔향의 마스터·드라이 3개·리턴 WAV를 ZIP 하나로 내려받았다. ZIP CRC와 48 kHz 스테레오 Float32·1,217,143프레임을 확인했다. 스템 합과 마스터의 최대 차이는 `7.310882210731506e−8`이었다. [스템 검사](../tests/integration/check-daw5-delivery.py)

## DAW5 P1 믹스 계측과 납품

- **미터.** 음소거 Edge에서 Orbit of Afterglow를 9마디부터 재생해 활성 채널 3개와 리턴 A의 신호를 측정했다. 패드 음소거 시 해당 채널이 무음으로 감쇠했다. 과입력 시험에서 모니터 가드 이전 마스터 피크 약 2.251과 청취 경로의 피크 약 0.631을 관측했다.
- **인코딩 경고.** 9–16마디와 잔향 2.5초의 마스터 Float PCM에서 피크 +8.33 dBFS와 풀스케일 초과 샘플 224,202개를 확인했다. 취소한 작업은 인코딩 0회·다운로드 0개였고, 승인한 작업은 PCM16 WAV를 저장했다.
- **선택 구간 묶음.** 같은 범위의 48 kHz Float32 스테레오 마스터, 드라이 3개와 리턴 WAV를 ZIP 하나로 받았다. 브라우저가 렌더에 전달한 시작·끝은 15,360–30,720틱이며, WAV는 모두 1,217,143프레임이었다. 드라이와 리턴을 더했을 때 마스터와의 최대 차이는 두 실행에서 `7.45e−8`, `1.12e−7`이었고, 잔향 구간 리턴 피크는 약 0.03077이었다. [Orbit 브라우저 검사](../tests/integration/check-daw5-delivery.py)
- **회귀.** 전곡 개별 WAV 정렬, 강제 재시작 복구, 선형 녹음과 4마디 재테이크, 양자화·트림, 32마디 편곡과 오프라인 프리셋 31개를 음소거 Edge에서 다시 확인했다. 설계 검사 300건과 `FORMANT_LONG_DSP=1`의 Node 시험 193건이 통과했다.

## DAW5 P1 루프 녹음과 편집

- **실곡 재테이크.** 음소거 Edge에서 Orbit of Afterglow의 5–8마디에 노트와 랙 PCM을 각각 두 번 녹음했다. 각 클립의 시작과 길이는 7,680틱이었다. 랙 WAV는 모두 48 kHz PCM16 스테레오, 548,572프레임이었다. 최신 테이크를 추가하면 이전 같은 구간의 테이크가 음소거되며, Undo로 이 동작을 함께 되돌렸다. 4마디가 아닌 범위와 카운트인 중 취소를 확인했다.
- **카운트인.** 출력 모니터에서 카운트인을 감지했다. 별도로 같은 곡의 무음 랙을 녹음하자 WAV 548,572프레임의 최대 진폭이 0이었다. Worklet 검사는 서로 다른 블록 크기에서 지정한 정수 프레임부터 녹음이 시작되고 끝남을 확인했다.
- **편집.** 노트 네 음을 한 번에 120틱 격자로 맞추고 Undo/Redo를 확인했다. 파형을 이용한 트림 후 원본 SHA-256은 유지됐으며 남긴 구간의 PCM 오차와 제거한 구간의 최대 진폭은 모두 0이었다. 클립 이름 변경 중에도 재생 위치가 진행됐다. [Orbit 브라우저 검사](../tests/integration/check-daw5-loop-editing.py)
- **회귀.** 강제 재시작 복구와 Undo/Redo, 선형 노트·PCM 테이크, 간편 녹음, 마스터·스템 정렬, 32마디 편곡, 오프라인 프리셋 31개를 확인했다. 설계 검사 300건과 `FORMANT_LONG_DSP=1`의 Node 시험 188건이 통과했다.

## DAW5 P0 곡 자동 복구와 편곡 이력

- IndexedDB에 현재 곡과 최대 20개 편집 이력을 합계 96 MiB 이내로 저장한다. 같은 오디오 원본은 SHA-256으로 참조하고 한 번 저장한다. 저장 오류와 다른 탭의 최신 복구본은 상태로 알리며 수동 JSON 저장을 사용할 수 있다. [ADR 010](adr/010-daw5-song-recovery.md)
- Orbit of Afterglow에 노트·PCM 테이크를 추가하고 마스터 레벨을 8.25 dB로 바꿨다. 음소거 Edge 프로세스의 강제 종료와 재시작으로 곡과 내장 WAV SHA-256 2개를 확인했다. 오디오 트랙 삭제를 저장한 뒤 다시 강제 종료했다. 재시작 후 Undo에서 곡 전체가 돌아왔고, 복구 스템의 8 kHz PCM 91,428프레임은 삭제 전과 일치했다. Redo, 이력 분기, 탭 간 충돌, 해시가 달라진 복구본 거절을 확인했다. [DAW5 복구 검사](../tests/integration/check-daw5-recovery.py)
- Undo를 저장한 뒤 다시 시작해도 Redo가 동작했다. 음소거 브라우저에서 32마디 편곡, DAW3 노트·PCM 테이크, DAW4 WAV 정렬, `file://`의 랙·프리셋 편집을 회귀 확인했다. 설계 검사 300건과 `FORMANT_LONG_DSP=1`의 Node 시험 185건이 통과했다.

## DAW4 믹스와 스템

- **실곡 제작 · Orbit of Afterglow.** 2026-12-06에 음소거 Edge에서 84 BPM·24마디 곡을 세 랙과 한 오디오 트랙으로 완성했다. 건반으로 녹음한 리드 네 음을 피아노롤에서 편집했고, 실시간 랙 PCM 274,559프레임을 분할·반복해 사용했다. 새 브라우저 세션에서 곡을 복원했을 때 믹스와 내장 PCM의 SHA-256이 일치했다.
- **실곡 내보내기.** 마스터·드라이 스템 4개·리턴은 모두 48 kHz 스테레오 PCM24, 3,411,429프레임(71.071초)이었다. 마스터는 −17.66 LUFS, −5.05 dBTP였으며 한계값에 닿은 샘플은 없었다. 다운로드 WAV를 같은 첫 프레임에 맞춰 합산했을 때 마스터와의 최대 오차는 2 LSB였다. 곡 제작에서 드러난 복구, 루프 테이크, 클리핑 경고와 스템 저장의 한계는 [DAW5 우선순위](../plan.md#daw5-우선순위와-검증-기준)에 기록했다.
- **믹서와 지연.** 트랙별 레벨·팬·뮤트·솔로, 포스트페이더 센드, 공유 리버브 리턴과 마스터 트림을 연결했다. 48 kHz 테스트의 실제 지연 0·240·144프레임에 각각 240·0·96프레임을 보상했다. 44.1 kHz에서는 실제 리미터 지연 221프레임을 포함한 별도 테스트의 파형을 같은 프레임에 맞췄다.
- **음소거 WAV 검증.** Edge와 Firefox에서 48 kHz PCM16 스테레오 마스터·드라이 스템 3개·리턴 WAV를 내려받았다. 길이는 모두 360,000프레임이고 마스터와 드라이의 첫 트랜지언트는 0 기준 300,013프레임이었다. 같은 클립의 시작 틱부터 렌더하면 온셋은 13프레임이었다. 인코딩 전 마스터와 드라이 3개·리턴 합의 최대 오차는 약 `2.1e−8`이었으며, 리턴에서 곡 끝 이후 잔향을 확인했다. 음소거 Edge의 실시간 테스트에서는 솔로 후 선택 트랙을 뮤트했을 때 RMS가 0이 됐고, 복구 후 다음 루프에서 약 0.200을 유지했다. [DAW4 브라우저 검사](../tests/integration/check-mix.py)
- **회귀.** 믹스가 포함된 곡을 저장·복원했고 DAW2·DAW3 이관을 확인했다. 기존 32마디 편곡 496,000프레임, 녹음과 랙 캡처, 오프라인 프리셋 31개와 3개 화면 폭의 랙 조작을 다시 확인했다. `FORMANT_LONG_DSP=1`에서 설계 검사 300건과 Node 시험 182건이 통과했다. [DAW4 사용 안내](milestones/DAW4-mix-and-stems.md)
- **공개 배포.** GitHub `main`에 `748d32b`를 푸시한 뒤 2026-12-06 15:46:06 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID는 `1db3eb3d-ecc3-42c6-bdba-5d014672bdee`이며 버전 `0a6bbd87-9de8-49a7-934f-671142f14188`에 트래픽 100%를 할당했다. 음소거 Edge에서 WAV 5개를 다운로드해 로컬과 같은 길이·온셋을 다시 확인했다. 공개 자산 7개의 SHA-256은 로컬과 일치했고, 환경·내부 문서·테스트 경로 4개는 404였다. [GitHub 커밋](https://github.com/Protocol314/FORMANT-Modular/commit/748d32bc43b8ab9ab60b2362ed6f991be6c6de2e) · [공개 앱](https://formant-modular.jtech-co.workers.dev/)

## DAW3 녹음과 편곡

- **테이크.** 음소거 Edge에서 랙의 건반 노트를 피아노롤 클립으로 녹음했다. 실시간 랙 PCM 테이크와 오프라인 캡처를 WAV로 삽입해 디코딩하고 출력 신호를 확인했다. Fractal Steps의 8초 캡처 두 개는 PCM 차이가 0이었다. [DAW3 브라우저 검사](../tests/integration/check-daw3.py)
- **편집과 타이밍.** 음소거 Edge와 Firefox에서 120→60 BPM을 지나는 페이드를 비교했다. Edge에서 중간 렌더의 최대 PCM 차이는 약 `1.05e−7`, 페이드 안에서 분할한 뒤의 차이는 약 `7.5e−8`이었고 Firefox 두 비교는 0이었다. +12 dB 랙 오토메이션은 오프라인에서 약 3.981배의 진폭을 냈다. 라이브 탐색에서도 두 브라우저의 RMS가 약 0.0114에서 0.0440–0.0452로 바뀌었다.
- **호환.** 음소거 Edge에서 곡과 WAV 원본을 저장·복원하고 DAW2 형식을 이관했다. 기존 32마디 곡 렌더, 오프라인 프리셋과 패치 JSON, 기존 PCM·간편 녹음과 취소를 확인했다. `FORMANT_LONG_DSP=1`로 설계 검사 300건, Node 시험 180건이 통과했다. [DAW3 사용 안내](milestones/DAW3-recording-editing.md)

## DAW2 트랙과 편곡

- **32마디.** 음소거 Edge에서 두 랙을 추가하고 피아노롤로 노트를 입력했다. 첫 랙을 기존 Studio에서 수정한 뒤 복귀해 해당 트랙만 바뀌는 것을 확인했다. 오디오 클립 원본이 포함된 곡 파일을 저장·복원했고, 해시가 틀린 파일을 거절하면서 열린 곡을 유지했다. [편곡 브라우저 검사](../tests/integration/check-arrangement.py)
- **재생.** 17마디에서 120→96 BPM과 4/4→3/4로 바뀌는 곡의 8 kHz 렌더는 62초·496,000프레임이었다. 두 랙의 노트와 오디오 클립 구간에 PCM이 있었고, 검사한 네 무음 구간의 RMS는 0이었다. 음소거 브라우저에서 루프, 일시 정지·재개, 탐색과 정지를 확인했다.
- **호환.** Edge에서 기존 오프라인 프리셋 편집, 패치 JSON 왕복, 화면 폭 320·390·1440px의 케이블 끝점 462개와 키보드·터치 조작을 확인했다. `FORMANT_LONG_DSP=1`로 설계 검증 300건과 Node 시험 176건이 통과했다. 곡과 패치의 버전은 별개이며 기존 패치 스키마는 유지한다. [DAW2 사용 안내와 범위](milestones/DAW2-arrangement.md)

## DAW1 Eurorack 랙

- **패널.** VCO의 파형 도식과 로그 튜닝, ADSR의 단계별 노브, 믹서의 채널 페이더와 시퀀서의 저장 패턴을 전면 패널에 표시한다. Constant와 Map의 단위를 바꾸면 잭 설명에 반영된다.
- **배선.** 잭 드래그·스냅과 클릭·키보드 연결을 지원한다. 재배선은 기존 케이블 ID를 보존하며 후보 그래프 검증 후 적용한다. 음소거 Edge `158.0.4370.61`에서 320·390·1440px의 잭 끝점 462개와 모듈 이동, 점유 잭 거절, 양단 재연결, Undo/Redo, 390px 터치 에뮬레이션을 검증했다. [브라우저 랙 검사](../tests/integration/check-rack.py)
- **PCM.** Edge와 Firefox `159.0`에서 0 V와 +1 V의 피치가 각각 약 261.626 Hz와 523.251 Hz였고, 440 Hz 반송파의 +1 V 선형 FM은 540.000 Hz였다. 모노 VCO에 의한 FM 측대역과 2.5 V→VCA 변환을 확인했다. 1.99 V는 ADSR/VCA에서 무음, 2 V는 RMS 0.176777이었다. Worklet 경계를 가로지르는 게이트는 예상 프레임 127·256·300에서 전환됐다. 음소거 Edge의 Studio에서 잭을 연결하고 재생 중 Constant 값을 0 V에서 +1 V로 바꿨을 때도 스코프가 같은 두 음높이를 측정했다. [브라우저 전압 검사](../tests/audio/parameter-routing.js)
- **호환.** Edge와 Firefox에서 오프라인 `file:` 편집과 패치 JSON 왕복을 확인했다. Edge에서 프리셋 31개의 JSON 왕복, 반복 PCM, 매크로 목표 124건, FFmpeg WAV 디코딩과 대표 패치의 재생·정지를 통과했다. `FORMANT_LONG_DSP=1`로 설계 300건과 Node 시험 170건이 통과했다. 패치 스키마 구조는 `1.0.0`이다. `volts`와 새 FM 잭을 쓴 패치는 DAW1 지원 빌드에서 연다.

곡 타임라인은 [DAW 확장 계획](../plan.md), 물리 CV 장치 검증은 [설계 기준](modular-daw-roadmap.md#음향-품질과-성능)에 있다. [DAW1 계약과 조작 예제](milestones/DAW1-eurorack-rack.md)

## M7 베타 전달 상태

**M7 통합 검증 베타.** 72종 실행 모듈과 공장 프리셋 31개를 제공한다. 공개 베타에 Quiet Architecture · Piano, 프리셋별 청취 레벨, 라이브 플레이어와 랙 배선 수정이 적용됐다. 연속 재생 버퍼를 늘려 Fractal Steps의 출력 언더런을 줄였다. 모듈별 남은 음향 경계·직접 청취와 실제 Safari·모바일 검증은 정식 v1 판정에 남아 있다. [공개 베타](https://formant-modular.jtech-co.workers.dev/)

| 영역 | 상태 | 근거 / 다음 작업 |
|---|---|---|
| 프리셋 첫 화면, Studio, Modules | M0 브라우저 검증 완료 | Chrome에서 320~1440px 여섯 가지 화면 폭과 캡처, 키보드·마우스 입력 검사 |
| 72종 카탈로그와 상세 명세 | 제공 | 유일 ID·기본 파라미터·입출력·단위·분류 검사 |
| 31개 프리셋 | 컴파일 검증 완료 | JSON/JS/example 일치, 전체 그래프의 결정적 실행 계획 생성 |
| 배선·파라미터·매크로 모델 | M1 구현 | 카탈로그·포트·단위·채널·범위·순환·충돌 검증, 모델 편집 명령 |
| JSON 저장/불러오기·자동 복구 | M1 브라우저 검증 완료 | 오프라인 Chrome의 파일 선택·다운로드·재실행 복원, 실패 시 패치와 이력 유지 |
| JSON Schema와 의미 검증의 불러오기 통합 | M1 완료 | 구조·의미 검증 → 분리된 패치 스냅샷 → 그래프 계획 → 편집기 교체 |
| node.state·asset·performance 검증 | M1 완료 | 모듈별 저장 상태, 렌더 설정, 자산 ID·참조·메타데이터 검증 |
| Tone.js 의존성·실제 AudioContext | M2 완료 | Tone.js 15.1.22 고정, 사용자 동작 시작, 그래프 교체·정지·음소거·해제 |
| 기본 모듈 오디오 처리 | M2 완료 | 27종 경로의 실제 PCM 확인, 컴프레서 AudioWorklet 포함 |
| 엔벌로프·오디오 레이트 CV·신호 연산 | M3 완료 | 22종의 독립 Worklet 커널과 샘플 단위 게이트. CV의 단위 변환 및 네 가지 적용 모드 검증. |
| 클록·시퀀서·생성형 타이밍 | M4 구현·자동 검증 완료 | 모듈 13종, 브라우저 Worklet 이벤트 1,000개 재현, 건반 입력과 프리셋 12개 PCM 확인 |
| 고급 DSP·샘플 단위 피드백 | M5 구현·자동 검증 완료 | 모듈 8종과 프리셋 15개 추가. 컴파일 제약, 단일 Worklet의 40프레임 반복, 최대 피드백 장기 시험 |
| 샘플 파일 | M6 구현 | 디코딩, SHA-256, IndexedDB, 파형과 원본 재연결 |
| 오프라인 PCM·WAV | M6 검증 완료 | 한 컨텍스트에서 곡과 잔향 최대 600초, PCM 16·24비트와 Float32 |
| 실시간 녹음 | M6 검증 완료 | MediaRecorder 실제 MIME 저장, 샘플 프레임 PCM 탭과 인코딩 Worker |
| 성능·음질·브라우저 호환성 | M7 베타 검증 | Windows Chrome·Edge·Firefox 회귀, 실시간 출력 및 메모리 측정. 실제 Safari와 청취 검증 대기 |

## 단계별 진행 상태

| 단계 | 현재 상태 | 완료 조건의 요점 |
|---|---|---|
| M0 | 완료 | 구조 검사와 Windows 실브라우저 수락 시험 통과 |
| M1 | 완료 | 프리셋 30개 컴파일, 잘못된 파일 16종 거절과 패치·이력 보존 |
| M2 | 완료 | 기본 27종 PCM, 예제 재생·정지·긴급 음소거, 실브라우저 그래프 100회 교체 |
| M3 | 완료 | 22종 변조·연산, CV 모드, 블록 경계 트리거, 기존 프리셋 3개 재생 |
| M4 | 구현·자동 검증 완료, 청취 평가 대기 | 13종 생성형·시퀀싱, 시드와 이벤트 재현성, 장르별 청취 평가 |
| M5 | 구현·자동 검증 완료, 청취 평가 대기 | 고급 8종, 안정성·지연·피드백과 장르별 청취 평가 |
| M6 | 완료 | 샘플·그래뉼러 2종, 자산·연주 복원, 독립 WAV 디코딩과 장시간 렌더 |
| M7 | 베타 · v1 수락 보류 | 72종 동작 증거, 프리셋 30종 왕복, 브라우저·성능·패키지 검증 |

## M7 검증 기록

### 모듈과 편집

- 런타임에서 지원하는 모듈 72개를 [수락표](module-implementation-matrix.md)에 매핑했다. 카탈로그 파라미터 212개의 모델 범위·선택지를 검사했다. Chrome과 Firefox의 실제 Studio에서 모듈 72종을 추가하고 레이블과 파라미터 편집 후 삭제했다.
- Chrome과 Firefox에서 제어·음악 Worklet 35종의 출력과 정지·재시작을 검사했다. Scope와 Spectrum을 선택하면 실제 입력을 관측한다. 브라우저 시험에서는 440Hz와 1,000Hz 입력을 한 FFT bin 이내로 표시했다.
- 전문가 경로에서 CV 입출력 범위·곡선, 케이블 삭제·실행 취소, 랙 좌표, 프로젝트 시드와 JSON 왕복을 검증했다. 음계·시드·밀도가 바뀐 생성형 패치를 저장하고 다시 열어 PCM을 비교했다. 저장이 가득 찬 환경과 오래 걸리는 JSON 불러오기에서도 현재 작업을 보존했다. 다섯 화면 폭의 세 화면과 대표 대비 6쌍을 검증했다. [Studio 결과](08-qa-acceptance.md#구조ui와-저장)

### 브라우저·프리셋·저장

- Windows Chrome `158.0.8127.89`, Edge `158.0.4370.45`, Firefox `155.0`에서 편집·재생·PCM과 M6 저장 회귀를 시험했다. Playwright WebKit `26.0`의 Windows 빌드에서는 Web Audio 제한 안내와 localhost JSON 편집·저장을 확인했다. 실제 Safari·모바일과 스크린리더는 별도 시험 대상이다. [브라우저별 결과](08-qa-acceptance.md#브라우저)
- Chrome과 Firefox는 프리셋 30개씩의 JSON과 WAV 왕복을 완료했다. 프리셋마다 12초 곡과 2초 잔향을 24kHz 스테레오 PCM24로 내보내 336,000프레임을 독립 디코딩했다. 같은 환경과 시드의 최대 PCM 편차는 Chrome `3.26e−9`, Firefox `0`이었다. 각 매크로의 경곗값 120개와 네 매크로를 함께 바꿨을 때의 PCM 차이를 확인했다. 직접 청취 승인과 권장 길이 전체의 잔향은 별도 평가한다. [프리셋별 음량과 시각](preset-listening-notes.md)

### 성능과 재현

- Chrome에서 100회 프리셋 전환과 미연결 Ladder Filter의 추가·삭제 500회를 검증했다. 프리셋은 100번 교체되고 미연결 모듈 편집 중 재생 그래프 재생성은 0번이었다. 작업 뒤 그래프·어댑터·컨텍스트 카운터는 0이었다. [성능 측정](performance-validation.md)
- Shimmer Reverb와 Granular Cloud가 있는 13노드 패치를 Chrome에서 48kHz로 연속 재생했다. 벽시계 3,634.578초 동안 오디오 출력 Worklet의 **172,800,000프레임(60분)**을 관측했고 프레임 간격 이상·무음 블록·비유한 샘플은 각각 0이었다. 마지막 49.832초의 PCM16 2,391,936프레임을 FFmpeg에서 다시 열었으며 탭 누락은 0이었다. 별도의 60초 브라우저 출력 통계에서는 언더런 2회, 합계 19.8ms를 관측했다. [장시간 시험과 메모리](performance-validation.md#장시간-재생)
- 격리된 폴더에 잠금 파일을 넣고 Node `v25.9.0`과 npm `11.12.1`의 `npm ci --offline`으로 설치했다. 추출한 ZIP에서 Tone·Worklet 번들을 재생성해 SHA-256을 비교했다. 정적 파일 37개 스테이징, Wrangler `--dry-run`, 실제 로컬 Worker의 CSP 아래 Edge 재생과 WAV 다운로드가 통과했다. 번들에 포함된 `@babel/runtime`의 MIT 고지를 추가했다. [의존성 고지](dependency-licenses.md)
- `FORMANT_LONG_DSP=1`로 설계 294건과 UI 모델에 이어 모델·DSP·형식 시험 163건이 모두 통과했다. 48kHz 최대 피드백·공진 장기 커널과 Wavefolder 오버샘플링 시험을 포함한다.

재현 명령은 [릴리스 노트](release-notes.md), 남은 검증과 우회 경로는 [알려진 제약](known-limitations.md)에 있다.

### M7 공개 베타 배포

2026-12-03 21:56:43 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 `formant-modular` 워커를 M7 베타로 갱신했다. 정적 브라우저 자산 37개를 스테이징했다. 배포 ID `86b21f94-d4a3-49ef-b154-b24ae4a149b3`, 버전 `f8aed4d7-0e68-4ecc-80bb-44ee0767e10a`에 당시 공개 트래픽 100%를 할당했다. 직전 버전은 `b1e20538-a835-48e3-b137-e827a98c6b7c`였다.

- Edge `158.0.4370.45` 프로세스의 헤드리스·`--mute-audio` 설정을 확인한 뒤 공개 페이지에서 재생했다. 실제 48kHz Web Audio 분석기의 피크는 Quiet Architecture `−22.02 dBFS`, Clockwork Moss `−21.24 dBFS`였다. 두 프리셋 모두 정지 후 출력과 실행 그래프 수가 0으로 돌아왔다. 실제 스피커 청취는 후속 확인 대상이다.
- 공개 Studio에서 Quiet Architecture의 곡 8초와 잔향 1.25초를 WAV로 저장했다. 독립 디코더로 **48kHz 스테레오 PCM16, 9.25초, 444,000프레임**과 비무음 신호를 확인했다. FFmpeg 디코딩 결과는 WAV의 PCM 본문과 일치했다. 브라우저 오류와 Worklet 오류는 0건이었다.
- 공개 HTML과 오디오 관련 자산 7개의 SHA-256이 스테이징 파일과 일치했다. HTTP는 쿼리를 보존해 HTTPS로 308 전환됐고, CSP·HSTS·프레임 차단·MIME 스니핑 차단·Referrer Policy·`noindex` 헤더를 확인했다. 환경 파일과 내부 설계·시험 경로 4곳은 404였다.

### Quiet Architecture·Clockwork Moss 음색 갱신

2026-12-04 21:17:50 (Asia/Seoul)에 기존 `formant-modular` 워커를 갱신했다. 배포 ID는 `cb192547-24bc-4b9a-9234-82c58fc5b7d8`, 버전은 `46ef0aaa-99d1-4195-a4ab-c99118b69789`다. 직전 버전과 비교해 브라우저 자산 중 `js/presets-data.js`만 바뀌었고 공개 파일의 해시가 검증된 빌드와 일치했다.

- Quiet Architecture의 C2 저음 구절과 쉼표가 있는 긴 선율, Clockwork Moss의 독립 저음 구절과 짧은 딜레이를 조정했다. 두 패치는 감쇠하는 FM 건반과 음정 추종 콤 필터를 사용한다. 비교 렌더에서 20–120Hz와 500–2,500Hz 에너지가 늘었고 통합 음량 차이는 1.7LU 이하였다. [대역별 수치](preset-listening-notes.md#2026-12-04-음색-조정)
- 설계 검사 294건, Node 시험 160건, 음소거 Edge의 오프라인 편집·재생·생성형 타이밍 회귀를 통과했다. 공개 UI에서 두 새 프리셋을 열어 실제 PCM과 정지 후 무음을 확인했다. 각각 9.25초의 48kHz 스테레오 PCM16 WAV(444,000프레임)를 저장해 FFmpeg 디코딩 값과 파일의 PCM 본문이 일치함을 확인했다.

### 피아노·음량·라이브 플레이어·배선 갱신

2026-12-04 21:37:36 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `ac939232-4900-4b4c-be34-b2fd0d6d4d17`, 버전 `0d3db8b6-cb45-4601-b3ba-53fbb178fab1`에 공개 트래픽 100%를 할당했다. 브라우저 자산 47개를 스테이징했고 `deploy --dry-run`과 배포 자산의 자동 보안 점검을 통과했다. [공개 베타](https://formant-modular.jtech-co.workers.dev/) · [설계 결정](adr/006-m7-piano-monitoring-and-rack.md)

공개 HTML·스크립트 등 9개 파일의 SHA-256이 스테이징과 일치했고 내부 경로 4곳은 404를 반환했다. 공개 앱의 Event Horizon(+27dB)과 Fractal Steps(+22dB)를 각각 10초간 음소거 재생해 청취 출력에서 −19.8 dBFS와 −15.1 dBFS의 샘플 피크를 관측했다.

| 검사 | 결과 |
|---|---|
| 실제 피아노와 WAV | Tone.js `15.1.22` Sampler로 Alexander Holm의 Salamander Grand Piano v3 스테레오 녹음 8개를 사용한다. Edge `158.0.4370.45`의 헤드리스·`--mute-audio` 상태에서 로컬과 공개 앱의 재생, 내장 악보의 음표 시점, 일시 정지·재개·정지, JSON 저장·불러오기를 확인했다. 공개 앱에서 8초와 1.25초 잔향을 48kHz 스테레오 PCM16 WAV로 저장했다. 444,000프레임, 좌우 차이, 잔향, 0인 마지막 프레임을 확인했고 FFmpeg 결과가 PCM 본문과 일치했다. 배포 녹음 8개도 로컬과 SHA-256이 일치했다. [샘플 출처·CC BY 3.0·편집 내역](../audio/salamander/ATTRIBUTION.txt) |
| 음량과 피크 | 31개 프리셋을 48kHz로 36초와 잔향 4초씩 측정했다. 통합 음량은 보정 전 −69.9~−43.0 LUFS, 기본 청취 게인을 반영한 계산값은 −27.9~−26.6 LUFS다. 사용자 샘플이 필요한 3개는 같은 시험 파일로 측정했다. 청취 출력에서 스테레오 연동 5ms 선행 피크 제한을 적용한다. Edge와 Firefox에서 과입력 시험을 했고, 최고 샘플 피크 −4 dBFS, 최고 트루 피크 −0.9 dBTP였다. WAV에는 패치의 마스터 출력을 사용한다. [청취 게인](../tools/preset-monitor-levels.json) |
| Fractal Steps | 기본 게인 +22dB의 음소거 실시간 30초 피크는 −15.1 dBFS였다. 최대 게인 +42dB의 다음 30초에는 −4 dBFS에서 제한됐다. 반복 측정의 2,880,000프레임은 Worklet 프레임 누락·무음 블록·비유한 샘플이 0건이었다. 앞선 측정에서는 Worklet 프레임 번호 불연속 2건을 관측했고, 반복 측정에서도 브라우저 출력 언더런 2건, 합계 20.6ms를 기록했다. 스피커에서 들린 지직거림의 원인은 직접 청취로 확인해야 한다. |
| 라이브 플레이어 | 320px Edge에서 스튜디오를 나와 프리셋·모듈 탭을 열어도 같은 재생 그래프가 이어졌다. 라이브 플레이어의 제목, 출력 표시, 일시 정지·재개·정지, 스튜디오 복귀를 확인했다. 공개 베타에서 피아노 재생을 유지한 채 프리셋 화면으로 이동하고 일시 정지·재개 후 스튜디오로 돌아왔다. |
| 배선 | 320·390·1440px 음소거 Edge에서 Quiet Architecture·Clockwork Moss·Fractal Steps의 연결 끝점 462개가 잭 중심 0.1px 이내에 맞고 포트가 클릭을 받았다. 화면 맞춤·확대, 다른 케이블 밑의 빈 잭, 실제 연결 출발점 안내, 연결 교체·삭제와 실행 취소/다시 실행, 마우스 드래그와 키보드 이동, 피아노 악보 모드의 비활성 입력을 확인했다. |
| 회귀 검사 | `npm test`에서 설계·일관성 300건, UI 모델, Node 시험 165건이 통과했다. 기본 실행에서는 장기 DSP 3건을 건너뛰었다. 음소거 Edge에서 프리셋 31개 전부의 오프라인 편집, JSON 왕복, 매크로 124개, PCM 재현과 FFmpeg WAV 디코딩을 확인했다. 그래프 교체 100회, M2–M6 재생과 녹음, 잘못된 패치 입력 거절도 통과했다. |

재현 명령은 `python tests/integration/check-piano.py --url https://formant-modular.jtech-co.workers.dev/`, `python tests/integration/check-monitor-output.py`, `python tests/integration/check-rack.py`다. 내장 악기는 고정된 ID와 음표 범위로 검증하며, 패치에서 지정한 외부 샘플 주소는 거절한다.

### Fractal Steps 출력 언더런 후속 검증

2026-12-04 22:12:09 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `a572b5a9-a3a6-43fb-a799-fc809ff0890c`, 버전 `72c109ca-0a30-4aeb-bc37-290e65509f1b`에 공개 트래픽 100%를 할당했다. 수정한 `js/audio/context-manager.js`의 SHA-256이 스테이징과 일치했다. `deploy --dry-run`과 정적 자산 자동 보안 점검을 통과했고 시험용 부하 파일의 공개 경로는 404였다. [공개 베타](https://formant-modular.jtech-co.workers.dev/)

- 음소거 Edge의 48kHz 실시간 시험에서 반복 출력 부하로 Web Audio FIFO가 비는 현상을 재현했다. 초기 A/B의 두 구간에서 10ms 버퍼 35건, 20ms 버퍼 8건이었다. 릴리스 코드 교차 시험의 약 12초 구간에서는 10ms 대조군 32건, 20ms 배포 설정 10건과 8건이었다. Chromium 추적으로 첫 재생 직후 Windows 장치 콜백의 `OsGlitchDetected`도 별도로 확인했다. [부하 조건·추적·재현 명령](performance-validation.md#fractal-steps-출력-언더런--2026-12-04)
- 첫 라이브 컨텍스트에서 `latencyHint: 'playback'`을 선택한다. 이 장치에서는 기본 출력 버퍼가 480→960프레임으로 늘어 건반 연주 모니터링에 10ms의 기본 지연이 더해진다. 패치와 샘플 타이밍은 기존 계약을 사용한다.
- `npm test`의 설계 일관성 300건·Node 시험 165건과 음소거 Edge의 그래프 교체 100회, 일시 정지·재개, 생성형 타이밍, 녹음·WAV, 피아노 재생 및 저장을 확인했다. 음량을 0으로 설정한 Firefox `159.0`에서도 Fractal Steps 재생·일시 정지·재개·정지가 통과했다.
- 공개 사이트의 음소거 Edge에서 20ms 버퍼를 확인했다. 시작 구간에서 브라우저 출력 언더런 7건(64.5ms)이 기록됐다. 이후 Studio 재생·화면 전환·최대 청취 음량·메인 스레드 점유의 네 구간 약 48초에서 언더런은 0건이었다. 실제 스피커 청취는 수행하지 않았다.

### Fractal Steps 첫 재생의 출력 장치 초기화

2026-12-04 22:32:13 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `d85f536d-6a18-4b25-abf7-ec5d01a284c8`, 버전 `1f7a88b2-08fc-4615-bd0d-a4293a30e419`이 공개 트래픽 100%를 처리한다. 수정한 두 스크립트의 공개 SHA-256과 CSP를 확인했다. 스테이징·드라이런·정적 자산 점검을 통과했고 테스트 스크립트의 공개 경로는 404였다. [공개 베타](https://formant-modular.jtech-co.workers.dev/)

- 음소거 Edge의 Chromium 추적에서 첫 Worklet을 준비할 때 물리 출력 장치가 두 번 시작되는 것을 확인했다. 수정본은 첫 Worklet을 임시 무음 출력에서 준비한 뒤 실제 기본 장치를 한 번 시작한다. Worklet 없는 대조군의 Windows 장치 초기화에도 언더런이 2~3건 발생했다. 수정본을 추적한 두 시험의 남은 이벤트는 분석기에 첫 유효 신호가 관측되기 전에 끝났다. [대조군·추적·재현 명령](performance-validation.md#첫-재생과-정지-후-재시작)
- 로컬 음소거 Edge의 새 페이지 5개에서 첫 재생은 각각 2건, 정지 후 재시작 15회에는 0건이었다. 정지 후 무음과 그래프 해제를 확인했으며 같은 컨텍스트로 시작할 때마다 새 그래프가 하나씩 생성됐다. 등록이 지연된 동안 정지하면 장치를 열지 않고, 다음 재생에서 정상적으로 열리는 것을 확인했다.
- 설계 일관성 300건과 Node 165건, Edge의 그래프 100회 교체, 생성형 타이밍, PCM 녹음과 WAV, 실제 피아노 녹음의 재생과 WAV를 확인했다. 음량을 0으로 설정한 Firefox `159.0`에서 Fractal Steps 시작·정지 두 차례를 검증했다.
- 공개 음소거 Edge에서 첫 재생 5회는 각각 3건(29.4~31.7ms), 일반 정지 후 재시작 15회는 모두 0건이었다. 재생 클릭부터 분석기에서 첫 신호를 확인하기까지 0.62~2.22초, 일반 재시작은 0.15~0.44초였다. 32초 정지 뒤 재시작에서는 3건(29.4ms)이 기록됐다. 별도 추적에서 무음 30초 후 실제 Windows 출력이 정지되고 재시작 시 다시 열리는 것을 확인했다. 각 시험에서 기본 장치와 20ms 출력 버퍼를 확인했다. 실제 스피커는 음소거 상태였다.

### Fractal Steps 장시간 정지 후 출력 복귀

2026-12-04 22:51:46 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `5c7b040a-8eee-4f44-98a4-abaa9e80d554`, 버전 `edc50599-18eb-41d5-aa42-1abf89b8d1a7`이 공개 트래픽 100%를 처리한다. 공개 오디오 엔진의 SHA-256과 CSP를 확인했고 테스트 경로는 404였다. 스테이징·드라이런·정적 자산 점검을 통과했다. [공개 베타](https://formant-modular.jtech-co.workers.dev/)

- 약 30초 정지 후 재생을 요청하면 150ms의 출력 준비 구간을 먼저 실행한다. 실제 출력이 이때 복귀하며, 준비 신호를 오디오 클록으로 종료한 뒤 패치의 첫 음을 예약한다. 빠른 재시작은 준비 구간을 건너뛴다. 출력 준비 중 정지를 눌렀을 때 새 그래프가 생기지 않고 다음 재생에서 복구되는 것도 확인했다. [측정과 재현 명령](performance-validation.md#장시간-정지-뒤-첫-음-보호)
- 로컬 음소거 Edge에서 같은 컨텍스트로 32초 정지 후 재시작을 3회 반복했다. 모두 출력 장치가 한 번 복귀했고, Windows 이벤트 3건은 첫 신호가 관측되기 223~269ms 전에 끝났다. 분석기 창과 폴링 간격을 감안해도 글리치가 첫 음에 겹친 시험은 0회였다.
- 공개 음소거 Edge에서도 32초 정지 후 재시작을 2회 반복했다. Windows 출력 복귀 구간의 언더런은 각각 1건(6.0ms·5.7ms)이었고, 첫 신호 관측보다 248ms·264ms 앞서 끝났다. 첫 음과 겹친 출력 이벤트는 0건이었다.
- 32초 정지·재시작을 포함한 34.28초 48kHz 스테레오 PCM16 녹음에서 누락 프레임은 0이었다. 정지 구간은 무음으로 남았고 재시작 후 신호가 이어졌다. 설계 일관성 300건, Node 165건, Edge의 그래프 교체 100회, 라이브 플레이어, 피아노 재생과 WAV 회귀도 통과했다.

### Fractal Steps 32초 정지 후 장치 재시작 방지

2026-12-04 23:02:34 (Asia/Seoul)에 Wrangler `4.170.0`으로 기존 워커를 갱신했다. 배포 ID `298066f0-b89d-45cd-8813-eb16e2d91fca`, 버전 `af3680c2-0ae3-4170-b213-11dc3542ec7a`가 공개 트래픽 100%를 처리한다. 공개 오디오 엔진의 SHA-256과 CSP를 확인했다. 정적 자산 스캔과 Wrangler 드라이런을 통과했다. [공개 베타](https://formant-modular.jtech-co.workers.dev/)

- 이전 공개 엔진과 해시가 일치하는 대조군은 로컬 음소거 Edge에서 32초 정지 후 WASAPI가 다시 시작될 때 언더런 3건(28.6ms)을 기록했다. 수정본은 실제 신호가 있던 기본 출력이 정지하면 12초 뒤 출력 전용 미세 신호를 한 번 보내 30초 무음 타이머를 갱신한다. [원인·측정·재현](performance-validation.md#32초-정지-후-장치-재시작-방지)
- 수정본의 32초 로컬 재시작 2회에서 전체 정지 구간의 실제 WASAPI 콜백 3,232개씩을 관측했다. 장치와 AudioContext가 유지됐고 가상 출력 전환, 장치 재시작, 언더런, 첫 음 중첩은 각각 0이었다. 46초 정지 시험에서는 약 42초에 장치가 절전 상태로 전환됐고, 다음 시작 때 발생한 언더런 2건은 첫 신호 관측 246ms 전에 끝났다.
- 공개 음소거 Edge에서도 32초 정지·재시작을 2회 반복했다. 각각 3,262개와 3,235개의 실제 WASAPI 콜백이 전체 정지 구간에 걸쳐 이어졌다. 두 시험에서 가상 출력 전환, 장치 재시작, 브라우저 카운터와 추적의 언더런, 첫 음 중첩이 모두 0이었다. 내부 시험 경로는 404를 반환했다.
- 일반 재생과 긴급 정지가 예약한 신호를 취소하는지 확인했다. 예약 신호가 실행된 구간을 포함한 15.34초 스테레오 PCM16 WAV 736,256프레임을 FFmpeg로 디코딩했다. 정지 구간은 무음이었고 누락 프레임은 0이었다. `npm test`의 모델·DSP 165건과 Edge 피아노·WAV 재생, 라이브 플레이어, 그래프 교체 100회가 통과했다.

### Fractal Steps 46초 정지 후 장치 이벤트 진단

- 2026-12-05 음소거 Edge에서 기본 출력의 절전과 WASAPI 복귀를 추적했다. 패치와 AudioWorklet이 없는 두 대조군에서도 장치가 복귀할 때 Windows 이벤트가 각각 3건 발생했다. 재연결은 3건이었다. 기존 경로와 컨텍스트 일시 중단·재개를 순서를 바꿔 각각 두 번 반복했을 때 네 시험 모두 3건이었다. 이벤트가 0건인 고정 20ms 앱 실험에서는 장치가 절전 상태로 들어가지 않았다. [대조군과 측정 방법](performance-validation.md#46초-정지-뒤-windows-장치-복귀-비교--2026-12-05)
- 현재 공개 버전에서 46초 정지 후 재시작을 두 번 반복했다. 매회 실제 장치가 절전 후 한 번 복귀했다. Windows 이벤트는 각각 3건(27.0ms), 4건(37.5ms)으로 첫 분석기 신호보다 228ms와 225ms 앞서 끝났다. 두 시험 모두 Web Audio FIFO 누락과 첫 음에 겹친 이벤트는 0이었다.
- 시험 도구에 장치와 Web Audio FIFO를 분리하는 집계 및 `--require-device-wake`를 추가했다. 공개 버전은 `af3680c2-0ae3-4170-b213-11dc3542ec7a`이며 배포 엔진과 로컬 엔진의 SHA-256이 일치한다. 절전을 유지하면서 장치 복귀 이벤트를 안정적으로 줄인 변경이 확인되지 않아 새 배포를 보류했다.

## M6 검증 기록

Windows의 Node.js `v25.9.0`, Chrome `158.0.8127.89`, Firefox `155.0`에서 [M6 명세](milestones/M6-assets-export.md)를 검증했다. `npm test`의 설계 294건과 모델·DSP·파일 형식 159건, UI 모델 검사가 통과했다. 두 브라우저에서 오프라인 편집, JSON 왕복, M2–M5 재생·PCM·Worklet 회귀 검사도 통과했다. 버전 계약은 스키마 `1.0.0`과 Tone.js `15.1.22`를 사용한다.

### 샘플 자산과 재생

- **파일** — 합성 WAV, MP3, FLAC, Ogg/Opus의 디코딩·길이·채널·샘플 레이트를 두 브라우저에서 확인했다. 잘못된 입력과 해시 불일치를 거절했다. 샘플 피크 미리보기, MIDI 기준 음 편집, SHA-256·출처·라이선스 보존, IndexedDB 복원, 삭제 후 원본 재연결을 확인했다. 파일명과 메타데이터는 텍스트로 표시한다.
- **Sampler** — 16kHz 스테레오 WAV의 왼쪽 200Hz가 기준 음에서 +12반음 재생 시 400Hz였다. 속도, 루프 경계 페이드, 게이트 및 스테레오 순서를 확인했다. 구간이 뒤집힌 샘플은 검증에서 거절한다.
- **Granular Cloud** — 고정 최대 64그레인 풀에서 위치·피치·밀도와 Freeze를 검증했다. Chrome 예제에서 위치를 바꾸자 RMS가 약 `0.16032`에서 `0.03209`로 변했고, 같은 입력과 시드에서는 PCM 차이 0이었다. Memory Fragments, Granular Coast, Tape Postcard에 합성 테스트 샘플을 연결해 출력 신호를 확인했다.

### 녹음과 독립 파일 검증

- **실시간** — Studio의 간편 녹음은 두 브라우저에서 WebM/Opus로 저장됐고 FFmpeg로 디코딩했다. PCM 녹음은 WAV로 저장됐으며 누락은 0프레임이었다. 별도 AudioWorklet 경계 시험에서 `[127, 257)`의 130개 스테레오 프레임과 첫·마지막 값을 검증했다. 미지원 MIME과 Worker 인코딩 취소도 검사했다.
- **WAV** — FFmpeg로 PCM 16·24비트와 Float32의 코덱, 좌우 순서, 독립 디코딩 값을 확인했다. 48kHz로 60초와 1.25초 잔향을 렌더해 정확히 **2,940,000프레임**을 확인했다. 곡 종료 뒤 딜레이 잔향이 이어졌고 끝 프레임은 0이었다.
- **연주 재현** — 같은 시작 패치와 파라미터 기록으로 두 번 렌더했을 때 PCM 차이는 0이었다. 정지한 마지막 연주의 파라미터 기록이 브라우저 새로고침 후 복원됐다. 노트와 Worklet 변경은 프레임 기준으로 적용한다. Chrome에서 네이티브 파형·커브·IR 변경은 128프레임 렌더 경계에 적용한다. 해당 기능을 지원하지 않는 Firefox 155에서는 이런 변경을 포함한 연주의 내보내기에 안내를 표시한다. 렌더 취소와 메모리 예산 초과에서도 패치가 유지됐다. [Firefox 추적 이슈](https://bugzilla.mozilla.org/show_bug.cgi?id=1265406)

### 길이와 메모리

Chrome에서 599초 곡과 1초 잔향을 48kHz 스테레오 PCM16으로 내보냈다. 파일은 **28,800,000프레임**, **115,200,044바이트**였다. 작업 메모리 추정치는 461,193,304바이트였고, 격리된 브라우저 세션의 프로세스 private memory 최대 증가량은 468,717,568바이트였다. 수치는 이 그래프와 형식에서 측정한 값이다. 곡·잔향 합계 최대 600초와 768MiB의 사전 예산을 적용한다. [내보내기 한도](07-recording-assets.md)

### M6 재현

1. `npm run build:worklet` 후 `npm test`를 실행한다.
2. Python Playwright와 FFmpeg 환경에서 `python tests/audio/check-browser.py --browser chrome --modulation --generative --advanced --assets`를 실행한다. `--browser firefox`로 Firefox를 쓰거나, Chrome에서 `--long-export`를 추가해 psutil 메모리 관측과 10분 렌더를 다시 실행한다.
3. `python tests/assets/check-assets.py`로 파일과 해시 복원을, `python tests/export/check-recorders.py`로 녹음과 독립 디코딩을 재현한다.

Windows에서 `npm run stage:workers`는 브라우저 자산 36개를 준비했고, Wrangler `deploy --dry-run`이 통과했다.

## M5 검증 기록

Windows의 Node.js `v25.9.0`과 Chrome `158.0.8127.89`, Firefox `155.0`에서 [M5 범위](milestones/M5-advanced-dsp.md)를 검증했다. Wavetable VCO, Ladder Filter, Comb Resonator, Modulated Delay, All-pass Delay, Shimmer Reverb, Wavefolder, Pitch Shift를 연결했다. 패치 스키마 `1.0.0`, 카탈로그, 프리셋과 Tone.js 잠금 파일을 유지했다.

### 수치·피드백 검사

- **자동 검사** — `npm test`에서 설계 294건, 모델·DSP 144건과 UI 모델 검사가 통과했다. 기본 실행에서 건너뛰는 장기 시험 3건은 `FORMANT_LONG_DSP=1`로 실행한다.
- **지연과 안정성** — 독립 기준과 비교한 All-pass Delay의 고정 정수 지연은 임펄스 오차 `2e−7` 이내, 주파수 응답 및 에너지 오차 `2e−6` 이내였다. Comb은 별도 history 구현과 일치했고 MIDI 57·69·81에서 공진 주파수 오차는 2센트 이내였다. 링 버퍼를 20만 샘플 넘게 순환시켰으며 Modulated Delay는 32·44.1·48·96kHz에서 지연 시간을 보존했다. All-pass·Comb·Modulated Delay의 최대 피드백 양·음 경계와 피드백 island의 과입력을 각 48kHz 600초 시험했다. Pitch Shift·Shimmer의 최대 피드백과 Ladder의 최대 공진·드라이브(두 품질 모드)도 각 600초 동안 유한했다.
- **순환 경계** — 0 지연 경로, 영역 밖 모듈을 지나는 루프, 피드백 Delay의 wet 변경과 100%를 벗어나는 매크로 범위를 검증에서 거절했다. 브라우저의 8kHz Worklet에서 40프레임(5ms) 지연으로 반복음을 계산해 기본 입력의 첫 유효 샘플이 41프레임에 반복됐다. 참조 계산의 최대 오차는 `3e−6` 미만이었다. [피드백 실행 결정](adr/004-m5-feedback-dsp.md)
- **피치와 상태** — 200Hz 입력에서 ±12반음 출력과 Shimmer의 옥타브 성분을 검증했다. wet을 0으로 두는 동안 건식 출력을 제공하고 내부 지연·잔향은 진행됐다. Modulated Delay의 60→160ms 편집과 Pitch Shift의 윈도·반음 편집에서 샘플 변화 폭을 검사했다. 일시 정지 후 같은 그래프로 재개했고 정지 시 상태를 해제했다.

### 지연·비용·음질 특성

| 모듈 | 측정값과 동작 |
|---|---|
| Wavetable VCO | 기본 뱅크 3종을 대역 제한된 합성 테이블로 구성한다. 17.9kHz에서 점 샘플링 톱니파 대비 alias 에너지가 약 116dB 낮았다. |
| Ladder Filter | Standard는 4단 TPT, High는 2× 처리와 6프레임 FIR 군지연. 10.8kHz 과구동 입력에서 High의 alias 에너지가 약 14.6dB 낮았다. 고역의 유효 레벨도 감소했다. |
| Wavefolder | 4× 처리와 6프레임 wet 경로 FIR 군지연, 8Hz DC 차단. 5.1kHz·fold 6 조건에서 1× 대비 alias 에너지가 약 20.3dB 낮았다. |
| All-pass Delay · Comb Resonator | All-pass의 즉시 성분은 `−g×x`, 첫 지연 성분은 M프레임이다. Comb의 지연은 `sampleRate/frequency` 프레임이며 감쇠 필터를 거친다. 고정 정수 지연의 이상적 −60dB 꼬리는 All-pass 최악 범위에서 약 33.7초, 감쇠 없는 Comb에서 약 17.1초다. |
| Modulated Delay | 좌우 탭은 LFO로 반대 방향으로 이동하고 최소 1프레임을 보장한다. 시간 파라미터는 약 20ms로 평활한다. 탭 이동 중 도플러 변조가 생긴다. 고정된 최대 지연·피드백의 −60dB 계산값은 약 68.8초다. |
| Pitch Shift · Shimmer Reverb | 중립 Pitch Shift는 100ms 윈도와 48kHz에서 2,401프레임 지연이었다. 피치 이동 중에는 교차 페이드 탭에 따라 유효 지연이 달라진다. Shimmer의 첫 wet 성분은 약 29.7ms 뒤 도착했고, 내부 옥타브 성분과 감쇠를 분석했다. |

48kHz 스테레오의 단독 Node 커널 벤치에서 오디오 1초당 처리 시간 중앙값은 Ladder Standard/High 6.95/38.63ms, Wavefolder 1×/4× 5.60/16.07ms였다. 이 측정에는 전체 브라우저 그래프 비용이 포함되지 않는다. 30초보다 긴 잔향 검사는 커널에서 수행했고 장시간 내보내기는 M6 범위다.

### 프리셋·브라우저 검사

- **프리셋** — 브라우저별 M5 오프라인 렌더 22회에서 기존 프리셋 15개의 추가 재생을 확인했다. M4까지 확인한 12개를 포함해 30개 중 27개가 재생된다. `memory-fragments`, `granular-coast`, `tape-postcard`는 M6 샘플 처리가 필요하다.
- **대표 장르** — Chrome 24kHz에서 Dark Ambient의 Iron Cathedral은 피크 약 0.00811, Space Ambient의 Orbital Bloom은 약 0.00937, Drone의 Slow Voltage는 약 0.00883이었다. Orbital Bloom의 매크로 0·0.5·1에서 다른 PCM이 생성됐고 클리핑이 없었다. 같은 패치의 두 렌더는 최대 차이 0이었다.
- **기존 경로** — M2·M3·M4 브라우저 재생 및 PCM, 오프라인 `file:` 프리셋 편집과 JSON 저장을 재검증했다. M5 Event Horizon을 라이브 재생하고 일시 정지·재개·정지를 확인했다.

대표 프리셋의 잔향, 지연 이동과 피치 변환을 사람이 직접 듣는 주관적 평가는 이 검증 환경에서 수행하지 못했다. 위 프리셋 기록은 실제 오디오 그래프의 PCM 관측이다.

### M5 재현

1. `npm run build:worklet` 후 `npm test`를 실행한다. PowerShell에서 `$env:FORMANT_LONG_DSP='1'`을 지정해 장기 피드백 시험을 포함할 수 있다.
2. `python tests/audio/check-browser.py --browser chrome --modulation --generative --advanced`를 실행한다. Firefox는 `--browser firefox`를 사용하고 필요하면 `--executable`로 Playwright Firefox 경로를 지정한다.
3. `python -m http.server 8000 --bind 127.0.0.1`로 시작하고 `http://localhost:8000`에서 Iron Cathedral, Orbital Bloom, Slow Voltage를 연다.

## M5 전 Cloudflare 검토 배포

2026-12-03 (Asia/Seoul)에 Wrangler `4.170.0`으로 [`formant-modular`](https://formant-modular.jtech-co.workers.dev/)를 배포했다. 초기 배포는 `dafad0d0-1e68-47d2-88fb-1c6c4130dac1`, 청취 개선 배포는 `b1e20538-a835-48e3-b137-e827a98c6b7c`이다. 배포 파일은 HTML, CSS, 브라우저 JS, 세 AudioWorklet과 Tone.js 라이선스를 합쳐 26개다. `npm run deploy:workers`로 자산을 다시 준비하고 배포할 수 있다. [배포 결정 기록](adr/003-workers-preview.md)

- **브라우저** — 로컬 Wrangler와 공개 HTTPS에서 Windows Chrome `158.0.8127.89`로 프리셋 30개 표시를 확인했다. Quiet Architecture, Airlock, Harmonic Drift를 실제로 재생해 마스터 PCM을 확인했다. 일시 정지·재개·정지, 키보드 C4, 패치 JSON 저장·불러오기를 확인했다.
- **공개 응답** — HTTP 주소가 경로와 쿼리를 유지하며 HTTPS로 308 전환됐다. CSP, HSTS, MIME 스니핑 차단, 프레임 차단, Referrer Policy와 `noindex` 헤더를 확인했다. `.env`, `.git/config`, 설계 문서, 테스트 파일, `rea-main`, Bitwig 설치 파일 등 배포 대상에서 제외한 9개 경로는 404였다.
- **로컬 회귀** — `npm test`에서 설계 294건, 모델·DSP 112건과 UI 모델 검사가 통과했다. Tone.js `15.1.22`와 esbuild `0.27.3` 고정을 유지했다.

### 공개 앱 청취 개선

초기 배포의 브라우저 출력에서 Quiet Architecture는 재생 후 3초간 피크 약 0.01266(−38 dBFS), Clockwork Moss는 첫 신호까지 약 4.34초였다. 음소거 플래그를 제거한 별도 Chrome 세션의 Windows 오디오 피크에서도 Quiet Architecture의 작은 출력(약 −39.4 dBFS)을 확인했다. 브라우저 내부 신호의 유무만 검사하던 기존 기준은 청취 레벨을 보장하기에 부족했다.

첫 화면의 **추천 패치 듣기**가 Quiet Architecture를 열고 바로 재생한다. 설계 프리셋 12개에는 **재생 가능** 표식을 표시한다. 스튜디오의 **청취 볼륨**은 기본 프리셋에 +18 dB, 프리셋에 연결되지 않은 패치에 0 dB로 시작한다. 사용자가 직접 정한 레벨은 해당 페이지에서 유지된다. 브라우저 출력 피크는 dBFS로 표시되며 큰 신호는 샘플 크기 0.95에서 제한한다. 청취 볼륨을 바꿔도 실행 중인 그래프가 다시 만들어지지 않으며 패치 JSON과 오프라인 렌더에 적용되지 않는다.

수정한 공개 주소에서 Quiet Architecture의 출력 피크가 Chrome에서 −20.0 dBFS, Firefox에서 −19.9 dBFS였다. 같은 Windows 오디오 장치로 연결한 별도 Chrome 프로세스의 WASAPI 세션에서도 피크 −20.0 dBFS를 확인했다. 두 브라우저에서 한 번 클릭 재생, 일시 정지·재개·정지, JSON 왕복이 통과했다. 로컬 검사는 좁은 화면에서의 조작, 조절 범위와 과입력 시 피크 상한을 확인했다.

## M4 검증 기록

Windows의 Node.js `v25.9.0`, Chrome `158.0.8127.89`, Firefox `155.0`으로 [M4 범위](milestones/M4-generative.md)를 검증했다. M2 27종과 M3 22종에 Clock, Clock Divider, Step Sequencer, Probability Sequencer, Euclidean, Random, Chance, Random Walk, Bernoulli, Quantizer, Transpose, Arpeggiator, Note Input을 추가했다. Tone.js `15.1.22` 잠금 파일과 스키마 `1.0.0`, 모듈 카탈로그, 프리셋 JSON을 유지했다.

### 시드·음계·샘플 타이밍

| 검사 | 결과 |
|---|---|
| 구조와 커널 | `npm test`에서 설계 **294건**, 모델·커널 합계 **112건**, UI 모델 검사가 통과했다. 전체 음계의 pitch class, 확률 0과 1, Euclidean의 0과 N, divider 1, 스텝 tie·rest, 외부 클록과 reset을 확인했다. |
| 이벤트 재현 | 브라우저마다 8kHz AudioWorklet에서 첫 **1,000개** 클록 이벤트의 프레임·피치·게이트 튜플이 같은 seed에서 일치했다. 첫 프레임은 0, 마지막 프레임은 99,900이었다. 다른 seed에서 게이트 패턴이 달라졌다. 별도 Random Walk 노드를 추가하거나 실행 순서를 바꿔도 기존 노드의 스트림은 일치했다. |
| 라이브 템포·트랜스포트 | 스튜디오에서 96 BPM으로 바꿔 클록과 프레임 로그를 확인했다. 일시 정지 중 오디오 시계는 멈췄고 재개 시 그래프와 상태를 유지했다. 정지 후 재생은 새 그래프의 첫 프레임에서 시작했다. 390px와 1440px 사이에서 창 너비를 바꿔도 재시작하지 않았다. |
| 건반과 이벤트 기록 | Airlock에서 화면 건반 13개, 컴퓨터 키보드 C4와 포인터 E4의 note-on/off와 상대 프레임을 확인했다. 390px로 화면을 바꾼 뒤에도 기록은 일치했다. 24kHz에서 저장 트리거는 2,400프레임에 예약됐고, 별도 노트를 2,049프레임에 다시 예약하자 2,198프레임에서 PCM이 0.000001을 넘었다. 트리거와 노트 입력을 제거한 렌더는 무음이었다. |
| M0–M3 회귀 | 브라우저 모두 네트워크를 끈 `file:`에서 30개 프리셋 열기, 편집과 JSON 저장을 확인했다. M2 PCM 41회와 그래프 100회 교체, M3 Worklet 타이밍 16회와 그래프 PCM 18회가 통과했다. |

각 랜덤 노드는 패치 seed, 노드 인스턴스 ID, 모듈 seed를 조합한다. 시퀀서와 엔벌로프는 브라우저의 오디오 프레임에서 게이트를 처리한다. 템포 편집은 이전 패치 BPM을 따르던 Clock에 적용되며 독립 BPM이 지정된 Clock은 자체 템포를 사용한다. 기록은 시작 그래프, 노트와 파라미터를 보존한다. 라이브에서 배선과 시퀀서 구조를 바꾸면 새 그래프와 기록이 시작된다. 하드웨어 MIDI와 구조 변경을 포함한 전체 타임라인 재생은 후속 범위다. [패치와 이벤트 형식](10-patch-format.md)

### 프리셋 PCM과 청취 평가

브라우저별 M4 그래프 PCM **29회**를 렌더했다. 기존 프리셋 **12개**에서 각 3–12초의 24kHz 스테레오 Float32 신호가 확인됐다. Quiet Architecture, Glass Garden, Below the Surface, Lunar Signals, Still Current, Fifth Horizon, Chance Garden, Clockwork Moss, Neon Afterglow, Midnight Drive, Pulse Engine, Airlock이 해당한다. Chance Garden을 같은 seed로 두 번 렌더한 PCM의 최대 차이는 0이었다. 네 장르 대표 프리셋의 모든 매크로를 0·0.5·1로 바꾼 렌더에서 누락된 대상, 무음, 클리핑이 없었고 세 위치에서 PCM이 달라졌다.

| 장르와 프리셋 | Chrome 원본 PCM 관측 |
|---|---|
| Ambient · Quiet Architecture | 12초 RMS 약 0.00390. 세 매크로 위치의 RMS는 0.00202, 0.00300, 0.00550이었다. |
| Generative · Chance Garden | 12초 RMS 약 0.00182. 다른 seed에서 PCM 최대 차이는 약 0.01693이었다. |
| Generative · Clockwork Moss | 기본 패치의 PCM이 0.000001을 처음 넘는 지점은 103,004프레임(약 4.29초)이었다. |
| Synthwave · Neon Afterglow | 12초 RMS 약 0.00265. 매크로 1에서의 peak는 약 0.02993이었다. |
| EDM · Pulse Engine | 12초 RMS 약 0.00318. 매크로 1에서의 peak는 약 0.03342였다. |

검증 환경에서 오디오를 직접 들을 수 없어 네 장르의 균형·음색에 대한 청취 평가는 남아 있다. 위 기록은 렌더된 PCM 관측이다.

### 후속 모듈이 필요한 프리셋

| 단계 | 현재 재생을 막는 모듈과 프리셋 ID |
|---|---|
| M5 | `osc-wavetable` (`soft-horizon`, `event-horizon`, `afterhours`, `electric-choir`), `allpass` (`iron-cathedral`, `event-horizon`, `fractal-steps`, `impact-field`), `wavefolder` (`iron-cathedral`, `rising-tension`), `delay-mod` (`distant-machinery`, `slow-voltage`, `tape-skyline`, `rain-circuit`, `tape-postcard`), `reverb-shimmer` (`orbital-bloom`, `event-horizon`), `filter-ladder` (`acid-current`), `filter-comb` (`impact-field`, `crystal-resonance`), `pitch-shift` (`crystal-resonance`) |
| M6 | `sampler` (`memory-fragments`, `granular-coast`, `tape-postcard`), `granular` (`granular-coast`) |

### M4 재현

1. `npm test`를 실행한다. DSP 소스를 바꾼 경우 `npm run build:worklet`으로 로컬 번들을 갱신한다.
2. Python Playwright와 Chrome이 설치된 환경에서 `python tests/audio/check-browser.py --browser chrome --modulation --generative`를 실행한다. Playwright Firefox는 `--browser firefox`를 쓰고, 별도 설치 경로는 `--executable`로 지정한다.
3. `python -m http.server 8000 --bind 127.0.0.1`을 실행한 뒤 `http://localhost:8000`에서 위 장르 프리셋을 연다. Airlock의 화면 건반 또는 `A W S E D F T G Y H U J K`를 누르면 Note Input을 연주할 수 있다.

## M3 수락 증거

Windows의 Node.js `v25.9.0`, Chrome `158.0.8127.89`, Firefox `155.0`으로 검증했다. [M3 범위](milestones/M3-modulation.md)의 22종을 등록해 총 49종을 실행한다. 기존 프리셋 30개의 JSON, 스키마 `1.0.0`, Tone.js 잠금 파일을 사용한다.

| 검사 | 결과 |
|---|---|
| 구조·커널 | `npm test`에서 설계 **294건**, M1·DSP 합계 **77건**과 UI 모델 검사가 통과했다. 커널은 **64·128·256** 프레임과 길이 1·N인 a-rate 파라미터를 처리했다. 오래된 revision의 명령은 거절했다. |
| 샘플 타이밍 | 브라우저별 Worklet PCM **16회**. 48kHz에서 AD·ADSR 게이트 **127·128·255·256** 프레임이 도착한 샘플에 반응했다. 전체 그래프에서 첫 트리거 **127·128**, 재트리거 **383·384** 프레임도 오차 0이었다. 지연 게이트의 폭, S/H 유지, slew 시간 상수, LFO reset을 확인했다. |
| 적용 모드·장주기 변조 | 브라우저별 전체 그래프 PCM **18회**. 0.05Hz LFO의 필터 변조가 **20초** 뒤 반복됐고, CV 범위 밖 입력은 양 끝값으로 제한됐다. absolute 연결의 base 독립성은 PCM 차이 0, offset 1,200 cents는 **220→440Hz**, VCA의 base 0.5와 CV 0.4는 RMS 약 **0.14142**였다. signal로 연결한 스테레오 엔벌로프 추종기의 오른쪽 입력과 게이트 연결도 확인했다. |
| 네이티브 연결 회귀 | Chrome·Firefox에서 PWM 듀티, FM 인덱스, 크로스페이드, 스테레오 폭, 오디오 레이트 왜곡을 별도 PCM 시험으로 확인했다. M2의 41회 렌더와 예제 재생·정지·그래프 100회 교체도 재검증했다. |
| 프리셋·오프라인 | Below the Surface, Still Current, Fifth Horizon의 기존 데이터를 M3에서 렌더했다. 네트워크를 끈 `file:` 편집과 JSON 저장, localhost의 M3 프리셋 재생을 확인했다. |
| 메인 스레드 부하 | Chrome·Firefox에서 메인 스레드를 250ms 점유한 뒤 스코프 PCM에서 10Hz LFO의 신호·무음 구간이 이어졌고 오디오 시계가 진행됐음을 확인했다. |

[제어 커널](../js/dsp/control-block.mjs)은 Worklet 입출력 길이와 AudioParam의 샘플 값을 읽는다. 숫자 파라미터는 오디오 시계에 예약한다. 이산 명령은 프레임과 해당 그래프 인스턴스의 revision을 확인하며, 늦게 도착한 명령은 다음 처리 가능 샘플에 적용한다. [파라미터 경로](../js/audio/parameter-router.js)는 CV를 포트 단위로 변환한다. 기존 Constant에서 M2로 가는 스칼라 연결도 지원한다.

Clamp에서 뒤집힌 경계, Range Map에서 폭이 0인 입력과 양수가 아닌 로그 출력 끝점은 검증 단계에서 거절한다. 변조되는 왜곡의 2×·4× 경로는 샘플 사이를 보간하고 평균을 취한다. 정확한 고역 aliasing·CPU 특성과 Safari 오디오는 후속 검증 범위다.

### M3 재현

1. `npm test`를 실행한다.
2. Python Playwright와 Chrome이 설치된 환경에서 `python tests/audio/check-browser.py --browser chrome --modulation`을 실행한다. Firefox는 `--browser firefox`를 사용한다.
3. `python -m http.server 8000 --bind 127.0.0.1` 후 `http://localhost:8000`에서 Below the Surface를 검색해 재생한다. M2 오디오 예제는 기존 컬렉션에서 열 수 있다.
4. 제어 커널 변경 후 `npm run build:worklet`으로 [로컬 번들](../js/audio/control-worklet.js)을 갱신한다.

## M2 수락 증거

M2는 Windows의 Node.js `v25.9.0`, Chrome `158.0.8127.89`, Firefox `155.0`으로 확인했다. [M2 명세](milestones/M2-audio-core.md)의 27종을 런타임에 등록했다. 당시에는 별도 컬렉션의 Harmonic Drift와 Low Ember로 재생을 검증했다.

| 검사 | 결과 |
|---|---|
| 구조·모델 | `npm test`에서 설계 **294건**, M1 **54건**, UI 모델 통과. |
| 브라우저 동작 | Chrome·Firefox에서 네트워크를 끈 파일 진입점의 편집 및 JSON 저장을 확인했다. localhost에서는 실행 전 컨텍스트 수 0, 재생 후 1을 확인했다. 두 예제 모두 마스터에서 실제 신호가 관측됐고 정지와 긴급 음소거 후 출력이 0으로 돌아왔다. 시작 차단을 모의하면 UI에 오류를 표시했다. |
| 화면 회귀 | Chrome에서 320–1440px 여섯 화면 폭의 라이브러리·스튜디오에 가로 넘침이 없고 재생 버튼이 표시되는지 확인했다. |
| 배선·계측·편집 | 실제 스코프와 스펙트럼을 확인했다. 재생 중 출력 케이블만 끊으면 무음, 다시 연결하면 신호가 복원됐다. 매크로 변경으로 그래프 생성 횟수가 늘지 않았다. |
| 생명주기 | Chrome·Firefox에서 각각 그래프 100회 교체. 관리 중인 컨텍스트와 상태 리스너는 각각 1개였고, 교차 페이드 중 그래프는 최대 2개였다. 엔진 해제 후 컨텍스트·리스너·그래프·어댑터 수가 0이었다. |
| 오프라인 PCM | 브라우저별 **41회 렌더**, M2 27종 경로 통과. 48kHz 스테레오 Float32에서 48,000프레임과 27프레임 요청이 정확히 맞았다. 사인 주파수 약 440Hz, VCA 0은 무음, 0.5는 RMS 약 0.35355, Constant 0.4를 곱하면 약 0.14142였다. 톱니파의 LPF 20Hz·18kHz 결과가 구분됐다. |
| DSP 재현성 | 동일 노이즈·IR 시드의 반복 PCM 최대 오차 0. 다른 시드는 다른 버퍼를 생성했다. 컴프레서 5ms·2초 릴리스의 레벨 복구 차이를 PCM에서 확인했다. |

Tone.js `15.1.22`와 빌드 도구 esbuild `0.27.3`을 [잠금 파일](../package-lock.json)에 고정했다. [로컬 번들](../vendor/tone/Tone.js)의 SHA-256은 `4c1c61ad28e99e018b71f85e9a9672bda657f0f036bd96b4bc32c53313308d87`이다. 배포 라이선스는 [vendor 라이선스](../vendor/tone/LICENSES.txt)에 있다.

M2의 노이즈는 시드로 합성한 4초 버퍼를 반복한다. 핑퐁 딜레이의 내부 피드백 타이밍에는 브라우저 렌더 퀀텀이 적용된다. 리미터는 고비율 피크 억제를 사용하며 true-peak 수치 시험은 M7에 남아 있다. 실제 기기 청취와 Safari의 오디오 경로는 미검증이다.

### M2 재현

1. `python -m http.server 8000 --bind 127.0.0.1`을 실행하고 `http://localhost:8000`의 **M2 오디오 예제**에서 패치를 연다.
2. 스튜디오의 **재생**, **정지**, **긴급 음소거**를 확인한다. `index.html`을 파일로 직접 열어도 패치를 편집하고 JSON을 저장할 수 있다.
3. `npm test`로 모델과 구조를 확인한다. Python Playwright와 Chrome이 있는 환경에서 `python tests/audio/check-browser.py --browser chrome`으로 소리와 PCM을 검증한다. Playwright용 Firefox가 있으면 `--browser firefox`를 사용한다. 별도 설치 경로는 `--executable`로 지정할 수 있다.
4. 번들을 다시 만들려면 `npm ci --ignore-scripts`와 `npm run vendor:tone`을 실행한다.

## M1 수락 증거

Windows에서 Node.js `v25.9.0`과 Chrome `158.0.8127.89`로 확인했다.

| 검사 | 결과 |
|---|---|
| `node tools/validate-project.mjs` | **293건 통과.** 로컬 실행 스크립트와 브라우저용 스키마가 정본과 일치한다. |
| `node --test tests/project/verify-graph.mjs` | **54건 통과.** 프리셋 30개와 잘못된 패치 19종, 출력 도달성, 배열 순서와 무관한 결정적 컴파일, 불변 스냅샷, 상태·자산 왕복, 편집 명령을 확인했다. |
| `node tools/verify-ui-model.cjs` | 기존 프리셋·매크로·카탈로그와 연결 단위 편집을 검증했다. 파일 입력 실패 및 먼저 시작한 비동기 불러오기가 더 최근의 성공 작업을 덮어쓰지 않는지 확인했다. |
| Chrome 오프라인 `file:` | 프리셋 30개를 기존 UI에서 열어 카드·케이블 수와 컴파일 revision을 확인했다. 외부 요청과 처리되지 않은 JavaScript 오류는 0건이었다. |
| Chrome 파일 선택·다운로드 | 잘못된 파일 **16종**에서 현재 패치, 선택 모듈, revision, 로컬 저장, undo/redo를 보존했다. 정상 샘플 패치의 스텝, 자산 참조·출처, 매크로, 좌표, 렌더 설정이 다운로드 및 재실행 복원 후 일치했다. |
| Chrome 편집 이력 | 매크로 슬라이더를 여러 입력 이벤트에 걸쳐 드래그한 뒤 실행 취소 한 번으로 되돌렸다. 실행 취소·다시 실행이 새 revision을 발급하고, 실행 취소 50개 상한이 적용됐다. |
| 기존 UI 회귀 확인 | Chrome에서 M0의 여섯 화면 폭, 키보드·마우스 랙 조작과 JSON 왕복을 재검증했다. Firefox `155.0`에서 localhost의 프리셋 열기와 파일 왕복도 통과했다. |

패치 스키마 `1.0.0`의 정본은 유지하고 브라우저용 데이터만 같은 생성기에서 출력한다. `FormantCore.compilePatch(patch, revision)`가 정렬된 노드와 케이블, 상류·하류 인덱스, 출력에 도달하는 노드, 유효 포트 단위·채널 정책·변환을 불변 계획에 담는다. [패치 형식과 컴파일 계약](10-patch-format.md)을 기준으로 M2 런타임에서 계획을 소비한다.

기존 M0가 따로 편집하던 시퀀서의 `length`와 스텝 배열 개수가 다르면 두 값을 보존하고 경고한다. 선언된 미연결 자산은 경고하며, 존재하지 않는 자산 ID를 명시한 참조는 오류다.

### M1 재현

위 세 Node 명령을 실행한 뒤 [index.html](../index.html)을 인터넷 연결 없이 연다. 샘플 기반 프리셋을 저장했다가 불러와 동일한 JSON으로 다시 저장되는지 확인한다. 저장본 복사본에 임의 최상위 필드를 넣거나 연결 포트를 잘못 지정한 뒤 불러오면 오류가 표시되고 기존 패치와 실행 취소 기록이 유지된다.

## M0 수락 증거

Windows에서 Node.js `v25.9.0`과 Playwright가 실행한 Chrome `158.0.8127.89`, Firefox `155.0`으로 검증했다.

| 검사 | 결과 |
|---|---|
| `node tools/validate-project.mjs` | 292건 통과. 모듈 72종, 프리셋 30개, 매크로 경계·복원 120건, 예제 30개 |
| `node tools/verify-ui-model.cjs` | 프리셋 30개와 모듈 추가·상세 각 72건 통과. 연결 단위를 무효화하는 편집은 이전 값 복원 |
| Chrome 직접 열기 | `file:`에서 외부 요청과 스크립트 오류 없이 프리셋 30개를 UI로 열었고 카드 및 케이블 수를 확인했다. 샘플 기반 프리셋에서 필요한 자산 안내도 확인했다. |
| Chrome 반응형 화면 | 320, 390, 430, 768, 1024, 1440px에서 세 작업 화면의 페이지 가로 넘침과 주요 버튼 잘림을 검사했다. 화면 캡처에서 좁은 메뉴, 빈 랙, 모달, 스튜디오 배치를 확인했다. 320px와 1440px에서 화면 맞춤 후 모든 모듈 카드가 랙 가시 영역 안에 들어왔다. |
| Chrome 키보드·마우스 | 본문 건너뛰기, 검색, 필터와 즐겨찾기 포커스, 상세 창 닫기, 매크로·숫자 입력, 모듈 선택·이동, 실행 취소·다시 실행, 케이블 선택·연결·삭제를 확인했다. 모듈을 드래그하면 케이블이 따라갔고 입력 포트의 중복 연결은 거절됐다. 390px 터치 에뮬레이션에서 화면 전환과 패치 열기를 확인했다. |
| Chrome 파일 왕복 | 편집한 패치를 다운로드하고 새 패치로 전환한 뒤 파일 선택기로 불러왔다. 매크로, 파라미터, 모듈 좌표, 연결을 포함한 전체 JSON이 일치했다. 깨진 JSON, 미등록 모듈, 2MB 초과 입력에서 기존 편집 상태를 보존했다. |
| localhost | Chrome에서 프리셋 열기와 새로고침 후 로컬 저장 복구를 확인했다. Firefox에서 프리셋 열기, JSON 다운로드, 파일 선택기를 통한 복원이 통과했다. |

`tools/validate-project.mjs`는 Windows에서 상대 경로 구분자를 정규화한다. `index.html`, `css/styles.css`, `js/app.js`는 포커스 표시와 이동, 좁은 화면의 메뉴·카드·랙 배치, 모듈 및 케이블 조작을 개선했다. JSON 왕복에는 기존 `schemaVersion: 1.0.0` 계약을 사용했다.

### 재현

1. 프로젝트 폴더에서 위 두 Node 명령을 실행한다.
2. Chrome에서 [index.html](../index.html)을 직접 열고, 개발자 도구의 반응형 화면에서 320px와 1440px를 비교한다. localhost로 확인하려면 프로젝트 폴더에서 `python -m http.server 8000 --bind 127.0.0.1`을 실행하고 `http://localhost:8000`을 연다.
3. Ambient의 Quiet Architecture를 열고 매크로와 인스펙터의 값을 바꾼다. 모듈 제목을 드래그하거나 키보드로 선택한 뒤 `Alt`와 방향키로 옮긴다. 출력·입력 포트와 케이블을 눌러 연결을 편집하고 ‘화면에 맞춤’을 실행한다.
4. ‘패치 저장’으로 JSON을 다운로드하고 ‘새 패치’를 만든다. ‘불러오기’에서 같은 파일을 선택한 뒤 다시 저장해 두 JSON의 값과 연결, 좌표를 비교한다. 잘못된 JSON을 선택해 오류 메시지와 현재 패치 유지도 확인한다.

## M0 검증 범위

M0 검증은 설계 프리셋의 탐색, 편집, JSON 저장에 한정됐다. 기존 장르 프리셋은 기초 악기·질감·루프 레시피다. 실제 재생 검증은 M2 오디오 예제와 기본 모듈 경로에서 수행했다.

Safari, 실제 모바일 기기, 스크린리더 조합은 검증 범위에 포함되지 않았다. 첫 전달본의 검증 기록은 [검증 보고서](11-validation-report.md)에 있다.

## 다음 담당자가 할 일

프리셋의 직접 청취 평가와 실제 Safari·모바일 오디오 및 중단 복구를 검증한다. [모듈 수락표](module-implementation-matrix.md)의 남은 DSP 경계를 확인한 뒤 [M7](milestones/M7-release.md) 공개 v1 기준을 다시 판정한다.

상태 갱신은 구현 파일, 실행 명령, 실제 결과를 함께 기록한다. 미래 단계의 시험 목록이 있다는 이유로 통과로 표시하지 않는다.
