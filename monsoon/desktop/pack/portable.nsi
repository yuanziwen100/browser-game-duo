; Install one copy per Windows account. The game runs in place after setup.
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS Win10
SetCompressor zlib
SetDatablockOptimize off
CRCCheck force
AllowSkipFiles off
SetDateSave off

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "Sections.nsh"
!include "WordFunc.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "Win\WinError.nsh"
!include "Win\COM.nsh"
!include "payload.nsh"

!define ID "io.github.yuanziwen100.monsoon"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${ID}"
!define BASE "$LOCALAPPDATA\Programs\Tide Arcade"
!define HOME "${BASE}\Monsoon"
!define START_LINK "$SMPROGRAMS\雨幕行动.lnk"
!define DESKTOP_LINK "$DESKTOP\雨幕行动.lnk"

Name "雨幕行动"
BrandingText "Tide Arcade"
OutFile "monsoon-win-x64.exe"
InstallDir "${HOME}"
VIProductVersion "${VERSION}.0"
VIFileVersion "${VERSION}.0"
VIAddVersionKey /LANG=2052 "ProductName" "雨幕行动"
VIAddVersionKey /LANG=2052 "FileDescription" "雨幕行动 · 安装程序"
VIAddVersionKey /LANG=2052 "CompanyName" "Tide Arcade"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "OriginalFilename" "monsoon-win-x64.exe"
VIAddVersionKey /LANG=2052 "LegalCopyright" "Tide Arcade · Electron contributors"

!define MUI_ICON "monsoon.ico"
!define MUI_UNICON "monsoon.ico"
!define MUI_ABORTWARNING
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_PAGE_HEADER_TEXT "安装《雨幕行动》 ${VERSION}"
!define MUI_PAGE_HEADER_SUBTEXT "安装到当前账户，保留已有游戏设置。"
!define MUI_COMPONENTSPAGE_TEXT_TOP "请先退出游戏。安装位置为 $INSTDIR"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "已为当前账户安装《雨幕行动》。游戏位置为 $INSTDIR。"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Monsoon.exe"
!define MUI_FINISHPAGE_RUN_TEXT "立即启动《雨幕行动》"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "将移除当前账户的《雨幕行动》和游戏快捷方式，保留玩家数据和设置。请先退出游戏。"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Var Stage
Var Previous
Var InstalledVersion
Var InstalledSize
Var StartLink
Var DesktopLink

!macro Stop REASON
  MessageBox MB_ICONSTOP|MB_OK "${REASON}" /SD IDOK
  SetErrorLevel 1
  Abort
!macroend

; Refuse a junction, a link or a file where a package directory should be.
!macro CheckDirectory PATH
  System::Call 'kernel32::GetFileAttributesW(w "${PATH}") i.r5'
  ${If} $5 != -1
    IntOp $5 $5 & 0x410
    ${If} $5 != 0x10
      !insertmacro Stop "游戏目录已被其他文件或链接占用。未更改该目录。"
    ${EndIf}
  ${EndIf}
!macroend

!macro Init
  SetShellVarContext current
  SetRegView 64
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    !insertmacro Stop "《雨幕行动》需要 64 位 Windows 10 或更高版本。"
  ${EndIf}
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\${ID}.setup") p.r0 ?e'
  Pop $1
  ${If} $0 P= 0
  ${OrIf} $1 = ${ERROR_ALREADY_EXISTS}
    !insertmacro Stop "另一个安装或卸载程序正在运行。请等它完成后再试。"
  ${EndIf}
!macroend

; $INSTDIR is fixed by the installer. Never take a deletion path from the
; command line, a registry value, an INI entry or an older installation.
!macro VerifyOwner
  !insertmacro CheckDirectory "${BASE}"
  !insertmacro CheckDirectory "$INSTDIR"
  !insertmacro CheckGameDirs "$INSTDIR"
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ReadRegStr $InstalledVersion HKCU "${KEY}" "DisplayVersion"
  ReadRegDWORD $InstalledSize HKCU "${KEY}" "EstimatedSize"
  ReadINIStr $1 "$INSTDIR\Monsoon.ini" "Install" "AppId"
  ReadINIStr $2 "$INSTDIR\Monsoon.ini" "Install" "Version"
  ${If} $INSTDIR != "${HOME}"
  ${OrIf} $0 != "$INSTDIR"
  ${OrIf} $1 != "${ID}"
  ${OrIf} $2 == ""
  ${OrIf} $2 != $InstalledVersion
    !insertmacro Stop "无法确认这个目录属于当前账户安装的《雨幕行动》。已保留原有文件。"
  ${EndIf}
  ReadINIStr $StartLink "$INSTDIR\Monsoon.ini" "Links" "Start"
  ReadINIStr $DesktopLink "$INSTDIR\Monsoon.ini" "Links" "Desktop"
  ; Opening for exclusive write checks whether Windows is using the executable.
  ; OPEN_EXISTING does not truncate it. Never close a player's running game.
  ${If} ${FileExists} "$INSTDIR\Monsoon.exe"
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\Monsoon.exe", i 0x40000000, i 0, p 0, i 3, i 0x80, p 0) p.r0'
    ${If} $0 P= -1
      !insertmacro Stop "游戏仍在运行或文件正在使用。请先退出《雨幕行动》，再试一次。"
    ${EndIf}
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
!macroend

