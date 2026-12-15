; XivCode - Custom NSIS Installer & Updater Logic
; Provides in-place seamless updates (prevents deleting old version during update),
; registers non-destructive Windows Explorer "Open with XivCode" entries,
; and cleans up legacy "Source File" extension overrides from older releases.

!macro customHeader
  !define CUSTOM_XIVIG_INSTALLER_ACTIVE
!macroend

!macro _xivcodeCleanLegacyProgIdKey ROOT
  ReadRegStr $R0 ${ROOT} "Software\Classes\Source File" ""
  ${if} $R0 == "Code and text file editable with XivCode"
  ${orIf} $R0 == "Code and text file editable with Xivig Text Editor"
    DeleteRegKey ${ROOT} "Software\Classes\Source File"
  ${endif}
!macroend

!macro _xivcodeRestoreLegacyAssoc EXT NATIVE_CLASS
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "Source File"
  DeleteRegValue HKLM "Software\Classes\.${EXT}\OpenWithProgids" "Source File"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.${EXT}\OpenWithProgids" "Source File"

  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.${EXT}\UserChoice" "ProgId"
  ${if} $R0 == "Source File"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.${EXT}\UserChoice"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.${EXT}\UserChoiceLatest"
  ${endif}

  ReadRegStr $R0 HKCU "Software\Classes\.${EXT}" ""
  ${if} $R0 == "Source File"
    DeleteRegValue HKCU "Software\Classes\.${EXT}" ""
  ${endif}

  ReadRegStr $R0 HKLM "Software\Classes\.${EXT}" ""
  ${if} $R0 == "Source File"
    ${if} "${EXT}" == "txt"
      ClearErrors
      EnumRegKey $R1 HKLM "Software\Classes\txtfilelegacy" 0
      ${ifNot} ${Errors}
        WriteRegStr HKLM "Software\Classes\.txt" "" "txtfilelegacy"
      ${else}
        ClearErrors
        EnumRegKey $R1 HKLM "Software\Classes\txtfile" 0
        ${ifNot} ${Errors}
          WriteRegStr HKLM "Software\Classes\.txt" "" "txtfile"
        ${else}
          DeleteRegValue HKLM "Software\Classes\.txt" ""
        ${endif}
      ${endif}
    ${elseif} "${EXT}" == "ini"
      ClearErrors
      EnumRegKey $R1 HKLM "Software\Classes\inifile" 0
      ${ifNot} ${Errors}
        WriteRegStr HKLM "Software\Classes\.ini" "" "inifile"
      ${else}
        DeleteRegValue HKLM "Software\Classes\.ini" ""
      ${endif}
    ${elseif} "${NATIVE_CLASS}" != ""
      WriteRegStr HKLM "Software\Classes\.${EXT}" "" "${NATIVE_CLASS}"
    ${else}
      DeleteRegValue HKLM "Software\Classes\.${EXT}" ""
    ${endif}
  ${endif}
!macroend

!macro _xivcodeEnsureExecutableScriptAssoc EXT NATIVE_CLASS
  ReadRegStr $R0 HKLM "Software\Classes\.${EXT}" ""
  ${if} $R0 == ""
    WriteRegStr HKLM "Software\Classes\.${EXT}" "" "${NATIVE_CLASS}"
  ${endif}
!macroend

!macro _xivcodeCleanLegacyFileAssociations
  ; Never hijack or overwrite default Windows file associations; repair any legacy "Source File" entries
  !insertmacro _xivcodeRestoreLegacyAssoc "bat" "batfile"
  !insertmacro _xivcodeRestoreLegacyAssoc "cmd" "cmdfile"
  !insertmacro _xivcodeRestoreLegacyAssoc "sh" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "ps1" "Microsoft.PowerShellScript.1"
  !insertmacro _xivcodeEnsureExecutableScriptAssoc "bat" "batfile"
  !insertmacro _xivcodeEnsureExecutableScriptAssoc "cmd" "cmdfile"
  !insertmacro _xivcodeEnsureExecutableScriptAssoc "ps1" "Microsoft.PowerShellScript.1"

  !insertmacro _xivcodeRestoreLegacyAssoc "txt" "txtfilelegacy"
  !insertmacro _xivcodeRestoreLegacyAssoc "md" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "json" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "js" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "ts" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "tsx" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "jsx" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "html" "htmlfile"
  !insertmacro _xivcodeRestoreLegacyAssoc "htm" "htmlfile"
  !insertmacro _xivcodeRestoreLegacyAssoc "css" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "scss" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "py" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "java" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "kt" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "c" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "cpp" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "h" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "hpp" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "php" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "rs" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "go" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "sql" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "xml" "xmlfile"
  !insertmacro _xivcodeRestoreLegacyAssoc "yaml" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "yml" ""
  !insertmacro _xivcodeRestoreLegacyAssoc "ini" "inifile"
  !insertmacro _xivcodeRestoreLegacyAssoc "conf" ""

  !insertmacro _xivcodeCleanLegacyProgIdKey HKCU
  !insertmacro _xivcodeCleanLegacyProgIdKey HKLM
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customInstall
  DetailPrint "Registering Windows Explorer context menu for XivCode..."
  ; Clean up legacy context menu entries if upgrading from Xivig Text Editor
  DeleteRegKey SHELL_CONTEXT "Software\Classes\*\shell\Open with Xivig Text Editor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\shell\Open with Xivig Text Editor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with Xivig Text Editor"
  !insertmacro _xivcodeCleanLegacyFileAssociations

  ${if} ${FileExists} "$appExe"
    ; Register optional "Open with" application entry without altering any default file handlers
    WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\XivCode.exe" "FriendlyAppName" "XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\XivCode.exe\shell\open\command" "" '"$appExe" "%1"'

    ; 1. Right-click on any file -> "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\*\shell\Open with XivCode" "" "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\*\shell\Open with XivCode" "Icon" '"$appExe",0'
    WriteRegStr SHELL_CONTEXT "Software\Classes\*\shell\Open with XivCode\command" "" '"$appExe" "%1"'

    ; 2. Right-click on any folder/directory -> "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\shell\Open with XivCode" "" "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\shell\Open with XivCode" "Icon" '"$appExe",0'
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\shell\Open with XivCode\command" "" '"$appExe" "%V"'

    ; 3. Right-click inside background of any folder -> "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with XivCode" "" "Open with XivCode"
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with XivCode" "Icon" '"$appExe",0'
    WriteRegStr SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with XivCode\command" "" '"$appExe" "%V"'
  ${endif}
!macroend

!macro customUnInstall
  !insertmacro _xivcodeCleanLegacyFileAssociations
  ; Remove Explorer context menu entries when performing a true uninstall
  ${ifNot} ${isUpdated}
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Applications\XivCode.exe"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\*\shell\Open with XivCode"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\shell\Open with XivCode"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with XivCode"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\*\shell\Open with Xivig Text Editor"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\shell\Open with Xivig Text Editor"
    DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with Xivig Text Editor"
  ${endif}
!macroend

!macro customRemoveFiles
  ; Prevent updater from deleting the old version directory ($INSTDIR) and reinstalling
  ; During an update, files are extracted and updated cleanly in-place
  ${ifNot} ${isUpdated}
    SetOutPath $TEMP
    RMDir /r $INSTDIR
  ${else}
    DetailPrint "Preserving installed files and user configurations for in-place update..."
  ${endif}
!macroend
