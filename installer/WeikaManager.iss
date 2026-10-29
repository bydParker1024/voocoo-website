#ifndef OfflineDir
  #error OfflineDir must point to the assembled B8 runtime directory
#endif
#ifndef ReleaseDir
  #error ReleaseDir must point to the installer output directory
#endif
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{4E2C5D8B-0C93-45EE-9A9D-A2E38A635197}
AppName=唯卡网站管理器
AppVersion={#AppVersion}
AppPublisher=VooCoo
DefaultDirName={autopf}\VooCoo\WeikaManager
DefaultGroupName=唯卡网站管理器
OutputDir={#ReleaseDir}
OutputBaseFilename=唯卡网站管理器安装
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=dialog
CloseApplications=yes
RestartApplications=no
DisableProgramGroupPage=yes
UninstallDisplayName=唯卡网站管理器
SetupLogging=yes
MinVersion=10.0
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "chinesesimp"; MessagesFile: "ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "其他选项："; Flags: checkedonce

[Files]
Source: "{#OfflineDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".git,.git\*,*.zip,*.log,.weika-offline-incomplete"

[Icons]
Name: "{group}\唯卡网站管理器"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; WorkingDir: "{app}"
Name: "{autodesktop}\唯卡网站管理器"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; Description: "启动唯卡网站管理器"; Flags: postinstall skipifsilent nowait

[Code]
function HasCustomerData(const Dir: String): Boolean;
begin
  Result := DirExists(AddBackslash(Dir) + '.weika') or
    DirExists(AddBackslash(Dir) + 'data') or
    DirExists(AddBackslash(Dir) + 'releases') or
    FileExists(AddBackslash(Dir) + 'customer-data.json');
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if HasCustomerData(WizardDirValue) then
    Result := '安装目录包含疑似客户资源。请先将资源移至独立目录，再安装或升级。';
end;

function InitializeUninstall(): Boolean;
begin
  Result := not HasCustomerData(ExpandConstant('{app}'));
  if not Result then
    MsgBox('安装目录包含疑似客户资源。请先将资源移至独立目录，再卸载。', mbError, MB_OK);
end;
