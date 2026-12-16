#!/bin/bash
# Build the small test harness from shared sources, never a game client.
set -euo pipefail
cd "$(dirname "$0")/.."
base="$PWD"
stage="$base/.stage/engine"
shared="$base/../monsoon-map/tools/xash-check"
cache=${XASH_CACHE:-"$shared/cache"}
if [[ ! -f "$cache/engine.tar.gz" && -f ../monsoon-xash/cache/engine.tar.gz ]]; then cache="$base/../monsoon-xash/cache"; fi
mkdir -p "$stage/cache" qa/tmp
cache="$(cd "$cache" && pwd -P)"
for file in engine.tar.gz library-suffix.tar.gz; do
 test -s "$cache/$file"
 ln -sfn "$cache/$file" "$stage/cache/$file"
done
cp "$shared"/{offline.h,build.sh} "$stage/"
cp tools/harbor.h "$stage/"
export TMPDIR="$base/qa/tmp"
python3 -B tools/engine.py prepare
bash "$stage/build.sh" > qa/build-engine.log 2>&1 || { tail -30 qa/build-engine.log; tail -20 "$stage/logs/build.log"; exit 1; }
python3 -B tools/engine.py verify | tee qa/engine.log
