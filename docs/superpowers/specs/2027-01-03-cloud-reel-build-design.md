# 클라우드 릴스 제작 설계 (2027-01-03 승인)

목표: PC가 꺼져 있어도 유튜브 주소 하나로 릴스를 만들어 대기열에 넣는다.

## 결정 (사용자)
- 목소리 샘플은 비공개 저장소에만 둔다.
- 대본은 Gemini(무료 키)가 쓴다.
- 자동 검사를 통과하면 사람 확인 없이 대기열에 넣는다.

## 구성
- 실행: 이 공개 저장소의 `make-reel.yml` (workflow_dispatch: url, count, queue). 공개 저장소라 실행 시간 제한이 없다.
- 목소리: 비공개 `oss5dunk/english-no-thanks-voice`, 읽기 전용 배포 키(`VOICE_DEPLOY_KEY`)로 실행 중에만 가져온다.
- `scripts/cloud_build.py`: 대본(`make_plan.py`) → 음성(`export_doodle.py`) → 검사(`check_audio.py`) → 렌더 → `queue_reel.py`.
- 화면: `story` 스타일의 범용 장면. 영상 목록은 `src/auto-videos.json`.

## 실패 처리
- 대본이 형식 검증에 걸리면 다시 요청하고, 그래도 안 되면 중단한다.
- 음성 검사 실패 장면은 다시 생성한다(최대 2번). 그래도 실패하거나 검사를 할 수 없으면 `hold-` 초안으로 둔다(게시 안 됨).
- `queue=false`면 항상 `hold-`로 둔다(시험용).

## 범위 밖
인스타 릴스 주소 입력, 클라우드에서의 노션 갱신.
