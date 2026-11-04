# Signect

웹 기반 게임형 수어 학습 플랫폼. Sign(수어) + Connect(연결) — 웹캠으로 수어 동작을 실시간 인식해 학습을 검증하고, 퍼즐 게임으로 복습을 유도한다.

## 기술 스택

- **Frontend**: React + TypeScript (Vite), styled-components, react-router-dom
- **Vision AI**: `@mediapipe/tasks-vision` — 손/안면 랜드마크 실시간 추적
- **Backend**: Firebase Auth (로그인), Firebase Firestore (학습 기록, 스트릭, 게임 점수)
- **배포**: Vercel

## 시작하기

```bash
npm install
cp .env.example .env.local   # Firebase 프로젝트 값 채우기
npm run dev
```

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사(`tsc -b`) + 프로덕션 빌드 |
| `npm test` | 단위 테스트(vitest): 벡터 계산, DTW 채점, 검색, 스도쿠, 꼬들, 진행 기록 병합 등 |
| `npm run lint` | oxlint |
| `npm run data:refine` / `npm run data:slim` | 단어 데이터 파이프라인 단계(아래 참고) |

> 타입 검사는 `npx tsc --noEmit`이 아니라 `npx tsc -b`를 쓰세요. 루트 `tsconfig.json`이 `files: []`라서 `--noEmit`은 아무것도 검사하지 않습니다.

## 폴더 구조

```
src/
  pages/            페이지 단위 컴포넌트 (Home, Learn, MyPage, games/*, dev/CaptureReference)
  components/
    layout/          헤더, 레이아웃 셸
    ui/              공통 Button, Card 등
  hooks/             useWebcam, useHandTracking, useSignMatch, useSignReferences
  lib/               firebase.ts, handVector.ts(중심화 코사인 유사도·점수 보정), signMatcher.ts, handLandmarker.ts
  data/              signReferences.ts (로컬에서 /dev/capture로 녹화한 레퍼런스)
  styles/            theme.ts, GlobalStyle.ts
scripts/
  build-word-references.mjs   AIHub 수어 데이터셋 → public/data/signReferences.word.json + 애니메이션 변환
  classify_word_topics.py     단어 레퍼런스에 주제(topic) 태그 부여
public/data/
  signReferences.word.json    변환된 단어 레퍼런스 벡터 + 주제 태그 (런타임에 fetch)
  animations/                 단어별 스켈레톤 재생용 프레임 시퀀스 (Learn에서 선택한 단어만 개별 fetch)
```

## 수어 레퍼런스 데이터

`public/data/signReferences.word.json`은 AIHub "한국수어 영상" WORD 데이터셋(정면 카메라, OpenPose 손 keypoint + 형태소 라벨)에서
`scripts/build-word-references.mjs`로 추출한 단어 레퍼런스입니다(실제 시그너 5명, 단어 2,808개, 애니메이션 14,998개). 원본 데이터셋(영상·전체 keypoint)은 용량이 커서 리포지토리에
포함하지 않고, 손목 기준 상대좌표로 정규화한 42차원 벡터(+좌우 반전 버전)만 커밋했습니다. 데이터셋에 실제 영상 파일은 없어서(keypoint만
제공), 같은 스크립트가 프레임별 상체+양손 좌표도 `public/data/animations/`에 단어별 JSON으로 저장하고, Learn 페이지가 이를 스켈레톤
애니메이션으로 재생해 시범 동작 대신 보여줍니다. 원본 데이터셋 자체의 재배포 여부는 AIHub 라이선스를 확인하세요. 데이터셋 경로를 바꿔
다시 생성하려면:

```bash
node scripts/build-word-references.mjs "<데이터셋 WORD 폴더 경로>" public/data/signReferences.word.json public/data/animations
python3 scripts/classify_word_topics.py                 # 위 파일에 주제(topic) 태그 추가
npm run data:refine                                     # 실제로 움직이는 손을 기준으로 벡터/움직임 값 재계산 (필수)
node scripts/recover-missing-word-references.mjs        # 라벨 파일명 오기 등으로 빠진 슬롯 복구
npm run data:slim                                       # 앱이 내려받는 파일을 28MB에서 약 2MB로 축소 (마지막 단계)
```

`data:refine`이 필요한 이유: 원본 OpenPose는 거의 모든 프레임에서 양손을 유효로 내보내서 "유효 프레임이 많은 손" 규칙이 늘 동점이 되고,
동점이면 왼손을 골랐습니다. 오른손잡이 시그너는 왼손을 내려놓고 있어 가만히 있는 손이 기준이 되던 문제를 이 단계가 바로잡습니다.

### 인식 정확도 벤치마크

시그너 5명이 서로 질의와 기준이 되는 교차 검증입니다(질의는 웹캠처럼 실제로 서명하는 손 기준).

