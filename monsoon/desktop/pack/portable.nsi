; Windows portable distribution. NSIS expands into its own per-launch temporary
; folder, waits for the actual game to exit and removes that folder on exit.
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS Win10
SetCompressor zlib
SetDatablockOptimize off
CRCCheck force
AllowSkipFiles off
SetDateSave off
SilentInstall silent
AutoCloseWindow true
Name "雨幕行动"
Caption "雨幕行动"
OutFile "monsoon-win-x64.exe"
Icon "monsoon.ico"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\SimpChinese.nlf"
VIProductVersion "${VERSION}.0"
VIFileVersion "${VERSION}.0"
VIAddVersionKey /LANG=2052 "ProductName" "雨幕行动"
VIAddVersionKey /LANG=2052 "FileDescription" "雨幕行动 · 湄岚河口"
VIAddVersionKey /LANG=2052 "CompanyName" "Tide Arcade"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "OriginalFilename" "monsoon-win-x64.exe"
VIAddVersionKey /LANG=2052 "LegalCopyright" "Tide Arcade · Electron contributors"

!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"

Section
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "雨幕行动需要 64 位 Windows 10 或更高版本。"
    SetErrorLevel 1
    Quit
  ${EndIf}

  InitPluginsDir
  Banner::show /set 1030 "正在准备游戏文件，请稍候…" "雨幕行动"
  ClearErrors
  SetOutPath "$PLUGINSDIR\Monsoon"
  File /r "payload\*"
  Banner::destroy
  IfErrors failed

  ClearErrors
  ExecWait '"$PLUGINSDIR\Monsoon\Monsoon.exe"' $0
  IfErrors failed
  SetOutPath "$TEMP"
  SetErrorLevel $0
  Quit

  failed:
    SetOutPath "$TEMP"
    MessageBox MB_ICONSTOP "无法启动雨幕行动。请检查临时目录是否可写、磁盘空间是否充足，或重新下载游戏。"
    SetErrorLevel 1
SectionEnd
