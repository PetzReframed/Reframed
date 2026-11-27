!macro NSIS_HOOK_POSTINSTALL
  System::Call 'kernel32::CopyFileW(w "$INSTDIR\petz-reframed.exe", w "$INSTDIR\Petz 5 Reframed.scr", i 0) i.r0'
  StrCmp $0 0 0 +2
    Abort "Windows could not install the Petz 5 Reframed screen saver."
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; The updater invokes the uninstaller with /UPDATE before installing the replacement.
  ClearErrors
  ${GetOptions} $CMDLINE "/UPDATE" $0
  IfErrors 0 petz_remove_scr
  ReadRegStr $0 HKCU "Control Panel\Desktop" "SCRNSAVE.EXE"
  StrCmp $0 "$INSTDIR\Petz 5 Reframed.scr" 0 petz_remove_scr
    DeleteRegValue HKCU "Control Panel\Desktop" "SCRNSAVE.EXE"
  petz_remove_scr:
  Delete /REBOOTOK "$INSTDIR\Petz 5 Reframed.scr"
!macroend