```bash
node scripts/eval-realistic.mjs <이전 animations 폴더> public/data/animations 300   # AUC / EER, 기준점별 정답 인정·오답 통과
SQUASH=0.5625 node scripts/eval-realistic.mjs ...                                  # 16:9 웹캠의 가로 찌그러짐 시뮬레이션
node scripts/eval-twohand.mjs [animDir] [nWords]                                    # 두 손 비교 실험(구현 보류)
```

채점은 단어의 모든 시그너 레퍼런스 중 최고 점수를 쓰고, 단어와 정지 수어 모두 **80점 이상이면 통과**입니다(`PASS_SCORE`,
`src/lib/handVector.ts`). 스튜디오 시그너끼리의 값이며 실제 웹캠 환경은 아직 측정하지 못했습니다.

#### 유사도 측정 방식 (점수가 "뭘 해도 80% 이상"이던 문제를 고친 내용)

예전에는 손목 기준 좌표를 그대로 코사인 비교해 `(유사도+1)/2×100`으로 점수를 냈습니다. 손가락이 손목에서 퍼진 구조는 어떤 손이든
같아서 서로 다른 동작도 유사도 0.5~0.9가 나왔고, 그 결과 틀린 단어의 중앙값이 86점, 다른 지문자 쌍의 28%가 통과선(88)을 넘었습니다.
이제 프레임마다 손 좌표의 중심을 뺀 뒤 코사인을 쓰고(`centerVector`), 벤치마크로 잡은 보정 곡선(`STATIC_SCORE_CURVE`,
`WORD_SCORE_CURVE`)으로 점수를 매깁니다. 결정 경계가 80점이 되도록 맞춰, 전혀 다른 동작은 낮은 점수가 나옵니다.

| 지표 | 이전 | 이후 |
|---|---|---|
| 단어: 틀린 단어 점수 중앙값 | 86 | 30 |
| 단어: 정답 인정 / 오답 통과 (150단어) | 88% / 17% (최적 기준점 93) | 89% / 5% (기준점 80) |
| 단어: AUC / EER | 0.914 / 13.7% | 0.947 / 8.6% |
| 지문자·지숫자: 서로 다른 동작 쌍 중 통과 | 28% | 2.7% |

지문자·지숫자의 노이즈 포함 시험은 레퍼런스에 가우시안 흔들림을 준 시뮬레이션이라 실제 웹캠 값과는 다를 수 있습니다. 2D 손 모양만으로는
구분하기 어려운 쌍(ㅑ↔2, ㅂ↔4, ㅏ↔1, 7↔8↔9 등)은 여전히 서로 통과될 수 있습니다.

### 단어 주제 분류

데이터셋에는 주제 메타데이터가 없어서, `classify_word_topics.py`가 단어 라벨 텍스트를 키워드 규칙으로 분류합니다(기관·장소 / 가족·관계 /
사람·직업 / 음식 / 동물·자연 / 색깔·외형 / 감정·상태 / 시간·날짜 / 학교·교육 / 복지·장애 / 사회·법률·행정 / 사물·생활 / 동작·묘사 /
숫자·수량 / 신체 / 건강·의료 / 스포츠·운동 / 기타, 총 18개). 언어적으로 검증된 분류가 아니라 Learn 페이지의 주제 필터용 UX 보조
수단이며, 애매한 추상어·행정 전문용어는 `기타`로 남습니다.
규칙은 `scripts/classify_word_topics.py` 상단의 `RULES`에서 조정할 수 있습니다.

## 진행 상태

- [x] 프로젝트 뼈대 (라우팅, 레이아웃, 페이지 스텁, 디자인 토큰)
- [x] MediaPipe 손 랜드마크 추적 연동
- [x] 코사인 유사도 기반 정답 매칭 엔진 (`useSignMatch`, `signMatcher.ts`)
- [x] AIHub 수어 데이터셋 → 2,808개 단어 레퍼런스 변환 및 Learn 페이지 연동
- [x] 단어별 스켈레톤 시범 동작 애니메이션 (영상 파일 대신)
- [x] 학습하기 지숫자/지문자/단어 3분류 + 단어 주제(음식·가족 등) 필터
- [ ] 지숫자 5~9 손 모양 검증 — 지숫자(0~9)는 AIHub 숫자 단어('영'~'구')에서 도출했고(`scripts/derive-number-references.mjs`), 0~4는 손가락이
      차례로 펴지는 패턴으로 확인했지만 5~9는 수어 전문가(국립국어원 한국수어사전 등)의 대조가 필요함
- [x] 지숫자 스도쿠 — 실제 퍼즐 생성/검증 + 손 모양으로 숫자 입력(레퍼런스 있을 때)
- [x] 수어 꼬들 — 실제 워들식 단어 추리 게임 (지문자 6개로 분해되는 AIHub 단어 약 519개 풀에서 출제)
- [x] 동작(움직이는 수어) DTW 매칭 + 좌우 손 반전 불변 매칭
- [x] 맞춤형 단어 퀴즈 게임 (`/games/word-quiz`) — 내 단어장 우선 출제, DTW 채점 5라운드
- [x] 로컬 진행도 트래커 (`progressStore.ts`, localStorage 기반) — 연속 학습일, 마스터한 단어,
      학습 시간, 개인 단어장, 게임 승리 횟수, 퀴즈 정답률을 실제로 기록·집계
