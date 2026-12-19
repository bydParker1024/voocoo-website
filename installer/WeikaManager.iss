#ifndef OfflineDir
  #error OfflineDir must point to the assembled B8 runtime directory
#endif
#ifndef ReleaseDir
  #error ReleaseDir must point to the installer output directory
#endif
#ifndef AppVersion
  #error Please use build-installer.ps1
#endif

[Setup]
AppId={{4E2C5D8B-0C93-45EE-9A9D-A2E38A635197}
AppName=唯卡网站管理器
AppVersion={#AppVersion}
AppPublisher=VooCoo
AppVerName=唯卡网站管理器 {#DisplayVersion}
UsePreviousAppDir=yes
UsePreviousPrivileges=yes
DisableDirPage=no
DisableReadyPage=no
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
Source: "{#OfflineDir}\runtime\node\node.exe"; Flags: dontcopy
Source: "..\scripts\resource-format.mjs"; Flags: dontcopy
Source: "..\scripts\manager-version.json"; Flags: dontcopy
Source: "upgrade-check.mjs"; Flags: dontcopy
#ifdef CurrentSource
Source: "{#OfflineDir}\runtime\*"; DestDir: "{app}\runtime"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#OfflineDir}\public\*"; DestDir: "{app}\public"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\app\*"; DestDir: "{app}\app"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\components\*"; DestDir: "{app}\components"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\content\*"; DestDir: "{app}\content"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\data-template\*"; DestDir: "{app}\data-template"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\hooks\*"; DestDir: "{app}\hooks"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\lib\*"; DestDir: "{app}\lib"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\licenses\*"; DestDir: "{app}\licenses"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\node_modules\*"; DestDir: "{app}\node_modules"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#CurrentSource}\scripts\*"; DestDir: "{app}\scripts"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.log,.local-*,__pycache__,test-*,check-*,package-customer-resources*"
Source: "{#CurrentSource}\tools\content-editor\*"; DestDir: "{app}\tools\content-editor"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.log,.local-*,__pycache__,test-*,check-*,package-customer-resources*"
Source: "{#OfflineDir}\runtime-components.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\启动唯卡网站管理.vbs"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\增量Release操作说明.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\components.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\package.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\package-lock.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\next.config.ts"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\tsconfig.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\vite.config.ts"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#CurrentSource}\.openai\hosting.json"; DestDir: "{app}\.openai"; Flags: ignoreversion
#else
Source: "{#OfflineDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".git,.git\*,*.zip,*.log,.weika-offline-incomplete"
#endif

[Icons]
Name: "{group}\唯卡网站管理器"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; WorkingDir: "{app}"
Name: "{autodesktop}\唯卡网站管理器"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\启动唯卡网站管理.vbs"""; Description: "启动唯卡网站管理器"; Flags: postinstall skipifsilent nowait

[Code]
const
  UninstallKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{4E2C5D8B-0C93-45EE-9A9D-A2E38A635197}_is1';
var
  OriginalDir, OriginalVersion, Summary: String;
  Existing, FixedLocation: Boolean;

function IsManager(const Dir: String): Boolean;
begin
  Result := (Dir <> '') and FileExists(AddBackslash(Dir) + '启动唯卡网站管理.vbs') and
    FileExists(AddBackslash(Dir) + 'scripts\release-manager-gui.py') and
    FileExists(AddBackslash(Dir) + 'runtime-components.json') and
    FileExists(AddBackslash(Dir) + 'runtime\node\node.exe') and
    FileExists(AddBackslash(Dir) + 'runtime\python\pythonw.exe');
end;

procedure InitializeWizard();
begin
  Existing := RegKeyExists(HKA, UninstallKey);
  if Existing then begin
    RegQueryStringValue(HKA, UninstallKey, 'InstallLocation', OriginalDir);
    RegQueryStringValue(HKA, UninstallKey, 'DisplayVersion', OriginalVersion);
    if OriginalDir = '' then
      RegQueryStringValue(HKA, UninstallKey, 'Inno Setup: App Path', OriginalDir);
    OriginalDir := RemoveBackslashUnlessRoot(OriginalDir);
    FixedLocation := IsManager(OriginalDir);
    if FixedLocation then
      WizardForm.DirEdit.Text := OriginalDir
    else begin
      WizardForm.SelectDirLabel.Caption := '原安装位置已失效，请浏览并选择移动后的唯卡网站管理器目录。';
      WizardForm.DirEdit.Text := '';
    end;
  end;
  ExtractTemporaryFile('node.exe');
  ExtractTemporaryFile('resource-format.mjs');
  ExtractTemporaryFile('manager-version.json');
  ExtractTemporaryFile('upgrade-check.mjs');
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = wpSelectDir) and FixedLocation;
end;

function CheckUpgrade(): String;
var
  Args, Mode, Tmp, ReportFile: String;
  Lines: TArrayOfString;
  Code, I: Integer;
begin
  Result := '安装前检查失败，请检查运行环境和目录权限。';
  Summary := '';
  if FixedLocation and (CompareText(RemoveBackslashUnlessRoot(WizardDirValue), OriginalDir) <> 0) then begin
    Result := '升级必须使用原安装位置：' + OriginalDir;
    exit;
  end;
  if Existing then Mode := 'upgrade' else Mode := 'new';
  Tmp := ExpandConstant('{tmp}\');
  ReportFile := Tmp + 'upgrade-status.txt';
  DeleteFile(ReportFile);
  Args := '"'+Tmp+'upgrade-check.mjs" "'+AddBackslash(WizardDirValue)+'.' +
    '" "'+ExpandConstant('{userappdata}\VooCoo\Weika\customer-data.json')+
    '" "'+OriginalVersion+'" '+Mode;
  if not Exec(Tmp+'node.exe', Args, Tmp, SW_HIDE, ewWaitUntilTerminated, Code) then exit;
  if not LoadStringsFromFile(ReportFile, Lines) then exit;
  if Code <> 0 then begin
    if GetArrayLength(Lines) > 0 then Result := Lines[0];
    exit;
  end;
  if GetArrayLength(Lines) < 4 then exit;
  Summary := Lines[0] + '    ' + Lines[1] + '  →  ' + Lines[2] + #13#10 +
    '安装位置：' + WizardDirValue + #13#10 + '网站资源：' + Lines[3] + #13#10#13#10 +
    '本次更新' + #13#10;
  for I := 4 to GetArrayLength(Lines)-1 do
    Summary := Summary + '  • ' + Lines[I] + #13#10;
  Summary := Summary + #13#10 + '安装前请保存编辑内容并关闭管理器、编辑器和预览服务。已保存的外部网站数据和设置将保留。';
  Result := '';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Problem, ParentDir: String;
begin
  Result := True;
  if CurPageID = wpSelectDir then begin
    ParentDir := ExtractFileDir(RemoveBackslashUnlessRoot(WizardDirValue));
    if Existing and (not FixedLocation) and (not IsManager(WizardDirValue)) and IsManager(ParentDir) then
      WizardForm.DirEdit.Text := ParentDir;
    Problem := CheckUpgrade();
    Result := Problem = '';
    if not Result then MsgBox(Problem, mbError, MB_OK);
  end;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo,
  MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
var
  Problem: String;
begin
  Problem := CheckUpgrade();
  if Problem <> '' then Result := '安装已阻止：' + Problem
  else Result := Summary + NewLine + NewLine + MemoTasksInfo;
end;

function HasCustomerData(const Dir: String): Boolean;
begin
  Result := DirExists(AddBackslash(Dir) + '.weika') or
    DirExists(AddBackslash(Dir) + 'data') or
    DirExists(AddBackslash(Dir) + 'releases') or
    FileExists(AddBackslash(Dir) + 'customer-data.json');
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := CheckUpgrade();
  if HasCustomerData(WizardDirValue) then
    Result := '安装目录包含疑似客户资源。请先将资源移至独立目录，再安装或升级。';
end;

function InitializeUninstall(): Boolean;
begin
  Result := not HasCustomerData(ExpandConstant('{app}'));
  if not Result then
    MsgBox('安装目录包含疑似客户资源。请先将资源移至独立目录，再卸载。', mbError, MB_OK);
end;
