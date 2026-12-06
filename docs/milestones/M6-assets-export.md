# M6 — 샘플 자산과 실제 음원 내보내기

## 목표

sample/granular preset을 실제 입력 파일로 실행하고, 사용자가 만든 소리를 음원 파일로 저장한다. project JSON 저장과 audio export를 서로 다른 기능으로 제공한다.

## 카탈로그 구현 범위

이 단계의 고유 모듈은 **2종**이다. 아래 ID는 실제 `data/modules.json`의 milestone 배정에서 가져왔다. 완료 상태는 구현·시험 후 별도로 갱신한다.

`sampler`, `granular`

## 선행 조건

M2–M5 엔진이 patch snapshot에서 재구성되고 필요한 DSP 커널이 offline context에서 동작하는지 개별 확인했다. `docs/07-recording-assets.md`의 format·tail·memory 정책을 적용한다.

## 작업

1. 사용자 file 선택·decode·waveform metadata·root note·asset hashing을 구현한다.
2. asset ID 참조와 local storage를 연결하고 missing/relink state를 제공한다.
3. sampler/granular kernel에 buffer를 전달하고 재생률·loop·grain parameter를 실제 구현한다.
4. 실시간 간편 녹음은 MIME 검사와 실제 반환 포맷에 맞게 저장한다.
5. sample 정확 PCM tap과 파일 인코딩 worker를 분리한다.
6. offline graph를 새 context에서 만들고 composition end와 tail을 처리한다.
7. WAV16/24/float32 header/data를 검증한다. 진행률·취소·실패 상태를 완성한다.
8. 예상 메모리·실제 사용량을 확인하고 허용 길이 상한을 설정한다.

## 예상 파일

- [ ] `js/assets/asset-store.js`, `asset-importer.js`
- [ ] `js/audio/sample-adapters.js`
- [ ] `js/export/recorder.js`, `offline-renderer.js`
- [ ] `js/export/wav-encoder.js`, worker entry
- [ ] `tests/export/`, decoded fixtures
- [ ] missing-assets UI, export dialog 및 포맷 도움말

## 핵심 계약

Tone.Recorder는 encoded Blob을 반환하므로 실제 MIME과 extension을 일치시킨다. PCM WAV는 별도 인코딩한다. [Recorder](https://tonejs.github.io/docs/15.1.22/classes/Recorder.html)

Tone.Offline에서 해당 context용 node를 callback 내부에 생성·예약한다. live graph를 그대로 재사용하지 않는다. 샘플 decode/IR/Worklet 준비를 완료한 후 render한다. [Offline](https://tonejs.github.io/docs/15.1.22/functions/Offline.html)

asset bytes는 patch JSON에 매번 중복 저장하지 않는다. asset은 ID/hash·metadata로 참조하고 bundling은 별도 작업이다. sample preset은 필요한 asset이 없을 때 동작 가능한 것처럼 플레이하지 않는다. 현재 ZIP에는 출처 불명 소리를 넣지 않는다.

## 수락 시험

- WAV/지원 압축 오디오를 불러와 실제 duration/channels/rate를 확인한다.
- 재생률·root pitch·loop 경계·grain position이 소리에 반영된다.
- asset 재연결/삭제/프로젝트 재열기 후 상태가 일관된다.
- 60초 composition + 설정 tail이 정확한 표본 수로 출력된다.
- 저장한 WAV를 독립 decoder로 다시 열어 headers, channel order, bit depth를 확인한다.
- render cancel·MIME unsupported·decode 실패·메모리 부족에서 현재 patch는 보존된다.
- 같은 seed/event timeline의 own kernel render가 반복 가능하다. 외부 native 알고리즘 비교는 명시 tolerance를 쓴다.
- 10분 render를 실제 기준 환경에서 통과시킨 뒤 더 긴 길이를 검토한다. 1~3시간 가능을 측정 전 보장하지 않는다.

## 장시간 파일 제한

native/Tone graph의 내부 delay/reverb 상태는 일반 API로 모두 직렬화할 수 있다고 가정하지 않는다. 짧은 offline context를 여러 개 만들어 이어 붙이는 단순 방식은 채택하지 않는다. 장시간 PCM streaming 녹음 또는 별도 stateful renderer는 별도의 검증 경로다. RIFF 4GiB 한계 및 브라우저 메모리 한도를 탐지한다.

## 인수인계 프롬프트

> M6의 asset lifecycle과 실제 audio export를 구현하세요. 먼저 60초 fixture의 WAV round trip을 검증하고, 간편 녹음 Blob의 MIME을 WAV와 혼동하지 마세요. offline context에 새 graph를 만들고 tail/seed/automation을 보존하세요. sample preset의 missing asset 상태를 완성하고, 메모리 예산을 넘는 export는 명확히 처리하세요. 검증되지 않은 장시간 렌더 기능을 무제한으로 노출하지 마세요.

## 종료 gate

파일이 존재하는 것뿐 아니라 독립 decode와 음향 비교가 통과해야 한다. patch JSON을 `.wav`로 저장하거나 무음 WAV를 생성한 것은 완료가 아니다.
