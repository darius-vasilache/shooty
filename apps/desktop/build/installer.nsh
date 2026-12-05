; Shooty's installer: one page of its own, after the folder, asking which editing programs you
; use. Programs found on this computer start ticked. The answer goes to the app's data folder
; (installer-programs.json); on first start Shooty installs the add-ons for the ticked ones and
; keeps the others out of sight (Settings › Sessions › Editing programs changes it later).
; Silent installs (the app's own updates) don't show the page and leave the choice as it was.

!ifndef BUILD_UNINSTALLER
  ; electron-builder reads this file before its own includes: bring in what the page uses.
  !include MUI2.nsh
  !include nsDialogs.nsh
  !include LogicLib.nsh

  Var ShootyResolve
  Var ShootyLightroom
  Var ShootyPremiere

  Function ShootyProgramsPage
    ${If} $LANGUAGE == 1048
      !insertmacro MUI_HEADER_TEXT "Programele tale de montaj" "Shooty poate aduce sesiunile sortate direct în ele."
      StrCpy $R0 "Bifează programele pe care le folosești. Pentru DaVinci Resolve și Lightroom Classic, Shooty instalează un mic add-on; pentru Premiere Pro face un fișier XML. Celelalte nu-ți apar deloc. Poți schimba oricând din Setări › Sesiuni."
    ${Else}
      !insertmacro MUI_HEADER_TEXT "Your editing programs" "Shooty can bring sorted sessions straight into them."
      StrCpy $R0 "Tick the programs you use. For DaVinci Resolve and Lightroom Classic, Shooty installs a small add-on; for Premiere Pro it makes an XML file. The others won't show up at all. Change it any time in Settings › Sessions."
    ${EndIf}

    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 40u "$R0"
    Pop $0
    ${NSD_CreateCheckbox} 0 48u 100% 12u "DaVinci Resolve"
    Pop $ShootyResolve
    ${NSD_CreateCheckbox} 0 64u 100% 12u "Adobe Lightroom Classic"
    Pop $ShootyLightroom
    ${NSD_CreateCheckbox} 0 80u 100% 12u "Adobe Premiere Pro"
    Pop $ShootyPremiere

    ; Ticked when the program has run on this computer (it keeps its settings in AppData).
    ${If} ${FileExists} "$APPDATA\Blackmagic Design\DaVinci Resolve\*.*"
      ${NSD_Check} $ShootyResolve
    ${EndIf}
    ${If} ${FileExists} "$APPDATA\Adobe\Lightroom\*.*"
      ${NSD_Check} $ShootyLightroom
    ${EndIf}
    ${If} ${FileExists} "$APPDATA\Adobe\Premiere Pro\*.*"
      ${NSD_Check} $ShootyPremiere
    ${EndIf}

    nsDialogs::Show
  FunctionEnd

  Function ShootyProgramsLeave
    ${NSD_GetState} $ShootyResolve $R1
    ${NSD_GetState} $ShootyLightroom $R2
    ${NSD_GetState} $ShootyPremiere $R3
    CreateDirectory "$APPDATA\Shooty"
    FileOpen $0 "$APPDATA\Shooty\installer-programs.json" w
    FileWrite $0 '{"resolve":$R1,"lightroom":$R2,"premiere":$R3}'
    FileClose $0
  FunctionEnd

  !macro customPageAfterChangeDir
    Page custom ShootyProgramsPage ShootyProgramsLeave
  !macroend
!endif
