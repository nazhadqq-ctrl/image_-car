/* ═══════════════════════════════════════════════════════════════
   🚗 AUTOMATIC GITHUB UPDATER FOR DESKTOP & TABLET CLIENTS
   Silently fetches and applies the latest updates from GitHub
   ═══════════════════════════════════════════════════════════════ */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const REPO_OWNER = 'nazhadqq-ctrl';
const REPO_NAME = 'image_-car';
const BRANCH = 'main';
const BASE_RAW_URL = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${BRANCH}`;
const CENTRAL_UPDATE_BASE_URL = (process.env.CENTRAL_UPDATE_URL || 'http://62.201.232.190:3002/updates').replace(/\/+$/, '');

const FILES_TO_UPDATE = [
  'version.json',
  'package.json',
  'auto-updater.js',
  'github-sync.js',
  'CarManagement.exe',
  'Start-App.exe',
  'Setup.exe',
  'CreateAppShortcuts.exe',
  'MakeShortcut.exe',
  'Microsoft.Web.WebView2.Core.dll',
  'Microsoft.Web.WebView2.WinForms.dll',
  'runtimes/win-x64/native/WebView2Loader.dll',
  'runtimes/win-x86/native/WebView2Loader.dll',
  'runtimes/win-arm64/native/WebView2Loader.dll',
  'Start-App-Silent.vbs',
  'Start-Desktop-App-Silent.vbs',
  'start-background-silent.vbs',
  'Start-App.bat',
  'Start-Desktop-App.bat',
  'public/styles.css',
  'public/index.html',
  'public/rdlc-report.js',
  'public/app.js',
  'public/config.js',
  'public/certificate-assets.js',
  'public/fonts/LibreBarcode39Text-Regular.ttf',
  'public/logocharmoo1.jpg',
  'public/logo.jpg',
  'public/logocharmoo.jpg',
  'public/MOTLOGONOBORDER.png',
  'public/PeshangCarService.png',
  'public/Screenshot20240821070132.png',
  'public/lucide.min.js',
  'public/profile-avatar.jpg',
  'public/traffic-it-logo.jpg',
  'public/app-icon.png',
  'public/favicon.ico',
  'server.js',
  'central-sync.js',
  'local-backup.js',
  'android-system/android/app/src/main/assets/public/styles.css',
  'android-system/android/app/src/main/assets/public/index.html',
  'android-system/android/app/src/main/assets/public/rdlc-report.js',
  'android-system/android/app/src/main/assets/public/app.js',
  'android-system/android/app/src/main/assets/public/config.js',
  'android-system/android/app/src/main/assets/public/lucide.min.js',
  'android-system/android/app/src/main/assets/public/fonts/LibreBarcode39Text-Regular.ttf',
  'android-system/www/styles.css',
  'android-system/www/index.html',
  'android-system/www/rdlc-report.js',
  'android-system/www/app.js',
  'android-system/www/config.js',
  'android-system/www/lucide.min.js',
  'android-system/www/fonts/LibreBarcode39Text-Regular.ttf'
];

const ALLOWED_UPDATE_HOSTS = new Set([
  'raw.githubusercontent.com',
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  '62.201.232.190',
  '185.181.111.17',
  'localhost',
  '127.0.0.1'
]);

function fetchUrl(url, timeoutMs = 8000, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch (e) {
      return reject(new Error('Invalid update URL'));
    }
    const isHttps = parsedUrl.protocol === 'https:';
    const isTrustedHttp = parsedUrl.protocol === 'http:' && ['62.201.232.190', '185.181.111.17', 'localhost', '127.0.0.1'].includes(parsedUrl.hostname);
    if ((!isHttps && !isTrustedHttp) || !ALLOWED_UPDATE_HOSTS.has(parsedUrl.hostname)) {
      return reject(new Error(`Blocked untrusted update host: ${parsedUrl.hostname}`));
    }

    const client = isHttps ? https : http;
    const req = client.get(url, {
      headers: {
        'User-Agent': 'Car-App-AutoUpdater',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        if (redirectsLeft <= 0 || !res.headers.location) {
          res.resume();
          return reject(new Error('Too many redirects'));
        }
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        return fetchUrl(nextUrl, timeoutMs, redirectsLeft - 1).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} from ${url}`));
      }
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });

    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`Request timed out`));
    });
  });
}