- [x] 마이페이지 · 게임 홈 실제 데이터 연동 (더미 수치 제거, 실제 기록 기반 통계) — 업적/배지 시스템은 기획 단계에서 취소되어
      만들지 않음
- [x] 학습하기 단어 탭 ↔ 개인 단어장 연동 ("☆ 내 단어장에 추가"), 단어 퀴즈가 이 목록을 우선 사용
- [x] Firebase Auth 카카오 로그인 (`useAuth.ts`, OIDC 커스텀 공급자) — 최초 로그인 시 `users/{uid}` 프로필 생성
      (`userProfile.ts`)
- [x] 주간 랭킹 (`leaderboardWeekly/{weekKey}/entries/{uid}`) Firestore 연동 — 로그인 상태에서 마이페이지를 열 때마다
      이번 주 포인트를 기록하고 실시간 순위를 조회
- [x] 진행도 기기 간 동기화 (`progressSync.ts`) — 로그인 시 저장본과 이 브라우저의 기록을 병합(`mergeProgress`: 집합은 합치고 수치는
      큰 값을 사용)하고, 이후 변경은 2.5초 디바운스로 `users/{uid}/progress/summary`에 업로드. 병합 로직은 단위 테스트로 검증했지만
      실제 Firebase 연결 검증은 아직 하지 않음
- [x] Vercel 배포 (GitHub 연동 자동 배포)

## 게임

- **지숫자 스도쿠** (`/games/sign-sudoku`): 매번 새로 생성되는 실제 9x9 스도쿠(난이도 3단계, 풀이가 하나뿐인 퍼즐만 생성). 팔레트 클릭으로 입력하며 정답 여부를
  즉시 초록/빨강으로 표시. `/dev/capture`로 `number-0`~`number-9` 손 모양을 녹화해두면 카메라로 숫자를 인식해 선택한 칸에 입력할 수도
  있습니다(레퍼런스 없으면 클릭 입력만 동작).
- **수어 꼬들** (`/games/sign-kkoddle`): 워들(Wordle)의 지문자 버전. 자음+모음을 합쳐 정확히 6개 지문자가 되는 단어(AIHub
  데이터셋 약 519개 풀)를 날짜 시드로 골라, 6번 안에 맞히는 게임. 음절이 아니라 [hangul.ts](src/lib/hangul.ts)로 분해한 **지문자
  낱개**가 한 칸씩 채점 대상입니다(예: "간편" → ㄱ,ㅏ,ㄴ,ㅍ,ㅕ,ㄴ) — 정확한 위치는 초록, 다른 칸에 있으면 주황, 없으면 회색.
  입력은 타이핑이 아니라 **카메라로 지문자를 한 칸씩 인식**해서 채웁니다(스도쿠와 동일한 `useSignRecognition` 방식) — `/dev/capture`로
  `consonant-ㄱ`~`vowel-ㅣ` 24개를 녹화해둘수록 더 많은 지문자를 인식할 수 있습니다.

## 정지 동작 vs 움직이는 동작

지문자·지숫자는 손 모양을 유지하는 정지 신호라 `/dev/capture`에서 30프레임을 평균해 벡터 하나로 저장하고, 중심화 코사인 유사도로 비교합니다
(`matchAgainstReference`, `useSignMatch`/`useSignRecognition`). 하지만 대부분의 단어 수어는 손이 실제로 이동하는 궤적 자체가
의미라서, 평균 벡터 하나로는 그 정보가 사라집니다. 그래서 두 가지 매칭 방식을 둘 다 씁니다:

- **정지 매칭** (지문자/지숫자, 그리고 폴백으로 단어에도 적용): 단일 벡터 중심화 코사인 유사도.
- **동작 매칭** (단어): [dtw.ts](src/lib/dtw.ts)의 DTW(Dynamic Time Warping)로 두 시퀀스를 정렬해 비교. Learn 페이지 단어 탭에서
  "동작 녹화 시작" → 실제로 동작 수행 → 다시 눌러 채점하는 흐름이며, 비교 대상은 `public/data/animations/`에 이미 있는 실제 AIHub
  동작 데이터입니다. `/dev/capture`에도 같은 방식의 "움직이는 동작" 모드가 있어 커스텀 항목을 직접 녹화할 수 있습니다.

두 매칭 방식 모두 **좌우 반전 불변**입니다 — 라이브 벡터/시퀀스를 레퍼런스와 그 좌우 반전본 둘 다에 비교해 더 잘 맞는 쪽 점수를
사용하므로, 오른손으로 녹화된 레퍼런스를 왼손으로 따라 해도(혹은 그 반대도) 동일하게 인식됩니다.
