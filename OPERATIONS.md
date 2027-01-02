# english.no.thanks 운영 메모

인스타그램에 쉬운 영어 릴스를 24시간 간격으로 1편씩 자동 게시합니다. 비밀 값은 이 문서에 없습니다(로컬 `.env`와 저장소 Secrets에만 있음).

## 자동 게시 (GitHub Actions)

- 워크플로 `.github/workflows/publish-reel.yml` → `scripts/publish_queued.py`
- 15분마다(매시 7,22,37,52분) 확인하고, 마지막 게시 후 24시간이 지났을 때만 1편 게시합니다. 예약 실행은 가끔 지연되거나 누락됩니다.
- **대기열** = 이 저장소의 *초안(Draft) 릴리스* `reel-<이름>`. 이름순으로 1개씩 게시하고, 게시 후 릴리스와 태그는 삭제됩니다. 실패하면 초안으로 되돌아가 다음 실행에서 재시도합니다.
- 영상 추가: `python scripts/queue_reel.py <이름>` (`--version 2`로 특정 버전)
- 수동 실행: GitHub > Actions > publish-reel > Run workflow (dry run 해제)
- 상태 확인: `python scripts/check_status.py`
- 게시 중 영상 파일이 잠깐 공개되므로 저장소는 공개여야 합니다.

## 인스타그램 계정 연결 (한 번만)

1. 인스타 계정을 **프로페셔널(비즈니스/크리에이터)** 계정으로 전환
2. https://developers.facebook.com 에서 앱 생성, 제품 **Instagram** 추가 (Instagram API with Instagram Login), 위 계정을 테스터/역할로 추가
3. 토큰 생성 (시스템 사용자 토큰이면 만료 없음, 일반 사용자 토큰은 장기 토큰(60일)으로 교환)
4. `.env`에 `IG_ACCESS_TOKEN`, `IG_USER_ID`, `IG_APP_ID`, `IG_APP_SECRET`, `IG_TOKEN_ISSUED` 입력
5. 확인: `python scripts/refresh_token.py --check`
6. GitHub Secrets 등록 (값은 파이프 말고 `--body`로):
   `python scripts/refresh_token.py --push-secret` (IG_ACCESS_TOKEN, IG_USER_ID 둘 다 등록)

## 토큰

- 현재 토큰은 Facebook Login 방식(`EA...`)의 **시스템 사용자 토큰**이라 만료되지 않습니다 (`python scripts/refresh_token.py --check` 에서 `expires=never`).
  이 토큰이면 `graph.facebook.com`을 쓰고, 스크립트가 토큰 앞글자(`EA`/`IGAA`)로 자동 선택합니다.
- 만료되는 토큰(`type=USER`)이면 `python scripts/refresh_token.py`로 갱신한 뒤 `--push-secret`으로 Secrets에 반영하세요.
- `.env`의 `IG_TOKEN_ISSUED`는 발급일 메모용입니다.

## 영상 제작 (로컬 PC)

- 기획(선택): `youtube-to-reels` 스킬의 `plan.py` (Gemini, 무료 한도 하루 약 20회). 오류 503은 재시도, 429는 다음 날.
- 음성: `export_doodle.py` → qwen3-tts(CPU, 한 편에 약 10~15분), 내 목소리 복제. 문장 끝이 잘리지 않게 더미 단어를 붙였다가 잘라냅니다.
- 렌더: `render_reel.py <이름> --doodle` → `media/drafts/<이름>/vN.mp4` (다시 렌더해도 이전 버전 유지) + `thumbnail.png`
- 썸네일 제목은 두 줄, 한 줄 한글 약 9자 이하. 넘치면 렌더가 오류로 멈춥니다. 큐에 넣기 전에 `thumbnail.png`를 확인하세요. 이미 올라간 릴스의 커버는 API로 못 바꿉니다.
- 화면 하단(viewBox y≈590 아래)은 제목 카드에 가려질 수 있습니다.
- 스모크 테스트: `python scripts/make_sample.py` 후 `npx remotion still src/index.ts Doodle-2026-12-22-000 out.png --frame=130`

