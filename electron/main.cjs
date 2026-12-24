const { app, BrowserWindow, shell, Menu, ipcMain, dialog } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');

const PREFERRED_PORT = 47823;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const BOOKS_DIR = app.isPackaged
  ? path.join(process.resourcesPath, 'books')
  : path.join(__dirname, '..', 'books');
const SONGS_DIR = app.isPackaged
  ? path.join(process.resourcesPath, 'songs')
  : path.join(__dirname, '..', 'songs');

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.flac', '.aac', '.webm', '.opus']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const PRESENTATION_EXTS = new Set(['.pptx', '.ppt', '.ppsx', '.pps', '.potx', '.pot', '.pptm', '.ppsm', '.potm']);

function sanitizeFileName(name) {
  const base = path.basename(String(name || 'presentation.pptx')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  const ext = path.extname(base).toLowerCase();
  if (!PRESENTATION_EXTS.has(ext)) return `${base || 'presentation'}.pptx`;
  return base || 'presentation.pptx';
}

function findPowerPointExecutable() {
  if (process.platform !== 'win32') return null;
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const candidates = [
    path.join(programFiles, 'Microsoft Office', 'root', 'Office16', 'POWERPNT.EXE'),
    path.join(programFilesX86, 'Microsoft Office', 'root', 'Office16', 'POWERPNT.EXE'),
    path.join(programFiles, 'Microsoft Office', 'Office16', 'POWERPNT.EXE'),
    path.join(programFilesX86, 'Microsoft Office', 'Office16', 'POWERPNT.EXE'),
    path.join(programFiles, 'Microsoft Office', 'Office15', 'POWERPNT.EXE'),
    path.join(programFilesX86, 'Microsoft Office', 'Office15', 'POWERPNT.EXE'),
    path.join(programFiles, 'Microsoft Office', 'Office14', 'POWERPNT.EXE'),
    path.join(programFilesX86, 'Microsoft Office', 'Office14', 'POWERPNT.EXE'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore
    }
  }
  const regKeys = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\powerpnt.exe',
    'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\powerpnt.exe',
  ];
  for (const key of regKeys) {
    try {
      const output = execFileSync('reg', ['query', key, '/ve'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 2500,
      });
      const match = output.match(/REG_(?:EXPAND_)?SZ\s+(.+)/i);
      if (match && match[1]) {
        const exePath = match[1].trim().replace(/^"|"$/g, '');
        if (exePath && fs.existsSync(exePath)) return exePath;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg; codecs=opus',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
  '.pdf': 'application/pdf',
  '.map': 'application/json',
};

let server = null;
let mainWindow = null;

function ensureBooksFolders() {
  try {
    fs.mkdirSync(path.join(BOOKS_DIR, 'class-9-10'), { recursive: true });
  } catch {
    // Ignore read-only install folder errors (e.g. Program Files without write access)
  }
}

function ensureSongsFolder() {
  try {
    fs.mkdirSync(SONGS_DIR, { recursive: true });
  } catch {
    // Ignore read-only install folder errors (e.g. Program Files without write access)
  }
}

function detectGradeFromRelPath(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.includes('class-7') || lower.includes('class 7') || lower.includes('class_7')) {
    return 'Class 7';
  }
  if (lower.includes('class-8') || lower.includes('class 8') || lower.includes('class_8')) {
    return 'Class 8';
  }
  return 'Class 9-10';
}

function detectSubjectFromName(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.includes('higher') && lower.includes('math')) return 'Higher Math';
  if (lower.includes('উচ্চতর')) return 'Higher Math';
  if (lower.includes('physics') || lower.includes('পদার্থ')) return 'Physics';
  if (lower.includes('chemistry') || lower.includes('রসায়ন') || lower.includes('রসায়ন')) {
    return 'Chemistry';
  }
  if (lower.includes('biology') || lower.includes('জীব')) return 'Biology';
  if (lower.includes('math') || lower.includes('গণিত')) return 'Mathematics';
  if (lower.includes('english')) return 'English';
  if (lower.includes('bangla') || lower.includes('বাংলা')) return 'Bangla';
  if (lower.includes('ict') || lower.includes('তথ্য')) return 'ICT';
  if (lower.includes('bgs') || lower.includes('bangladesh') || lower.includes('বিশ্বপরিচ')) {
    return 'BGS';
  }
  if (lower.includes('islam') || lower.includes('ইসলাম')) return 'Islam';
  if (lower.includes('hindu') || lower.includes('হিন্দু')) return 'Hindu Religion';
  if (lower.includes('accounting') || lower.includes('হিসাব')) return 'Accounting';
  if (lower.includes('finance') || lower.includes('ফিন্যান্স')) return 'Finance';
  if (lower.includes('business') || lower.includes('ব্যবসায়') || lower.includes('ব্যবসায়')) {
    return 'Business Ent.';
  }
  if (lower.includes('geography') || lower.includes('ভূগোল')) return 'Geography';
  if (lower.includes('history') || lower.includes('ইতিহাস')) return 'History';
  if (lower.includes('economics') || lower.includes('অর্থনীতি')) return 'Economics';
  if (lower.includes('civics') || lower.includes('পৌরনীতি')) return 'Civics';
  if (lower.includes('agriculture') || lower.includes('কৃষি')) return 'Agriculture';
  if (lower.includes('home science') || lower.includes('গার্হস্থ্য')) return 'Home Science';
  if (lower.includes('science') || lower.includes('বিজ্ঞান')) return 'Science';
  return 'General';
}

function readManifestOverrides(dirPath) {
  const manifestPath = path.join(dirPath, 'books.json');
  try {
    if (!fs.existsSync(manifestPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!Array.isArray(parsed)) return {};
    const map = {};
    for (const item of parsed) {
      if (item && typeof item.file === 'string') {
        map[item.file.toLowerCase()] = item;
      }
    }
    return map;
  } catch {
    return {};
  }
}

const bundledBooksMap = new Map();
const bundledSongsMap = new Map();

function isInsideDir(candidate, rootDir) {
  const normCand = path.resolve(candidate);
  const normRoot = path.resolve(rootDir) + path.sep;
  if (process.platform === 'win32') {
    return normCand.toLowerCase().startsWith(normRoot.toLowerCase());
  }
  return normCand.startsWith(normRoot);
}

function scanBundledBooks() {
  const results = [];
  bundledBooksMap.clear();
  if (!fs.existsSync(BOOKS_DIR)) return results;

  const walk = (dirPath) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }
    const overrides = readManifestOverrides(dirPath);

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.pdf')) continue;

      let stat;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }

      const relPath = path.relative(BOOKS_DIR, fullPath).split(path.sep).join('/');
      bundledBooksMap.set(relPath, fullPath);
      bundledBooksMap.set(relPath.normalize('NFC'), fullPath);
      bundledBooksMap.set(relPath.normalize('NFD'), fullPath);
      const ov = overrides[entry.name.toLowerCase()] || {};
      const rawTitle = entry.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim();
      const defaultTitle = rawTitle.includes(' ') ? rawTitle : rawTitle.replace(/\./g, ' ').trim();
      const grade =
        ov.grade === 'Class 7' || ov.grade === 'Class 8' || ov.grade === 'Class 9-10'
          ? ov.grade
          : detectGradeFromRelPath(relPath);

      results.push({
        id: `bundled::${relPath}`,
        title: typeof ov.title === 'string' && ov.title.trim() ? ov.title.trim() : defaultTitle,
        grade,
        subject:
          typeof ov.subject === 'string' && ov.subject.trim()
            ? ov.subject.trim()
            : detectSubjectFromName(entry.name),
        fileName: entry.name,
        fileSize: stat.size,
        uploadedAt: stat.mtimeMs || Date.now(),
        isBundled: true,
        bundledUrl: `/__bundled-books__/file/${encodeURIComponent(relPath)}`,
      });
    }
  };

  walk(BOOKS_DIR);
  results.sort((a, b) => a.title.localeCompare(b.title));
  return results;
}

