#!/usr/bin/env python3
"""Small negative controls specific to the authored island layout. Never edit the input."""
from pathlib import Path
import argparse
import hashlib
import re
import struct
import subprocess
import tempfile

here = Path(__file__).resolve().parent
(here/'tmp').mkdir(exist_ok=True)
(here/'logs').mkdir(exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('bsp',type=Path)
args = parser.parse_args()
package = args.bsp.is_dir()
if package:
    folder = args.bsp / 'cstrike' if (args.bsp / 'cstrike').is_dir() else args.bsp
    args.bsp = folder / 'maps/cs_monsoon.bsp'
if not args.bsp.is_file():
    parser.error(f'Missing map {args.bsp}')
if not (here/'bin/xash-world').is_file():
    parser.error('Build the checkers with bash build.sh first')
data = args.bsp.read_bytes()
version,offset,size = struct.unpack_from('<iii',data)
if version != 30:
    raise ValueError('Expected GoldSrc v30')
entities = data[offset:offset+size]
tests = [
    ('wall', b'"origin" "-1266 358 4"', b'"origin" "-1460 358 4"', r'grounded=3/4 actors=3/4'),
    ('disconnected', b'"origin" "-1266 358 4"', b'"origin" "-1500 358 4"', r'grounded=4/4 actors=3/4'),
    ('deck', b'"model" "*1"\n"classname" "func_hostage_rescue"',
             b'"model" "*3"\n"classname" "func_hostage_rescue"', r'DECK .* mn_pier=0 '),
]
def sha(data):
    return hashlib.sha256(data).hexdigest()
with tempfile.TemporaryDirectory(prefix='negative-',dir=here/'tmp') as stage, \
     open(here/'logs/controls.txt','w') as log:
    game=Path(stage)/'room'
    (game/'maps').mkdir(parents=True)
    (game/'gameinfo.txt').write_text('title "Temporary controls"\nbasedir "room"\ngamedir "room"\nstartmap "negative"\nversion "1.0"\n')
    print('SOURCE',sha(data),file=log)
    for case,old,new,pattern in tests:
        if entities.count(old)!=1 or len(old)!=len(new):
            raise RuntimeError('Expected the original island layout')
        modified = data[:offset]+entities.replace(old,new,1)+data[offset+size:]
        (game/'maps/negative.bsp').write_bytes(modified)
        run = subprocess.run([here/'bin/xash-world','negative'], cwd=stage, text=True, errors='replace',
                             stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=45)
        print(case,'temporary sha256',sha(modified),'exit',run.returncode,file=log)
        print(run.stdout,file=log)
        expected = 1 if case=='deck' else 2
        if run.returncode!=5 or len(re.findall(pattern,run.stdout))!=expected:
            print('\n'.join(line for line in run.stdout.splitlines() if line.startswith(('BLOCKED ','DECK ','WALK '))))
            raise RuntimeError('Unexpected result for '+case)
        print('PASS rejected', case)
        print('PASS rejected', case, file=log)
    if data!=args.bsp.read_bytes():
        raise RuntimeError('The original changed while running controls')
    print('UNMODIFIED',sha(data),file=log)
