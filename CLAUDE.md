# 작업 규칙

- 브랜치, git worktree, PR을 만들지 말 것. 항상 `main`에서 바로 작업한다.
- `.claude/worktrees/` 같은 별도 작업 폴더를 쓰지 말고, 이 저장소 루트에서 직접 파일을 수정한다.
- 작업을 시작하기 전에 `git pull --ff-only origin main`으로 `main`을 최신 상태로 맞춘다.
- 커밋과 푸시는 요청받았을 때만 `main`에 바로 한다.
