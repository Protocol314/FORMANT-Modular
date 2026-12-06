# FORMANT Modular

Eurorack 방식의 랙을 트랙에 배치하고 노트와 오디오를 편곡하는 브라우저 DAW입니다. 모듈별 패널, 드래그 배선, 가상 전압과 공장 프리셋 31개를 제공합니다.

**DAW 확장 계획과 진행상황은 [plan.md](plan.md)에서 확인합니다.**

## 오프라인 편집

폴더 구조를 유지한 채 [index.html](index.html)을 브라우저에서 엽니다. 프리셋을 고르거나 Studio에서 새 패치를 만들고, 잭을 드래그해 연결합니다. **패치 저장**과 **불러오기**는 JSON을 사용합니다.

## 오디오 재생하기

프로젝트 폴더에서 아래 명령을 실행하고 브라우저에서 [localhost:8000](http://localhost:8000)을 엽니다.

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Studio에서는 패치를 연주하고 WAV로 저장할 수 있습니다. **편곡**에서는 트랙별 랙을 녹음하고, 노트·오디오 클립을 편집하고, 믹서에서 마스터 WAV와 트랙별 스템을 내보냅니다. [녹음과 편곡](docs/milestones/DAW3-recording-editing.md) · [믹스와 스템](docs/milestones/DAW4-mix-and-stems.md)

## 개발과 검증

```powershell
npm ci
npm test
```

- [시작 안내](START_HERE.md)와 [DAW1 랙 사용 예제](docs/milestones/DAW1-eurorack-rack.md)
- [구현·브라우저 검증 기록](docs/STATUS.md)과 [Workers 배포 안내](docs/adr/003-workers-preview.md)
- [의존성 라이선스](docs/dependency-licenses.md)와 [내장 피아노 샘플 출처](audio/salamander/ATTRIBUTION.txt)
