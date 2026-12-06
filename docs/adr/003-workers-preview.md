# ADR 003 · Cloudflare Workers 검토 환경

- 날짜: 2026-12-03
- 상태: 채택

M5 전 단계의 브라우저 재생을 직접 검토하기 위해 M4 웹 UI를 `formant-modular`라는 Cloudflare Worker의 정적 자산으로 제공한다. 공개 자산은 HTML, 스타일, 브라우저 스크립트, AudioWorklet과 Tone.js 라이선스로 제한한다. 워커 진입점은 외부 HTTP 요청을 HTTPS로 돌리고, 나머지 요청을 보안 헤더가 설정된 정적 자산 바인딩에 전달한다. 패치 불러오기, 저장, 오디오 처리는 브라우저에서 수행한다.

공개할 자산 목록은 [스테이징 스크립트](../../tools/stage-workers.mjs)에서 관리한다. 로컬 프로젝트 전체를 게시 대상으로 지정하면 설계 자료와 별도 작업 폴더도 공개될 수 있다. `index.html` 직접 열기와 localhost 사용법은 기존과 같다. 검토 URL은 Workers 배포 설정을 사용하며, 이 배포는 마일스톤의 수락 상태에 영향을 주지 않는다.
