#!/usr/bin/env python3
"""Build Monsoon from one game page and the desktop entry files.

macOS assembles both Mac variants and the Windows per-user installer.
Only the frozen runtime archives listed below are fetched. The incoming HTML
and desktop entry files must be built locally from the desired revision.
"""

import argparse
import hashlib
import json
import os
import platform
import plistlib
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
NAME = '雨幕行动'
IDENTIFIER = 'io.github.yuanziwen100.monsoon'
ELECTRON = '45.7.0'
DOWNLOAD = 'https://github.com/electron/electron/releases/download/v' + ELECTRON + '/'
CHECKSUMS = {
    'mac-arm64': '6ccded869a1211225ae94258a0988429fe02aedbdafd979e09fb91c9445a01b3',
    'mac-x64': '1c1610dd4f2176690ad8b89a4db62f1beef155c05db372bd5c5c4493f5bc3091',
    'win-x64': '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82',
}
NSIS = ('https://github.com/electron-userland/electron-builder-binaries/releases/download/'
        'nsis%402.0.4/nsis-bundle-3.13.tar.gz')
NSIS_HASH = 'c18e9ad9684cf4c5bbd7b768cbf1b056d40771d7bd9ae1b513346452decf89d2'
ENTRIES = ('main.cjs', 'preload.cjs', 'lan.cjs', 'updates.cjs', 'package.json')
# Use a fixed timestamp for archived files. This is the upstream Electron release day.
STAMP = 1796774400


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(*args, cwd=None):
    subprocess.run([str(x) for x in args], cwd=cwd, check=True)


def assets(*args):
    run('node', HERE / 'assets.mjs', *args)


def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(part)
    return h.hexdigest()


def fetch(cache, url, digest):
    dest = cache / url.rsplit('/', 1)[1]
    if not dest.exists():
        print('Downloading', dest.name, flush=True)
        temp = dest.with_name(dest.name + '.part')
        run('curl', '-fSLs', '--http1.1', '--retry', '4', '--connect-timeout', '25',
            '--continue-at', '-', '--output', temp, url)
        check(sha(temp) == digest, 'Unexpected SHA-256 for ' + str(temp))
        temp.replace(dest)
    check(sha(dest) == digest, 'Unexpected SHA-256 for ' + str(dest))
    return dest


