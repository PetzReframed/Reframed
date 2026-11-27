; Tauri creates its delete-app-data checkbox directly with CreateWindowEx.
; nsDialogs has already captured the normal style in NSD_CreateCheckbox for
; the installer's launch-game and desktop-shortcut controls.
!include nsDialogs.nsh
!define /redef __NSD_CheckBox_STYLE ${WS_CHILD}|${WS_DISABLED}
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Setup will remove $(^Name) from your computer. Your saved games and player data will be kept."

!macro NSIS_HOOK_POSTINSTALL
  !if "${BUNDLEID}" == "org.reframed.petz"
    System::Call 'kernel32::CopyFileW(w "$INSTDIR\petz-reframed.exe", w "$INSTDIR\Petz 5 Reframed.scr", i 0) i.r0'
    StrCmp $0 0 0 +2
      Abort "Windows could not install the Petz 5 Reframed screen saver."
  !endif
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; The template checks this flag before recursively deleting both profile folders.
  StrCpy $DeleteAppDataCheckboxState 0
  !if "${BUNDLEID}" == "org.reframed.petz"
    ; The updater invokes the uninstaller with /UPDATE before installing the replacement.
    ClearErrors
    ${GetOptions} $CMDLINE "/UPDATE" $0
    IfErrors 0 petz_remove_scr
    ReadRegStr $0 HKCU "Control Panel\Desktop" "SCRNSAVE.EXE"
    StrCmp $0 "$INSTDIR\Petz 5 Reframed.scr" 0 petz_remove_scr
      DeleteRegValue HKCU "Control Panel\Desktop" "SCRNSAVE.EXE"
    petz_remove_scr:
    Delete /REBOOTOK "$INSTDIR\Petz 5 Reframed.scr"
  !endif
!macroend
