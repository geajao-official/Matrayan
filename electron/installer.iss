; MATRAYAN BOARD — Inno Setup Installer Script
; Supports 3 GB+ bundled Class 9-10 PDFs & songs using DiskSpanning (1.9 GB slices),
; avoiding the 32-bit NSIS 2 GB mmap limit.

[Setup]
AppId={{70e1503d-ba39-570b-ac5b-cedd601cb882}
AppName=MATRAYAN BOARD
AppVersion=1.0.0
AppPublisher=MATRAYAN BOARD
AppComments=Offline classroom whiteboard, books, PDF reader, slides player, and 3D lab desktop app.
DefaultDirName={autopf}\MATRAYAN BOARD
DefaultGroupName=MATRAYAN BOARD
AllowNoIcons=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=..\release\installer
OutputBaseFilename=MATRAYAN-BOARD-Setup-1.0.0
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\MATRAYAN BOARD.exe
WizardStyle=modern
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
DiskSpanning=yes
DiskSliceSize=1900000000
SlicesPerDisk=1
Compression=lzma2/fast
SolidCompression=no
DisableProgramGroupPage=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
; Already-compressed books and audio stored without re-compression for blazing-fast builds
Source: "..\release\win-unpacked\resources\books\*"; DestDir: "{app}\resources\books"; Flags: ignoreversion recursesubdirs createallsubdirs nocompression skipifsourcedoesntexist
Source: "..\release\win-unpacked\resources\songs\*"; DestDir: "{app}\resources\songs"; Flags: ignoreversion recursesubdirs createallsubdirs nocompression skipifsourcedoesntexist
; App executable, Electron runtime, and app.asar
Source: "..\release\win-unpacked\*"; DestDir: "{app}"; Excludes: "resources\books\*,resources\songs\*"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\MATRAYAN BOARD"; Filename: "{app}\MATRAYAN BOARD.exe"
Name: "{autodesktop}\MATRAYAN BOARD"; Filename: "{app}\MATRAYAN BOARD.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\MATRAYAN BOARD.exe"; Description: "{cm:LaunchProgram,MATRAYAN BOARD}"; Flags: nowait postinstall skipifsilent