- 대본 규칙: 원본 영상의 예문은 그대로 쓰지 않고 같은 쓰임의 새 문장으로 씁니다. 한글 뜻은 형용사까지 영어 문장과 맞춥니다. 캡션에 AI 음성 표기는 넣지 않습니다(내 목소리).
- TTS가 더미 단어를 빼먹으면 문장 중간 쉼을 끝으로 보고 뒷말이 잘릴 수 있습니다. 렌더 후 장면 길이를 원본 wav와 비교하거나 받아쓰기로 확인하세요.
- 장면 사이 무음 `GAP`은 0.65초(`export_doodle.py`), 대본은 한 문장에 한 장면으로 씁니다.
- 영어 발음: 영어를 한글 발음으로 적지 않습니다. 화면 글자 그대로 두면 `export_doodle.py`가 영어만 있는 장면은 English, 섞인 장면은 Auto로 생성합니다 (2026-12-25).
- 썸네일(`DoodleThumb`): 밝은 회색 배경 + 검정 첫 줄(상황) + 빨강 둘째 줄(have 쓰임) + 노란 밑줄 예문.
- 화면 스타일 두 가지: 기본 `Doodle.tsx`(캐릭터 선생님), `src/videos.ts`에 `style: "story"`를 주면 `Story.tsx`(타임라인, 단어 캐릭터, 그림 아래 자막; 2027-01-03). story는 beat마다 `art` 값으로 장면 그림을 고릅니다.
- 이 PC는 fp32 TTS가 RAM 부족으로 segfault(access violation)가 납니다. 먼저 남은 `tts.py` 프로세스와 큰 프로그램을 끄고(여유 RAM 약 7GB 필요), 안 되면 환경변수 `TTS_DTYPE=bfloat16`을 주고 돌립니다. 장면당 2~3분, 한 편 약 25분이 걸립니다.
- 긴 TTS는 터미널과 분리해서(`Start-Process`) 돌려야 중간에 끊기지 않습니다.

## 클라우드 제작 (PC 없이, 2027-01-03)

- GitHub > Actions > **make-reel** > Run workflow: 유튜브 주소, 편수(1~3), queue(끄면 게시 안 되는 `hold-` 초안).
- 흐름: Gemini 대본 → 내 목소리 음성 → 듣기 검사(실패 장면 2번까지 다시) → `story` 렌더 → 대기열. 검사 실패·불가면 `hold-`.
- `hold-<이름>`을 올리려면 릴리스 태그를 `reel-<이름>`으로 바꿉니다.
- 목소리 샘플: 비공개 저장소 `oss5dunk/english-no-thanks-voice` (읽기 전용 배포 키 `VOICE_DEPLOY_KEY`). Gemini 키: `GEMINI_API_KEY`.
- 유튜브 주소만 됩니다(인스타 주소 불가). 노션은 자동 갱신되지 않으므로 PC 작업 때 반영합니다.
- 상세: `docs/superpowers/specs/2027-01-03-cloud-reel-build-design.md`

## 폴더 구조

```
D:\Claude\english.no.thanks\
  .env             비밀값 (커밋 금지)
  src\ scripts\ plans\ public\   프로젝트
  media\drafts\<이름>\   v1.mp4 v2.mp4 … , caption.txt, thumbnail.png
  media\ready\     대기열에 넣은 최종본
  media\posted\    게시 끝난 파일
  media\cache\     TTS 캐시 등 (삭제 가능)
  inbox\ keep\     내가 넣는 자료 / 지우면 안 되는 원본 (git 제외)
```

정리: `python scripts/cleanup_media.py`(미리보기) → `--apply`.

## 노션 (영상을 만들거나 게시할 때마다 반영)

허브: https://app.notion.com/p/_2-436550b01cec80bf8ad4cf6864da7d6b — 돈병상련 허브(백업용_1)와 같은 양식·규칙.

- 허브: 로드맵 제목, 안내 콜아웃, 2열 대분류 토글(001~007), 구분선 아래 하위 페이지를 번호순으로. 모든 페이지는 허브 바로 아래.
- 번호 페이지: `핵심 한 줄` 콜아웃, 표, 원리, 출처(원본 링크·릴스 링크). 새 표현은 016부터 번호를 잇고 허브 대분류에 연결. 같은 내용은 한 페이지에만.
- 새 영상: 010(쓰임 지도), 011(표현 찾아보기), 013(영상 목록과 대본), 015(릴스 영상 DB)도 갱신.
- 게시 확인 후: 013 표, 015 DB 상태·업로드날짜·인스타 링크, 해당 번호 페이지의 릴스 링크 갱신.
