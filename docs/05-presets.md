# 05 — 프리셋 설계와 음원 레시피

## 범위와 정본

이 패키지는 10개 분류의 **프리셋 31개**를 포함한다. 각 프리셋은 노드, 배선, 파라미터, 시퀀스 상태, 매크로 매핑을 가진 패치다. 전체는 **416개 노드 인스턴스와 430개 연결**, 패치당 4개 매크로를 사용한다.

정본은 [presets.json](../data/presets.json)이다. 브라우저용 [presets-data.js](../js/presets-data.js)와 개별 [examples](../examples/)의 `*.patch.json`은 같은 내용을 담는다. [generate_presets.mjs](../tools/generate_presets.mjs)가 생성하고 [validate-project.mjs](../tools/validate-project.mjs)가 참조·범위·복제본 일치를 검사한다.

소리 설명은 각 레시피가 목표로 한 음향이다. 앱에서 31개를 실제 그래프로 렌더할 수 있다. 사용자 샘플 프리셋 3개에는 파일을 연결하고, Quiet Architecture · Piano는 내장 녹음으로 재생한다. `performance.audioStatus`의 `not-rendered`는 프리셋 생성 시의 메타데이터이고, 엠비언트 120초와 효과음 20초는 편집할 수 있는 추천 렌더 길이다. 청취 평가와 자동 레벨 측정은 [M7 프리셋 노트](preset-listening-notes.md)를 따른다.

## 초보자의 사용 흐름

Library에서 분위기와 난이도로 프리셋을 고른다. Studio에서 먼저 밝기·공간·움직임·존재감 또는 발생 밀도 네 매크로를 조절한다. 이후 모듈 상세에서 실제로 변한 파라미터를 확인하고 배선과 모듈을 편집한다. 같은 프리셋을 다시 불러오면 원래 설계에서 다시 시작할 수 있다. JSON 다운로드는 패치 저장이며 PCM/WAV 저장은 M6 범위다.

난이도는 UI 학습 분류다. `beginner` 프리셋에도 M5의 고급 알고리즘이 들어갈 수 있다. 사용자에게 어려운 알고리즘을 직접 설정하게 하는 것과, 내부 알고리즘의 개발 난이도는 구별한다.

## 31개 구성표

‘필요 모듈 단계’는 해당 패치가 참조하는 모듈 중 가장 늦은 계획 단계다. 그 단계가 끝났다는 뜻이 아니며 실제 사용에는 M1의 그래프 계약, 관련 모듈의 음향 검증, 해당 프리셋의 청취 검토가 필요하다. 녹음·WAV 출력은 모든 패치에서 M6, 제품 승인과 브라우저 회귀 검증은 M7이다.

