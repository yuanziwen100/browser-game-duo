"""Configure only the map-specific driver. Never patch the upstream engine."""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

base = Path(__file__).resolve().parents[1]
shared = base.parent / 'monsoon-map/tools/xash-check'
stage = base / '.stage/engine'
report = json.loads((base / 'build/report.json').read_text())
assets = base / 'package/cstrike'
source = assets / 'maps/de_monsoon.bsp'


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def replace(text, old, new):
    check(text.count(old) == 1, 'Shared driver changed at ' + old)
    return text.replace(old, new)


def prepare():
    probe = (shared / 'probe.c').read_text().replace('func_hostage_rescue', 'func_bomb_target')
    probe = replace(probe, '#include "walkcheck.h"', '#include "harbor.h"')
    probe = replace(probe, 'rescue_zones++;\n                rescue=sub;', 'remember_goal(sub);')
    (stage / 'probe.c').write_text(probe)
    (stage / 'assets.c').write_text((shared / 'assets.c').read_text().replace('cs_monsoon', 'de_monsoon'))
    # Attach named points to the same collision-connected component as each target.
    walk = (shared / 'walkcheck.h').read_text()
    hook = 'if(root<0) Host_Error("Trigger center not attached");'
    walk = replace(walk, hook, hook + """
    for(int n=0;n<(int)ARRAYSIZE(routes);n++){
        vec3_t position={routes[n][0],routes[n][1],g.z};
        if(attach(&g,position,root)!=root) Host_Error("Unreachable street or site %d",n);
    }
    printf("ROUTES connected=%d\\n",(int)ARRAYSIZE(routes));""")
    (stage / 'walkcheck.h').write_text(walk)
    rows = lambda seq: ','.join('{'+','.join(map(str,x))+'}' for x in seq)
    sites = rows([p['pos']+[p['r']] for p in report['sites']])
    streets = rows([p['pos'] for p in report['streets']+report['sites']])
    (stage / 'points.h').write_text('static const float site[][3]={'+sites+'};\n'
                                    'static const float routes[][2]={'+streets+'};\n')


def verify():
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    print('SHA256', digest, source.name)
    with tempfile.TemporaryDirectory(prefix='check-', dir=base / 'qa/tmp') as folder:
        room = Path(folder) / 'room'
        shutil.copytree(assets, room)
        (room / 'gameinfo.txt').write_text('title "Greywater Test"\nbasedir "room"\ngamedir "room"\nstartmap "de_monsoon"\n')
        bsp = room / 'maps/de_monsoon.bsp'
        check(hashlib.sha256(bsp.read_bytes()).hexdigest() == digest, 'Staging mismatch')

        def run(exe, mode, valid=True):
            proc = subprocess.run([stage / 'bin' / exe, mode], cwd=folder,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=150,
                                  text=True, errors='replace')
            if valid or not proc.returncode:
                print(proc.stdout, end='\n')
            check((proc.returncode == 0) == valid, 'Unexpected result from '+exe)
            return proc.stdout

        log = run('xash-world', 'de_monsoon')
        check('solid_cameras=0' in log and 'ladders=0 cameras=4' in log, 'Invalid camera')
        check('starts=32 group1=16 group2=16 blocked=0 invalid_visibility=0' in log, 'Player start problem')
        check('skyname=mlstorm ambience=monsoon/drizzle.wav' in log, 'Wrong environment')
        check(log.count('group1=16/16 group2=16/16')==4 and log.count('radial_checks=128')==2, 'Missing target checks')
        check(log.count('ROUTES connected='+str(len(report['streets'])+2))==4, 'Missing route checks')
        run('xash-assets', 'overview')
        # The harness must notice a missing target. Change only a scratch copy.
        bad = bsp.read_bytes().replace(b'func_bomb_target', b'func_test_target', 1)
        check(bad != bsp.read_bytes() and len(bad) == bsp.stat().st_size, 'No negative fixture')
        bsp.write_bytes(bad)
        rejected = run('xash-world', 'de_monsoon', valid=False)
        check('require explicit collision checks' in rejected or 'Expected two targets' in rejected,
              'Bad target was rejected for an unexpected reason')
        print('CHECK Missing target rejected in scratch copy')
    check(hashlib.sha256(source.read_bytes()).hexdigest() == digest, 'Input changed')
    print('PASS')


if __name__ == '__main__':
    {'prepare':prepare,'verify':verify}[sys.argv[1]]()
