@echo off
:: ==============================================================================
:: SYNCHRONISEUR DE FICHIERS MULTI-DOSSIERS (ROBOCOPY PRO)
:: Basé sur la configuration de Copie.txt
:: ==============================================================================
chcp 65001 >nul
title Synchronisateur de Fichiers Pro (Robocopy)
setlocal enabledelayedexpansion

:: Configuration par défaut
set "DEST_DRIVE=P:"
set "LOG_DIR=%~dp0Logs_Sync"
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

:: Génération du timestamp pour le fichier log
for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set datetime=%%I
set "TIMESTAMP=%datetime:~0,4%-%datetime:~4,2%-%datetime:~6,2%_%datetime:~8,2%-%datetime:~10,2%"
set "LOG_FILE=%LOG_DIR%\Sync_%TIMESTAMP%.log"

:MENU_START
cls
color 0B
echo ==============================================================================
echo                 ⚡ SYNCHRONISATEUR DE FICHIERS AVANCÉ ⚡
echo ==============================================================================
echo.
echo  Lecteur de destination actuel : [%DEST_DRIVE%]
echo.
echo  Dossiers configurés pour la synchronisation :
echo    [1] E:\Reste\Docs     ^--> %DEST_DRIVE%\Reste\Docs
echo    [2] E:\Photos         ^--> %DEST_DRIVE%\Photos
echo    [3] E:\Musique        ^--> %DEST_DRIVE%\Musique
echo    [4] E:\Moi            ^--> %DEST_DRIVE%\Moi
echo    [5] D:\Jeux           ^--> %DEST_DRIVE%\Jeux
echo    [6] D:\Hacking        ^--> %DEST_DRIVE%\Hacking
echo    [7] E:\Documents      ^--> %DEST_DRIVE%\Documents
echo    [8] D:\App            ^--> %DEST_DRIVE%\App
echo.
echo ==============================================================================
echo  OPTIONS D'EXÉCUTION :
echo ==============================================================================
echo  [A] ⚡ Lancer la SYNCHRONISATION TOTALE (Mode Miroir /MIR - Standard)
echo  [S] 🛡️ Lancer en MODE SÉCURISÉ (Copie incrémentielle /E - Ne supprime rien)
echo  [T] 🧪 Mode SIMULATION / TEST (Affiche ce qui sera copié sans toucher au disque)
echo  [C] 🎯 Choisir les dossiers spécifiques à copier
echo  [D] 🔄 Changer le lecteur de destination (ex: F:, G:, D:, clé USB)
echo  [L] 📂 Ouvrir le dossier des rapports de log
echo  [Q] ❌ Quitter
echo.
set /p "CHOIX=Entrez votre choix [A/S/T/C/D/L/Q] : "

if /i "%CHOIX%"=="A" goto CHECK_DEST_MIRROR
if /i "%CHOIX%"=="S" goto CHECK_DEST_SAFE
if /i "%CHOIX%"=="T" goto CHECK_DEST_TEST
if /i "%CHOIX%"=="C" goto MENU_CUSTOM
if /i "%CHOIX%"=="D" goto CHANGE_DRIVE
if /i "%CHOIX%"=="L" (
    start "" "%LOG_DIR%"
    goto MENU_START
)
if /i "%CHOIX%"=="Q" exit /b 0
goto MENU_START

:: ==============================================================================
:: CHANGEMENT DE LECTEUR DE DESTINATION
:: ==============================================================================
:CHANGE_DRIVE
cls
echo ==============================================================================
echo                   CHANGER LE LECTEUR DE DESTINATION
echo ==============================================================================
echo.
echo Lecteurs actuellement connectés au système :
wmic logicaldisk get deviceid, volumename, size, freespace
echo.
set /p "NEW_DRIVE=Entrez la lettre du lecteur (ex: F: ou E:\Backup) : "
if not "%NEW_DRIVE%"=="" (
    set "DEST_DRIVE=%NEW_DRIVE%"
    echo [OK] Destination mise à jour vers : %DEST_DRIVE%
    timeout /t 2 >nul
)
goto MENU_START

:: ==============================================================================
:: VÉRIFICATION DU LECTEUR DE DESTINATION
:: ==============================================================================
:CHECK_DEST_MIRROR
set "SYNC_MODE=/MIR"
set "MODE_LABEL=MIROIR (/MIR - Supprime sur dest ce qui n'est plus sur source)"
goto VERIFY_DRIVE