| 분류 | 프리셋 / 개별 패치 | 난이도 | BPM / 조성 | 노드 / 연결 | 필요 모듈 단계 |
|---|---|---|---|---:|---|
| 엠비언트 | [Quiet Architecture](../examples/quiet-architecture.patch.json) | 입문 | 60 / C major | 23 / 29 | M5 |
| 엠비언트 | [Quiet Architecture · Piano](../examples/quiet-architecture-piano.patch.json) | 입문 | 60 / C major | 7 / 6 | M6 |
| 엠비언트 | [Soft Horizon](../examples/soft-horizon.patch.json) | 입문 | 54 / F major | 12 / 12 | M5 |
| 엠비언트 | [Glass Garden](../examples/glass-garden.patch.json) | 중급 | 66 / D major pentatonic | 12 / 12 | M4 |
| 다크 엠비언트 | [Below the Surface](../examples/below-the-surface.patch.json) | 입문 | 48 / C minor | 10 / 9 | M3 |
| 다크 엠비언트 | [Iron Cathedral](../examples/iron-cathedral.patch.json) | 고급 | 44 / D minor | 13 / 13 | M5 |
| 다크 엠비언트 | [Distant Machinery](../examples/distant-machinery.patch.json) | 중급 | 50 / Unpitched | 9 / 8 | M5 |
| 스페이스 엠비언트 | [Orbital Bloom](../examples/orbital-bloom.patch.json) | 입문 | 56 / A minor | 12 / 13 | M5 |
| 스페이스 엠비언트 | [Event Horizon](../examples/event-horizon.patch.json) | 고급 | 40 / E minor | 12 / 11 | M5 |
| 스페이스 엠비언트 | [Lunar Signals](../examples/lunar-signals.patch.json) | 중급 | 72 / D dorian | 14 / 14 | M4 |
| 드론 뮤직 | [Still Current](../examples/still-current.patch.json) | 입문 | 60 / C / fifth | 10 / 9 | M3 |
| 드론 뮤직 | [Fifth Horizon](../examples/fifth-horizon.patch.json) | 입문 | 52 / D / fifth | 11 / 10 | M3 |
| 드론 뮤직 | [Slow Voltage](../examples/slow-voltage.patch.json) | 중급 | 46 / A minor | 12 / 11 | M5 |
| 제너레이티브 뮤직 | [Chance Garden](../examples/chance-garden.patch.json) | 입문 | 72 / C minor pentatonic | 14 / 14 | M4 |
| 제너레이티브 뮤직 | [Clockwork Moss](../examples/clockwork-moss.patch.json) | 중급 | 84 / F major pentatonic | 26 / 33 | M5 |
| 제너레이티브 뮤직 | [Fractal Steps](../examples/fractal-steps.patch.json) | 고급 | 90 / D dorian | 15 / 15 | M5 |
| 신스웨이브 | [Neon Afterglow](../examples/neon-afterglow.patch.json) | 입문 | 96 / A minor | 16 / 17 | M4 |
| 신스웨이브 | [Midnight Drive](../examples/midnight-drive.patch.json) | 중급 | 108 / D minor | 16 / 17 | M4 |
| 신스웨이브 | [Tape Skyline](../examples/tape-skyline.patch.json) | 중급 | 88 / E minor | 17 / 18 | M5 |
| EDM | [Pulse Engine](../examples/pulse-engine.patch.json) | 입문 | 124 / C minor | 16 / 17 | M4 |
| EDM | [Acid Current](../examples/acid-current.patch.json) | 중급 | 132 / A minor | 16 / 17 | M5 |
| EDM | [Afterhours](../examples/afterhours.patch.json) | 고급 | 118 / D dorian | 17 / 18 | M5 |
| 효과음 | [Airlock](../examples/airlock.patch.json) | 입문 | 60 / Unpitched | 10 / 9 | M4 |
| 효과음 | [Rising Tension](../examples/rising-tension.patch.json) | 중급 | 60 / C minor | 11 / 12 | M5 |
| 효과음 | [Impact Field](../examples/impact-field.patch.json) | 중급 | 60 / C2 | 15 / 16 | M5 |
| 합성음 | [Rain Circuit](../examples/rain-circuit.patch.json) | 입문 | 60 / Unpitched | 8 / 7 | M5 |
| 합성음 | [Electric Choir](../examples/electric-choir.patch.json) | 중급 | 58 / G minor | 13 / 13 | M5 |
| 합성음 | [Crystal Resonance](../examples/crystal-resonance.patch.json) | 고급 | 76 / E minor pentatonic | 15 / 15 | M5 |
| 샘플 기반 | [Memory Fragments](../examples/memory-fragments.patch.json) | 입문 | 70 / C major | 12 / 13 | M6 |
| 샘플 기반 | [Granular Coast](../examples/granular-coast.patch.json) | 고급 | 48 / Unpitched | 9 / 8 | M6 |
| 샘플 기반 | [Tape Postcard](../examples/tape-postcard.patch.json) | 중급 | 82 / Source dependent | 13 / 14 | M6 |

## 공통 매크로 계약

| 매크로 | 실제 편집 대상 | 해석 |
|---|---|---|
| 밝기 | 대부분 `lfo.offset` −0.7..0.7, linear | LFO가 필터 cutoff의 absolute 입력을 제어하므로 필터의 비활성 base 값을 바꾸지 않고 LFO 중심을 이동한다. |
| 밝기 — Rising Tension | `env-multi.depth` 0.3..1, linear | 필터를 구동하는 상승 엔벌로프의 깊이를 바꾼다. |
| 공간 | 해당 패치 마지막 공간계 이펙트의 `wet` 0.05..0.8, linear | Reverb, Shimmer 또는 Delay 중 아래에 적힌 실제 노드가 대상이다. |
| 움직임 | `lfo.frequency` 0.008..0.25 Hz, log + `lfo.depth` 0.05..0.45, linear | 속도와 깊이를 함께 편집한다. |
| 발생 밀도 | Chance의 `probability` 또는 Probability Sequencer의 `density` 0.2..0.95, linear | Lunar Signals, Chance Garden, Clockwork Moss, Fractal Steps, Crystal Resonance에 사용한다. |
| 존재감 | `output.volume` −22..−6 dB, linear | 나머지 프리셋의 넷째 매크로다. 이벤트 수를 늘리는 조절로 설명하지 않는다. |

