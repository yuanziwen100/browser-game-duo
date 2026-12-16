"""Package only the assets listed by the compiled map and the editable sources."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = Path(__file__).resolve().parents[1]
release = base / 'release'
build = base / 'build'
release.mkdir(exist_ok=True)


def archive(name, entries):
    out = release / name
    with ZipFile(out, 'w', compression=ZIP_DEFLATED) as z:
        for entry, src in sorted(entries.items()):
            if Path(entry).is_absolute() or '..' in Path(entry).parts or src.is_symlink():
                raise ValueError(entry)
            metadata = ZipInfo(entry, (2026, 12, 16, 0, 0, 0))
            metadata.create_system = 3
            metadata.external_attr = (0o100755 if entry.endswith('.sh') else 0o100644) << 16
            z.writestr(metadata, src.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(out) as z:
        if z.testzip() or sorted(z.namelist()) != sorted(entries):
            raise RuntimeError('Archive check failed for ' + name)
        for entry, src in entries.items():
            if z.read(entry) != src.read_bytes():
                raise RuntimeError('Different file after extraction: ' + entry)
    print(name, len(entries), 'files,', out.stat().st_size, 'bytes')


game = base / 'package/cstrike'
resources = (game / 'maps/de_monsoon.res').read_text('ascii').splitlines()
install = {'README.md': base / 'package/README.md'}
for item in resources + ['maps/de_monsoon.res', 'maps/de_monsoon.bsp']:
    install['cstrike/' + item] = game / item
archive('de_monsoon.zip', install)
editable = {
    'EDIT.md': base / 'templates/EDIT.md',
    'editable/de_monsoon.map': build / 'de_monsoon.map',
    'editable/greywater.wad': build / 'greywater.wad',
    'editable/overview.svg': build / 'overview.svg',
    'editable/harbor-layout.js': base.parent / 'monsoon/src/harbor-layout.js'
}
for pattern in ('.gitignore', 'package.json', 'README.md', 'run.sh',
                'src/*.cjs', 'src/*.js', 'src/*.css', 'tools/*.py', 'tools/*.sh',
                'tools/*.h', 'tools/*.cjs', 'templates/*.md', 'templates/*.txt'):
    for path in base.glob(pattern):
        editable['monsoon-harbor-map/' + path.relative_to(base).as_posix()] = path
archive('de_monsoon-source.zip', editable)
for name in ['de_monsoon.bsp', 'monsoon-harbor.html']:
    copyfile(build / name, release / name)
artifacts = ['de_monsoon.bsp', 'de_monsoon.zip', 'de_monsoon-source.zip', 'monsoon-harbor.html']
(release / 'SHA256SUMS').write_text(''.join(
    sha256((release / name).read_bytes()).hexdigest() + '  ' + name + '\n' for name in artifacts
), encoding='ascii')