def collect_source(args, root):
    root.mkdir()
    for name in ENTRIES:
        shutil.copyfile(args.desktop / name, root / name)
    # Optional initial public locator, signed by the publisher. It is data
    # only, verified by the updater without access to the private key.
    channel = args.desktop.parent / 'channel.json'
    if channel.is_file():
        check(channel.stat().st_size <= 98304 and not channel.is_symlink(), 'Invalid signed channel file')
        doc = json.loads(channel.read_text(encoding='utf-8'))
        check(set(doc) == {'payload', 'signature'}, 'Expected signed channel data')
        shutil.copyfile(channel, root / 'channel.json')
    # The owner simulation is bundled into the HTML as a Worker.
    html = args.html.read_text(encoding='utf-8')
    check('const ROOM_SCRIPT=' in html and 'window.lab=' not in html,
          'Build the release HTML with multiplayer enabled first')
    shutil.copyfile(args.html, root / 'index.html')
    doc = json.loads((root / 'package.json').read_text())
    check(doc.get('main') == 'main.cjs', 'Desktop entry must be main.cjs')
    check(not doc.get('dependencies'), 'Only built-in modules and Electron are bundled')
    check(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', doc.get('version', '')), 'Need a numeric game version')
    check('name="monsoon-version" content="' + doc['version'] + '"' in html, 'Game and installer version mismatch')
    return doc['version']


def install_game(resources, source):
    (resources / 'default_app.asar').unlink(missing_ok=True)
    shutil.copytree(source, resources / 'app')
    verify_game(resources, source)


def verify_game(resources, source):
    expected = {x.name: sha(x) for x in source.iterdir()}
    selected = {x.name: sha(x) for x in (resources / 'app').iterdir()}
    check(selected == expected, 'Game source does not match the package')
    for name in ('default_app.asar', 'app.asar'):
        check(not (resources / name).exists(), 'Unexpected Electron startup file')


def normalize(root):
    for entry in [*root.rglob('*'), root]:
        os.utime(entry, times=(STAMP, STAMP), follow_symlinks=False)


def archive_folder(app, out):
    # Write UTF-8 names explicitly. Keep symlinks as symlinks, not copies of the
    # Electron frameworks, and do not include desktop metadata or local paths.
    with ZipFile(out, 'w', compression=ZIP_DEFLATED) as z:
        for item in [app, *sorted(app.rglob('*'))]:
            link = item.is_symlink()
            directory = not link and item.is_dir()
            rel = item.relative_to(app.parent).as_posix() + ('/' if directory else '')
            entry = ZipInfo(rel, date_time=(2026, 12, 9, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = item.lstat().st_mode << 16
            if directory:
                entry.external_attr |= 0x10
                z.writestr(entry, b'')
            elif link:
                z.writestr(entry, os.readlink(item).encode('utf-8'))
            else:
                # Chromium's packed assets save less than 1% when deflated again.
                entry.compress_type = ZIP_STORED if item.name == 'resources.pak' else ZIP_DEFLATED
                with item.open('rb') as src, z.open(entry, 'w') as dest:
                    shutil.copyfileobj(src, dest, 1024 * 1024)


def configure_app(app, version, helper=None):
    info = app / 'Contents' / 'Info.plist'
    data = plistlib.loads(info.read_bytes())
    old = data.get('CFBundleExecutable', data['CFBundleName'])
    executable = old.replace('Electron', NAME, 1)
    folder = app / 'Contents' / 'MacOS'
    (folder / old).rename(folder / executable)
    suffix = '' if helper is None else '.' + helper
    data.update({
        'CFBundleExecutable': executable,
        'CFBundleDisplayName': executable,
        'CFBundleIdentifier': IDENTIFIER + suffix,
        'CFBundleName': executable,
        'CFBundleShortVersionString': version,
        'CFBundleVersion': version,
        'NSLocalNetworkUsageDescription': '用于创建局域网房间或连接同一网络里的队友。',
    })
    for key in ('ElectronAsarIntegrity', 'NSAudioCaptureUsageDescription', 'NSAppTransportSecurity',
                'CFBundleURLTypes', 'CFBundleDocumentTypes', 'NSCameraUsageDescription',
                'NSMicrophoneUsageDescription', 'NSBluetoothAlwaysUsageDescription',
                'NSBluetoothPeripheralUsageDescription', 'NSLocationUsageDescription'):
        data.pop(key, None)
    if helper is None:
        data.pop('CFBundleIconName', None)
        data.update({
            'CFBundleIconFile': 'Monsoon.icns',
            'LSApplicationCategoryType': 'public.app-category.action-games',
            'NSHumanReadableCopyright': 'Tide Arcade · Electron contributors',
        })
    info.write_bytes(plistlib.dumps(data, sort_keys=False))
    run('plutil', '-lint', '-s', info)


def sign(path):
    # Local ad-hoc signatures only. No identity, account or signing key is consulted.
    run('codesign', '--force', '--sign', '-', '--timestamp=none', path)


def mac(args, stage, source, archive, target, version):
    run('ditto', '-x', '-k', '--norsrc', archive, stage)
    app = stage / (NAME + '.app')
    (stage / 'Electron.app').rename(app)
    contents = app / 'Contents'
    resources = contents / 'Resources'
    install_game(resources, source)
    for filename in ('LICENSE', 'LICENSES.chromium.html'):
        shutil.copyfile(stage / filename, resources / filename)
    configure_app(app, version)
    icons = stage / 'Monsoon.iconset'
    assets('mac-icons', icons)
    (resources / 'electron.icns').unlink(missing_ok=True)
    run('iconutil', '-c', 'icns', icons, '-o', resources / 'Monsoon.icns')
    frameworks = contents / 'Frameworks'
    # The game ships in Chinese. Keep both Chinese variants and English
    # fallback, including all matching Chromium language variants.
    locales = frameworks / 'Electron Framework.framework' / 'Resources'
    for folder in (resources, locales):
        for lang in folder.glob('*.lproj'):
            if lang.stem.split('_')[0] not in ('zh', 'en', 'Base'):
                (lang / 'locale.pak').unlink(missing_ok=True)
                lang.rmdir()
    for lang in ('zh_CN', 'zh_TW', 'en', 'en_GB'):
        check((locales / (lang + '.lproj') / 'locale.pak').is_file(), 'Missing locale ' + lang)
    helpers = sorted(frameworks.glob('Electron Helper*.app'))
    check(len(helpers) >= 3, 'Expected Electron helper processes')
    for original in helpers:
        helper = frameworks / original.name.replace('Electron', NAME, 1)
        original.rename(helper)
        tag = re.search(r'\((\w+)\)', original.name)
        role = 'helper' + ('.' + tag[1].lower() if tag else '')
        configure_app(helper, version, role)
        sign(helper)
    assets('runtime', app)
    # Sign from the inside out. The upstream archive does not seal all resources.
    for bundle in sorted(frameworks.glob('*.framework')):
        for binary in sorted(bundle.rglob('*')):
            if (not binary.is_symlink() and binary.is_file() and
                    (binary.suffix == '.dylib' or binary.name == 'ShipIt' or binary.parent.name == 'Helpers')):
                sign(binary)
        sign(bundle)
    sign(app)
    run('codesign', '--verify', '--deep', '--strict', app)
    normalize(app)
    out = stage / ('monsoon-' + target + '.zip')
    archive_folder(app, out)
    # Verify the archive after a real extraction. The framework requires symlinks.
    dest = stage / 'check-mac'
    run('ditto', '-x', '-k', '--norsrc', out, dest)
    actual = dest / app.name
    run('codesign', '--verify', '--deep', '--strict', actual)
    exe = actual / 'Contents' / 'MacOS' / NAME
    run('lipo', exe, '-verify_arch', 'arm64' if target == 'mac-arm64' else 'x86_64')
    check(os.access(exe, os.X_OK), 'Lost executable mode')
    verify_game(actual / 'Contents' / 'Resources', source)
    return out


def check_x64(path):
    with path.open('rb') as stream:
        stream.seek(0x3c)
        stream.seek(struct.unpack('<I', stream.read(4))[0])
        check(stream.read(6) == b'PE\0\0\x64\x86', 'Expected a Windows x64 application')


def check_setup(path):
    # Check the manifest embedded in the installer stub, before the payload.
    with path.open('rb') as stream:
        header = stream.read(1024 * 1024)
    check(header.startswith(b'MZ') and
          b'requestedExecutionLevel level="asInvoker" uiAccess="false"' in header,
          'Expected a per-user Windows installer or uninstaller in ' + str(path))


def verify_windows(tool, out, stage, payload):
    dest = stage / ('check-win-' + out.suffix[1:])
    if out.suffix == '.zip':
        with ZipFile(out) as z:
            z.extractall(dest)
        check((dest / 'Monsoon' / 'Monsoon.exe').is_file(), 'Missing Monsoon/Monsoon.exe')
    else:
        run(tool, 'x', '-bd', '-bso0', '-o' + str(dest), out)
    matches = list(dest.rglob('Monsoon.exe'))
    check(len(matches) == 1, 'Missing Monsoon.exe in Windows package')
    root = matches[0].parent
    files = {p.relative_to(payload) for p in payload.rglob('*') if p.is_file()}
    extracted = {p.relative_to(root) for p in root.rglob('*') if p.is_file()}
    if out.suffix == '.exe':
        # NSIS embeds the uninstaller next to the game. It is generated by
        # the compiler and must not be included in the standalone ZIP.
        uninstaller = root / 'Uninstall.exe'
        check(uninstaller.is_file(), 'Missing Windows uninstaller')
        check_setup(uninstaller)
        extracted.remove(Path('Uninstall.exe'))
    check(files == extracted, 'Windows package file list does not match the staged game')
    for path in files:
        check(sha(payload / path) == sha(root / path), 'Damaged Windows resource ' + str(path))
    print('Checked', len(files), 'files inside', out.name, flush=True)


def windows_manifest(payload):
    """Compile a deletion list from the packaged files, never from the user's disk."""
    files, dirs = [], []
    size = 0
    for path in sorted(payload.rglob('*')):
        rel = path.relative_to(payload)
        check(not path.is_symlink() and all(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', part)
                                            for part in rel.parts),
              'Unexpected Windows package path ' + str(rel))
        name = '\\'.join(rel.parts)
        if path.is_dir():
            dirs.append(name)
        else:
            check(path.is_file(), 'Unsupported Windows file ' + name)
            files.append(name)
            size += path.stat().st_size
    check('Monsoon.exe' in files and r'resources\app\updates.cjs' in files, 'Incomplete Windows payload')
    # No recursion or wildcards. A user-added file keeps its directory alive.
    lines = [f'!define GAME_KB {(size + 1023) // 1024}', '!macro CheckGameDirs ROOT']
    lines.extend('  !insertmacro CheckDirectory "${ROOT}\\' + name + '"' for name in dirs)
    lines.extend(['!macroend', '!macro DeleteGameFiles ROOT'])
    lines.extend('  Delete "${ROOT}\\' + name + '"' for name in files)
    lines.extend(['!macroend', '!macro RemoveGameDirs ROOT'])
    lines.extend('  RMDir "${ROOT}\\' + name + '"' for name in reversed(dirs))
    lines.append('!macroend')
    return '\n'.join(lines) + '\n'


def windows(args, stage, source, archive, version):
    nsis = fetch(args.cache, NSIS, NSIS_HASH)
    run('tar', '-xf', nsis, '-C', stage)
    compiler = stage / 'nsis-bundle'
    payload = stage / 'Monsoon'
    with ZipFile(archive) as z:
        z.extractall(payload)
    keep = {'zh-CN', 'zh-TW', 'en-US', 'en-GB'}
    for lang in (payload / 'locales').glob('*.pak'):
        if lang.stem not in keep:
            lang.unlink()
    check({p.stem for p in (payload / 'locales').glob('*.pak')} == keep,
          'Missing Chinese or English Windows runtime locale')
    install_game(payload / 'resources', source)
    shutil.copyfile(compiler / 'LICENSE', payload / 'LICENSE.nsis.txt')
    for name in ('LICENSE', 'LICENSES.chromium.html'):
        check((payload / name).is_file(), 'Missing Electron license ' + name)
    exe = payload / 'Monsoon.exe'
    (payload / 'electron.exe').rename(exe)
    wer = payload / 'electron_wer.dll'
    if wer.exists():
        wer.rename(payload / 'Monsoon_wer.dll')
    ico = stage / 'monsoon.ico'
    assets('win-icons', ico)
    assets('win-product', exe, ico, version)
    assets('runtime', exe)
    check_x64(exe)
    normalize(payload)
    (stage / 'payload.nsh').write_text(windows_manifest(payload), encoding='utf-8')
    # Existing release kits copy this source by its historical filename.
    shutil.copyfile(HERE / 'portable.nsi', stage / 'installer.nsi')
    run(compiler / 'makensis', '-V2', '-INPUTCHARSET', 'UTF8', '-DVERSION=' + version,
        'installer.nsi', cwd=stage)
    out = stage / 'monsoon-win-x64.exe'
    check(out.stat().st_size > 60_000_000, 'Truncated Windows distribution')
    check_setup(out)
    if args.sevenzip:
        verify_windows(args.sevenzip.resolve(), out, stage, payload)
    outputs = [out]
    if args.win_zip:
        folder_zip = stage / 'monsoon-win-x64.zip'
        archive_folder(payload, folder_zip)
        verify_windows(None, folder_zip, stage, payload)
        outputs.append(folder_zip)
    return outputs


def build(args, source, targets):
    version = collect_source(args, source)
    print('Monsoon', version, '· Electron', ELECTRON, '· game', sha(source / 'index.html'), flush=True)
    location = DOWNLOAD
    if args.electron_mirror:
        check(args.electron_mirror.startswith('https://'), 'Use HTTPS for the Electron download mirror')
        location = args.electron_mirror.rstrip('/') + '/' + ELECTRON + '/'
    for target in targets:
        print('Building', target, flush=True)
        platform_name = target.replace('win-', 'win32-').replace('mac-', 'darwin-')
        url = location + 'electron-v' + ELECTRON + '-' + platform_name + '.zip'
        archive = fetch(args.cache, url, CHECKSUMS[target])
        stage = source.parent / target
        stage.mkdir()
        if target == 'win-x64':
            outputs = windows(args, stage, source, archive, version)
        else:
            outputs = [mac(args, stage, source, archive, target, version)]
        for out in outputs:
            final = args.out / out.name
            out.replace(final)
            print(sha(final), final.name, final.stat().st_size, 'bytes', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('html', type=Path, help='Built single-file game')
    parser.add_argument('out', type=Path, help='Destination for the distributions')
    parser.add_argument('--desktop', type=Path, default=HERE.parent, help='Desktop entry directory')
    parser.add_argument('--target', choices=CHECKSUMS, action='append', help='May be repeated. Defaults to all.')
    parser.add_argument('--cache', type=Path, help='Verified upstream downloads')
    parser.add_argument('--electron-mirror', help='Alternate HTTPS base, before the Electron version')
    parser.add_argument('--sevenzip', type=Path, help='7zz command to extract and check the Windows installer')
    parser.add_argument('--win-zip', action='store_true',
                        help='Also package the Windows folder for one-time extraction')
    args = parser.parse_args()
    args.out = args.out.resolve()
    args.cache = (args.cache or args.out.parent / '.monsoon-cache').resolve()
    targets = args.target or list(CHECKSUMS)
    check(not args.win_zip or 'win-x64' in targets, '--win-zip needs a Windows build')
    if any(t.startswith('mac') for t in targets):
        check(platform.system() == 'Darwin', 'macOS is required for Mac bundles')
    check((HERE / 'node_modules').is_dir(), 'Run npm ci --ignore-scripts in the pack directory')
    for folder in (args.cache, args.out):
        folder.mkdir(parents=True, exist_ok=True)
    os.environ['SOURCE_DATE_EPOCH'] = str(STAMP)
    with tempfile.TemporaryDirectory(prefix='.monsoon-', dir=args.out) as workspace:
        build(args, Path(workspace) / 'game', targets)


if __name__ == '__main__':
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        sys.exit('Packaging failed: ' + str(exc))
