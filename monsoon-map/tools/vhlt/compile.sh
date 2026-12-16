#!/bin/bash
# Compile in the map's own directory to resolve WADs by relative filename.
set -euo pipefail
base="$(cd "$(dirname "$0")" && pwd -P)"
export TMPDIR="$base/tmp"
if [[ $# -lt 1 || $# -gt 2 || ! -f "$1" || "$1" != *.map ]]; then
    echo 'Usage: compile.sh <path/to/mapname.map> [fast|normal|final]' >&2
    exit 2
fi
profile=${2:-normal}
case "$profile" in fast|normal|final) ;; *) echo 'Choose fast, normal or final.' >&2; exit 2;; esac
cd "$(dirname "$1")"
filename="${1##*/}"
map="${filename%.map}"
if [[ ! "$map" =~ ^[a-zA-Z0-9_][a-zA-Z0-9_-]*$ ]]; then
    echo 'Use a simple ASCII map name without spaces or dots.' >&2
    exit 2
fi
for p in hlcsg hlbsp hlvis hlrad; do
    [[ -x "$base/bin/$p" ]] || { echo 'Run build.sh first.' >&2; exit 1; }
done
common=(-threads "${HL_THREADS:-6}" -noestimate -noinfo)
"$base/bin/hlcsg" "${common[@]}" -nowadtextures "$map"
"$base/bin/hlbsp" "${common[@]}" "$map"
if [[ -s "$map.err" || ! -s "$map.prt" ]] || grep -Eiq 'LEAK in hull|^Warning:.*leak' "$map.log"; then
    echo "No sealed visibility portals. Inspect $map.log and any pointfile." >&2
    exit 1
fi
case "$profile" in
    fast)
        "$base/bin/hlvis" "${common[@]}" -fast "$map"
        "$base/bin/hlrad" "${common[@]}" -fast -bounce "${HL_BOUNCES:-0}" -chart "$map" ;;
    normal)
        "$base/bin/hlvis" "${common[@]}" "$map"
        "$base/bin/hlrad" "${common[@]}" -bounce "${HL_BOUNCES:-2}" -chart "$map" ;;
    final)
        "$base/bin/hlvis" "${common[@]}" -full "$map"
        "$base/bin/hlrad" "${common[@]}" -extra -bounce "${HL_BOUNCES:-4}" -chart "$map" ;;
esac
test -s "$map.bsp"
echo "Compiled $PWD/$map.bsp"
