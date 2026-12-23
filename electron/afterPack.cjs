const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

/**
 * electron-builder afterPack hook.
 * Embeds electron/icon.ico and Windows version metadata directly into
 * MATRAYAN BOARD.exe using rcedit-x64.exe so we never trigger winCodeSign
 * macOS symlink extraction errors on Windows.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const projectDir = context.packager.projectDir;
  const appOutDir = context.appOutDir;
  const productFilename = context.packager.appInfo.productFilename;
  const exePath = path.join(appOutDir, `${productFilename}.exe`);
  const iconPath = path.join(projectDir, 'electron', 'icon.ico');

  if (!fs.existsSync(exePath)) {
    throw new Error(`[afterPack] Missing packed executable: ${exePath}`);
  }
  if (!fs.existsSync(iconPath)) {
    throw new Error(`[afterPack] Missing Windows icon: ${iconPath}`);
  }

  const candidates = [
    process.env.RCEDIT_PATH,
    path.join(projectDir, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe'),
    path.join(projectDir, 'electron', 'rcedit-x64.exe'),
  ].filter(Boolean);

  const rceditPath = candidates.find((p) => fs.existsSync(p));
  if (!rceditPath) {
    throw new Error(
      `[afterPack] rcedit-x64.exe not found. Looked in: ${candidates.join(', ')}`
    );
  }

  const version = context.packager.appInfo.version || '1.0.0';
  console.log(`[afterPack] Embedding icon & metadata into ${exePath} using ${rceditPath}`);

  execFileSync(
    rceditPath,
    [
      exePath,
      '--set-icon',
      iconPath,
      '--set-file-version',
      version,
      '--set-product-version',
      version,
      '--set-version-string',
      'ProductName',
      'MATRAYAN BOARD',
      '--set-version-string',
      'FileDescription',
      'MATRAYAN BOARD — Offline Classroom Whiteboard',
      '--set-version-string',
      'CompanyName',
      'MATRAYAN BOARD',
      '--set-version-string',
      'InternalName',
      'MATRAYAN BOARD',
      '--set-version-string',
      'OriginalFilename',
      `${productFilename}.exe`,
    ],
    { stdio: 'inherit' }
  );

  console.log(`[afterPack] Successfully embedded custom MATRAYAN BOARD icon!`);
};
