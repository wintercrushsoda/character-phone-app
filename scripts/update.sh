#!/usr/bin/env bash
# 새 버전 받기 (.github/workflows/update.yml 이 부른다)
#
# 원본이 "지난번 받은 버전 → 새 버전" 사이에 바꾼 부분만 골라 내 저장소에 얹는다. (git의 3-way 합치기)
# - 내가 고친 파일·줄, 내가 만든 앱(src/custom-apps), Worker 이름은 그대로 남는다.
# - 원본과 내가 같은 줄을 고쳤으면 아무것도 바꾸지 않고 멈춘다. 그때는 AI에게 합쳐 달라고 한다.
# - 폰·대화·사진·AI 키(Cloudflare 저장소·브라우저)와 Cloudflare 비밀값은 코드 밖에 있어서 늘 그대로다.
#
#   bash update.sh <원본 저장소 git 주소>      (내 저장소 맨 위 폴더에서, git 기록 전체가 있어야 한다)
set -euo pipefail

UPSTREAM_GIT="$1"
MARK=.github/upstream-version   # 지난번 받은 원본 버전(커밋 번호)을 적어 두는 곳

git fetch --quiet --no-tags "$UPSTREAM_GIT" main
NEW=$(git rev-parse FETCH_HEAD)

if [ -s "$MARK" ] && git cat-file -e "$(cat "$MARK")^{commit}" 2>/dev/null; then
  BASE=$(cat "$MARK")
else
  # 처음이면 기록이 없다. 내 저장소가 마지막으로 원본을 받은 때(새 버전 받기 또는 설치한 때)의 원본 버전을 쓴다.
  WHEN=$(git log -1 --format=%cI --grep='^새 버전 받기$')
  [ -n "$WHEN" ] || WHEN=$(git log --reverse --format=%cI | head -1)
  BASE=$(git rev-list -1 --before="$WHEN" "$NEW" || true)
  if [ -z "$BASE" ]; then
    echo "::error::설치한 때의 원본 버전을 찾지 못했어요. AI에게 '원본 새 버전을 합쳐 줘'라고 부탁해 주세요."
    exit 1
  fi
fi

if [ "$BASE" = "$NEW" ]; then
  echo "이미 최신 버전이에요."
  exit 0
fi

# Worker 이름: 지금 이름(설치할 때 정한 이름)을 기억해 두고, 합치는 동안만 원본 이름으로 돌려 둔다.
# 이름 줄이 달라 바로 옆 줄을 바꾼 원본 수정이 부딪히는 일을 막는다.
name_of() { grep -m1 -oE '"name": *"[^"]+"' | sed -E 's/.*"([^"]+)"$/\1/'; }
set_name() { sed -i -E "0,/\"name\": *\"[^\"]+\"/s//\"name\": \"$1\"/" wrangler.jsonc; }
NAME=$(name_of < wrangler.jsonc)
BASE_NAME=$(git show "$BASE:wrangler.jsonc" | name_of)
set_name "$BASE_NAME"
git add wrangler.jsonc

# .github 은 건드리지 않는다 (자동 작업 파일은 이 방법으로 바꿀 수 없다)
git diff --binary "$BASE" "$NEW" -- . ':(exclude).github' > "${RUNNER_TEMP:-/tmp}/upstream.patch"
if ! git apply --3way --index "${RUNNER_TEMP:-/tmp}/upstream.patch"; then
  git reset --quiet --hard HEAD
  echo "::error::원본과 내가 같은 곳을 고쳐서 저절로 합칠 수 없어요. 아무것도 바뀌지 않았어요. AI에게 '원본 새 버전을 합쳐 줘'라고 부탁해 주세요."
  exit 1
fi

# Worker 이름을 되돌려 놓는다. 이름이 바뀌면 새 Worker가 생겨 데이터가 안 보인다.
set_name "$NAME"
echo "$NEW" > "$MARK"
git add -A
echo "원본 ${NEW:0:7} 버전을 합쳤어요."
