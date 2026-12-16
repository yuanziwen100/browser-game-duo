#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build qa
profile=${1:-full}
quality=${2:-final}
[[ "$profile" =~ ^(shell|town|full)$ && "$quality" =~ ^(fast|normal|final)$ ]] || { echo 'run.sh [shell|town|full] [fast|normal|final]' >&2;exit 1; }
if [[ ! -s build/monsoon.wad || ! -s build/sizes.json ]]; then node src/art.cjs;fi
node src/map.cjs "$profile"
export HL_THREADS=${HL_THREADS:-5} HL_BOUNCES=${HL_BOUNCES:-2}
if [[ "$quality" == fast ]]; then HL_BOUNCES=0;fi
log="qa/$profile-$quality.log"
bash tools/vhlt/compile.sh build/cs_monsoon.map "$quality" >"$log" 2>&1 || { tail -20 "$log" | cut -c1-180;exit 1; }
tail -15 "$log" | cut -c1-204