`macro.value`는 0..1이며 [patch-core.js](../js/patch-core.js)의 `applyMacro`가 대상 `params`를 즉시 갱신한다. linear/log 곡선 뒤 카탈로그의 step으로 양자화하므로 소수점 반올림은 허용된다. 이 동작은 편집 데이터 갱신이며 실시간 AudioParam automation 구현은 아니다. 한 파라미터를 여러 매크로가 동시에 소유하지 않는다.

## 프리셋별 실행 의도와 실제 대상

아래의 `nXX`는 해당 개별 패치 안에서만 유효한 인스턴스 ID다. 동일 모듈 종류가 여러 번 등장하면 서로 다른 노드와 DSP 상태를 갖는다. 오디오 배선의 정확한 포트와 CV 변환은 각 JSON의 `connections`를 기준으로 구현한다.

### Quiet Architecture — 천천히 빛나는 공간

부드러운 삼각파와 긴 엔벌로프가 조용한 공간을 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-triangle`. **이펙트 인스턴스:** `n09: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n09.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n11.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 281126를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Soft Horizon — 수평선 너머의 패드

웨이브테이블을 얇게 펼치고 코러스로 온기를 더하는 패드입니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-wavetable`. **이펙트 인스턴스:** `n09: chorus`, `n10: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n10.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 289045를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Glass Garden — 작은 유리 정원

FM의 맑은 배음이 느린 멜로디와 투명한 딜레이를 만납니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-fm`. **이펙트 인스턴스:** `n09: delay-pingpong`, `n10: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n10.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 296964를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Below the Surface — 수면 아래의 울림

낮은 지속음과 어두운 필터 움직임으로 깊이를 만듭니다. 이 설명은 목표 음향이다.

- **구조:** 독립적인 지속 발진기 세 개를 Mixer로 합친다. 별도 노트 시퀀스 없이 고정 음정 관계와 느린 필터 변조를 사용한다.
- **음원 인스턴스:** `n01: osc-saw`, `n02: osc-saw`, `n03: osc-sine`. **이펙트 인스턴스:** `n08: reverb`.
- **4개 매크로:** 밝기 → `n07.offset`; 공간 → `n08.wet`; 움직임 → `n07.frequency`, `n07.depth`; 존재감 → `n10.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 304883를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Iron Cathedral — 금속의 대성당

폴딩된 파형과 올패스 확산을 긴 잔향으로 엮습니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-fm`. **이펙트 인스턴스:** `n09: wavefolder`, `n10: allpass`, `n11: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n11.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n13.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 312802를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Distant Machinery — 먼 곳의 기계

거친 노이즈를 공진 필터와 변조 지연에 통과시킵니다. 이 설명은 목표 음향이다.

- **구조:** Noise를 필터·VCA·이펙트로 가공하는 지속 질감이다. 음높이 시퀀스를 만들지 않는다.
- **음원 인스턴스:** `n01: noise`. **이펙트 인스턴스:** `n05: distortion`, `n06: delay-mod`, `n07: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n07.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n09.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 320721를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Orbital Bloom — 궤도 위의 개화

옥타브 잔향과 좌우 움직임이 넓은 공간을 그립니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-sine`. **이펙트 인스턴스:** `n09: reverb-shimmer`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n09.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 328640를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Event Horizon — 사건의 지평선

어두운 저음 위로 느린 위상 변화와 반사음을 쌓습니다. 이 설명은 목표 음향이다.

- **구조:** 독립적인 지속 발진기 세 개를 Mixer로 합친다. 별도 노트 시퀀스 없이 고정 음정 관계와 느린 필터 변조를 사용한다.
- **음원 인스턴스:** `n01: osc-wavetable`, `n02: osc-wavetable`, `n03: osc-sine`. **이펙트 인스턴스:** `n08: phaser`, `n09: allpass`, `n10: reverb-shimmer`.
- **4개 매크로:** 밝기 → `n07.offset`; 공간 → `n10.wet`; 움직임 → `n07.frequency`, `n07.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 336559를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Lunar Signals — 달에서 온 신호

