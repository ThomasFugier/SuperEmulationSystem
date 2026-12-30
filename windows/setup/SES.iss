; SES-Setup.exe: a per-user installer that never asks for administrator rights.
; tools/build-setup.ps1 passes Version, Source, Runtime and Output.
; The library lives in {app}\Data. Setup never lists it, so updates and the
; uninstaller leave games, settings and saves alone.
#define Name "Super Emulation System"

[Setup]
AppId={{8C1F6E52-3B7D-4E0A-9A41-5E5A6C2D7F10}
AppName={#Name}
AppVersion={#Version}
AppVerName={#Name} {#Version}
AppPublisher=Thomas Fugier
AppPublisherURL=https://superemulationsystem.vercel.app
AppSupportURL=https://github.com/ThomasFugier/SuperEmulationSystem/issues
VersionInfoVersion={#Version}
DefaultDirName={localappdata}\Programs\{#Name}
DisableProgramGroupPage=yes
DisableDirPage=auto
DisableReadyPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern
WizardImageFile=side.bmp
WizardSmallImageFile=small.bmp
SetupIconFile=..\..\SES.ico
UninstallDisplayIcon={app}\{#Name}.exe
UninstallDisplayName={#Name}
Compression=lzma2/max
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
ShowLanguageDialog=auto
OutputDir={#Output}
OutputBaseFilename=SES-Setup

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"
Name: "de"; MessagesFile: "compiler:Languages\German.isl"
Name: "it"; MessagesFile: "compiler:Languages\Italian.isl"
Name: "ja"; MessagesFile: "compiler:Languages\Japanese.isl"
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[CustomMessages]
en.Runtime=Installing Microsoft Edge WebView2...
fr.Runtime=Installation de Microsoft Edge WebView2...
de.Runtime=Microsoft Edge WebView2 wird installiert...
it.Runtime=Installazione di Microsoft Edge WebView2...
ja.Runtime=Microsoft Edge WebView2 をインストールしています...
es.Runtime=Instalando Microsoft Edge WebView2...
en.RuntimeMissing=Microsoft Edge WebView2 could not be installed. SES needs it to start. Check your internet connection, then run this setup again.
fr.RuntimeMissing=Microsoft Edge WebView2 n'a pas pu être installé. SES en a besoin pour démarrer. Vérifie ta connexion Internet, puis relance cette installation.
de.RuntimeMissing=Microsoft Edge WebView2 konnte nicht installiert werden. SES benötigt es zum Starten. Prüfe die Internetverbindung und starte das Setup erneut.
it.RuntimeMissing=Impossibile installare Microsoft Edge WebView2, necessario per avviare SES. Controlla la connessione a Internet ed esegui di nuovo l'installazione.
ja.RuntimeMissing=Microsoft Edge WebView2 をインストールできませんでした。SES の起動に必要です。インターネット接続を確認して、もう一度セットアップを実行してください。
es.RuntimeMissing=No se pudo instalar Microsoft Edge WebView2. SES lo necesita para iniciarse. Comprueba la conexión a Internet y vuelve a ejecutar la instalación.
en.Framework=SES needs Microsoft .NET Framework 4.8. Open the Microsoft download page?
fr.Framework=SES a besoin de Microsoft .NET Framework 4.8. Ouvrir la page de téléchargement de Microsoft ?
de.Framework=SES benötigt Microsoft .NET Framework 4.8. Microsoft-Downloadseite öffnen?
it.Framework=SES richiede Microsoft .NET Framework 4.8. Aprire la pagina di download di Microsoft?
ja.Framework=SES には Microsoft .NET Framework 4.8 が必要です。Microsoft のダウンロードページを開きますか?
es.Framework=SES necesita Microsoft .NET Framework 4.8. ¿Abrir la página de descarga de Microsoft?
en.DataKept=Your games, settings and saves were kept in:%n%n%1%n%nInstall SES again to pick up where you left off, or delete this folder to remove everything.
fr.DataKept=Tes jeux, réglages et sauvegardes sont conservés dans :%n%n%1%n%nRéinstalle SES pour reprendre où tu en étais, ou supprime ce dossier pour tout effacer.
de.DataKept=Deine Spiele, Einstellungen und Spielstände bleiben erhalten in:%n%n%1%n%nInstalliere SES erneut, um weiterzuspielen, oder lösche diesen Ordner, um alles zu entfernen.
it.DataKept=Giochi, impostazioni e salvataggi sono stati conservati in:%n%n%1%n%nReinstalla SES per riprendere da dove eri rimasto oppure elimina la cartella per rimuovere tutto.
ja.DataKept=ゲーム、設定、セーブデータは次の場所に残っています:%n%n%1%n%nSES を再インストールすると続きから遊べます。すべて削除するにはこのフォルダーを削除してください。
es.DataKept=Tus juegos, ajustes y partidas se conservan en:%n%n%1%n%nVuelve a instalar SES para continuar donde lo dejaste o elimina esta carpeta para borrarlo todo.

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"

[Files]
Source: "{#Source}\{#Name}.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Source}\System\*"; DestDir: "{app}\System"; Flags: ignoreversion recursesubdirs
Source: "{#Runtime}"; DestDir: "{tmp}"; DestName: "WebView2.exe"; Flags: deleteafterinstall; Check: NeedsRuntime

[Icons]
Name: "{userprograms}\{#Name}"; Filename: "{app}\{#Name}.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\{#Name}"; Filename: "{app}\{#Name}.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{tmp}\WebView2.exe"; Parameters: "/silent /install"; StatusMsg: "{cm:Runtime}"; Check: NeedsRuntime; AfterInstall: CheckRuntime
Filename: "{app}\{#Name}.exe"; WorkingDir: "{app}"; Description: "{cm:LaunchProgram,{#Name}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  Clients = 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasRuntime(Root: Integer): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(Root, Clients, 'pv', Version) and (Version <> '') and (Version <> '0.0.0.0');
end;

function NeedsRuntime: Boolean;
begin
  Result := not (HasRuntime(HKLM32) or HasRuntime(HKCU));
end;

procedure CheckRuntime;
begin
  if NeedsRuntime then
    SuppressibleMsgBox(CustomMessage('RuntimeMissing'), mbError, MB_OK, IDOK);
end;

function InitializeSetup: Boolean;
var
  Release: Cardinal;
  Code: Integer;
begin
  Result := RegQueryDWordValue(HKLM, 'SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full', 'Release', Release) and (Release >= 528040);
  if not Result and (SuppressibleMsgBox(CustomMessage('Framework'), mbConfirmation, MB_YESNO, IDNO) = IDYES) then
    ShellExec('open', 'https://dotnet.microsoft.com/download/dotnet-framework/net48', '', '', SW_SHOW, ewNoWait, Code);
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
begin
  if (Step = usPostUninstall) and DirExists(ExpandConstant('{app}\Data')) then
    SuppressibleMsgBox(FmtMessage(CustomMessage('DataKept'), [ExpandConstant('{app}\Data')]), mbInformation, MB_OK, IDOK);
end;
