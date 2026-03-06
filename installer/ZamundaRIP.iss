#define MyAppName "Zamunda.RIP"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "zamunda.rip"
#define MyAppURL "https://zamunda.rip"
#define MyAppExeName "ZamundaRIP.exe"
#define MyAppDescription "Вечният архив на Zamunda, ArenaBG и Zelka"

[Setup]
AppId={{A1B2C3D4-E5F6-7890-ABCD-EF1234567890}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\ZamundaRIP
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
LicenseFile=
OutputDir=..\output
OutputBaseFilename=ZamundaRIP-Setup-v{#MyAppVersion}
SetupIconFile=..\app\favicon.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
WizardResizable=no
DisableWelcomePage=no
DisableDirPage=no
DisableProgramGroupPage=no
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
VersionInfoVersion={#MyAppVersion}
VersionInfoDescription={#MyAppDescription}
VersionInfoProductName={#MyAppName}
MinVersion=10.0

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked
Name: "startupicon"; Description: "Start &automatically with Windows"; GroupDescription: "Startup:"; Flags: unchecked

[Files]
Source: "..\app\dist\ZamundaRIP\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\zamunda_archive.db"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Comment: "{#MyAppDescription}"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{commondesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon; Comment: "{#MyAppDescription}"

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "ZamundaRIP"; ValueData: """{app}\{#MyAppExeName}"""; Flags: uninsdeletevalue; Tasks: startupicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "taskkill"; Parameters: "/F /IM ZamundaRIP.exe"; Flags: runhidden

[Code]
var
  PortPage: TInputQueryWizardPage;

procedure InitializeWizard;
begin
  PortPage := CreateInputQueryPage(wpSelectDir,
    'Server Port', 'Choose the port for Zamunda.RIP',
    'Enter the port number the local server will use (default: 8000):');
  PortPage.Add('Port:', False);
  PortPage.Values[0] := '8000';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Port: Integer;
begin
  Result := True;
  if CurPageID = PortPage.ID then begin
    Port := StrToIntDef(PortPage.Values[0], 0);
    if (Port < 1024) or (Port > 65535) then begin
      MsgBox('Please enter a valid port between 1024 and 65535.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ConfigFile: String;
  Port: String;
begin
  if CurStep = ssPostInstall then begin
    Port := PortPage.Values[0];
    ConfigFile := ExpandConstant('{app}\config.ini');
    SaveStringToFile(ConfigFile, '[server]' + #13#10 + 'port = ' + Port + #13#10, False);
  end;
end;

function InitializeUninstall(): Boolean;
begin
  Result := True;
end;