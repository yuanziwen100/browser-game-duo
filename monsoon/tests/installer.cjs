// Contract checks run on the build host without launching Windows or Electron.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const pack=path.join(__dirname,'../desktop/pack')
const script=fs.readFileSync(path.join(pack,'portable.nsi'),'utf8').replace(/^\s*;.*$/gm,'')
const build=fs.readFileSync(path.join(pack,'build.py'),'utf8')
function ordered(text,...parts){
 let start=0
 for(const part of parts){
  const i=text.indexOf(part,start)
  assert(i>=0,'missing or out of order: '+part)
  start=i+part.length
 }
}
test('setup is interactive, user-scoped, with opt-in desktop and launch choices',()=>{
 assert.match(script,/^RequestExecutionLevel user$/m)
 assert.match(script,/^OutFile "monsoon-win-x64\.exe"$/m)
 assert.match(script,/SetShellVarContext current/)
 assert.match(script,/!define BASE "\$LOCALAPPDATA\\Programs\\Tide Arcade"/)
 assert.match(script,/StrCpy \$INSTDIR "\$\{HOME\}"/)
 assert.match(script,/MUI_LANGUAGE "SimpChinese"/)
 assert.match(script,/MUI_FINISHPAGE_RUN_NOTCHECKED/)
 assert.match(script,/!define START_LINK "\$SMPROGRAMS\\雨幕行动\.lnk"/)
 assert.match(script,/^Section \/o "创建桌面快捷方式"/m)
 assert.doesNotMatch(script,/HKLM|SetShellVarContext all|UAC::|\/REBOOTOK|SilentInstall silent|ExecWait|taskkill/i)
 for(const key of ['InstallLocation','DisplayVersion','DisplayName','UninstallString','Publisher','EstimatedSize']){
  assert(script.includes('HKCU "${KEY}" "'+key+'"'))
 }
 assert.match(script,/WriteUninstaller "\$Stage\\Uninstall\.exe"/)
 assert.match(script,/MUI_UNPAGE_CONFIRM/)
 assert.match(build,/ENTRIES = .*'updates\.cjs'/)
 assert.match(build,/if args.win_zip:/)
 assert.match(build,/check_setup\(out\)/)
 assert.match(build,/check_setup\(uninstaller\)/)
})
test('setup validates ownership, stages before replacement and restores a previous copy on error',()=>{
 const install=script.slice(script.indexOf('Section "游戏主程序'),script.indexOf('Section /o'))
 ordered(install,'!insertmacro VerifyOwner','${VersionCompare} "$InstalledVersion" "${VERSION}"',
  'SetOutPath "$Stage"','File /r','WriteUninstaller','!insertmacro VerifyOwner',
  'Rename "$INSTDIR" "$0"','Rename "$Stage" "$INSTDIR"','IfErrors restore',
  'WriteRegStr HKCU','IfErrors registrationFailed','!insertmacro RemoveCopy "$Previous"')
 ordered(install,'registrationFailed:','Rename "$INSTDIR" "$Stage"','restore:','Rename "$Previous" "$INSTDIR"')
 const owner=script.slice(script.indexOf('!macro VerifyOwner'),script.indexOf('!macro RemoveLink'))
 assert.match(owner,/CheckGameDirs "\$INSTDIR"/)
 assert.match(owner,/ReadINIStr .*"AppId"/)
 assert.match(owner,/ReadRegStr .*"InstallLocation"/)
 assert.match(owner,/CreateFileW.*Monsoon\.exe/)
 assert.match(script,/GetFileAttributesW[\s\S]*& 0x410/)
 assert.match(script,/ERROR_ALREADY_EXISTS/)
})
test('removal checks link targets and uses only the installed file list',()=>{
 const un=script.slice(script.indexOf('Section "Uninstall"'))
 ordered(un,'!insertmacro VerifyOwner','$InstalledVersion != "${VERSION}"',
  '!insertmacro DeleteGameFiles "$INSTDIR"','!insertmacro RemoveGameDirs "$INSTDIR"',
  'Delete "$INSTDIR\\Uninstall.exe"','DeleteRegKey HKCU "${KEY}"')
 assert.match(script,/IShellLink::GetPath[\s\S]*\$3 == "\$INSTDIR\\Monsoon\.exe"[\s\S]*Delete "\$\{LINK\}"/)
 assert.doesNotMatch(script,/^\s*RMDir\s+\/r|^\s*Delete\s+.*[*?]|\$APPDATA|signed-resources/im)
})
test('the packager builds a literal cleanup list, including updates, without user files',()=>{
 const check=String.raw`
import pathlib, runpy, tempfile
p = runpy.run_path('build.py')
with tempfile.TemporaryDirectory() as folder:
    root = pathlib.Path(folder)
    names = ['Monsoon.exe', 'resources/app/updates.cjs', 'resources/app/index.html', 'locales/zh-CN.pak']
    for name in names:
        f = root / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(b'game')
    generated = p['windows_manifest'](root)
    user = root / 'resources/app/player-note.txt'
    user.write_bytes(b'keep me')
    operations = []
    for line in generated.splitlines():
        if line.strip().startswith(('Delete ', 'RMDir ')):
            instruction, target = line.strip().split(' ', 1)
            assert target.startswith('"$' + '{ROOT}\\')
            file = target.split('\\', 1)[1][:-1].replace('\\', '/')
            assert not any(c in file for c in '*?$') and '..' not in file
            operations.append((instruction, file))
    assert sorted(f for cmd, f in operations if cmd == 'Delete') == sorted(names)
    for cmd, name in operations:
        if cmd == 'Delete':
            (root / name).unlink()
        else:
            try: (root / name).rmdir()
            except OSError: pass
    assert user.read_bytes() == b'keep me'
    (root / 'Monsoon.exe').touch()
    (root / 'resources/app/updates.cjs').touch()
    (root / '$unexpected').touch()
    try: p['windows_manifest'](root)
    except RuntimeError: pass
    else: raise AssertionError('unquoted NSIS metacharacters accepted')
`
 execFileSync('python3',['-B','-c',check],{cwd:pack,stdio:'pipe'})
})