; A player may have replaced a shortcut. Read its actual target without
; resolving it or launching it, and only delete a link we created.
!macro RemoveLink OWNED LINK
  ${If} ${OWNED} == "1"
  ${AndIf} ${FileExists} "${LINK}"
    StrCpy $3 ""
    !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
    ${If} $0 P<> 0
      ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
      ${If} $1 P<> 0
        ${IPersistFile::Load} $1 '("${LINK}",0).r2'
        ${If} $2 = 0
          ${IShellLink::GetPath} $0 '(.r3,${NSIS_MAX_STRLEN},0,4).r2'
        ${EndIf}
        ${IUnknown::Release} $1 ""
      ${EndIf}
      ${IUnknown::Release} $0 ""
    ${EndIf}
    ${If} $3 == "$INSTDIR\Monsoon.exe"
      Delete "${LINK}"
    ${EndIf}
  ${EndIf}
!macroend

!macro AddLink OWNED LINK
  ${IfNot} ${FileExists} "${LINK}"
    ClearErrors
    CreateShortCut "${LINK}" "$INSTDIR\Monsoon.exe" "" "$INSTDIR\Monsoon.exe" 0
    ${If} ${Errors}
      StrCpy ${OWNED} 0
    ${Else}
      StrCpy ${OWNED} 1
    ${EndIf}
  ${EndIf}
  ${If} ${OWNED} != "1"
    MessageBox MB_OK|MB_ICONINFORMATION "未能创建 ${LINK}。已有的同名文件会保留，可从 $INSTDIR 启动游戏。" /SD IDOK
  ${EndIf}
!macroend

!macro RemoveCopy FOLDER
  !insertmacro DeleteGameFiles "${FOLDER}"
  !insertmacro RemoveGameDirs "${FOLDER}"
  Delete "${FOLDER}\Uninstall.exe"
  Delete "${FOLDER}\Monsoon.ini"
  RMDir "${FOLDER}"
!macroend