function getLocalVersion() {
  try {
    const p = path.join(__dirname, 'version.json');
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  } catch (e) {}
  return { version: '1.8.60', build: 1395 };
}

async function resolveLatestRawBaseUrl() {
  try {
    const apiUrl = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits/${BRANCH}`;
    const raw = await fetchUrl(apiUrl, 5000);
    const parsed = JSON.parse(raw.toString('utf8'));
    if (parsed && parsed.sha && /^[0-9a-f]{7,40}$/i.test(parsed.sha)) {
      return `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${parsed.sha}`;
    }
  } catch (_) {}
  return BASE_RAW_URL;
}

async function checkForUpdates(force = false) {
  const localVer = getLocalVersion();
  let remoteVer = null;
  let hasUpdate = false;
  let activeRawBaseUrl = CENTRAL_UPDATE_BASE_URL;
  let updateSource = 'central';

  // 1. Try Central Server (62.201.232.190:3002/updates) FIRST for faster, unlimited local updates
  try {
    const centralVerData = await fetchUrl(`${CENTRAL_UPDATE_BASE_URL}/version.json?t=${Date.now()}`, 4000);
    remoteVer = JSON.parse(centralVerData.toString('utf8'));
    if (remoteVer && remoteVer.build && remoteVer.build > (localVer.build || 0)) {
      hasUpdate = true;
    }
  } catch (_) {
    // 2. Fallback to GitHub if Central Server is unreachable
    updateSource = 'github';
    activeRawBaseUrl = await resolveLatestRawBaseUrl();
    try {
      const verData = await fetchUrl(`${activeRawBaseUrl}/version.json?t=${Date.now()}`, 6000);
      remoteVer = JSON.parse(verData.toString('utf8'));
      if (remoteVer.build && remoteVer.build > (localVer.build || 0)) {
        hasUpdate = true;
      }
    } catch (err) {
      if (force) {
        hasUpdate = true;
        remoteVer = { version: localVer.version, build: (localVer.build || 180) + 1 };
      } else {
        return {
          success: true,
          hasUpdate: false,
          currentVersion: localVer.version,
          latestVersion: localVer.version,
          message: 'سیستەمەکەت نوێترین وەشانە.'
        };
      }
    }
  }

  if (remoteVer && remoteVer.build && localVer && localVer.build && remoteVer.build < localVer.build) {
    return {
      success: true,
      hasUpdate: false,
      currentVersion: localVer.version,
      latestVersion: localVer.version,
      message: `سیستەمەکەت نوێترین وەشانە (v${localVer.version} - Build ${localVer.build}).`
    };
  }

  if (force) {
    hasUpdate = true;
    if (!remoteVer) remoteVer = localVer;
  }

  if (!hasUpdate) {
    return {
      success: true,
      hasUpdate: false,
      currentVersion: localVer.version,
      latestVersion: remoteVer ? remoteVer.version : localVer.version,
      message: 'سیستەمەکەت نوێترین وەشانە.'
    };
  }

  // Perform Update
  const updatedFiles = [];
  const errors = [];
  const filesQueue = [...FILES_TO_UPDATE];
  const processedFiles = new Set();

  const rootResolved = path.resolve(__dirname);
  const crypto = require('crypto');

  for (let i = 0; i < filesQueue.length; i++) {
    const relPath = filesQueue[i];
    if (processedFiles.has(relPath)) continue;
    processedFiles.add(relPath);

    // Reject path traversal or absolute paths
    if (!relPath || typeof relPath !== 'string' || relPath.includes('..') || path.isAbsolute(relPath)) {
      errors.push(`Blocked unsafe update path: ${String(relPath)}`);
      continue;
    }

    try {
      const localPath = path.resolve(rootResolved, relPath);
      if (!localPath.startsWith(rootResolved + path.sep)) {
        errors.push(`Blocked traversal outside app root: ${relPath}`);
        continue;
      }

      // Never overwrite existing local configuration files
      if ((relPath.endsWith('config.js') || relPath.endsWith('config.json') || relPath.endsWith('.env')) && fs.existsSync(localPath)) {
        continue;
      }

      const fileUrl = `${activeRawBaseUrl}/${relPath}?t=${Date.now()}`;
      const content = await fetchUrl(fileUrl, 10000);

      // Verify optional SHA-256 manifest checksum if provided by version.json
      if (remoteVer && remoteVer.checksums && remoteVer.checksums[relPath]) {
        const actualHash = crypto.createHash('sha256').update(content).digest('hex');
        if (actualHash !== String(remoteVer.checksums[relPath]).toLowerCase()) {
          errors.push(`Checksum mismatch for ${relPath}`);
          continue;
        }
      }

      const dir = path.dirname(localPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      try {
        fs.writeFileSync(localPath, content);
      } catch (writeErr) {
        if ((writeErr.code === 'EBUSY' || writeErr.code === 'EPERM') && fs.existsSync(localPath)) {
          const backupPath = `${localPath}.old`;
          try { if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath); } catch (_) {}
          fs.renameSync(localPath, backupPath);
          fs.writeFileSync(localPath, content);
        } else {
          throw writeErr;
        }
      }
      updatedFiles.push(relPath);

      if (updateSource === 'github' && fs.existsSync(path.join(rootResolved, 'updates-repo'))) {
        try {
          const hubPath = path.resolve(path.join(rootResolved, 'updates-repo'), relPath);
          if (hubPath.startsWith(path.resolve(rootResolved, 'updates-repo') + path.sep)) {
            const hubDir = path.dirname(hubPath);
            if (!fs.existsSync(hubDir)) fs.mkdirSync(hubDir, { recursive: true });
            fs.writeFileSync(hubPath, content);
          }
        } catch (_) {}
      }

      // If auto-updater.js itself changed, enqueue any newly added safe files immediately
      if (relPath === 'auto-updater.js') {
        try {
          const freshText = content.toString('utf8');
          const match = freshText.match(/const\s+FILES_TO_UPDATE\s*=\s*\[([\s\S]*?)\];/);
          if (match) {
            const items = Array.from(match[1].matchAll(/['"]([^'"]+)['"]/g)).map(m => m[1]);
            for (const item of items) {
              if (!item.includes('..') && !path.isAbsolute(item) && !processedFiles.has(item) && !filesQueue.includes(item)) {
                filesQueue.push(item);
              }
            }
          }
        } catch (_) {}
      }
    } catch (err) {
      if (!err.message.includes('HTTP 404')) {
        errors.push(`${relPath}: ${err.message}`);
      }
    }
  }

  if (remoteVer) {
    try {
      fs.writeFileSync(path.join(__dirname, 'version.json'), JSON.stringify(remoteVer, null, 2), 'utf8');
      const hubVerPath = path.join(__dirname, 'updates-repo', 'version.json');
      if (updateSource === 'github' && fs.existsSync(path.join(__dirname, 'updates-repo'))) {
        fs.writeFileSync(hubVerPath, JSON.stringify(remoteVer, null, 2), 'utf8');
      }
    } catch (e) {}
  }

  return {
    success: errors.length === 0,
    hasUpdate: true,
    source: updateSource,
    previousVersion: localVer.version,
    newVersion: remoteVer ? remoteVer.version : localVer.version,
    updatedFiles,
    errors: errors.length > 0 ? errors : undefined,
    message: `سیستەمەکە لە (${updateSource === 'central' ? 'سێرڤەری سەرەکی' : 'GitHub'}) بە سەرکەوتوویی نوێکرایەوە بۆ وەشانی (${remoteVer ? remoteVer.version : localVer.version})!`
  };
}

module.exports = { checkForUpdates, getLocalVersion };
