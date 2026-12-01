# CUBIX 3D — 3x3 루빅스 큐브 웹 앱

React + Three.js + `cubejs` (Kociemba Two-Phase Solver) 기반의 인터랙티브 3x3 루빅스 큐브 웹 애플리케이션입니다.

## 주요 기능

- **인터랙티브 3D 큐브 & 2D 전개도**
  - 큐브 면을 마우스/터치로 직접 드래그해 층(`U, D, L, R, F, B, M, E, S`) 회전
  - 빈 배경 드래그로 360° 카메라 회전, 단축키(`U/R/F/D/L/B`, `Shift` 역회전, `Z` 되돌리기) 지원
- **자유 풀기 모드 (Free Play)**
  - WCA 방식 20수 랜덤 스크램블 및 6면 완성 자동 감지(축하 폭죽, 소요 시간 및 회전 수 기록)
- **AI 힌트 & 솔버 모드 (Kociemba Two-Phase)**
  - Web Worker에서 동작하는 최단 해법 솔버
  - 다음 1수 3D 원호 화살표 안내, 1수 실행 및 전체 자동 풀이 지원
- **연습 모드 (Practice & Training)**
  - 왕초보 해법, CFOP(F2L · OLL · PLL) 공식 암기 및 단계별 3D 가이드
  - 아랫면(D) / 윗면(U) 십자가(Cross) 맞추기 타임어택
- **WCA 스피드큐빙 타이머**
  - 15초 관찰 시간(`+2` / `DNF` 규칙), `Space` 키 홀드-투-레디, `Best / Ao5 / Ao12` 통계 및 로컬 기록 저장

## 실행 방법

```bash
npm install
npm run dev
```

## 테스트 및 빌드

```bash
npm test
npm run build
```