:CHECK_DEST_SAFE
set "SYNC_MODE=/E"
set "MODE_LABEL=SÉCURISÉ (/E - Conserve tous les fichiers distants)"
goto VERIFY_DRIVE

:CHECK_DEST_TEST
set "SYNC_MODE=/MIR /L"
set "MODE_LABEL=TEST SIMULATION (/L - Aucune écriture réelle)"
goto VERIFY_DRIVE

:VERIFY_DRIVE
if not exist "%DEST_DRIVE%\" (
    color 0C
    cls
    echo ==============================================================================
    echo [ERREUR] Le lecteur de destination %DEST_DRIVE% n'est pas accessible !
    echo ==============================================================================
    echo.
    echo Assurez-vous que le disque dur externe ou la clé USB est branché(e).
    echo.
    echo [1] Réessayer
    echo [2] Changer de lecteur
    echo [3] Retour au menu
    echo.
    set /p "ERR_C=Choix : "
    if "%ERR_C%"=="1" goto VERIFY_DRIVE
    if "%ERR_C%"=="2" goto CHANGE_DRIVE
    goto MENU_START
)

:: Confirmation pour le mode miroir
if "%SYNC_MODE%"=="/MIR" (
    color 0E
    cls
    echo ==============================================================================
    echo                        ATTENTION - MODE MIROIR
    echo ==============================================================================
    echo.
    echo Le mode /MIR va rendre la destination STRICTEMENT IDENTIQUE à la source.
    echo Tout fichier sur %DEST_DRIVE% absent de la source sera DÉFINITIVEMENT SUPPRIMÉ.
    echo.
    set /p "CONFIRM=Êtes-vous certain de vouloir continuer ? [OUI/NON] : "
    if /i not "!CONFIRM!"=="OUI" (
        echo [ANNULATION] Retour au menu principal...
        timeout /t 2 >nul
        goto MENU_START
    )
)

:: Exécution de la synchronisation totale
goto EXECUTE_ALL_SYNC

:: ==============================================================================
:: EXÉCUTION DE LA SYNCHRONISATION
:: ==============================================================================
:EXECUTE_ALL_SYNC
cls
color 0A
echo ==============================================================================
echo   LANCEMENT DE LA SYNCHRONISATION : %MODE_LABEL%
echo   Journalisation : %LOG_FILE%
echo ==============================================================================
echo.
echo Début : %date% à %time% >> "%LOG_FILE%"
echo Mode sélectionné : %SYNC_MODE% >> "%LOG_FILE%"
echo Destination : %DEST_DRIVE% >> "%LOG_FILE%"
echo ------------------------------------------------------------------------------ >> "%LOG_FILE%"

set "ROBO_OPTS=/MT:16 /XD "System Volume Information" "$Recycle.Bin" "node_modules" ".git" "venv" "__pycache__" /XF "desktop.ini" "thumbs.db" "*.tmp" /R:1 /W:1 /NP /TEE"

call :DO_ROBO "E:\Reste\Docs" "%DEST_DRIVE%\Reste\Docs" "Docs Personnels"
call :DO_ROBO "E:\Photos" "%DEST_DRIVE%\Photos" "Photos & Médias"
call :DO_ROBO "E:\Musique" "%DEST_DRIVE%\Musique" "Bibliothèque Musicale"
call :DO_ROBO "E:\Moi" "%DEST_DRIVE%\Moi" "Dossier Moi"
call :DO_ROBO "D:\Jeux" "%DEST_DRIVE%\Jeux" "Jeux Vidéo"
call :DO_ROBO "D:\Hacking" "%DEST_DRIVE%\Hacking" "Outils & Lab Sécurité"
call :DO_ROBO "E:\Documents" "%DEST_DRIVE%\Documents" "Documents Généraux"
call :DO_ROBO "D:\App" "%DEST_DRIVE%\App" "Applications & Softwares"

goto FINISH_SYNC

:DO_ROBO
set "SRC=%~1"
set "DST=%~2"
set "LABEL=%~3"

echo.
echo ------------------------------------------------------------------------------
echo [*] Traitement : %LABEL%
echo     Source : %SRC%
echo     Cible  : %DST%
echo ------------------------------------------------------------------------------