희소한 확률 음표를 핑퐁 딜레이로 멀리 퍼뜨립니다. 이 설명은 목표 음향이다.

- **구조:** Clock/Divider가 Random과 Chance를 구동한다. Random → Quantizer는 음높이를, Chance → AD는 실제 음 발생 여부를 결정한다.
- **음원 인스턴스:** `n01: osc-fm`. **이펙트 인스턴스:** `n11: delay-pingpong`, `n12: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n12.wet`; 움직임 → `n04.frequency`, `n04.depth`; 발생 밀도 → `n10.probability`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 344478를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Still Current — 움직이는 정적

세 개의 지속음을 겹쳐 미세한 떨림을 느끼는 패치입니다. 이 설명은 목표 음향이다.

- **구조:** 독립적인 지속 발진기 세 개를 Mixer로 합친다. 별도 노트 시퀀스 없이 고정 음정 관계와 느린 필터 변조를 사용한다.
- **음원 인스턴스:** `n01: osc-sine`, `n02: osc-sine`, `n03: osc-sine`. **이펙트 인스턴스:** `n08: reverb`.
- **4개 매크로:** 밝기 → `n07.offset`; 공간 → `n08.wet`; 움직임 → `n07.frequency`, `n07.depth`; 존재감 → `n10.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 352397를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Fifth Horizon — 완전5도의 지평

근음과 완전5도를 넓은 코러스 안에 고정합니다. 이 설명은 목표 음향이다.

- **구조:** 독립적인 지속 발진기 세 개를 Mixer로 합친다. 별도 노트 시퀀스 없이 고정 음정 관계와 느린 필터 변조를 사용한다.
- **음원 인스턴스:** `n01: osc-triangle`, `n02: osc-triangle`, `n03: osc-sine`. **이펙트 인스턴스:** `n08: chorus`, `n09: reverb`.
- **4개 매크로:** 밝기 → `n07.offset`; 공간 → `n09.wet`; 움직임 → `n07.frequency`, `n07.depth`; 존재감 → `n11.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 360316를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Slow Voltage — 느린 전압

펄스파의 폭과 필터를 천천히 움직여 질감을 바꿉니다. 이 설명은 목표 음향이다.

- **구조:** 독립적인 지속 발진기 세 개를 Mixer로 합친다. 별도 노트 시퀀스 없이 고정 음정 관계와 느린 필터 변조를 사용한다.
- **음원 인스턴스:** `n01: osc-pulse`, `n02: osc-pulse`, `n03: osc-sine`. **이펙트 인스턴스:** `n08: delay-mod`, `n09: phaser`, `n10: reverb`.
- **4개 매크로:** 밝기 → `n07.offset`; 공간 → `n10.wet`; 움직임 → `n07.frequency`, `n07.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 368235를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Chance Garden — 우연의 정원

난수를 음계로 제한하고 확률 게이트로 음표 사이를 비웁니다. 이 설명은 목표 음향이다.

- **구조:** Clock/Divider가 Random과 Chance를 구동한다. Random → Quantizer는 음높이를, Chance → AD는 실제 음 발생 여부를 결정한다.
- **음원 인스턴스:** `n01: osc-triangle`. **이펙트 인스턴스:** `n11: delay`, `n12: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n12.wet`; 움직임 → `n04.frequency`, `n04.depth`; 발생 밀도 → `n10.probability`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 376154를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Clockwork Moss — 시계 위의 이끼

확률 시퀀스와 유클리드 펄스가 서로 다른 간격을 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Probability Sequencer의 gate와 Euclidean gate를 AND로 합친 뒤 AD를 구동한다. 밀도 변경이 실제 발생 gate에 반영되어야 한다.
- **음원 인스턴스:** `n01: osc-sine`. **이펙트 인스턴스:** `n11: delay-pingpong`, `n12: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n12.wet`; 움직임 → `n04.frequency`, `n04.depth`; 발생 밀도 → `n08.density`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 384073를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Fractal Steps — 흩어지는 계단

제한된 랜덤 워크가 익숙한 음형을 서서히 벗어납니다. 이 설명은 목표 음향이다.

- **구조:** Random Walk → Quantizer로 연속성이 있는 음높이를 만들고 Chance → AD로 발음 여부를 정한다.
- **음원 인스턴스:** `n01: osc-fm`. **이펙트 인스턴스:** `n11: allpass`, `n12: delay-pingpong`, `n13: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n13.wet`; 움직임 → `n04.frequency`, `n04.depth`; 발생 밀도 → `n10.probability`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 391992를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Neon Afterglow — 네온의 잔광

펄스 아르페지오에 베이스와 짧은 타격을 더한 밤의 리듬입니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 멜로디 경로와 별도 Sine + AD + VCA 타격음 경로를 Mixer에서 합친다. 전곡 편곡과 완성 드럼 키트는 포함하지 않는다.
- **음원 인스턴스:** `n01: osc-pulse`, `n08: osc-sine`. **이펙트 인스턴스:** `n13: chorus`, `n14: delay`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n14.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n16.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 399911를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Midnight Drive — 자정의 드라이브

톱니파 리드와 일정한 킥이 앞으로 움직이는 느낌을 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 멜로디 경로와 별도 Sine + AD + VCA 타격음 경로를 Mixer에서 합친다. 전곡 편곡과 완성 드럼 키트는 포함하지 않는다.
- **음원 인스턴스:** `n01: osc-saw`, `n08: osc-sine`. **이펙트 인스턴스:** `n13: chorus`, `n14: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n14.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n16.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 407830를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Tape Skyline — 테이프 속 스카이라인

