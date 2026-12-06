# 녹음·렌더링·샘플 자산 계획

적용 마일스톤 M6 · 샘플 연결, 실시간 녹음, 오프라인 WAV 구현

## 1. 내보내기 종류를 분리한다

| 기능 | 저장하는 것 | 적절한 경로 | 완료 시 사용자에게 표시할 정보 |
|---|---|---|---|
| Patch export | 모듈·연결·설정·seed | JSON 직렬화 | 프로젝트 형식/버전, missing assets |
| 실시간 간편 녹음 | 현재 연주 결과 | MediaRecorder/Tone.Recorder | 실제 MIME, 실제 길이, 파일 크기 |
| 실시간 PCM 녹음 | 연주 PCM 샘플 | Worklet tap + 전송 큐 + encoder worker | 누락 프레임 수, 채널, sample rate |
| Offline render | 지정 timeline을 다시 계산한 PCM | Tone.Offline/OfflineAudioContext 또는 검증된 custom renderer | render 길이+tail, 설정, 경고 |

`Tone.Recorder`는 MediaRecorder 래퍼다. 샘플 정확한 시작/종료 예약과 WAV 인코딩을 제공한다고 간주하지 않는다. MIME은 실제 반환값을 확인한다. `.webm` Blob의 확장자를 `.wav`로 바꾸는 것은 인코딩이 아니다. [Tone Recorder](https://tonejs.github.io/docs/15.1.22/classes/Recorder.html)

## 2. 오프라인 그래프 재구성

렌더 버튼은 패치 스냅샷, 샘플, 시드와 연주 기록을 고정해 새 `OfflineAudioContext`에 오디오 그래프를 만든다. Tone 노드도 그 컨텍스트를 감싼 `Tone.OfflineContext`에 생성한다. IR 생성, 샘플 디코딩, Worklet 등록을 마친 뒤 오프라인 오디오 시계에 맞춰 렌더한다. [Tone OfflineContext](https://tonejs.github.io/docs/15.1.22/classes/OfflineContext.html)

렌더 길이는 `compositionSeconds + tailSeconds`다. 소스·gate·시퀀서가 계속 돌아가면 tail 구간도 새 소리를 만들기 때문에 composition 종료 시점에 신규 excitation을 중지한다. 리버브·delay는 이후 남겨 둔다. 무한 sustain/불안정 feedback은 길이 제한과 강제 fade로 종료한다. 프리셋의 추천 tail은 권장값이며 실제 decay threshold 결과로 검증한다.

live 조작은 기록된 automation이 있어야 render에서 재생할 수 있다. 즉흥 연주의 정확한 결과를 원하는 경우 실시간 PCM 녹음을 제공하고, preset의 seed만 저장하면 모든 손 조작이 재현된다고 설명하지 않는다.

노트와 예약 가능한 파라미터는 Firefox에서도 연주 기록대로 렌더된다. 재생 중 바뀐 네이티브 파형·노이즈·일부 이펙트 설정을 재현하려면 오프라인 렌더의 `suspend()`가 필요하다. Firefox 155에서는 이 경우 WAV 저장 전에 안내를 표시한다. 일반 렌더에는 진행 상태를 표시하고, 수치 진행률은 WAV 인코딩에 들어가면 표시한다. [Firefox 추적 이슈](https://bugzilla.mozilla.org/show_bug.cgi?id=1265406)

## 3. 메모리와 긴 곡

AudioBuffer는 채널별 Float32 PCM으로 저장된다. 기본 데이터 메모리는 `초 × sampleRate × 채널 × 4 bytes`다. [AudioBuffer](https://developer.mozilla.org/en-US/docs/Web/API/AudioBuffer)

| 스테레오 48kHz 길이 | PCM Float32 버퍼만의 크기 | 24bit PCM 파일 데이터 |
|---:|---:|---:|
| 1분 | 23.04 MB | 17.28 MB |
| 10분 | 230.40 MB | 172.80 MB |
| 60분 | 1,382.40 MB | 1,036.80 MB |
| 180분 | 4,147.20 MB | 3,110.40 MB |

위 값은 decimal MB이며 계산식으로 산출한 이론값이다. 인코더 입력 복사, Blob, IR, 샘플, delay 상태, 브라우저 overhead는 포함하지 않는다. 시험 전 “몇 시간 무제한 렌더”를 제공하지 않는다.

M6 첫 목표는 지정된 메모리 예산 내의 단일 offline render와 실시간 녹음이다. 예상 메모리를 계산해 허용치를 넘으면 더 짧은 길이 또는 streaming 녹음을 제안한다. 긴 곡을 위해 여러 OfflineAudioContext를 초기화해 이어 붙이는 방식은 delay·reverb·phase·PRNG 상태를 잃기 쉽다. sample-continuous chunk rendering은 **모든 상태를 이어갈 수 있는 별도 renderer**가 필요하며, 기존 native/Tone 노드의 내부 상태를 일반 API로 임의 추출할 수 있다고 가정하지 않는다.

현재 오프라인 렌더는 곡과 잔향을 합쳐 최대 600초, 작업 메모리 추정치 768MiB까지 허용한다. 인코더는 입력 PCM과 생성 파일·Blob의 중복 메모리를 추정하고, 그래프에서 쓰는 샘플의 추가 복사량도 확인한다. 실시간 PCM 녹음은 최대 180초, 간편 녹음은 최대 600초 또는 48MiB다. 중단되거나 일부 프레임이 누락된 경우 부분 녹음으로 표시한다.

장시간 전략은 두 가지다. 첫째, 하나의 지속되는 live graph를 PCM tap으로 녹음해 청크를 순서대로 기록한다. 둘째, 자체 커널에서 snapshot/restore 가능한 DSP만으로 streaming offline renderer를 만든다. 후자는 M7 이후 확장 후보로 남겨도 72-module v1의 기본 출력 목표를 만족할 수 있다.

## 4. 파일 형식

초기 공식 출력은 stereo WAV PCM16/24 및 float32를 목표로 한다. WAV 인코더는 RIFF chunk 길이, little endian, interleaving, blockAlign, byteRate, format code를 검증한다. PCM 양자화는 clamp·round·dither 정책을 문서화하고, float WAV에는 올바른 format tag를 쓴다. 4GiB를 넘는 RIFF/WAV의 한계에 도달하면 RF64 또는 split 파일 설계를 추가하기 전 저장을 거절한다.

PCM 16·24비트는 범위 안에서 반올림하며 디더를 추가하지 않는다. Float32는 IEEE float 형식과 `fact` 청크를 기록한다. 입력 샘플의 비유한 값은 0으로 처리한다. 간편 녹음은 MediaRecorder가 실제 반환한 MIME으로 확장자를 정한다.

MP3·FLAC은 별도 인코더와 라이선스·성능 확인 뒤 추가한다. `MediaRecorder.isTypeSupported()`가 true여도 자원 부족 등으로 녹음은 실패할 수 있으므로 녹음 완료 및 decode 검증이 필요하다. [MediaRecorder MIME 검사](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)

## 5. 샘플 기반 프리셋

사용자 샘플 프리셋은 선택한 오디오의 참조를 저장한다. 필요한 역할·권장 길이·허용 채널·기준 음은 프리셋 메타데이터에 기록한다. 패치에 파일이 필요하면 연결 안내를 표시한다.

Quiet Architecture · Piano에는 Alexander Holm의 CC BY 3.0 Salamander Grand Piano v3 녹음 8개를 내장했다. `Tone.Sampler`가 같은 사이트에서 받은 녹음을 바탕으로 악보의 음을 예약한다. 내장 악기 ID와 악보는 패치에 함께 저장된다. [원본·변경 내역·해시](../audio/salamander/ATTRIBUTION.txt)

자산 record 제안:

```json
{
  "id": "asset_user_01",
  "name": "my-field-recording.wav",
  "sha256": "computed-on-import",
  "mimeType": "audio/wav",
  "sampleRate": 48000,
  "channels": 2,
  "duration": 12.5,
  "rootNote": 60,
  "origin": "user-import",
  "license": "user-provided",
  "storageKey": "indexeddb-key"
}
```

단순 patch JSON에는 오디오 바이너리나 브라우저 Blob URL을 넣지 않는다. Blob URL은 세션을 넘어서 durable asset ID로 사용할 수 없다. asset은 IndexedDB 등 로컬 저장소에 두고, 외부 공유 시 별도의 project bundle과 재연결 기능을 제공한다. 샘플을 지우면 사용 중인 node 목록을 알려 주고 참조를 끊거나 re-link 상태로 전환한다.

M6은 WAV, FLAC, MP3, Ogg를 브라우저가 지원하는 범위에서 읽는다. 파일은 최대 24MiB, 120초, 모노 또는 스테레오, 8–96kHz로 제한한다. SHA-256으로 일치하는 원본을 IndexedDB에서 되찾는다. 다른 브라우저에는 패치 JSON과 원본 파일을 함께 옮긴 뒤 재연결한다. [구현 결정](adr/005-m6-local-audio-export.md)

## 6. 음원 결과물 QA

테스트용 sine, impulse, stereo L/R 식별 신호를 생성해 저장하고 재디코딩한다. 표본 수·채널 순서·파일 길이·실제 포맷이 export 설정과 일치해야 한다. render cancellation은 임시 URL, buffer, writer를 해제하고 이전 완성 파일을 손상시키지 않는다. recording 중 입력 중단·탭 비활성화·컨텍스트 suspended·메모리 부족은 파일의 부분 완료 상태를 명확히 표시한다.

24bit/48kHz라는 파일 규격만으로 음질을 보증하지 않는다. 음원 품질의 완료 조건에는 clipping, DC, aliasing, gain staging, tail 잘림과 실제 청취 평가가 포함된다. 자동 생성 음악은 key·scale·density 제약을 통과한 뒤 여러 seed를 비교해 평가한다.
