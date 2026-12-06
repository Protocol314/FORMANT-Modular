# FORMANT Modular M7 베타

2026-12-03 · 패치 스키마 `1.0.0` · Tone.js `15.1.22`

## 편집과 재생

- 스튜디오에서 프로젝트 시드와 CV 케이블의 입출력 범위·곡선을 편집한다. 새 범위가 유효한지 검사한 뒤 적용하며, 변경은 실행 취소와 패치 저장에 포함된다.
- 선택한 Scope와 Spectrum은 살아 있는 오디오 신호를 표시한다. 재생을 멈추거나 스튜디오를 떠나면 측정을 멈춘다.
- 출력이나 분석기에 닿지 않는 일반 모듈을 추가하거나 삭제해도 실행 중인 오디오 그래프는 유지된다. 출력 경로, 분석 경로, 샘플 참조 또는 시드가 바뀌면 실행 계획을 다시 적용한다.
- 사용 안내와 작은 글자의 대비를 개선했다. 오디오 저장 대화상자에서는 랙 편집 단축키를 잠근다. 파일 읽기 도중 편집이 발생하면 지금 열린 패치를 보존한다.

## 배포 파일과 재현

1. 설치 없이 `index.html`을 열어 편집하거나 프로젝트 폴더에서 `python -m http.server 8000 --bind 127.0.0.1`을 실행해 `http://localhost:8000`에서 재생한다.
2. 개발 도구는 `npm ci`로 설치한다. `npm run vendor:tone`, `npm run build:worklet`, `npm test`로 번들 재생성과 모델·DSP 시험을 실행한다. [고정 의존성과 고지](dependency-licenses.md)
3. `python tools/package.py`는 `MANIFEST.sha256`과 일치하는 소스 파일로 베타 ZIP을 만든다. 정적 Workers 미리보기는 `npm run stage:workers`, `npx wrangler deploy --dry-run`으로 준비 상태를 점검한다.

이 베타는 이전 `1.0.0` 패치를 그대로 읽는다. 프로젝트 시드·CV 변환·분석기 설정은 기존 필드를 사용한다. `formant:patch:v1` 로컬 저장 키와 샘플 저장 방식도 같다. 다른 스키마 버전으로 변경할 때는 별도 이관 코드와 이전 패치 테스트를 먼저 추가한다. [패치 형식](10-patch-format.md)

실측 결과와 릴리스 판정은 [STATUS](STATUS.md), 세부 시험은 [QA](08-qa-acceptance.md)에 있다. [모듈별 수락표](module-implementation-matrix.md) · [프리셋 청취 노트](preset-listening-notes.md) · [베타 제한 사항](known-limitations.md)
