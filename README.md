# english.no.thanks

쉬운 영어 공부 릴스 프로젝트. 영어 내용을 정리하고(노션), 60초 이내 세로 릴스를 만들어 인스타그램에 올립니다.
[`moneystudy`](https://github.com/oss5dunk/moneystudy)(경제 릴스)와 같은 파이프라인이고, 캐릭터와 소품, 주제만 영어용으로 바꿨습니다.

## 구성

| 경로 | 내용 |
|------|------|
| `src/` | Remotion 프로젝트. 손그림 화이트보드 스타일, 말풍선 캐릭터(초록 후디), 영어 소품(책, 말풍선, ABC 블록 등), 단어 하이라이트 자막, 썸네일 |
| `src/videos.ts` | 완성한 영상 목록. 여기에 등록해야 `Doodle-<이름>`, `DThumb-<이름>` 컴포지션이 생깁니다 |
| `plans/` | 대본 파일 (`<이름>.beats.json`). 이름은 `YYYY-MM-DD-NNN` |
| `scripts/` | TTS·렌더·큐 등록·게시 스크립트 |
| `.github/workflows/publish-reel.yml` | 15분마다 확인해서 24시간 간격으로 1편씩 자동 게시 |
| `.env` | 인스타 토큰 등 비밀값 (git 제외, `.env.example` 참고) |
| `media/` | 영상 작업 폴더 (git 제외) |

## 만드는 순서

1. 대본 `plans/<이름>.beats.json` 작성. 장면마다 자막 beat, 소품(`props`), 포즈(`pose`), 발음용 `say`를 넣습니다. (`plan.py <유튜브 URL> <출력.json>`으로 초안을 뽑을 수도 있음)
2. `python scripts/export_doodle.py plans/<이름>.beats.json --name <이름>` : 내 목소리 TTS와 BGM을 만들어 `public/<이름>.json/.wav` 생성
3. `src/videos.ts`에 영상 이름과 썸네일 문구를 등록, `media/drafts/<이름>/caption.txt` 작성
4. `python scripts/render_reel.py <이름> --doodle` : 영상 + 썸네일 렌더 (썸네일을 눈으로 확인)
5. `python scripts/queue_reel.py <이름>` : 게시 대기열에 등록. 이후 GitHub Actions가 자동 게시

소품 이름: `book, bubble, bubble2, bulb, headphones, globe, clock, pencil, abc, mic, flag, people, calendar, document, chartup, chartdown, question, check, plus, arrowright, arrowup, arrowdown, scale`, 글자 소품은 `T:글자:색`(색은 red/blue/없음).
포즈: `point, pocket, shrug, think`.

## 준비물

- Node 20+, `npm i`
- Python 3.12+ 와 `pip install -r requirements.txt`
- 스킬 저장소 [`youtube-skills`](https://github.com/oss5dunk/youtube-skills)를 `~/.claude/skills`에 설치 (`youtube-to-reels`, `qwen3-tts`). 내 목소리 샘플(`ref_voice.wav/txt`)은 `youtube-to-reels/assets/`에 있고 이 저장소에는 올리지 않습니다.
- 환경변수 `GEMINI_API_KEY`
- 인스타 연동: [OPERATIONS.md](OPERATIONS.md)

## 공개 저장소 주의

토큰/키, 목소리 샘플, 원본 사진은 올리지 않습니다 (`.gitignore` 참고). 이 폴더는 Claude 훅이 응답이 끝날 때마다 `git add -A`로 자동 커밋·푸시하므로, 새 비밀 파일을 만들면 먼저 `.gitignore`에 넣으세요.