if not exist "%SRC%" (
    echo [IGNORÉ] Le dossier source "%SRC%" n'existe pas.
    echo [IGNORÉ] %SRC% non trouvé >> "%LOG_FILE%"
    exit /b 0
)

robocopy "%SRC%" "%DST%" %SYNC_MODE% %ROBO_OPTS% /LOG+:"%LOG_FILE%"

if %errorlevel% GEQ 8 (
    echo [ATTENTION] Des erreurs ont été signalées pour %LABEL% (Code: %errorlevel%).
) else (
    echo [SUCCÈS] %LABEL% synchronisé avec succès.
)
exit /b 0

:: ==============================================================================
:: MENU DE SÉLECTION PERSONNALISÉE
:: ==============================================================================
:MENU_CUSTOM
cls
color 0B
echo ==============================================================================
echo              SÉLECTION DES DOSSIERS À SYNCHRONISER
echo ==============================================================================
echo.
echo  [1] E:\Reste\Docs
echo  [2] E:\Photos
echo  [3] E:\Musique
echo  [4] E:\Moi
echo  [5] D:\Jeux
echo  [6] D:\Hacking
echo  [7] E:\Documents
echo  [8] D:\App
echo  [R] Retour au menu principal
echo.
set /p "ITEM=Entrez le numéro du dossier à synchroniser [1-8] : "

if "%ITEM%"=="1" ( set "C_SRC=E:\Reste\Docs" & set "C_DST=%DEST_DRIVE%\Reste\Docs" & set "C_LBL=Docs" )
if "%ITEM%"=="2" ( set "C_SRC=E:\Photos" & set "C_DST=%DEST_DRIVE%\Photos" & set "C_LBL=Photos" )
if "%ITEM%"=="3" ( set "C_SRC=E:\Musique" & set "C_DST=%DEST_DRIVE%\Musique" & set "C_LBL=Musique" )
if "%ITEM%"=="4" ( set "C_SRC=E:\Moi" & set "C_DST=%DEST_DRIVE%\Moi" & set "C_LBL=Moi" )
if "%ITEM%"=="5" ( set "C_SRC=D:\Jeux" & set "C_DST=%DEST_DRIVE%\Jeux" & set "C_LBL=Jeux" )
if "%ITEM%"=="6" ( set "C_SRC=D:\Hacking" & set "C_DST=%DEST_DRIVE%\Hacking" & set "C_LBL=Hacking" )
if "%ITEM%"=="7" ( set "C_SRC=E:\Documents" & set "C_DST=%DEST_DRIVE%\Documents" & set "C_LBL=Documents" )
if "%ITEM%"=="8" ( set "C_SRC=D:\App" & set "C_DST=%DEST_DRIVE%\App" & set "C_LBL=App" )
if /i "%ITEM%"=="R" goto MENU_START

if not defined C_SRC goto MENU_CUSTOM

cls
echo Dossier sélectionné : %C_LBL% (%C_SRC% -> %C_DST%)
echo.
echo Mode :
echo   [1] Miroir (/MIR)
echo   [2] Sécurisé (/E - Pas de suppression)
echo   [3] Test simulation (/L)
set /p "M_CHOIX=Choix [1-3] : "

set "SYNC_MODE=/E"
if "%M_CHOIX%"=="1" set "SYNC_MODE=/MIR"
if "%M_CHOIX%"=="3" set "SYNC_MODE=/MIR /L"

set "ROBO_OPTS=/MT:16 /XD "System Volume Information" "$Recycle.Bin" "node_modules" ".git" "venv" /XF "desktop.ini" "thumbs.db" /R:1 /W:1 /NP /TEE"
call :DO_ROBO "%C_SRC%" "%C_DST%" "%C_LBL%"
goto FINISH_SYNC

:: ==============================================================================
:: FIN ET RAPPORT
:: ==============================================================================
:FINISH_SYNC
echo.
echo ==============================================================================
echo                  SYNCHRONISATION TERMINÉE AVEC SUCCÈS !
echo ==============================================================================
echo Fin : %date% à %time% >> "%LOG_FILE%"
echo Journal complet disponible dans : %LOG_FILE%
echo.
echo [1] Ouvrir le fichier journal
echo [2] Retourner au menu principal
echo [3] Quitter
echo.
set /p "END_C=Choix [1-3] : "
if "%END_C%"=="1" notepad "%LOG_FILE%"
if "%END_C%"=="2" goto MENU_START
exit /b 0
