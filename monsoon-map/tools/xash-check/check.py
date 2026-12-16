#!/usr/bin/env python3
"""Verify an original BSP and optional project media in a temporary, asset-only game directory."""
import argparse
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('bsp', type=Path, help='Local cs_monsoon package, cstrike folder or .bsp file')
parser.add_argument('--assets', type=Path, help='Optional original package root containing gfx/ and sound/')
parser.add_argument('--log', default='last', help='Output log name without extension')
args = parser.parse_args()
package = args.bsp.is_dir()
if package:
    folder = args.bsp / 'cstrike' if (args.bsp / 'cstrike').is_dir() else args.bsp
    args.bsp = folder / 'maps/cs_monsoon.bsp'
    if args.assets is not None:
        parser.error('Use --assets only when the first argument is a BSP file')
    args.assets = folder
if not args.bsp.is_file():
    parser.error(f'Missing map {args.bsp}')
if not (root/'bin/xash-world').is_file():
    parser.error('Build the checkers with bash build.sh first')
if not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_-]*', args.log):
    parser.error('Choose a simple log name')
if not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_-]{0,49}\.bsp', args.bsp.name):
    parser.error('Use a lowercase .bsp extension and a simple map name')

def check(ok, message):
    if not ok:
        raise RuntimeError(message)

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def load(binary, *extra):
    result = subprocess.run([str(root/'bin'/binary), *extra], cwd=stage, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, errors='replace', timeout=120)
    log.write(result.stdout)
    log.flush()
    print('\n'.join(line for line in result.stdout.splitlines() if line.startswith((
        'SV_MapIsValid','WORLD ','BOUNDS ','HULLS ','ENV ','ENTITIES ','Sound_Load','Image_Load',
        'DECK ','WALK ','BLOCKED ','World yaw','Sample jump','CAMERA','loading maps','lighting:'))))
    check(result.returncode==0, f'{binary} exited {result.returncode}, see {log.name}')
    return result.stdout

def stage_file(src, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    check(src.is_file(), f'Missing asset {src}')
    shutil.copyfile(src, dest)
    source_hash = digest(src)
    check(source_hash == digest(dest), f'File changed while staging {src}')
    log.write(f'SHA256 {source_hash}  {dest.relative_to(stage)}\n')
    return source_hash

(root/'logs').mkdir(exist_ok=True)
(root/'tmp').mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(prefix='reader-', dir=root/'tmp') as scratch, \
     open(root/'logs'/(args.log+'.txt'),'w',encoding='utf-8') as log:
    stage = Path(scratch)
    game = stage/'room'
    game.mkdir()
    (game/'gameinfo.txt').write_text('title "Offline BSP Test"\nbasedir "room"\ngamedir "room"\nstartmap "'+args.bsp.stem+'"\nversion "1.0"\n', encoding='ascii')
    map_digest = stage_file(args.bsp, game/'maps'/args.bsp.name)
    extra_assets = []
    if args.assets:
        overview = [f'overviews/cs_monsoon.{ext}' for ext in ('bmp','txt')]
        if package or any((args.assets/filename).exists() for filename in overview):
            for filename in overview:
                stage_file(args.assets/filename,game/filename)
            extra_assets.append('overview')
        for filename in ['gfx/env/mlstorm'+name+'.tga' for name in ('rt','bk','lf','ft','up','dn')] + ['sound/monsoon/drizzle.wav']:
            stage_file(args.assets/filename,game/filename)
    print(args.bsp.name, map_digest)
    result = load('xash-world',args.bsp.stem)
    check(re.search(r'\blit=[1-9][0-9]*\b',result),'No baked lighting present yet')
    if args.assets:
        check('skyname=mlstorm ambience=monsoon/drizzle.wav' in result,'Map does not reference packaged environment')
        check('solid_cameras=0' in result, 'Some intermission cameras are inside geometry')
        check(result.count('grounded=4/4 actors=4/4 group1=16/16 group2=16/16') == 2, 'Incomplete walk check')
        load('xash-assets', *extra_assets)
    check(map_digest == digest(args.bsp),'The input was regenerated during validation')
    log.write('PASS\n')
    print('PASS',Path(log.name).name)
