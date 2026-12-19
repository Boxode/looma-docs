; Looma Docs v0.1 - NSIS Installer Hooks
; Garantiza acceso directo en el Escritorio con el logo oficial de Looma Docs y limpieza al desinstalar.

!macro NSIS_HOOK_POSTINSTALL
  CreateShortCut "$DESKTOP\Looma Docs.lnk" "$INSTDIR\Looma Docs.exe" "" "$INSTDIR\Looma Docs.exe" 0
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$DESKTOP\Looma Docs.lnk"
!macroend
