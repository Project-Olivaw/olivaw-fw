#!/usr/bin/env bash
# Builds every figure listed in figures.mjs into out/: live pages, SVGs (dark and light), PNG stills
# (copied into ../manual/img/) and video clips (copied into ../../video/public/figures/ when the
# project has a video). Extra flags go to the kit: --only <id,id> --no-video --audit --lines.
# Needs Node 20+, Google Chrome and ffmpeg. See olivaw-makerkit/docs/figures.md.
set -euo pipefail
cd "$(dirname "$0")"
node kit/build.mjs . "$@"