느린 펄스 시퀀스에 변조 지연과 넓은 잔향을 더합니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 멜로디 경로와 별도 Sine + AD + VCA 타격음 경로를 Mixer에서 합친다. 전곡 편곡과 완성 드럼 키트는 포함하지 않는다.
- **음원 인스턴스:** `n01: osc-pulse`, `n08: osc-sine`. **이펙트 인스턴스:** `n13: delay-mod`, `n14: chorus`, `n15: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n15.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n17.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 415749를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Pulse Engine — 펄스 엔진

짧은 FM 음표와 4비트 킥으로 전자 리듬의 뼈대를 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 멜로디 경로와 별도 Sine + AD + VCA 타격음 경로를 Mixer에서 합친다. 전곡 편곡과 완성 드럼 키트는 포함하지 않는다.
- **음원 인스턴스:** `n01: osc-fm`, `n08: osc-sine`. **이펙트 인스턴스:** `n14: delay`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n14.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n16.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 423668를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Acid Current — 움직이는 공진

래더 필터의 공진과 16스텝 베이스를 조합한 패치입니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 Saw 멜로디에 Ladder Filter와 Distortion을 적용하고 별도의 Sine 타격음 경로를 합친다. 특정 하드웨어의 회로 재현을 보증하는 패치가 아니다.
- **음원 인스턴스:** `n01: osc-saw`, `n08: osc-sine`. **이펙트 인스턴스:** `n13: distortion`, `n14: delay`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n14.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n16.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 431587를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Afterhours — 새벽의 리듬

유클리드 타격과 차분한 시퀀스, 짧은 잔향으로 그루브를 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Step Sequencer의 멜로디 경로와 별도 Sine + AD + VCA 타격음 경로를 Mixer에서 합친다. 전곡 편곡과 완성 드럼 키트는 포함하지 않는다.
- **음원 인스턴스:** `n01: osc-wavetable`, `n08: osc-sine`. **이펙트 인스턴스:** `n13: delay-pingpong`, `n15: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n15.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n17.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 439506를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Airlock — 에어록의 문

노이즈의 짧은 분출과 대역 필터로 공압 장치의 질감을 설계합니다. 이 설명은 목표 음향이다.

- **구조:** Note Input에서 한 번 명시적으로 trigger하여 AD를 구동하는 효과음이다. 반복 Clock은 사용하지 않는다.
- **음원 인스턴스:** `n01: noise`. **이펙트 인스턴스:** `n07: delay`, `n08: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n08.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n10.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 시작 0.1초에 pitch 48, velocity 0.7의 명시적 note-on. 본체 20초 + tail 8초. 정지·note-off 정책은 구현 시 확정하고 테스트한다.

### Rising Tension — 상승하는 긴장

긴 AD와 고역 이동으로 영상 전환용 상승음을 설계합니다. 이 설명은 목표 음향이다.

- **구조:** 한 번의 Note Input trigger가 AD와 다단 엔벌로프를 구동한다. 다단 엔벌로프는 필터 cutoff를 상승시키며 LFO는 detune을 변조한다.
- **음원 인스턴스:** `n01: osc-saw`. **이펙트 인스턴스:** `n08: wavefolder`, `n09: reverb`.
- **4개 매크로:** 밝기 → `n07.depth`; 공간 → `n09.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n11.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 시작 0.1초에 pitch 48, velocity 0.7의 명시적 note-on. 본체 20초 + tail 8초. 정지·note-off 정책은 구현 시 확정하고 테스트한다.

