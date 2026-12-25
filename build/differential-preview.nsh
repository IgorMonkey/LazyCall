; Only included by the local NSIS experiment. LazyCall's existing app-update.yml
; uses callme-updater while the default package name would give lazycall-updater.
!ifdef APP_INSTALLER_STORE_FILE
  !define /redef APP_INSTALLER_STORE_FILE "callme-updater\installer.exe"
!endif

; No application or registry changes even if the disposable fixture is opened.
!ifndef BUILD_UNINSTALLER
  !macro preInit
    Quit
  !macroend
!endif
