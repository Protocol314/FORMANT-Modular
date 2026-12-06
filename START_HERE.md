# 여기서 시작하세요

## 1. 지금 검토할 산출물

`index.html`에서 72종 모듈의 명세와 패치 구조를 확인하고 편집할 수 있다. localhost의 실행 엔진은 모듈 72종, 브라우저 샘플 보관함, 녹음과 WAV 저장을 지원한다.

파일로 편집하려면 전체 폴더와 함께 [index.html](index.html)을 연다. 재생은 [README의 localhost 실행 방법](README.md#오디오-재생하기)으로 시작해 **M2 오디오 예제**를 선택한다.

## 2. 10분 검토 경로

1. **프리셋:** Ambient에서 Quiet Architecture를 연다. 첫 화면이 모듈만 가득한 빈 랙이 아니라 장르·목적 선택에서 시작하는지 확인한다.
2. **재생·템포:** localhost에서 Quiet Architecture 또는 Clockwork Moss를 열어 재생한다. 매크로와 템포를 바꿔 보고, 일시 정지와 재개 후 시퀀스가 이어지는지 확인한다.
3. **연결:** 모듈의 출력 포트 다음 입력 포트를 선택한다. 중복 입력이나 잘못된 신호 연결은 이유를 표시하고 거절해야 한다.
4. **인스펙터:** 모듈을 선택하고 상세 파라미터·연결을 확인한다. 모듈 이동은 좌표만 바꾼다.
5. **모듈 목록:** 72개 정의와 8개 분류를 조회한다. 모듈을 추가해 인스턴스 ID가 고유한지 확인한다.
6. **저장:** 패치를 JSON으로 저장하고 다시 불러온다. 매크로, 파라미터, 연결, 좌표를 비교한다.
7. **샘플·오디오:** Memory Fragments에 소유한 샘플 파일을 연결하고 파형을 확인한다. 오디오 저장에서 짧은 WAV를 렌더해 음원 파일을 내려받는다.

위 흐름의 실제 브라우저 검증 결과와 재현 경로는 [구현 상태](docs/STATUS.md)에 있다. 초기 코드·모델 검증 결과는 [검증 기록](docs/11-validation-report.md)에 있다.

## 3. Codex 또는 Claude Code에 넘기기

이 폴더 전체를 작업 디렉터리로 열고 `AGENTS.md`를 읽는다. M1의 검증 결과는 [구현 상태](docs/STATUS.md)에, 명령 API와 실행 계획은 [패치 형식](docs/10-patch-format.md)에 있다.

재생 경로, 생성형 이벤트와 고급 DSP의 시험 결과는 [구현 상태](docs/STATUS.md)에 있다. 샘플 자산과 내보내기는 [M6 명세](docs/milestones/M6-assets-export.md)에서 다룬다.

M7 베타 재현 절차와 고정 의존성은 [릴리스 노트](docs/release-notes.md)에 있다. [모듈 수락표](docs/module-implementation-matrix.md)에서 각 모듈의 검증 범위를 확인한다.

DAW 확장 단계와 진행상황은 [plan.md](plan.md)에서 확인한다. 첫 구현 범위는 [DAW1 Eurorack 랙](docs/milestones/DAW1-eurorack-rack.md)에 있다.

## 4. 기준 파일과 재생성

| 대상 | 편집 기준 | 생성 산출물 |
|---|---|---|
| 모듈 명세 | `tools/generate_catalog.py` | `data/modules.json`, `js/modules-data.js`, 모듈 카탈로그 문서 |
| 패치 스키마 | `tools/generate_schema.py` | `schemas/patch.schema.json`, `js/patch-schema-data.js` |
| 프리셋 레시피 | `tools/generate_presets.mjs` | `data/presets.json`, `js/presets-data.js`, `examples/` |
| UI | `index.html`, `css/styles.css`, `js/app.js` | 별도 빌드 없음 |
| 모델·컴파일러 | `js/patch-core.js`, `js/engine/graph-compiler.js` | 별도 빌드 없음 |
| Tone.js | `package-lock.json`, `tools/vendor-tone.mjs` | `vendor/tone/Tone.js`, `vendor/tone/LICENSES.txt` |
| 제어·시퀀싱 DSP | `js/dsp/`, `js/audio/control-processor.mjs` | `npm run build:worklet`로 `js/audio/control-worklet.js` 생성 |

현재 생성기는 설계 단계의 간단한 단일 소스 유지 도구다. 정식 개발에서 TypeScript 또는 다른 빌드 체계를 도입할 수 있지만 모듈 ID·스키마·프리셋 계약은 이관해야 한다. 생성 파일만 편집하면 다음 생성 때 수정이 사라질 수 있다.

재생성 순서는 다음과 같다.

```bash
python3 tools/generate_catalog.py
python3 tools/generate_schema.py
node tools/generate_presets.mjs
node tools/validate-project.mjs
node tools/verify-ui-model.cjs
node --test tests/project/verify-graph.mjs
```

기존 프리셋이 손으로 저장한 사용자 프로젝트와 다르다는 점에 유의한다. `examples/`는 배포 fixture이며 개인 작업 파일의 저장 장소로 사용하지 않는다.

## 5. 구현 시 반드시 유지할 결정

- 오디오 시계가 타이밍의 기준이다. 화면 렌더링 속도가 음표 시간을 결정하지 않는다.
- Tone 객체는 main thread의 AudioContext 어댑터이며 Worklet 내부에는 순수 DSP 커널을 둔다.
- 피치·Hz·정규화 CV·게이트의 단위와 변환을 저장한다.
- M0 외부 그래프는 DAG다. 샘플 수준 피드백은 정의된 Worklet 영역 안에서 별도 검증한다.
- 샘플 파일 없는 패치는 필요한 자산을 표시한다. 임의 음원으로 조용히 바꾸지 않는다.
- 실제 WAV와 인코딩된 Recorder Blob을 구별한다. 긴 음원의 메모리·잔향 길이는 export 계약에 포함한다.
- 모듈 카드 또는 버튼의 존재를 DSP 완료로 인정하지 않는다.

설계 이유와 공식 자료는 [아키텍처](docs/02-audio-architecture.md), [DSP 계약](docs/06-dsp-contracts.md), [출처](docs/09-research-sources.md)에 있다.
