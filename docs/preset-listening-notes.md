# 프리셋 렌더와 청취 검토

갱신일 **2026-12-04 (Asia/Seoul)**

음향 계측은 브라우저에서 공장 프리셋을 열고 JSON으로 저장한 뒤 새 패치에서 다시 읽는 흐름을 따른다. 같은 시드와 패치를 24kHz 스테레오로 다시 계산한다. 진단용 WAV는 곡 12초와 잔향 2초를 PCM24로 인코딩한다. 실제 작품의 전체 길이와 권장 잔향은 프리셋별 [레시피](05-presets.md)에 기록되어 있다.

테스트는 매크로 네 개 각각의 양 끝이 지정한 숫자 파라미터를 유효한 두 값으로 바꾸는지 검사한다. 이어 각 매크로를 기본값에서 먼 쪽으로 옮긴 패치를 렌더해 PCM 차이를 비교한다. 샘플 프리셋 3개에는 독립 채널의 합성 WAV를 연결한다. 출력에는 샘플 피크·RMS·채널별 DC·신호 시작·잔향 RMS를 기록하고, 별도 FFmpeg 디코더로 통합 LUFS와 true peak를 측정한다. [FFmpeg EBU R128 필터](https://ffmpeg.org/ffmpeg-filters.html#ebur128-1)

2026-12-04에 사용자가 공개 베타의 Quiet Architecture와 Clockwork Moss에서 청취 볼륨은 적절했고 음역의 깊이와 반복감은 개선할 여지가 있다고 확인했다. 조정한 프리셋의 직접 청취는 후속 검토 대상이다. 브라우저 청취 볼륨과 WAV 파일 자체의 레벨은 각각 확인한다.

## 2026-12-04 음색 조정

Quiet Architecture는 C2에서 시작하는 느린 저음 구절과 쉼표가 있는 48초 선율에 FM 건반을 겹친다. Clockwork Moss는 F장조 오음계의 기존 확률·유클리드 계열에 서로 다른 길이의 저음 구절을 두고 딜레이의 반복을 짧게 정리했다. 두 패치의 FM 배음은 타격 뒤 빠르게 줄어들고, 콤 필터는 건반 음정을 따라 공명한다. **밝기**는 기본 필터와 건반 타격의 배음을 함께 바꾼다.

음소거 Edge `158.0.4370.45`에서 수정 전후를 각각 28초와 잔향 3초의 48kHz 스테레오 PCM24로 렌더했다. 한 파일당 1,488,000프레임을 FFmpeg로 다시 열었다. 아래 대역 값은 같은 설정으로 계산한 대역 RMS이며, 청취 볼륨 보정 없이 비교했다.

| 프리셋 | 20–120Hz RMS(dBFS) | 500–2,500Hz RMS(dBFS) | 통합 음량(LUFS) | True peak(dBTP) |
|---|---:|---:|---:|---:|
| Quiet Architecture | −84.11 → −64.59 | −67.70 → −64.22 | −45.9 → −47.6 | −38.0 → −35.4 |
| Clockwork Moss | −110.88 → −64.14 | −102.02 → −58.24 | −47.4 → −48.1 | −36.9 → −34.4 |

같은 시드와 설정으로 다시 렌더했을 때 최대 PCM 편차는 Quiet Architecture `3.73e−9`, Clockwork Moss `0`이었다. 프리셋 목록에서 다시 열면 조정된 구성이 로드된다. 이전 패치 JSON에는 저장 시점의 배선과 설정이 담겨 있다.

## 2026-12-03 베타 브라우저 계측 결과

Windows에서 Chrome `158.0.8127.89`와 Firefox `155.0`, FFmpeg `N-125365-g9a01c1cb6c0`를 사용했다. 브라우저마다 프리셋 30개를 열고 JSON 왕복, 기본 WAV 30개 독립 디코딩, 같은 시드 재렌더, 매크로 120개의 양 끝 값 검사를 통과했다. WAV마다 336,000프레임과 마지막 무음 프레임을 확인했다. Quiet Architecture는 검색, 키보드 매크로 두 개, 재생·정지, Studio의 48kHz WAV 저장까지 두 브라우저에서 통과했다.

30개 프리셋의 활성 출력 경로는 총 45종의 고유 모듈을 사용하며 패치당 8–17개 인스턴스를 포함했다. 같은 브라우저에서 반복 렌더 간 PCM 최대 차이는 Chrome에서 `3.26e−9`, Firefox에서 0이었다. 모든 파일의 최대 true peak는 −28.0dBTP였고, 채널별 DC 평균의 최대 절댓값은 `7.47e−5`였다. 네 매크로를 함께 바꾼 설정은 30개 모두 PCM에 감지 가능한 변화가 나타났다.

WAV 통합 음량은 Chrome −69.4~−39.7LUFS, Firefox −68.5~−39.7LUFS였다. Distant Machinery의 기본 출력이 가장 조용했고, Lunar Signals는 같은 시드에서 유효 신호가 약 5초에 시작했다. Acid Current의 통합 음량은 두 브라우저에서 2.4LU 차이가 났다. 파일에는 Studio의 청취 볼륨 보정이 적용되지 않는다.

| 프리셋 | 활성 노드 | Chrome LUFS / dBTP | Firefox LUFS / dBTP | 첫 신호 초 (Chrome / Firefox) |
|---|---:|---:|---:|---:|
| [Quiet Architecture](../examples/quiet-architecture.patch.json) | 11 | -46.3 / -37.9 | -46.2 / -37.9 | 0.019 / 0.019 |
| [Soft Horizon](../examples/soft-horizon.patch.json) | 12 | -47.9 / -40.4 | -47.9 / -40.4 | 0.024 / 0.024 |
| [Glass Garden](../examples/glass-garden.patch.json) | 12 | -48.5 / -41.6 | -48.5 / -41.5 | 0.024 / 0.024 |
| [Below the Surface](../examples/below-the-surface.patch.json) | 10 | -52.8 / -44.9 | -52.8 / -44.8 | 0.006 / 0.006 |
| [Iron Cathedral](../examples/iron-cathedral.patch.json) | 13 | -51.8 / -41.8 | -51.8 / -41.8 | 0.029 / 0.029 |
| [Distant Machinery](../examples/distant-machinery.patch.json) | 9 | -69.4 / -59.3 | -68.5 / -57.9 | 0.008 / 0.008 |
| [Orbital Bloom](../examples/orbital-bloom.patch.json) | 12 | -46.9 / -40.6 | -46.9 / -40.6 | 0.017 / 0.017 |
| [Event Horizon](../examples/event-horizon.patch.json) | 12 | -53.9 / -46.4 | -53.9 / -46.3 | 0.006 / 0.006 |
| [Lunar Signals](../examples/lunar-signals.patch.json) | 14 | -49.4 / -38.6 | -49.2 / -38.5 | 5.007 / 5.007 |
| [Still Current](../examples/still-current.patch.json) | 10 | -51.2 / -42.4 | -51.2 / -42.4 | 0.006 / 0.006 |
| [Fifth Horizon](../examples/fifth-horizon.patch.json) | 11 | -56.7 / -47.1 | -56.7 / -47.1 | 0.006 / 0.006 |
| [Slow Voltage](../examples/slow-voltage.patch.json) | 12 | -52.2 / -41.1 | -52.2 / -41.1 | 0.006 / 0.006 |
| [Chance Garden](../examples/chance-garden.patch.json) | 14 | -51.1 / -40.1 | -51.3 / -41.0 | 3.340 / 3.340 |
| [Clockwork Moss](../examples/clockwork-moss.patch.json) | 14 | -48.0 / -38.8 | -48.4 / -38.8 | 4.292 / 4.292 |
| [Fractal Steps](../examples/fractal-steps.patch.json) | 15 | -47.4 / -36.5 | -47.3 / -36.7 | 0.011 / 0.011 |
| [Neon Afterglow](../examples/neon-afterglow.patch.json) | 16 | -49.7 / -39.7 | -49.8 / -39.2 | 0.006 / 0.006 |
| [Midnight Drive](../examples/midnight-drive.patch.json) | 16 | -56.4 / -42.8 | -56.4 / -42.8 | 0.007 / 0.007 |
| [Tape Skyline](../examples/tape-skyline.patch.json) | 17 | -54.4 / -43.7 | -54.4 / -43.6 | 0.006 / 0.006 |
| [Pulse Engine](../examples/pulse-engine.patch.json) | 16 | -49.4 / -38.2 | -49.5 / -38.5 | 0.006 / 0.006 |
| [Acid Current](../examples/acid-current.patch.json) | 16 | -58.1 / -44.7 | -55.7 / -41.6 | 0.007 / 0.007 |
| [Afterhours](../examples/afterhours.patch.json) | 17 | -54.6 / -44.8 | -55.0 / -44.2 | 0.007 / 0.007 |
| [Airlock](../examples/airlock.patch.json) | 10 | -66.5 / -51.6 | -66.5 / -51.6 | 0.107 / 0.107 |
| [Rising Tension](../examples/rising-tension.patch.json) | 11 | -57.2 / -46.9 | -57.1 / -46.8 | 0.340 / 0.332 |
| [Impact Field](../examples/impact-field.patch.json) | 15 | -55.8 / -40.8 | -55.8 / -40.8 | 0.107 / 0.107 |
| [Rain Circuit](../examples/rain-circuit.patch.json) | 8 | -65.4 / -56.8 | -65.4 / -56.8 | 0.007 / 0.007 |
| [Electric Choir](../examples/electric-choir.patch.json) | 13 | -64.6 / -55.8 | -64.6 / -55.8 | 0.056 / 0.056 |
| [Crystal Resonance](../examples/crystal-resonance.patch.json) | 15 | -39.7 / -28.0 | -39.7 / -28.0 | 3.184 / 3.184 |
| [Memory Fragments](../examples/memory-fragments.patch.json) | 12 | -54.5 / -45.0 | -55.3 / -45.9 | 0.038 / 0.038 |
| [Granular Coast](../examples/granular-coast.patch.json) | 9 | -58.4 / -47.2 | -58.4 / -47.2 | 0.106 / 0.106 |
| [Tape Postcard](../examples/tape-postcard.patch.json) | 13 | -60.5 / -51.0 | -60.5 / -51.0 | 0.054 / 0.054 |

첫 신호 시각은 한 채널이라도 절댓값이 `1e−5`를 넘은 최초 프레임을 초로 변환했다.

## 청취할 항목

| 분류 | 청취 항목 |
|---|---|
| Ambient | 패드 어택과 필터 움직임, 딜레이·리버브가 이어지는 길이 |
| Dark Ambient | 저역 헤드룸, 비선형 배음의 거친 정도, 잔향의 저역 누적 |
| Space Ambient | Shimmer나 변조 딜레이의 피드백, 좌우 퍼짐과 음정 변화 |
| Drone | 지속음에서의 레벨과 비팅, 긴 시간의 변조와 잔향 |
| Generative | 여러 시드의 음역·음계·이벤트 밀도, 긴 공백과 노트 충돌 |
| Synthwave | 베이스·아르페지오의 게이트, 박자 변화에 따른 발음 |
| EDM | 킥과 베이스의 헤드룸, 압축에 따른 레벨 변화와 펌핑 |
| SFX | 저장된 트리거의 어택, 일회 재생의 길이와 끝의 음량 |
| Synthetic | 노이즈와 공진의 질감, 변조가 강한 구간의 배음 |
| Sample | 샘플을 바꾼 뒤 음높이·루프 경계·그레인 겹침, 원샷 길이와 스테레오 이미지 |

## 재현

Python Playwright와 FFmpeg를 준비한 뒤 `python tests/integration/check-presets.py --browser chrome`을 실행한다. Firefox는 `--browser firefox`를 사용한다. `--report <파일>`로 수치 JSON을 저장하고 `--wav-dir <폴더>`로 30개 WAV 파일을 남길 수 있다.
