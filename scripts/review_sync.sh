#!/bin/sh
# Bring the local checkout up to date before the Review Desk starts.
# The thesis text and marks come from GitHub, but the Review Desk page itself (buttons, PDF viewer)
# and its local server come from the files of the branch you are on, so an old branch means an old
# page. On another branch with no local changes, switch to thesis/calibration (and say how to go
# back); with local changes, warn loudly and leave the branch alone.
# Never stops `make review`: every problem is a message, not an error.
main=main
branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null) || { echo "Sync: not a git checkout, skipped."; exit 0; }
dirty=$(git status --porcelain --untracked-files=no)
if [ "$branch" != "$main" ]; then
  if [ -n "$dirty" ]; then
    echo "WARNING: you are on '$branch' with local changes, not $main."
    echo "  The Review Desk page will be this branch's (possibly older) version: new buttons such as the PDF viewer may be missing."
    echo "  Commit or stash your changes, then: git switch $main && make review"
    exit 0
  fi
  if git switch --quiet "$main" 2>/dev/null || git switch --quiet -c "$main" --track "origin/$main" 2>/dev/null; then
    echo "Sync: switched from '$branch' to $main so the Review Desk page is the latest. Go back later with: git switch $branch"
  else
    echo "WARNING: could not switch from '$branch' to $main. The Review Desk page may be an older version."
    echo "  Run: git switch $main && make review"
    exit 0
  fi
elif [ -n "$dirty" ]; then
  echo "Sync skipped: you have local changes. Commit or stash them, then run 'git pull'."
  echo "The thesis text and marks still come from GitHub; only the Review Desk page itself may be behind."
  exit 0
fi
if git pull --ff-only --quiet; then
  echo "Sync: $main is up to date ($(git rev-parse --short HEAD))."
else
  echo "Sync failed (offline or diverged). The thesis text still comes from GitHub; the Review Desk page may be behind."
fi
exit 0
