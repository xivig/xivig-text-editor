; XivCode - Custom NSIS Installer & Updater Logic
; Provides in-place seamless updates (prevents deleting old version during update)
; and registers Windows Explorer right-click context menu "Open with XivCode"

!macro customHeader
  !define CUSTOM_XIVIG_INSTALLER_ACTIVE
!macroend

!macro _xivcodeRestoreScriptAssoc EXT NATIVE_CLASS
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "Source File"
  ReadRegStr $R0 HKCU "Software\Classes\.${EXT}" ""
  ${if} $R0 == "Source File"
    DeleteRegValue HKCU "Software\Classes\.${EXT}" ""
  ${endif}

  DeleteRegValue HKLM "Software\Classes\.${EXT}\OpenWithProgids" "Source File"
  ReadRegStr $R0 HKLM "Software\Classes\.${EXT}" ""
  ${if} $R0 == "Source File"
    ${if} "${NATIVE_CLASS}" != ""
      WriteRegStr HKLM "Software\Classes\.${EXT}" "" "${NATIVE_CLASS}"
    ${else}
      DeleteRegValue HKLM "Software\Classes\.${EXT}" ""
    ${endif}
  ${endif}
!macroend

!macro _xivcodeCleanExecutableScriptAssociations
  ; Never override native OS execution handlers for .bat, .cmd, .sh, or .ps1 scripts
  !insertmacro _xivcodeRestoreScriptAssoc "bat" "batfile"
  !insertmacro _xivcodeRestoreScriptAssoc "cmd" "cmdfile"
  !insertmacro _xivcodeRestoreScriptAssoc "sh" ""
  !insertmacro _xivcodeRestoreScriptAssoc "ps1" "Microsoft.PowerShellScript.1"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customInstall
  DetailPrint "Registering Windows Explorer context menu for XivCode..."
  ; Clean up legacy context menu entries if upgrading from Xivig Text Editor
  DeleteRegKey SHELL_CONTEXT "Software\Classes\*\shell\Open with Xivig Text Editor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\shell\Open with Xivig Text Editor"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Directory\Background\shell\Open with Xivig Text Editor"
  !insertmacro _xivcodeCleanExecutableScriptAssociations

  ${if} ${FileExists} "$appExe"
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
  !insertmacro _xivcodeCleanExecutableScriptAssociations
  ; Remove Explorer context menu entries when performing a true uninstall
  ${ifNot} ${isUpdated}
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
