; Always install for the current user, so updates never need an administrator.
; The folder page still lets people pick any folder they can write to.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