### Impact Field — 충격의 잔상

저음과 노이즈 타격을 섞고 공진과 확산을 더합니다. 이 설명은 목표 음향이다.

- **구조:** 한 번의 Note Input trigger로 두 타격음 경로를 구동하고 Mixer·Comb·All-pass·Reverb로 가공한다.
- **음원 인스턴스:** `n01: osc-sine`, `n07: osc-sine`. **이펙트 인스턴스:** `n12: allpass`, `n13: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n13.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n15.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 시작 0.1초에 pitch 36, velocity 0.7의 명시적 note-on. 본체 20초 + tail 8초. 정지·note-off 정책은 구현 시 확정하고 테스트한다.

### Rain Circuit — 회로 속 빗소리

노이즈를 대역 제한하고 천천히 흔들어 인공적인 비를 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Noise를 필터·VCA·이펙트로 가공하는 지속 질감이다. 음높이 시퀀스를 만들지 않는다.
- **음원 인스턴스:** `n01: noise`. **이펙트 인스턴스:** `n05: delay-mod`, `n06: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n06.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n08.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 471182를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Electric Choir — 전기의 합창

웨이브테이블과 대역 필터, 코러스로 모음 같은 질감을 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Clock → Divider → Step Sequencer가 음높이와 ADSR gate를 공급한다. 긴 attack/release와 공간계 이펙트를 사용하는 느린 구절이다.
- **음원 인스턴스:** `n01: osc-wavetable`. **이펙트 인스턴스:** `n10: chorus`, `n11: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n11.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n13.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 479101를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Crystal Resonance — 결정의 공명

FM과 콤 필터로 음정이 있는 반짝이는 질감을 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Clock/Divider가 Random과 Chance를 구동한다. Random → Quantizer는 음높이를, Chance → AD는 실제 음 발생 여부를 결정한다.
- **음원 인스턴스:** `n01: osc-fm`. **이펙트 인스턴스:** `n12: pitch-shift`, `n13: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n13.wet`; 움직임 → `n04.frequency`, `n04.depth`; 발생 밀도 → `n10.probability`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 487020를 저장하며 반복 재생 초기 상태를 정의해야 한다.

### Memory Fragments — 기억의 조각

직접 선택한 짧은 녹음을 음표 단위로 잘라 이어 붙입니다. 이 설명은 목표 음향이다.

- **구조:** Sampler에 사용자가 제공한 오디오를 연결하고 Step Sequencer가 pitch와 gate를 공급한다. 음표에 따른 재생률 변경과 루프/슬라이스 확장은 M6에서 검증한다.
- **음원 인스턴스:** `n01: sampler`. **이펙트 인스턴스:** `n09: delay`, `n10: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n10.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n12.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 494939를 저장하며 반복 재생 초기 상태를 정의해야 한다.
- **외부 자산:** 사용자 오디오가 필요하며 현재 파일은 없다. `assetRef`와 메타데이터만 존재한다.

### Granular Coast — 그레인의 해안

환경음을 작은 그레인으로 흩뜨려 지속적인 질감으로 펼칩니다. 이 설명은 목표 음향이다.

