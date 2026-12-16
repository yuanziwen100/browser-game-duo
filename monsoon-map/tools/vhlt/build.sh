#!/bin/bash
# Native arm64 build. All downloads and compiler caches live next to this file.
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
rev=b1fdda13ff41a9bf6a06f1a57fa6b4129e364a8c
sha=9e5c19820644370d0b331da33730e794d8c0ab236b93ab54900710d4e43a40af
archive="cache/vhlt-$rev.tar.gz"
mkdir -p cache tmp src bin logs licenses
export TMPDIR="$root/tmp" XDG_CACHE_HOME="$root/cache" CLANG_MODULE_CACHE_PATH="$root/cache/clang"
export SOURCE_DATE_EPOCH=1648353995
if [[ ! -f "$archive" ]]; then
    curl -fsSL --retry 3 --max-time 180 "https://codeload.github.com/BryanHaley/VHLT-macOS/tar.gz/$rev" -o "$archive.part"
    test "$(shasum -a 256 "$archive.part" | cut -d' ' -f1)" = "$sha"
    mv "$archive.part" "$archive"
fi
printf '%s  %s\n' "$sha" "$archive" > cache/source.sha256
shasum -a 256 -c cache/source.sha256
src="src/VHLT-macOS-$rev"
tar -xzf "$archive" -C src "VHLT-macOS-$rev/src" "VHLT-macOS-$rev/README.MD"
cp "$src/src/Terms of Use.txt" licenses/VHLT-Terms-of-Use.txt
cp "$src/README.MD" licenses/VHLT-macOS-README.md
(
    cd "$src/src/zhlt-vluzacn"
    make -j4 TARGET=applesilicon hlcsg hlbsp hlvis hlrad
) > logs/build.log 2>&1 || { tail -n 30 logs/build.log >&2; exit 1; }
for p in hlcsg hlbsp hlvis hlrad; do
    cp "$src/src/zhlt-vluzacn/bin/${p}_arm64" "bin/$p.new"
    lipo -verify_arch arm64 "bin/$p.new"
    mv -f "bin/$p.new" "bin/$p"
    file "bin/$p"
done
shasum -a 256 bin/hlcsg bin/hlbsp bin/hlvis bin/hlrad > logs/binaries.sha256