function readSongsManifestOverrides(dirPath) {
  const manifestPath = path.join(dirPath, 'songs.json');
  try {
    if (!fs.existsSync(manifestPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!Array.isArray(parsed)) return {};
    const map = {};
    for (const item of parsed) {
      if (item && typeof item.file === 'string') {
        map[item.file.toLowerCase()] = item;
      }
    }
    return map;
  } catch {
    return {};
  }
}

function parseSongName(fileName) {
  const raw = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const base = raw.includes(' ') ? raw : raw.replace(/\./g, ' ').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < base.length - 3) {
    return {
      artist: base.slice(0, dashIdx).trim(),
      title: base.slice(dashIdx + 3).trim(),
    };
  }
  return { artist: 'Unknown Artist', title: base || fileName };
}

function findMatchingCover(dirPath, entryName, overrideCover) {
  if (typeof overrideCover === 'string' && overrideCover.trim()) {
    const customPath = path.join(dirPath, overrideCover.trim());
    if (fs.existsSync(customPath)) return customPath;
  }
  const stem = entryName.replace(/\.[^.]+$/, '');
  for (const ext of IMAGE_EXTS) {
    const candidate = path.join(dirPath, `${stem}${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function scanBundledSongs() {
  const results = [];
  bundledSongsMap.clear();
  if (!fs.existsSync(SONGS_DIR)) return results;

  const walk = (dirPath) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }
    const overrides = readSongsManifestOverrides(dirPath);

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!AUDIO_EXTS.has(ext)) continue;

      let stat;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }

      const relPath = path.relative(SONGS_DIR, fullPath).split(path.sep).join('/');
      bundledSongsMap.set(relPath, fullPath);
      bundledSongsMap.set(relPath.normalize('NFC'), fullPath);
      bundledSongsMap.set(relPath.normalize('NFD'), fullPath);
      const ov = overrides[entry.name.toLowerCase()] || {};
      const parsed = parseSongName(entry.name);
      const coverPath = findMatchingCover(dirPath, entry.name, ov.cover);
      const coverRel = coverPath
        ? path.relative(SONGS_DIR, coverPath).split(path.sep).join('/')
        : null;

      results.push({
        id: `song::${relPath}`,
        title: typeof ov.title === 'string' && ov.title.trim() ? ov.title.trim() : parsed.title,
        artist:
          typeof ov.artist === 'string' && ov.artist.trim() ? ov.artist.trim() : parsed.artist,
        album: typeof ov.album === 'string' && ov.album.trim() ? ov.album.trim() : undefined,
        fileName: entry.name,
        fileSize: stat.size,
        addedAt: stat.mtimeMs || Date.now(),
        isBundled: true,
        url: `/__bundled-songs__/file/${encodeURIComponent(relPath)}`,
        coverUrl: coverRel ? `/__bundled-songs__/cover/${encodeURIComponent(coverRel)}` : undefined,
      });
    }
  };

  walk(SONGS_DIR);
  results.sort((a, b) => a.title.localeCompare(b.title));
  return results;
}

function serveFileWithRange(req, res, filePath, contentType) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (err) {
    console.warn('[static-server] stat failed:', filePath, err?.message);
    if (!res.headersSent) {
      res.writeHead(404);
      res.end('File not found');
    }
    return;
  }

  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Accept-Ranges, Content-Encoding, Content-Length, Content-Range'
  );
  res.setHeader('Cache-Control', 'no-cache');

  if (req.method === 'HEAD') {
    res.writeHead(200, { 'Content-Length': fileSize });
    res.end();
    return;
  }

  const pipeStream = (stream) => {
    const cleanup = () => {
      if (!stream.destroyed) stream.destroy();
    };
    res.on('close', () => {
      if (!res.writableEnded) cleanup();
    });
    stream.on('error', (err) => {
      console.warn('[static-server] stream error:', filePath, err?.message);
      cleanup();
      if (!res.headersSent) {
        res.writeHead(500);
      }
      if (!res.writableEnded) {
        res.end();
      }
    });
    stream.pipe(res);
  };

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      let start;
      let end;
      if (!match[1] && match[2]) {
        // Suffix byte range: last N bytes (e.g. bytes=-65536)
        const suffixLen = parseInt(match[2], 10);
        start = Math.max(0, fileSize - suffixLen);
        end = fileSize - 1;
      } else {
        start = match[1] ? parseInt(match[1], 10) : 0;
        end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      }
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < fileSize) {
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Content-Length': end - start + 1,
        });
        pipeStream(fs.createReadStream(filePath, { start, end }));
        return;
      }
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }
  }

  res.writeHead(200, { 'Content-Length': fileSize });
  pipeStream(fs.createReadStream(filePath));
}

function servePdfWithRange(req, res, filePath) {
  serveFileWithRange(req, res, filePath, 'application/pdf');
}

function resolveBundledFile(map, rescanFn, rootDir, relPath, isAllowedExt) {
  let mapped =
    map.get(relPath) || map.get(relPath.normalize('NFC')) || map.get(relPath.normalize('NFD'));
  if (!mapped) {
    rescanFn();
    mapped =
      map.get(relPath) || map.get(relPath.normalize('NFC')) || map.get(relPath.normalize('NFD'));
  }
  if (mapped && fs.existsSync(mapped) && isInsideDir(mapped, rootDir) && isAllowedExt(mapped)) {
    return mapped;
  }
  const candidate = path.resolve(rootDir, relPath);
  if (
    isInsideDir(candidate, rootDir) &&
    isAllowedExt(candidate) &&
    fs.existsSync(candidate) &&
    fs.statSync(candidate).isFile()
  ) {
    return candidate;
  }
  return null;
}

function startStaticServer(preferredPort) {
  return new Promise((resolve, reject) => {
    const httpServer = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const rawPath = reqUrl.pathname;

        // Bundled books metadata endpoint
        if (rawPath === '/__bundled-books__/list') {
          const list = scanBundledBooks();
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-cache',
          });
          res.end(JSON.stringify(list));
          return;
        }

        // Bundled book file streaming endpoint (supports Range + HEAD for large 100 MB+ PDFs)
        if (rawPath.startsWith('/__bundled-books__/file/')) {
          const encoded = rawPath.slice('/__bundled-books__/file/'.length);
          const relPath = decodeURIComponent(encoded);
          const resolved = resolveBundledFile(
            bundledBooksMap,
            scanBundledBooks,
            BOOKS_DIR,
            relPath,
            (p) => p.toLowerCase().endsWith('.pdf')
          );
          if (!resolved) {
            console.warn('[static-server] Bundled book not found:', relPath, 'in', BOOKS_DIR);
            res.writeHead(404);
            res.end('Book not found');
            return;
          }
          servePdfWithRange(req, res, resolved);
          return;
        }

        // Bundled songs metadata endpoint (hidden media player)
        if (rawPath === '/__bundled-songs__/list') {
          const list = scanBundledSongs();
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-cache',
          });
          res.end(JSON.stringify(list));
          return;
        }

        // Bundled song audio streaming endpoint (supports Range seeking)
        if (rawPath.startsWith('/__bundled-songs__/file/')) {
          const encoded = rawPath.slice('/__bundled-songs__/file/'.length);
          const relPath = decodeURIComponent(encoded);
          const resolved = resolveBundledFile(
            bundledSongsMap,
            scanBundledSongs,
            SONGS_DIR,
            relPath,
            (p) => AUDIO_EXTS.has(path.extname(p).toLowerCase())
          );
          if (!resolved) {
            console.warn('[static-server] Bundled song not found:', relPath, 'in', SONGS_DIR);
            res.writeHead(404);
            res.end('Song not found');
            return;
          }
          const ext = path.extname(resolved).toLowerCase();
          serveFileWithRange(req, res, resolved, MIME_TYPES[ext] || 'audio/mpeg');
          return;
        }

        // Bundled song cover art endpoint
        if (rawPath.startsWith('/__bundled-songs__/cover/')) {
          const encoded = rawPath.slice('/__bundled-songs__/cover/'.length);
          const relPath = decodeURIComponent(encoded);
          const candidate = path.resolve(SONGS_DIR, relPath);
          const ext = path.extname(candidate).toLowerCase();
          if (!isInsideDir(candidate, SONGS_DIR) || !IMAGE_EXTS.has(ext) || !fs.existsSync(candidate)) {
            res.writeHead(404);
            res.end('Cover not found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'image/jpeg',
            'Cache-Control': 'public, max-age=3600',
          });
          fs.createReadStream(candidate).pipe(res);
          return;
        }

        let pathname = decodeURIComponent(rawPath);
        if (pathname === '/') pathname = '/index.html';

        const candidate = path.normalize(path.join(DIST_DIR, pathname));
        // Prevent path traversal outside dist/
        if (!candidate.startsWith(DIST_DIR)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        let filePath = candidate;
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          // SPA fallback
          filePath = path.join(DIST_DIR, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Internal server error');
      }
    });

    httpServer.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && preferredPort !== 0) {
        // Fallback to any free local port
        startStaticServer(0).then(resolve).catch(reject);
      } else {
        reject(err);
      }
    });

    httpServer.listen(preferredPort, '127.0.0.1', () => {
      const addr = httpServer.address();
      resolve({ server: httpServer, port: addr.port });
    });
  });
}

async function createWindow(port) {
  Menu.setApplicationMenu(null);

  const icoPath = path.join(__dirname, 'icon.ico');
  const pngPath = path.join(__dirname, 'icon.png');
  const iconPath =
    process.platform === 'win32' && fs.existsSync(icoPath)
      ? icoPath
      : fs.existsSync(pngPath)
      ? pngPath
      : undefined;

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: 'MATRAYAN BOARD',
    backgroundColor: '#fafafa',
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    ensureBooksFolders();
    ensureSongsFolder();

    ipcMain.handle('open-books-folder', async () => {
      const target = path.join(BOOKS_DIR, 'class-9-10');
      ensureBooksFolders();
      if (fs.existsSync(target)) {
        await shell.openPath(target);
        return target;
      }
      await shell.openPath(BOOKS_DIR);
      return BOOKS_DIR;
    });

    ipcMain.handle('open-songs-folder', async () => {
      ensureSongsFolder();
      await shell.openPath(SONGS_DIR);
      return SONGS_DIR;
    });

    ipcMain.handle('check-powerpoint', async () => {
      const executablePath = findPowerPointExecutable();
      return {
        available: Boolean(executablePath),
        executablePath: executablePath || null,
      };
    });

    ipcMain.handle('pick-powerpoint-file', async () => {
      const res = await dialog.showOpenDialog(mainWindow || undefined, {
        title: 'Open PowerPoint Presentation',
        properties: ['openFile'],
        filters: [
          {
            name: 'PowerPoint Presentations',
            extensions: ['pptx', 'ppsx', 'potx', 'pptm', 'ppsm', 'potm', 'ppt', 'pps'],
          },
        ],
      });
      if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
      const filePath = res.filePaths[0];
      const ext = path.extname(filePath).toLowerCase();
      if (!PRESENTATION_EXTS.has(ext)) return null;
      const stat = fs.statSync(filePath);
      return {
        filePath,
        fileName: path.basename(filePath),
        fileSize: stat.size,
      };
    });

    ipcMain.handle('read-presentation-file', async (_event, filePath) => {
      if (typeof filePath !== 'string' || !filePath) return null;
      const ext = path.extname(filePath).toLowerCase();
      if (!PRESENTATION_EXTS.has(ext) || !fs.existsSync(filePath)) return null;
      const buf = fs.readFileSync(filePath);
      return {
        fileName: path.basename(filePath),
        bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      };
    });

    ipcMain.handle('open-in-powerpoint', async (_event, payload) => {
      try {
        const opts = payload && typeof payload === 'object' ? payload : {};
        let targetPath = null;

        if (
          typeof opts.filePath === 'string' &&
          opts.filePath &&
          PRESENTATION_EXTS.has(path.extname(opts.filePath).toLowerCase()) &&
          fs.existsSync(opts.filePath)
        ) {
          targetPath = opts.filePath;
        } else if (opts.bytes) {
          const tempDir = path.join(os.tmpdir(), 'matrayan-presentations');
          fs.mkdirSync(tempDir, { recursive: true });
          const safeName = sanitizeFileName(opts.fileName);
          targetPath = path.join(tempDir, safeName);
          const buf = Buffer.isBuffer(opts.bytes)
            ? opts.bytes
            : Buffer.from(opts.bytes);
          fs.writeFileSync(targetPath, buf);
        }

        if (!targetPath) {
          return { ok: false, error: 'Presentation file is not available on disk.' };
        }

        const pptExe = findPowerPointExecutable();
        if (pptExe) {
          const args = opts.startSlideShow ? ['/S', targetPath] : [targetPath];
          const child = spawn(pptExe, args, {
            detached: true,
            stdio: 'ignore',
            windowsHide: false,
          });
          child.unref();
          return { ok: true, mode: 'powerpoint', path: targetPath };
        }

        const openError = await shell.openPath(targetPath);
        if (openError) {
          return { ok: false, error: openError };
        }
        return { ok: true, mode: 'default-app', path: targetPath };
      } catch (err) {
        return {
          ok: false,
          error: err && err.message ? err.message : 'Failed to launch PowerPoint.',
        };
      }
    });

    const started = await startStaticServer(PREFERRED_PORT);
    server = started.server;
    await createWindow(started.port);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(started.port);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (server) {
      server.close();
      server = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    if (server) {
      server.close();
      server = null;
    }
  });
}