Section "游戏主程序和开始菜单快捷方式" Game
  SectionIn RO
  !insertmacro CheckDirectory "$LOCALAPPDATA\Programs"
  !insertmacro CheckDirectory "${BASE}"
  !insertmacro CheckDirectory "$INSTDIR"
  ${If} ${FileExists} "$INSTDIR\*.*"
    !insertmacro VerifyOwner
    ${VersionCompare} "$InstalledVersion" "${VERSION}" $0
    ${If} $0 = 1
      !insertmacro Stop "本机已安装较新版本 $InstalledVersion，已保留当前版本。"
    ${EndIf}
  ${Else}
    ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
    ReadRegStr $1 HKCU "${KEY}" "DisplayName"
    ${If} $0 != ""
    ${OrIf} $1 != ""
      !insertmacro Stop "已有安装记录对应其他位置。请先检查 Windows 设置中的已安装应用。"
    ${EndIf}
  ${EndIf}

  ; Stage on the same volume, then switch folders. A failed extraction leaves
  ; the existing game intact. Never extract into an existing program folder.
  ClearErrors
  CreateDirectory "${BASE}"
  IfErrors failed
  GetTempFileName $0 "${BASE}"
  IfErrors failed
  Delete "$0"
  IfErrors failed
  System::Call 'kernel32::CreateDirectoryW(w r0, p 0) i.r1'
  StrCmp $1 1 0 failed
  StrCpy $Stage $0
  SetOutPath "$Stage"
  IfErrors failed
  SetCompress off
  File "Monsoon\resources.pak"
  SetCompress auto
  File /r /x resources.pak "Monsoon\*"
  WriteUninstaller "$Stage\Uninstall.exe"
  WriteINIStr "$Stage\Monsoon.ini" "Install" "AppId" "${ID}"
  WriteINIStr "$Stage\Monsoon.ini" "Install" "Version" "${VERSION}"
  IfErrors failed
  SetOutPath "${BASE}"
  IfErrors failed
  ${If} $InstalledVersion != ""
    !insertmacro VerifyOwner
    ClearErrors
    GetTempFileName $0 "${BASE}"
    IfErrors failed
    Delete "$0"
    IfErrors failed
    StrCpy $0 "$0-Monsoon.previous"
    Rename "$INSTDIR" "$0"
    IfErrors failed
    StrCpy $Previous $0
  ${EndIf}
  ClearErrors
  Rename "$Stage" "$INSTDIR"
  IfErrors restore

  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "雨幕行动"
  WriteRegStr HKCU "${KEY}" "Publisher" "Tide Arcade"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" '$\"$INSTDIR\Monsoon.exe$\",0'
  WriteRegStr HKCU "${KEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '$\"$INSTDIR\Uninstall.exe$\" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${GAME_KB}
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  IfErrors registrationFailed
  StrCpy $Stage ""
  ${If} $Previous != ""
    !insertmacro RemoveCopy "$Previous"
    ${If} ${FileExists} "$Previous\*.*"
      MessageBox MB_OK|MB_ICONINFORMATION "旧目录内另有文件，已保留在 $Previous。" /SD IDOK
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  !insertmacro AddLink $StartLink "${START_LINK}"
  WriteINIStr "$INSTDIR\Monsoon.ini" "Links" "Start" "$StartLink"
  Goto installed

  registrationFailed:
    ClearErrors
    Rename "$INSTDIR" "$Stage"
    IfErrors recoveryFailed
    ${If} $Previous == ""
      DeleteRegKey HKCU "${KEY}"
    ${Else}
      WriteRegStr HKCU "${KEY}" "DisplayVersion" "$InstalledVersion"
      WriteRegDWORD HKCU "${KEY}" "EstimatedSize" $InstalledSize
    ${EndIf}
  restore:
    ${If} $Previous != ""
      ClearErrors
      Rename "$Previous" "$INSTDIR"
      IfErrors recoveryFailed
    ${EndIf}
  failed:
    !insertmacro Stop "安装未完成。请检查可用空间、文件权限和正在运行的游戏，再试一次。"
  recoveryFailed:
    StrCpy $Stage ""
    !insertmacro Stop "无法自动恢复安装目录。请保留原文件并检查 ${BASE}。"
  installed:
SectionEnd

Section /o "创建桌面快捷方式" Desktop
  !insertmacro AddLink $DesktopLink "${DESKTOP_LINK}"
SectionEnd

Section -FinishLinks
  ${IfNot} ${SectionIsSelected} ${Desktop}
    !insertmacro RemoveLink $DesktopLink "${DESKTOP_LINK}"
    StrCpy $DesktopLink 0
  ${EndIf}
  WriteINIStr "$INSTDIR\Monsoon.ini" "Links" "Desktop" "$DesktopLink"
SectionEnd

Function .onInit
  !insertmacro Init
  StrCpy $INSTDIR "${HOME}"
  ReadINIStr $0 "$INSTDIR\Monsoon.ini" "Links" "Desktop"
  ${If} $0 == "1"
  ${AndIf} ${FileExists} "${DESKTOP_LINK}"
    !insertmacro SelectSection ${Desktop}
  ${EndIf}
FunctionEnd

Function .onInstFailed
  ${If} $Stage != ""
    SetOutPath "$TEMP"
    !insertmacro RemoveCopy "$Stage"
  ${EndIf}
FunctionEnd

Function un.onInit
  !insertmacro Init
  ${If} $INSTDIR != "${HOME}"
    !insertmacro Stop "请从 Windows 设置中的已安装应用卸载《雨幕行动》。"
  ${EndIf}
FunctionEnd

Section "Uninstall"
  !insertmacro CheckDirectory "$LOCALAPPDATA\Programs"
  !insertmacro VerifyOwner
  ${If} $InstalledVersion != "${VERSION}"
    !insertmacro Stop "安装版本已经改变。请从 Windows 设置重新打开当前版本的卸载程序。"
  ${EndIf}
  SetOutPath "$TEMP"
  !insertmacro RemoveLink $StartLink "${START_LINK}"
  !insertmacro RemoveLink $DesktopLink "${DESKTOP_LINK}"
  ClearErrors
  !insertmacro DeleteGameFiles "$INSTDIR"
  ${If} ${Errors}
    !insertmacro Stop "有文件仍在使用。退出游戏后，请重新运行卸载程序。"
  ${EndIf}
  !insertmacro RemoveGameDirs "$INSTDIR"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\Monsoon.ini"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
