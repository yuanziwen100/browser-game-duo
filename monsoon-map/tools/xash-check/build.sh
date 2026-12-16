#!/bin/bash
# Original macOS build driver. No proprietary assets or system installation.
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
if [[ $(uname -s) != Darwin || $(uname -m) != arm64 ]]; then
    echo 'Use native Apple Silicon macOS with Xcode Command Line Tools.' >&2
    exit 2
fi
if [[ $# -gt 1 || ( $# -eq 1 && ${1:-} != --fetch ) ]]; then
    echo 'Usage: bash build.sh [--fetch]' >&2
    exit 2
fi
fetch=${1:-}
engine=6a864b9b605f737e88de46fd4fa5528fca08f695
suffix=15862369e10e5cd8621c261c86bb3b132f49f94e
mkdir -p tmp logs cache bin
stage=$(mktemp -d "$root/tmp/xashbuild.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
src="$stage/engine"
mkdir -p "$src" "$stage/fs" "$stage/media" "$stage/world" "$stage/bin"
export TMPDIR="$stage" XDG_CACHE_HOME="$root/cache" CLANG_MODULE_CACHE_PATH="$root/cache/clang"
export SOURCE_DATE_EPOCH=1797374974

archive() {
    local file="$1" repo="$2" rev="$3" hash="$4"
    if [[ ! -f "$file" ]]; then
        if [[ "$fetch" != --fetch ]]; then
            echo "Missing $file. Supply the pinned source archive or use bash build.sh --fetch." >&2
            exit 2
        fi
        echo "Downloading official $repo source from GitHub."
        curl --fail --show-error --silent --location --retry 2 --retry-max-time 120 \
            --connect-timeout 25 --speed-limit 512 --speed-time 60 --max-time 1200 \
            "https://codeload.github.com/FWGS/$repo/tar.gz/$rev" -o "$stage/source.tar.gz"
        if [[ $(shasum -a 256 "$stage/source.tar.gz" | cut -d' ' -f1) != "$hash" ]]; then
            echo "Unexpected archive digest for $repo." >&2
            exit 2
        fi
        mv "$stage/source.tar.gz" "$file"
    fi
    printf '%s  %s\n' "$hash" "$file" | shasum -a 256 -c -
}
archive cache/engine.tar.gz xash3d-fwgs "$engine" d0ddfd6468e51edd669576ca2193d08f418478f1505bbe1da529b8275d4e7170
archive cache/library-suffix.tar.gz library-suffix "$suffix" a192da9b85a4e1bb2f421f14bfe0df632e153b703e3eab18a700a8f1aab90ca7
tar -xzf cache/engine.tar.gz --strip-components=1 -C "$src"
tar -xzf cache/library-suffix.tar.gz --strip-components=1 -C "$src/3rdparty/library_suffix"

flags=(-arch arm64 -O2 -ffunction-sections -fdata-sections -D_DARWIN_C_SOURCE=1
       -DHAVE_STRNCASECMP=1 -DHAVE_STRCASECMP=1 -DHAVE_STRCASESTR=1
       -DHAVE_STRNLEN=1 -DHAVE_STRLCPY=1 -DHAVE_STRLCAT=1 -DHAVE_TGMATH_H=1
       '-DALLOCA_H=<alloca.h>')
for dir in public common pm_shared engine 3rdparty/library_suffix/include engine/common \
    engine/common/imagelib filesystem engine/server engine/client engine/client/vgui \
    engine/common/soundlib engine/platform; do
    flags+=(-I"$src/$dir")
done
native=(-std=gnu11 -DENGINE_DLL=1 -DXASH_DEDICATED=1)
link=(-arch arm64 -Wl,-dead_strip -Wl,-rpath,@loader_path)
build_native() {
    local destination="$1" unit="$2" name
    name=${unit##*/}
    clang "${flags[@]}" "${native[@]}" -c "$unit" -o "$stage/$destination/${name%.c}.o"
}
compile_checkers() {
    cd "$src"
    for file in filesystem/*.c 3rdparty/library_suffix/src/*.c public/{crclib,crtlib,utflib}.c; do
        clang "${flags[@]}" -std=gnu11 -DHAVE_DIRENT_D_TYPE=1 -fPIC -c "$file" \
            -o "$stage/fs/$(basename "${file%.c}.o")"
    done
    clang++ "${flags[@]}" -std=gnu++17 -fPIC -c filesystem/VFileSystem009.cpp -o "$stage/fs/fs009.o"
    clang "${flags[@]}" -std=gnu11 "-DXASH_BUILD_COMMIT=\"$engine\"" \
        '-DXASH_BUILD_BRANCH="source-archive"' '-DXASH_BUILD_COMMIT_DATE="2026-12-15"' \
        -c public/build_vcs.c -o "$stage/fs/build_vcs.o"
    clang++ -arch arm64 -dynamiclib -Wl,-dead_strip "$stage/fs/"*.o -lz \
        -install_name '@rpath/filesystem_stdio.dylib' -o "$stage/bin/filesystem_stdio.dylib"
    for file in public/{crtlib,xash3d_mathlib,matrixlib,crclib}.c \
        engine/common/{common,filesystem_engine,zone,model,mod_bmodel,mod_alias,mod_studio,mod_sprite,pm_trace,pm_surface}.c \
        engine/server/{sv_init,sv_game}.c; do
        build_native world "$file"
    done
    (cd "$root"; build_native world probe.c)
    clang "${link[@]}" "$stage/world/"*.o "$stage/bin/filesystem_stdio.dylib" -o "$stage/bin/xash-world"
    for file in engine/common/dedicated.c engine/common/imagelib/{img_main,img_tga,img_bmp,img_utils}.c \
        engine/common/soundlib/snd_utils.c engine/client/soundlib/snd_wav.c; do
        build_native media "$file"
    done
    (cd "$root"; build_native media assets.c)
    clang "${flags[@]}" -std=gnu11 -DREF_DLL=1 -c ref/common/ref_skybox.c -o "$stage/media/ref_skybox.o"
    clang "${link[@]}" "$stage/world/"{common,crtlib,xash3d_mathlib,crclib,filesystem_engine,zone}.o \
        "$stage/media/"*.o "$stage/bin/filesystem_stdio.dylib" -o "$stage/bin/xash-assets"
    cd "$root"
}
echo 'Compiling the offline world and media checks. Diagnostics go to logs/build.log.'
compile_checkers >logs/build.log 2>&1
for app in "$stage/bin/"*; do lipo -verify_arch arm64 "$app"; done
nm -n "$stage"/bin/xash-{world,assets} | \
    grep -E ' [Tt] _(SV_MapIsValid|Mod_LoadWorld|Mod_LoadModel|Mod_LoadBrushModel|PM_HullPointContents|PM_TraceSurface|PM_RecursiveHullCheck|Image_LoadTGA|Image_LoadBMP|Sound_LoadWAV|R_SkyboxProject)$' >logs/linked-symbols.txt
test "$(wc -l <logs/linked-symbols.txt)" -eq 11
nm -u "$stage/bin/"* >logs/imports.txt
if grep -E ' _(socket|listen|bind|connect|accept|sendto|recvfrom)(\$.*)?$' logs/imports.txt; then
    echo "Unexpected network dependency" >&2
    exit 1
fi
mv "$stage/bin/"* bin/
shasum -a 256 bin/xash-world bin/xash-assets bin/filesystem_stdio.dylib >logs/apps.sha256
echo 'Built Apple Silicon checks under bin/.'
