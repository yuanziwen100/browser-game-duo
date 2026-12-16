#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
quality=${1:-final}
[[ "$quality" =~ ^(fast|normal|final)$ ]] || { echo 'run.sh [fast|normal|final]' >&2; exit 2; }
mkdir -p build package/cstrike qa/tmp .stage/vhlt/tmp release
toolkit=${VHLT_BIN:-"$PWD/../monsoon-map/tools/vhlt/bin"}
if [[ ! -x "$toolkit/hlcsg" && -x ../monsoon-hltools/bin/hlcsg ]]; then toolkit="$PWD/../monsoon-hltools/bin"; fi
[[ -x "$toolkit/hlcsg" ]] || { echo 'Build VHLT in ../monsoon-map first.' >&2; exit 1; }
[[ -d ../monsoon-map/node_modules ]] || { echo 'Run npm ci in ../monsoon-map first.' >&2; exit 1; }
export TMPDIR="$PWD/qa/tmp" NODE_PATH="$PWD/../monsoon-map/node_modules"
# Shared generators resolve their own build and package folders relative to __dirname.
# Stage them locally so the neighbouring map and its compiler cache stay read-only.
cp ../monsoon-map/src/{geometry,atmosphere}.cjs .stage/
cp ../monsoon-map/tools/vhlt/compile.sh .stage/vhlt/
ln -sfn "$(cd "$toolkit" && pwd -P)" .stage/vhlt/bin
node src/art.cjs
node src/map.cjs
node .stage/atmosphere.cjs
node src/overview.cjs
export HL_THREADS=${HL_THREADS:-5} HL_BOUNCES=${HL_BOUNCES:-2}
if [[ "$quality" == fast ]]; then HL_BOUNCES=0; fi
log="qa/compile-$quality.log"
bash .stage/vhlt/compile.sh build/de_monsoon.map "$quality" > "$log" 2>&1 || { tail -28 "$log" | cut -c1-220; exit 1; }
tail -17 "$log" | cut -c1-220
node src/bundle.cjs
node src/tour.cjs
node src/check.cjs
if [[ "$quality" == final ]]; then python3 -B tools/archive.py; fi
