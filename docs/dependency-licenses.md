# M7 의존성과 라이선스 고지

## 브라우저 배포

| 패키지 | 고정 버전 | 라이선스 | 배포 방식 |
|---|---|---|---|
| Tone.js | 15.1.22 | MIT | 필요한 컨텍스트·오실레이터 모듈을 묶어 로컬 파일로 제공 |
| standardized-audio-context | 25.3.77 | MIT | Tone.js 번들에 포함 |
| automation-events | 7.1.19 | MIT | Tone.js 번들에 포함 |
| @babel/runtime | 7.29.17 | MIT | Tone.js 번들의 런타임 헬퍼에 포함 |
| tslib | 2.9.1 | 0BSD | Tone.js 번들에 포함 |

배포하는 번들의 고지는 [vendor/tone/LICENSES.txt](../vendor/tone/LICENSES.txt)에 있다. esbuild의 번들 메타데이터에서 브라우저에 포함되는 다섯 패키지를 확인했다. 배포 파일은 [스테이징 코드](../tools/stage-workers.mjs)가 고정한다. Quiet Architecture · Piano의 녹음 여덟 음은 Alexander Holm의 Salamander Grand Piano v3에서 가져왔다. CC BY 3.0 라이선스, 편집 내역 및 파일 해시는 [샘플 저작자 표기](../audio/salamander/ATTRIBUTION.txt)에 있다.

## 개발 도구

| 도구 | 고정 버전 | 라이선스 |
|---|---|---|
| esbuild | 0.27.3 | MIT |
| Wrangler | 4.170.0 | MIT OR Apache-2.0 |

빌드와 로컬 Workers 실행에 필요한 플랫폼별 종속 항목의 버전, 무결성 해시와 라이선스 식별자는 [package-lock.json](../package-lock.json)에 있다. Playwright와 FFmpeg, psutil은 로컬 검증 도구로 따로 설치하며 브라우저 배포에는 포함되지 않는다.