- **구조:** Sampler의 오디오가 필터·VCA를 거쳐 Granular live buffer로 들어간다. Note Input은 시작 시 지속 gate를 공급한다. Granular가 별도 자산을 이중 로드하는 구성이 아니다.
- **음원 인스턴스:** `n01: sampler`. **이펙트 인스턴스:** `n06: granular`, `n07: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n07.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n09.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 시작 0.1초에 pitch 60, velocity 0.7의 명시적 note-on, 지속 120초. 본체 120초 + tail 16초. 정지·note-off 정책은 구현 시 확정하고 테스트한다.
- **외부 자산:** 사용자 오디오가 필요하며 현재 파일은 없다. `assetRef`와 메타데이터만 존재한다.

### Tape Postcard — 테이프 엽서

사용자 루프의 속도와 지연을 바꾸어 느슨한 콜라주를 만듭니다. 이 설명은 목표 음향이다.

- **구조:** Sampler에 사용자가 제공한 오디오를 연결하고 Step Sequencer가 pitch와 gate를 공급한다. 음표에 따른 재생률 변경과 루프/슬라이스 확장은 M6에서 검증한다.
- **음원 인스턴스:** `n01: sampler`. **이펙트 인스턴스:** `n09: delay-mod`, `n10: chorus`, `n11: reverb`.
- **4개 매크로:** 밝기 → `n04.offset`; 공간 → `n11.wet`; 움직임 → `n04.frequency`, `n04.depth`; 존재감 → `n13.volume`. 범위·곡선은 위 공통 계약과 JSON의 `targets`를 따른다.
- **렌더 계획:** 본체 120초 + tail 16초. seed 510777를 저장하며 반복 재생 초기 상태를 정의해야 한다.
- **외부 자산:** 사용자 오디오가 필요하며 현재 파일은 없다. `assetRef`와 메타데이터만 존재한다.

## 샘플 기반 프리셋의 인수인계

| 프리셋 | 자산 참조 | 현재 포함된 것 | M6에서 필요한 것 |
|---|---|---|---|
| Memory Fragments | `asset-memory-fragments` | Sampler rootNote 60, pitch/gate 연결, 메타데이터 | 사용자가 권한을 가진 짧은 클립 선택·decode·rootNote 설정·재생률 검증 |
| Granular Coast | `asset-granular-coast` | Sampler rootNote 60, 시작 gate, Granular `sourceMode: live`, 4초 buffer, seed | 샘플 로드, grain buffer 채움·시작 지연·재시작 상태·tail 검증 |
| Tape Postcard | `asset-tape-postcard` | Sampler rootNote 60, 시퀀스, 변조 Delay/Chorus/Reverb | 사용자 샘플과 조성/재생률의 관계 확인, loop/경계 click·메모리 검증 |

세 항목의 `assets[].sha256`은 현재 `null`이다. 포함된 메타데이터는 샘플 이용 허락이나 라이선스 증명이 아니다. 사용자가 오디오를 선택한 뒤 해시·길이·채널·sample rate·출처·라이선스를 기록하고 패키징 정책을 적용한다. 샘플이 없으면 명시적으로 ‘자산 필요’를 표시하며 임의의 음악 파일이나 조용한 버퍼로 성공처럼 처리하지 않는다. [녹음·자산 문서](07-recording-assets.md)를 따른다.

## 구현 순서와 프리셋 승인

1. M2에서는 단순 지속음 경로를 수동 trigger하여 oscillator/filter/VCA/output을 검증한다. 아직 없는 모듈을 조용히 건너뛰고 전체 프리셋이 지원된다고 표시하지 않는다.
2. M3 뒤 Below the Surface, Still Current, Fifth Horizon처럼 참조 모듈이 M3 이내인 패치부터 연속 변조를 검증한다. M4 뒤 느린 시퀀스·확률·리듬 프리셋을 확장한다.
3. M5에서 wavetable, ladder, comb, all-pass, shimmer 등 해당 고급 모듈의 수치·청취 검증을 끝낸 프리셋만 활성화한다. M6에서 샘플 의존 프리셋과 export를 붙인다.
4. 프리셋마다 reset 후 재생, 매크로 네 개의 양 끝, 여러 seed, 음이 끊기는 gate 길이, clipping·DC·tail, 재생 중 patch 전환, offline render 결과를 점검한다. M0 구조 검증은 이 음향 검증을 대체하지 않는다.
5. EDM·신스웨이브의 합성 타격음은 현재 단순 Sine transient 설계다. 본격적인 드럼 패턴·악기별 편곡은 이 패치 기반으로 확장하되 72종 카탈로그/범위와 별도 결정 사항을 함께 갱신한다.

패치 이름·설명·매크로와 실제 소리가 일치하는지 직접 듣고 확인한 후에 프리셋을 ‘음향 승인’ 상태로 바꾼다. 현재 31개의 데이터와 출력 레벨을 측정했다. 직접 청취 결과와 예외는 [개발 상태](STATUS.md)에 기록한다.
