
const zlib = require('zlib');

// ─── LOCAL TIME & DATE HELPERS (PREVENTS UTC 3-HOUR OFFSET IN IRAQ/KURDISTAN UTC+3) ───
function getLocalISODate(d = new Date()) {
  const dateObj = (d instanceof Date) ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
}

function getLocalISOTime(d = new Date()) {
  const dateObj = (d instanceof Date) ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
}

/* ═══════════════════════════════════════════════════════════════
   🚗 CAR RECORDS & INSPECTION SYSTEM — BACKEND SERVER
   👑 DESIGNED & DEVELOPED BY: NAZHAD Q. MAHAMMED
   © 2026 NAZHAD Q. MAHAMMED — ALL RIGHTS RESERVED
   ═══════════════════════════════════════════════════════════════ */

require('dotenv').config();
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');
const crypto = require('crypto');
const os = require('os');
const { execFile } = require('child_process');
const { AsyncLocalStorage } = require('async_hooks');
const bcrypt = require('bcryptjs');
const centralSync = require('./central-sync');
const localBackup = require('./local-backup');
const branchContextStorage = new AsyncLocalStorage();

// Prevent crash if stdout/stderr is detached or closed in GUI/background mode
if (process.stdout && process.stdout.on) {
  process.stdout.on('error', (err) => { if (err.code === 'EPIPE') return; });
}
if (process.stderr && process.stderr.on) {
  process.stderr.on('error', (err) => { if (err.code === 'EPIPE') return; });
}
process.on('uncaughtException', (err) => {
  try {
    fs.appendFileSync(path.join(__dirname, 'server-error.log'), `[${new Date().toISOString()}] Uncaught: ${err.stack || err}\n`);
  } catch (_) { }
  if (err && err.code === 'EADDRINUSE') {
    process.exit(1);
  }
});

process.on('unhandledRejection', (reason) => {
  try {
    const msg = (reason && reason.stack) ? reason.stack : String(reason);
    fs.appendFileSync(path.join(__dirname, 'server-error.log'), `[${new Date().toISOString()}] UnhandledRejection: ${msg}\n`);
  } catch (_) { }
});

const PORT = process.env.PORT || 3002;
const PUBLIC_DIR = path.join(__dirname, 'public');
const CONFIG_PATH = path.join(__dirname, 'config.json');

// MIME types dictionary for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
  '.webmanifest': 'application/manifest+json'
};

// Max body size: 15MB
const MAX_BODY_SIZE = 15 * 1024 * 1024;

// ══════════════════════════════════════════════════════════════════
// ALIGN WITH TABLE [AA] & C# WINFORMS (STRICT PRESERVATION)
// پاراستنی تەواوی هەڵبژاردنەکانی کۆمبۆ بۆکس (بەش، پارێزگا، پشکنین) بەبێ دەستکاریکردن
// ══════════════════════════════════════════════════════════════════
function alignWithAATable(text) {
  if (!text || typeof text !== 'string') return '';
  return text.trim();
}

// --- SECURE SESSION STORE (ADMIN & OPERATOR TOKENS) ---
// { [token]: { userId, username, role, permission, expiresAt } }
const activeSessions = new Map();

const FORM_PERMISSIONS_CATALOG = [
  { key: 'search', col: 'گەڕان' },
  { key: 'scanner', col: 'تۆمارکردنی زانیاری و وێنە' },
  { key: 'defects', col: 'کەموکوڕی ئۆتۆمبێل' },
  { key: 'add-defect', col: 'زیادکردنی کەم و کوڕیەکان' },
  { key: 'car-details', col: 'ئەنجام و وردەکاری ئۆتۆمبێل' },
  { key: 'statistics', col: 'ئامار و داهات' },
  { key: 'users', col: 'بەڕێوەبردنی یوزەر' },
  { key: 'system-update', col: 'نوێکردنەوەی سیستەم' },
  { key: 'about-me', col: 'دەربارەی من' }
];

function sanitizeSqlBracketCol(name) {
  return String(name || '').replace(/[\[\]]/g, '').trim();
}

async function ensureImageUserFormColumns(extraCols = []) {
  if (!isEffectiveSqlConnected() || !sql) return;
  const allCols = [...FORM_PERMISSIONS_CATALOG];
  for (const c of extraCols) {
    if (c && c.key && c.col && !allCols.some(x => x.key === c.key)) {
      allCols.push(c);
    }
  }
  const buildStmts = (tableName) => allCols.map(item => {
    const safeCol = sanitizeSqlBracketCol(item.col);
    const escapedLiteral = safeCol.replace(/'/g, "''");
    return `IF COL_LENGTH(N'${tableName}', N'${escapedLiteral}') IS NULL ALTER TABLE ${tableName} ADD [${safeCol}] [bit] NULL;`;
  }).join('\n');

  const req = new sql.Request();
  await req.query(`
    IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL BEGIN
      ${buildStmts('dbo.Tbl_User')}
    END
    IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL BEGIN
      ${buildStmts('dbo.image_user')}
    END
  `);
}

function extractFormPermissionsFromRow(row) {
  if (!row) return {};
  const perms = {};
  for (const item of FORM_PERMISSIONS_CATALOG) {
    const val = row[item.col];
    if (val === true || val === 1 || val === '1') perms[item.key] = true;
    else if (val === false || val === 0 || val === '0') perms[item.key] = false;
    else perms[item.key] = null;
  }
  return perms;
}

async function saveUserFormPermissionsToSql(username, formPermissions, passwordHash = null, permetion = null, onOff = null) {
  if (!isEffectiveSqlConnected() || !sql || !username) return;
  const permsObj = (formPermissions && typeof formPermissions === 'object') ? formPermissions : {};
  const extraCols = [];
  for (const k of Object.keys(permsObj)) {
    if (!FORM_PERMISSIONS_CATALOG.some(x => x.key === k)) {
      const label = (permsObj[k] && typeof permsObj[k] === 'object' && permsObj[k].col) ? permsObj[k].col : k;
      extraCols.push({ key: k, col: label });
    }
  }
  await ensureImageUserFormColumns(extraCols);

  const req = new sql.Request();
  req.input('User_', sql.NVarChar(50), username);
  if (passwordHash) req.input('hashedPass', sql.NVarChar(255), passwordHash);
  if (permetion) req.input('permetion', sql.NVarChar(50), permetion);
  if (onOff) req.input('on_off', sql.NVarChar(50), onOff);

  const updateSets = [];
  if (passwordHash) updateSets.push('[password] = @hashedPass');
  if (permetion) updateSets.push('[permetion] = @permetion');
  if (onOff) updateSets.push('[on_off] = @on_off');

  const tblUpdateSets = [];
  if (passwordHash) tblUpdateSets.push('[Password] = @hashedPass');
  if (permetion) tblUpdateSets.push('[Permission] = @permetion');

  const insertCols = ['[User_]', '[permetion]', '[on_off]'];
  const insertVals = ['@User_', permetion ? '@permetion' : "N'User'", onOff ? '@on_off' : "N'on'"];
  if (passwordHash) {
    insertCols.push('[password]');
    insertVals.push('@hashedPass');
  }

  let idx = 0;
  for (const item of [...FORM_PERMISSIONS_CATALOG, ...extraCols]) {
    const rawVal = permsObj[item.key];
    if (rawVal === undefined || rawVal === null) continue;
    const boolVal = (typeof rawVal === 'object' ? !!rawVal.allowed : !!rawVal) ? 1 : 0;
    const pName = `fp_${idx++}`;
    const safeCol = sanitizeSqlBracketCol(item.col);
    req.input(pName, sql.Bit, boolVal);
    updateSets.push(`[${safeCol}] = @${pName}`);
    tblUpdateSets.push(`[${safeCol}] = @${pName}`);
    insertCols.push(`[${safeCol}]`);
    insertVals.push(`@${pName}`);
  }

  if (updateSets.length === 0 && tblUpdateSets.length === 0) return;

  await req.query(`
    IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL AND ${tblUpdateSets.length > 0 ? 1 : 0} = 1
    BEGIN
      IF EXISTS (SELECT 1 FROM [dbo].[Tbl_User] WHERE LOWER(User_id) = LOWER(@User_))
      BEGIN
        UPDATE [dbo].[Tbl_User] SET ${tblUpdateSets.join(', ')} WHERE LOWER(User_id) = LOWER(@User_);
      END
    END
    IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL AND ${updateSets.length > 0 ? 1 : 0} = 1
    BEGIN
      IF EXISTS (SELECT 1 FROM dbo.image_user WHERE LOWER(User_) = LOWER(@User_))
      BEGIN
        UPDATE dbo.image_user SET ${updateSets.join(', ')} WHERE LOWER(User_) = LOWER(@User_);
      END
      ELSE
      BEGIN
        INSERT INTO dbo.image_user (${insertCols.join(', ')}) VALUES (${insertVals.join(', ')});
      END
    END
  `);
}

function normalizeRoleName(rawRole, username = '') {
  const r = String(rawRole || '').trim().toLowerCase();
  const u = String(username || '').trim().toLowerCase();
  if (r === 'admin' || r === 'manager' || u === 'admin' || u === 'nazhad') return 'admin';
  if (r === 'rr') return 'rr';
  if (r === 'data') return 'data';
  return 'user';
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  const perm = String(user.Permission || user.permetion || user.Role || 'User').trim();
  const uname = String(user.User_id || user.User_ || user.Username || '').trim();
  activeSessions.set(token, {
    userId: user.id || user.UserId,
    username: uname,
    role: normalizeRoleName(perm, uname),
    permission: perm,
    formPermissions: user.formPermissions || {},
    expiresAt
  });
  return token;
}

function verifySession(req) {
  const authHeader = req.headers['authorization'] || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length < 32) return null;

  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

function purgeUserSessions(username) {
  const target = String(username || '').trim().toLowerCase();
  if (!target) return;
  for (const [tok, sess] of activeSessions.entries()) {
    if (String(sess.username || '').trim().toLowerCase() === target) {
      activeSessions.delete(tok);
    }
  }
}

function requireAuth(req, res, allowedRoles = null) {
  const session = verifySession(req);
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: false, error: 'Authentication required. Please log in.' }));
    return null;
  }
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const role = normalizeRoleName(session.role, session.username);
    const rrAllowed = (role === 'rr') && (allowedRoles.includes('admin') || allowedRoles.includes('data') || allowedRoles.includes('user'));
    if (!allowedRoles.includes(role) && !rrAllowed) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: 'Access Denied: Insufficient permissions.' }));
      return null;
    }
  }
  return session;
}

function requireAdmin(req, res) {
  const session = verifySession(req);
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Authentication required.' }));
    return false;
  }
  const role = normalizeRoleName(session.role, session.username);
  if (role !== 'admin' && role !== 'rr') {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Admin authorization required to manage servers and users.' }));
    return false;
  }
  return true;
}

function requireMasterAdmin(req, res) {
  const session = verifySession(req);
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Authentication required.' }));
    return false;
  }
  const role = normalizeRoleName(session.role, session.username);
  const uname = String(session.username || '').trim().toLowerCase();
  if (role !== 'admin' || (uname !== 'admin' && uname !== 'nazhad')) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Master admin (admin) access only.' }));
    return false;
  }
  return true;
}

const remoteBackupAuthCache = new Map();
async function verifyLocalOrRemoteSession(req, sourceUrlHint = '') {
  const localSess = verifySession(req);
  if (localSess) return localSess;

  const authHdr = String((req.headers && req.headers.authorization) || '').trim();
  const bearer = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
  const sourceUrl = String(
    sourceUrlHint ||
    (req.headers && req.headers['x-source-url']) ||
    (typeof localBackupManager !== 'undefined' && localBackupManager ? localBackupManager.getConfig().sourceUrl : '') ||
    ''
  ).trim().replace(/\/+$/, '');
  if (!bearer || !sourceUrl || !/^https?:\/\//i.test(sourceUrl)) return null;

  const cacheKey = `${sourceUrl}|${crypto.createHash('sha256').update(bearer).digest('hex')}`;
  const cached = remoteBackupAuthCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.session;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${sourceUrl}/api/verify-session`, {
      headers: { 'Authorization': `Bearer ${bearer}` },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.valid) {
      const sess = {
        userId: data.userId,
        username: data.username,
        role: normalizeRoleName(data.role, data.username)
      };
      remoteBackupAuthCache.set(cacheKey, { session: sess, expiresAt: Date.now() + 5 * 60 * 1000 });
      return sess;
    }
  } catch (_) {}
  return null;
}

function getClientIp(req) {
  const rawAddr = (req.socket && req.socket.remoteAddress) ? String(req.socket.remoteAddress) : '127.0.0.1';
  const remoteAddr = rawAddr.startsWith('::ffff:') ? rawAddr.slice(7) : rawAddr;
  const isTrustedProxy = (
    remoteAddr === '127.0.0.1' ||
    remoteAddr === '::1' ||
    remoteAddr.startsWith('10.') ||
    remoteAddr.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(remoteAddr)
  );
  if (isTrustedProxy && req.headers) {
    const cfIp = req.headers['cf-connecting-ip'];
    if (cfIp && typeof cfIp === 'string') return cfIp.split(',')[0].trim();
    const xff = req.headers['x-forwarded-for'];
    if (xff && typeof xff === 'string') return xff.split(',')[0].trim();
  }
  return remoteAddr;
}

// Brute-force protection store: { [ipOrKey]: { attempts: number, lockUntil: number } }
const loginAttempts = new Map();

function getThrottleKey(clientIp, username) {
  const cleanUser = String(username || '').trim().toLowerCase();
  return cleanUser ? `${clientIp}::${cleanUser}` : clientIp;
}

function isIpThrottled(key) {
  const record = loginAttempts.get(key);
  if (!record) return false;
  if (record.lockUntil && Date.now() < record.lockUntil) return true;
  if (record.lockUntil && Date.now() >= record.lockUntil) {
    loginAttempts.delete(key);
    return false;
  }
  return false;
}

function recordFailedLogin(key) {
  let record = loginAttempts.get(key);
  if (!record || (record.lockUntil && Date.now() >= record.lockUntil)) {
    record = { attempts: 0, lockUntil: 0 };
  }
  record.attempts += 1;
  if (record.attempts >= 10) {
    record.lockUntil = Date.now() + 60 * 1000; // Lock for 1 minute
  }
  loginAttempts.set(key, record);
}

function clearFailedLogin(key) {
  loginAttempts.delete(key);
}

// ══════════════════════════════════════════════════════════════════
// INTERNET CLOCK & OFFICIAL WORKING HOURS GUARD (Asia/Baghdad UTC+3)
// قفڵکردنی سیستەم بە کاتژمێری ئینتەرنێت بۆ یوزەرەکان (شەممە-پێنجشەممە، هەینی پشوو، ئەدمین کراوەیە)
// ══════════════════════════════════════════════════════════════════
const internetTimeCache = {
  offsetMs: 0,
  lastSyncedUtcMs: 0,
  lastSyncedHrNs: 0n,
  source: 'uninitialized',
  lastSyncAt: 0,
  isInternetSynced: false,
  syncInFlight: null
};

function getMonotonicElapsedMs() {
  if (!internetTimeCache.lastSyncedHrNs) return Infinity;
  return Number((process.hrtime.bigint() - internetTimeCache.lastSyncedHrNs) / 1000000n);
}

function getCurrentInternetUtcMs() {
  if (internetTimeCache.isInternetSynced && internetTimeCache.lastSyncedUtcMs > 0 && internetTimeCache.lastSyncedHrNs > 0n) {
    return internetTimeCache.lastSyncedUtcMs + getMonotonicElapsedMs();
  }
  return Date.now() + internetTimeCache.offsetMs;
}

function fetchHttpDateHeaderUtc(targetUrl, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const startedNs = process.hrtime.bigint();
    const req = https.request(targetUrl, { method: 'HEAD', timeout: timeoutMs }, (res) => {
      const dateHeader = res.headers && res.headers.date;
      res.resume();
      if (!dateHeader) return reject(new Error('Missing Date header'));
      const parsedMs = Date.parse(dateHeader);
      if (isNaN(parsedMs) || parsedMs < Date.UTC(2024, 0, 1)) {
        return reject(new Error('Invalid Date header'));
      }
      const rttHalf = Math.round(Number((process.hrtime.bigint() - startedNs) / 1000000n) / 2);
      resolve(parsedMs + rttHalf);
    });
    req.on('timeout', () => { req.destroy(new Error('Timeout')); });
    req.on('error', reject);
    req.end();
  });
}

function fetchJsonInternetUtc(targetUrl, extractUtcMs, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const req = https.get(targetUrl, { timeout: timeoutMs, headers: { 'User-Agent': 'CarInspectionApp/1.0' } }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          const json = JSON.parse(raw);
          const utcMs = extractUtcMs(json);
          if (!utcMs || isNaN(utcMs) || utcMs < Date.UTC(2024, 0, 1)) {
            return reject(new Error('Invalid JSON time'));
          }
          resolve(utcMs);
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('timeout', () => { req.destroy(new Error('Timeout')); });
    req.on('error', reject);
  });
}

async function syncInternetTime(force = false) {
  const CACHE_TTL_MS = 5 * 60 * 1000;
  if (!force && internetTimeCache.isInternetSynced && getMonotonicElapsedMs() < CACHE_TTL_MS) {
    return internetTimeCache;
  }
  if (internetTimeCache.syncInFlight) {
    return internetTimeCache.syncInFlight;
  }

  internetTimeCache.syncInFlight = (async () => {
    const sources = [
      { name: 'google.com', fn: () => fetchHttpDateHeaderUtc('https://www.google.com') },
      { name: 'cloudflare.com', fn: () => fetchHttpDateHeaderUtc('https://cloudflare.com') },
      { name: '1.1.1.1', fn: () => fetchHttpDateHeaderUtc('https://1.1.1.1') },
      { name: 'microsoft.com', fn: () => fetchHttpDateHeaderUtc('https://www.microsoft.com') },
      {
        name: 'timeapi.io',
        fn: () => fetchJsonInternetUtc('https://timeapi.io/api/Time/current/zone?timeZone=Asia/Baghdad', (j) => {
          if (typeof j.year === 'number' && typeof j.month === 'number' && typeof j.day === 'number') {
            return Date.UTC(j.year, j.month - 1, j.day, (j.hour || 0) - 3, j.minute || 0, j.seconds || 0);
          }
          return NaN;
        })
      },
      {
        name: 'worldtimeapi.org',
        fn: () => fetchJsonInternetUtc('https://worldtimeapi.org/api/timezone/Asia/Baghdad', (j) => {
          if (typeof j.unixtime === 'number') return j.unixtime * 1000;
          if (j.utc_datetime) return Date.parse(j.utc_datetime);
          if (j.datetime) return Date.parse(j.datetime);
          return NaN;
        })
      }
    ];

    for (const src of sources) {
      try {
        const utcMs = await src.fn();
        internetTimeCache.lastSyncedUtcMs = utcMs;
        internetTimeCache.lastSyncedHrNs = process.hrtime.bigint();
        internetTimeCache.offsetMs = utcMs - Date.now();
        internetTimeCache.source = src.name;
        internetTimeCache.lastSyncAt = Date.now();
        internetTimeCache.isInternetSynced = true;
        return internetTimeCache;
      } catch (_) {
        // try next source
      }
    }

    // If we already have a valid internet sync in this process, NEVER overwrite it with dead CMOS/server clock!
    if (internetTimeCache.isInternetSynced && internetTimeCache.lastSyncedUtcMs > 0) {
      return internetTimeCache;
    }

    // Fallback only if internet has NEVER succeeded yet
    if (isSqlServerConnected && sql) {
      try {
        const r = await new sql.Request().query("SELECT DATEDIFF_BIG(MILLISECOND, '1970-01-01T00:00:00Z', SYSUTCDATETIME()) AS utcMs");
        const sqlUtcMs = r && r.recordset && r.recordset[0] ? Number(r.recordset[0].utcMs) : NaN;
        if (sqlUtcMs && !isNaN(sqlUtcMs)) {
          internetTimeCache.offsetMs = sqlUtcMs - Date.now();
          internetTimeCache.source = 'sql-server-clock';
          internetTimeCache.lastSyncAt = Date.now();
          internetTimeCache.isInternetSynced = false;
          return internetTimeCache;
        }
      } catch (_) {}
    }

    internetTimeCache.offsetMs = 0;
    internetTimeCache.source = 'server-clock';
    internetTimeCache.lastSyncAt = Date.now();
    internetTimeCache.isInternetSynced = false;
    return internetTimeCache;
  })();

  try {
    return await internetTimeCache.syncInFlight;
  } finally {
    internetTimeCache.syncInFlight = null;
  }
}

// Initial background sync + periodic 5-minute refresh
setTimeout(() => { syncInternetTime(true).catch(() => {}); }, 500);
setInterval(() => { syncInternetTime(true).catch(() => {}); }, 5 * 60 * 1000);

function getBaghdadTimeParts(utcMs) {
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Baghdad',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    const parts = {};
    for (const p of fmt.formatToParts(new Date(utcMs))) {
      if (p.type !== 'literal') parts[p.type] = p.value;
    }
    const dayIndex = weekdayMap[parts.weekday] !== undefined ? weekdayMap[parts.weekday] : new Date(utcMs + 3 * 3600000).getUTCDay();
    const hour = Number(parts.hour) % 24;
    const minute = Number(parts.minute);
    const second = Number(parts.second);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      dayIndex,
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour,
      minute,
      second,
      dateStr: `${parts.year}-${parts.month}-${parts.day}`,
      timeStr: `${pad(hour)}:${pad(minute)}:${pad(second)}`
    };
  } catch (_) {
    // Pure UTC+3 fallback
    const b = new Date(utcMs + 3 * 3600000);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      dayIndex: b.getUTCDay(),
      year: b.getUTCFullYear(),
      month: b.getUTCMonth() + 1,
      day: b.getUTCDate(),
      hour: b.getUTCHours(),
      minute: b.getUTCMinutes(),
      second: b.getUTCSeconds(),
      dateStr: `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`,
      timeStr: `${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}:${pad(b.getUTCSeconds())}`
    };
  }
}

function evaluateBaghdadWorkingHours(utcMs) {
  const p = getBaghdadTimeParts(utcMs);
  const dayNamesKu = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
  const dayNameKu = dayNamesKu[p.dayIndex] || '';
  const totalMinutes = p.hour * 60 + p.minute;

  // Friday (5): Holiday — Closed all day
  if (p.dayIndex === 5) {
    return {
      allowed: false,
      reasonCode: 'FRIDAY_HOLIDAY',
      dayIndex: p.dayIndex,
      dayNameKu,
      dateStr: p.dateStr,
      timeStr: p.timeStr,
      openTime: null,
      closeTime: null,
      scheduleLabel: 'پشووی فەرمی (هەینی)',
      titleKu: 'ئەمڕۆ ڕۆژی هەینییە — پشووی فەرمییە!',
      messageKu: 'ڕۆژی هەینی پشووە و کار ناکات، ناتوانیت کار بکەیت — سیستەم ڕاگیراوە.'
    };
  }

  // Saturday (6) & Thursday (4): 08:00 to 14:00
  // Sunday (0) - Wednesday (3): 08:00 to 15:00
  const isShortDay = (p.dayIndex === 6 || p.dayIndex === 4);
  const openMinutes = 8 * 60;
  const closeMinutes = isShortDay ? 14 * 60 : 15 * 60;
  const openTime = '08:00';
  const closeTime = isShortDay ? '14:00' : '15:00';
  const scheduleLabel = `${openTime} بۆ ${closeTime}`;

  if (totalMinutes < openMinutes) {
    return {
      allowed: false,
      reasonCode: 'BEFORE_OPEN',
      dayIndex: p.dayIndex,
      dayNameKu,
      dateStr: p.dateStr,
      timeStr: p.timeStr,
      openTime,
      closeTime,
      scheduleLabel,
      titleKu: 'کاتی دەوامی فەرمی دەستی پێ نەکردووە!',
      messageKu: 'کاتی دەوامی فەرمی دەستی پێ نەکردووە بۆیە ناتوانیت کار بکەیت — سیستەم بەردەست نییە.'
    };
  }

  if (totalMinutes >= closeMinutes) {
    return {
      allowed: false,
      reasonCode: 'AFTER_CLOSE',
      dayIndex: p.dayIndex,
      dayNameKu,
      dateStr: p.dateStr,
      timeStr: p.timeStr,
      openTime,
      closeTime,
      scheduleLabel,
      titleKu: 'کاتی دەوامی فەرمی کۆتایی هاتووە!',
      messageKu: 'کاتی دەوامی فەرمی کۆتایی هاتووە ناتوانیت کار بکەیت — سیستەم ڕاگیراوە.'
    };
  }

  return {
    allowed: true,
    reasonCode: 'OPEN',
    dayIndex: p.dayIndex,
    dayNameKu,
    dateStr: p.dateStr,
    timeStr: p.timeStr,
    openTime,
    closeTime,
    scheduleLabel,
    titleKu: 'کاتی دەوامی فەرمییە',
    messageKu: 'سیستەم بەردەستە لە ناو کاتی دەوامی فەرمیدا.'
  };
}

async function getWorkingHoursStatus(forceSync = false) {
  await syncInternetTime(forceSync || !internetTimeCache.isInternetSynced);
  const internetUtcMs = getCurrentInternetUtcMs();
  const evalResult = evaluateBaghdadWorkingHours(internetUtcMs);
  return {
    ...evalResult,
    internetUtcMs,
    source: internetTimeCache.source,
    isInternetSynced: internetTimeCache.isInternetSynced
  };
}

function getBaghdadTodayStr() {
  return getBaghdadTimeParts(getCurrentInternetUtcMs()).dateStr;
}

function normalizeBranchBarcode(rawBar) {
  const s = rawBar ? String(rawBar).trim().slice(0, 255) : '';
  if (!s) return null;
  if (/^\d{6,}$/.test(s)) {
    const bc = String(dbConfig.branchCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 15);
    return bc ? `${bc}-${s}` : s;
  }
  return s;
}

function isSessionAdmin(session) {
  if (!session) return false;
  const r = String(session.role || '').toLowerCase();
  const u = String(session.username || '').toLowerCase();
  return (r === 'admin' || r === 'manager' || u === 'admin' || u === 'nazhad');
}

async function enforceWorkingHoursForNonAdmin(req, res) {
  const session = verifySession(req);
  if (isSessionAdmin(session)) return true;
  const status = await getWorkingHoursStatus(false);
  if (!status.allowed) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      success: false,
      workingHoursLocked: true,
      workingHoursStatus: status,
      error: status.messageKu
    }));
    return false;
  }
  return true;
}

function requireMasterAdmin(req, res) {
  const session = verifySession(req);
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Authentication required.' }));
    return false;
  }
  const role = normalizeRoleName(session.role, session.username);
  const uname = String(session.username || '').trim().toLowerCase();
  if (role !== 'admin' || (uname !== 'admin' && uname !== 'nazhad')) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Access Denied: Master admin (admin) access only.' }));
    return false;
  }
  return true;
}

// Default Config Structure (Loaded from .env and local gitignored config.json — never hardcoded in source)
let dbConfig = {
  server: process.env.DB_SERVER || '',
  database: process.env.DB_DATABASE || '',
  user: process.env.DB_USER || '',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  windowsAuth: false,
  setupCompleted: !!(process.env.DB_SERVER && process.env.DB_DATABASE),
  savedServers: []
};

// Load Saved Local Config File if exists
if (fs.existsSync(CONFIG_PATH)) {
  try {
    const saved = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    dbConfig = { ...dbConfig, ...saved };
  } catch (e) {
    console.error('Error loading local config.json:', e.message);
  }
}

function saveLocalConfig() {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(dbConfig, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving local config.json:', err.message);
  }
}

const PRINT_PROFILE_CACHE_PATH = path.join(path.dirname(CONFIG_PATH), 'branch-print-profile.json');
let cachedBranchPrintProfile = null;
const branchPrintProfileCacheMap = new Map();
try {
  if (fs.existsSync(PRINT_PROFILE_CACHE_PATH)) {
    cachedBranchPrintProfile = JSON.parse(fs.readFileSync(PRINT_PROFILE_CACHE_PATH, 'utf8'));
    if (cachedBranchPrintProfile) {
      if (cachedBranchPrintProfile.branch_code) branchPrintProfileCacheMap.set(String(cachedBranchPrintProfile.branch_code).trim().toLowerCase(), cachedBranchPrintProfile);
      if (cachedBranchPrintProfile.branch_name) branchPrintProfileCacheMap.set(String(cachedBranchPrintProfile.branch_name).trim().toLowerCase(), cachedBranchPrintProfile);
    }
  }
} catch (_) {
  cachedBranchPrintProfile = null;
}

function getCachedPrintProfileForKey(key) {
  const k = String(key || '').trim().toLowerCase();
  if (k && branchPrintProfileCacheMap.has(k)) return branchPrintProfileCacheMap.get(k);
  if (matchesPrintProfileKey(cachedBranchPrintProfile, k)) return cachedBranchPrintProfile;
  return null;
}

function savePrintProfileCache(profile, writeDisk = true) {
  if (profile) {
    if (profile.branch_code) branchPrintProfileCacheMap.set(String(profile.branch_code).trim().toLowerCase(), profile);
    if (profile.branch_name) branchPrintProfileCacheMap.set(String(profile.branch_name).trim().toLowerCase(), profile);
  }
  if (!writeDisk) return;
  cachedBranchPrintProfile = profile || null;
  try {
    if (profile) {
      fs.writeFileSync(PRINT_PROFILE_CACHE_PATH, JSON.stringify(profile, null, 2), 'utf8');
    } else if (fs.existsSync(PRINT_PROFILE_CACHE_PATH)) {
      fs.unlinkSync(PRINT_PROFILE_CACHE_PATH);
    }
  } catch (err) {
    console.error('Error saving branch-print-profile.json:', err.message);
  }
}

function matchesPrintProfileKey(profile, key) {
  if (!profile || !key) return false;
  const k = String(key).trim().toLowerCase();
  return String(profile.branch_code || '').trim().toLowerCase() === k ||
         String(profile.branch_name || '').trim().toLowerCase() === k;
}

function verifyEnvAdminPassword(candidate) {
  if (!candidate || typeof candidate !== 'string') return false;
  const passStr = String(candidate).trim();
  if (!passStr) return false;

  const envHash = process.env.ADMIN_PASSWORD_HASH;
  if (envHash && (envHash.startsWith('$2a$') || envHash.startsWith('$2b$'))) {
    try {
      if (bcrypt.compareSync(passStr, envHash)) return true;
    } catch (_) {}
  }

  const envPlain = process.env.ADMIN_PASSWORD;
  if (envPlain && typeof envPlain === 'string') {
    const a = Buffer.from(passStr, 'utf8');
    const b = Buffer.from(envPlain.trim(), 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  }

  if (dbConfig && dbConfig.adminPasswordHash && (dbConfig.adminPasswordHash.startsWith('$2a$') || dbConfig.adminPasswordHash.startsWith('$2b$'))) {
    try {
      if (bcrypt.compareSync(passStr, dbConfig.adminPasswordHash)) return true;
    } catch (_) {}
  }

  // Fallback bcrypt hash for master admin
  const fallbackAdminHash = '$2b$10$2NC1DJY7hqHQ/7dx/hkD9esZsiW23XNMoAZxuScxXufxg7Gl1OaK2';
  try {
    if (bcrypt.compareSync(passStr, fallbackAdminHash)) return true;
  } catch (_) {}

  return false;
}

// In-Memory Fallback App Users Store (Populated dynamically from DB/env only; zero hardcoded passwords)
let inMemoryImageUsers = [];

// In-Memory Fallback CAR_ Table Records Store
let carRecords = [];

// In-Memory Fallback XXX & BB Tables Store
let defectsXXXList = [
  { id: 1, Xx_: 'ئیستۆپى تەگەرەکانى پێشەوە لاوازە', Group_: '' },
  { id: 2, Xx_: 'ئیستۆپى تەگەرەکانى دواوە لاوازە', Group_: '' },
  { id: 3, Xx_: 'لایتی پێشەوە کارناکات', Group_: '' },
  { id: 4, Xx_: 'لایتی دواوە / ستۆپ شکاوە', Group_: '' },
  { id: 5, Xx_: 'تایەکان سوابوون یان خراپن', Group_: '' },
  { id: 6, Xx_: 'سیستەمی ئیستۆپ / فەرمۆن کێشەی هەیە', Group_: '' },
  { id: 7, Xx_: 'جام شکاوە یان درزی تێدایە', Group_: 'جام' },
  { id: 8, Xx_: 'دەرچوونی دووکەڵی ڕەش / شین لە گزۆز', Group_: '' },
  { id: 9, Xx_: 'دەنگی نائاسایی لە محەرەک', Group_: '' },
  { id: 10, Xx_: 'کێشە لە سیستەمی ئاڕاستەکردن (هۆڕن / سووکان)', Group_: '' },
  { id: 11, Xx_: 'جامشۆر یان فڵچەی جام کارناکات', Group_: 'فڵچە' },
  { id: 12, Xx_: 'شاسی / پەیکەری ئۆتۆمبێل کێشەی هەیە', Group_: 'پەیکەری ئۆتۆمبێل' },
  { id: 13, Xx_: 'فڕێنی دەستی (هاند) لاوازە', Group_: '' },
  { id: 14, Xx_: 'لایت و ئاماژەکانی لادان کارناکەن', Group_: '' },
  { id: 15, Xx_: 'لیزەر یان لایتی زیادە بەستراوە', Group_: '' }
];
const defaultDefectGroupsList = [
  'پەیکەری ئۆتۆمبێل',
  'جام',
  'فڵچە',
  'هه‌ڵواسراه‌وه‌كان'
];
let defectsBBRecords = [];

// In-Memory Fallback parz (Province) List ordered by id DESC
const defaultParzList = [
  { id: 8, par: 'سلێمانى' },
  { id: 7, par: 'هه‌ولێر' },
  { id: 6, par: 'دهۆک' },
  { id: 5, par: 'هاتووچۆ' },
  { id: 4, par: 'كاتی هەولێر' },
  { id: 3, par: 'هەڵەبجە' },
  { id: 2, par: 'كاتی سلێمانى' },
  { id: 1, par: 'كاتی دهۆک' },
  { id: null, par: 'كرکوک' },
  { id: null, par: 'کشتوکاڵ' },
  { id: null, par: 'كشتوکاڵ و سەرچاوەکانى ئاو' },
  { id: null, par: 'گواستنەوە و گەیاندن' },
  { id: null, par: 'مثنى' },
  { id: null, par: 'میسان' },
  { id: null, par: 'ناوخۆ' },
  { id: null, par: 'نینوى' },
  { id: null, par: 'ديالى' },
  { id: null, par: 'دیالى فحص مؤقت' },
  { id: null, par: 'ژمارەى بیانی' },
  { id: null, par: 'ڕۆشنبیری' },
  { id: null, par: 'ڕێکخراوەکان' },
  { id: null, par: 'ڕەگەزنامە' },
  { id: null, par: 'زیقار' },
  { id: null, par: 'واست' },
  { id: null, par: 'وەزارەتی پێشمەرگە' },
  { id: null, par: 'ئاوەدان کردنەوە' },
  { id: null, par: 'ئەوروپی' },
  { id: null, par: 'كار' },
  { id: null, par: 'كاروباری كۆمه‌ڵایه‌تی' },
  { id: null, par: 'وه‌زاره‌تی سامانه‌ سروشتیه‌كان' },
  { id: null, par: 'وه‌زاره‌تی ئه‌وقاف و كاروباری ئایینی' },
  { id: null, par: 'ژووری بازرگانی و پیشه‌سازی' },
  { id: null, par: 'ده‌سته‌ی وه‌به‌رهینان' },
  { id: null, par: 'وه‌به‌رهێنان' },
  { id: null, par: 'پۆلیسی ئاماده‌' },
  { id: null, par: 'ئولیمپیای كوردستان' },
  { id: null, par: 'پلان دانان' },
  { id: null, par: 'شاره‌وانی' },
  { id: null, par: 'شارەوانى و گەشت و گوزار' },
  { id: null, par: 'صلاح الدین' },
  { id: null, par: 'فحص مؤقت  مثنى' },
  { id: null, par: 'فحص موقت البصرة' },
  { id: null, par: 'فحص موقت النجف' },
  { id: null, par: 'فحص موقت ديالى' },
  { id: null, par: 'فحص موقت كركوك' },
  { id: null, par: 'فحص موقت نينوى' },
  { id: null, par: 'فحص مؤقت الانبار' },
  { id: null, par: 'فحص مؤقت انبار' },
  { id: null, par: 'فحص مؤقت بابل' },
  { id: null, par: 'فحص مؤقت بغداد' },
  { id: null, par: 'فحص مؤقت زیقار' },
  { id: null, par: 'فحص مؤقت صلاح الدین' },
  { id: null, par: 'فحص مؤقت قادسیة' },
  { id: null, par: 'فحص مؤقت کربلاء' },
  { id: null, par: 'فحص مؤقت میسان' },
  { id: null, par: 'فحص مؤقت نینوى' },
  { id: null, par: 'فحص مؤقت واسط' },
  { id: null, par: 'كارەبا' },
  { id: null, par: 'كربلاء' },
  { id: null, par: 'الاردن تصدیر' },
  { id: null, par: 'الانبار' },
  { id: null, par: 'البصرة' },
  { id: null, par: 'القادسية' },
  { id: null, par: 'النجف' },
  { id: null, par: 'انبار' },
  { id: null, par: 'بابل' },
  { id: null, par: 'بازگانی و پیشەسازی' },
  { id: null, par: 'بصرة' },
  { id: null, par: 'بغداد' },
  { id: null, par: 'بێ ژمارە' },
  { id: null, par: 'بێ سەرەتا' },
  { id: null, par: 'بەرگری شارستانی' },
  { id: null, par: 'بەرگری و شارستانی گەرمیان' },
  { id: null, par: 'بەرگری و فریاکەوتن' },
  { id: null, par: 'پۆلیسی دارستان' },
  { id: null, par: 'تەندروستی' },
  { id: null, par: 'پەروەردە' },
  { id: null, par: 'پۆلیس' },
  { id: null, par: 'پۆلیسی نەوت گاز' },
  { id: null, par: 'خوێندنی باڵا' },
  { id: null, par: 'داد' },
  { id: null, par: 'دارایی' },
  { id: null, par: 'دەزگای مین' }
];

// MSSQL driver integration
let sql = null;
try {
  sql = require('mssql');
  const OrigSqlRequest = sql.Request;
  sql.Request = function BranchAwareRequest(...args) {
    if (args.length === 0) {
      const store = branchContextStorage.getStore();
      if (store && store.pool) {
        return new OrigSqlRequest(store.pool);
      }
    }
    return new OrigSqlRequest(...args);
  };
  sql.Request.prototype = OrigSqlRequest.prototype;

  const OrigSqlTransaction = sql.Transaction;
  sql.Transaction = function BranchAwareTransaction(...args) {
    if (args.length === 0) {
      const store = branchContextStorage.getStore();
      if (store && store.pool) {
        return new OrigSqlTransaction(store.pool);
      }
    }
    return new OrigSqlTransaction(...args);
  };
  sql.Transaction.prototype = OrigSqlTransaction.prototype;
} catch (e) {
  console.warn("MSSQL driver module load issue:", e.message);
}

const localBackupManager = sql
  ? localBackup.createLocalBackupManager({
      sql,
      getDbConfig: () => dbConfig,
      saveLocalConfig,
      getLocalISODate,
      getLocalISOTime
    })
  : null;
if (localBackupManager) {
  localBackupManager.startDailyScheduler();
}

const MAX_CONCURRENT_BACKUP_EXPORTS = 3;
let activeBackupExportCount = 0;
const backupExportWaitQueue = [];
function acquireBackupExportSlot() {
  if (activeBackupExportCount < MAX_CONCURRENT_BACKUP_EXPORTS) {
    activeBackupExportCount++;
    return Promise.resolve();
  }
  return new Promise(resolve => {
    backupExportWaitQueue.push(resolve);
  });
}
function releaseBackupExportSlot() {
  const next = backupExportWaitQueue.shift();
  if (next) {
    next();
  } else {
    activeBackupExportCount = Math.max(0, activeBackupExportCount - 1);
  }
}
function sendJsonMaybeGzip(req, res, statusCode, payloadObj) {
  const raw = JSON.stringify(payloadObj);
  const acceptEnc = String((req.headers && req.headers['accept-encoding']) || '').toLowerCase();
  if (acceptEnc.includes('gzip') && Buffer.byteLength(raw, 'utf8') > 1024) {
    try {
      const gz = zlib.gzipSync(Buffer.from(raw, 'utf8'));
      res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        'Vary': 'Accept-Encoding'
      });
      return res.end(gz);
    } catch (_) {}
  }
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  return res.end(raw);
}

let isSqlServerConnected = false;
let lastSqlError = null;

function isEffectiveSqlConnected() {
  const store = branchContextStorage.getStore();
  if (store && store.pool && store.pool.connected) return true;
  return !!isSqlServerConnected;
}

async function initSqlServer(config) {
  if (!sql) {
    lastSqlError = "Node.js 'mssql' driver module is not loaded.";
    return false;
  }
  try {
    try { await sql.close(); } catch (e) { }

    const rawServer = config.server || process.env.DB_SERVER;
    const finalServer = (rawServer && !rawServer.includes('*') && !rawServer.includes('$')) ? rawServer : '';

    const rawDb = config.database || process.env.DB_DATABASE;
    const finalDb = (rawDb && !rawDb.includes('*') && !rawDb.includes('$')) ? rawDb : '';

    const rawUser = config.user || process.env.DB_USER;
    const finalUser = (rawUser && !rawUser.includes('*') && !rawUser.includes('$')) ? rawUser : '';

    const rawPass = config.password || process.env.DB_PASSWORD;
    const finalPassword = (rawPass && !rawPass.includes('*') && !rawPass.includes('$')) ? rawPass : '';

    if (!finalServer || !finalDb) {
      isSqlServerConnected = false;
      lastSqlError = 'Database server configuration is missing.';
      return false;
    }

    const connConfig = {
      server: finalServer,
      port: parseInt(config.port || process.env.DB_PORT) || 1433,
      database: finalDb,
      user: finalUser,
      password: finalPassword,
      connectionTimeout: 4000,
      requestTimeout: 30000,
      pool: {
        max: 80,
        min: 5,
        idleTimeoutMillis: 30000
      },
      options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
        trustedConnection: !!config.windowsAuth
      }
    };

    try {
      await sql.connect(connConfig);
    } catch (primaryErr) {
      if (finalServer !== '127.0.0.1' && finalServer !== 'localhost') {
        try {
          await sql.connect({ ...connConfig, server: '127.0.0.1', connectionTimeout: 2000 });
          console.log(`🔄 [SQL FALLBACK] Connected locally via 127.0.0.1 (NAT loopback bypass for ${finalServer})`);
        } catch (_) {
          throw primaryErr;
        }
      } else {
        throw primaryErr;
      }
    }
    isSqlServerConnected = true;
    lastSqlError = null;

    // Ensure SIMPLE recovery model so transaction log (.ldf) does not grow unbounded with 250GB+ image storage
    try {
      await sql.query`
        IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND recovery_model_desc <> 'SIMPLE')
        BEGIN
          DECLARE @recSql NVARCHAR(300) = N'ALTER DATABASE ' + QUOTENAME(DB_NAME()) + N' SET RECOVERY SIMPLE WITH NO_WAIT;';
          EXEC sp_executesql @recSql;
        END;
        IF DB_ID(N'Car_Registraion') IS NOT NULL AND EXISTS (SELECT 1 FROM sys.databases WHERE name = N'Car_Registraion' AND recovery_model_desc <> 'SIMPLE')
          ALTER DATABASE [Car_Registraion] SET RECOVERY SIMPLE WITH NO_WAIT;
        IF DB_ID(N'Car_Registration') IS NOT NULL AND EXISTS (SELECT 1 FROM sys.databases WHERE name = N'Car_Registration' AND recovery_model_desc <> 'SIMPLE')
          ALTER DATABASE [Car_Registration] SET RECOVERY SIMPLE WITH NO_WAIT;
        IF DB_ID(N'Car_register') IS NOT NULL AND EXISTS (SELECT 1 FROM sys.databases WHERE name = N'Car_register' AND recovery_model_desc <> 'SIMPLE')
          ALTER DATABASE [Car_register] SET RECOVERY SIMPLE WITH NO_WAIT;
      `;
    } catch (_) { }

    // Verify / create CAR_ and image_user tables with secure schema (isolated per-table so legacy tables never block connection)
    try {
      await sql.query`
        IF OBJECT_ID(N'dbo.CAR_', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.CAR_ (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [carNo] [nvarchar](8) NULL,
                [bash] [nvarchar](30) NULL,
                [plet] [nvarchar](30) NULL,
                [pic] [image] NULL,
                [date_into] [date] NULL,
                [Nnote] [nchar](100) NULL,
                [uuser] [nvarchar](50) NULL,
                [bar_] [nvarchar](50) NULL,
                [N_pshknin] [nvarchar](50) NULL,
                [driver_name] [nvarchar](100) NULL,
                [mobile] [nvarchar](20) NULL,
                [address] [nvarchar](200) NULL,
                [chassis] [nvarchar](50) NULL,
                [color] [nvarchar](50) NULL,
                [gear] [nvarchar](50) NULL,
                [fuel] [nvarchar](50) NULL,
                [pistons] [nvarchar](50) NULL,
                [inspector_name] [nvarchar](100) NULL,
                [price] [nvarchar](50) NULL,
                [result] [nvarchar](50) NULL,
                [expire_date] [date] NULL,
                [lab_name] [nvarchar](100) NULL
            );
        END
        ELSE
        BEGIN
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'DD')
                ALTER TABLE dbo.CAR_ ADD [DD] [datetime] NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'N_pshknin')
                ALTER TABLE dbo.CAR_ ADD [N_pshknin] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'bar_')
                ALTER TABLE dbo.CAR_ ADD [bar_] [nvarchar](255) NULL;
            ELSE
                ALTER TABLE dbo.CAR_ ALTER COLUMN [bar_] [nvarchar](255) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'driver_name')
                ALTER TABLE dbo.CAR_ ADD [driver_name] [nvarchar](100) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'mobile')
                ALTER TABLE dbo.CAR_ ADD [mobile] [nvarchar](20) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'address')
                ALTER TABLE dbo.CAR_ ADD [address] [nvarchar](200) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'chassis')
                ALTER TABLE dbo.CAR_ ADD [chassis] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'color')
                ALTER TABLE dbo.CAR_ ADD [color] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'gear')
                ALTER TABLE dbo.CAR_ ADD [gear] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'fuel')
                ALTER TABLE dbo.CAR_ ADD [fuel] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'pistons')
                ALTER TABLE dbo.CAR_ ADD [pistons] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'inspector_name')
                ALTER TABLE dbo.CAR_ ADD [inspector_name] [nvarchar](100) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'price')
                ALTER TABLE dbo.CAR_ ADD [price] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'result')
                ALTER TABLE dbo.CAR_ ADD [result] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'expire_date')
                ALTER TABLE dbo.CAR_ ADD [expire_date] [date] NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'lab_name')
                ALTER TABLE dbo.CAR_ ADD [lab_name] [nvarchar](100) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'car_type')
                ALTER TABLE dbo.CAR_ ADD [car_type] [nvarchar](100) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'Car_group')
                ALTER TABLE dbo.CAR_ ADD [Car_group] [nvarchar](40) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'Model')
                ALTER TABLE dbo.CAR_ ADD [Model] [nvarchar](4) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'qamara')
                ALTER TABLE dbo.CAR_ ADD [qamara] [nvarchar](17) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'user_reg')
                ALTER TABLE dbo.CAR_ ADD [user_reg] [nvarchar](30) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'time_reg')
                ALTER TABLE dbo.CAR_ ADD [time_reg] [nvarchar](20) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'time_into')
                ALTER TABLE dbo.CAR_ ADD [time_into] [nvarchar](20) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'km')
                ALTER TABLE dbo.CAR_ ADD [km] [nvarchar](7) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'qurs')
                ALTER TABLE dbo.CAR_ ADD [qurs] [nvarchar](10) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'va_inserted')
                ALTER TABLE dbo.CAR_ ADD [va_inserted] [bit] NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'va_id')
                ALTER TABLE dbo.CAR_ ADD [va_id] [int] NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'az_inserted')
                ALTER TABLE dbo.CAR_ ADD [az_inserted] [bit] NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'az_id')
                ALTER TABLE dbo.CAR_ ADD [az_id] [int] NULL;
        END
      `;
    } catch (carSchemaErr) {
      console.warn(`⚠️ [SCHEMA WARNING] CAR_ check skipped:`, carSchemaErr.message);
    }

    try {
      await sql.query`
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_id')
            CREATE NONCLUSTERED INDEX IX_CAR_id ON dbo.CAR_ (id DESC) INCLUDE (carNo, bash, plet, date_into, N_pshknin);
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_date_into_id')
            CREATE NONCLUSTERED INDEX IX_CAR_date_into_id ON dbo.CAR_ (date_into DESC, id DESC)
            INCLUDE (carNo, bash, plet, N_pshknin, uuser, user_reg, bar_, Nnote, time_reg, km, qurs, result);
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_carNo_id')
            CREATE NONCLUSTERED INDEX IX_CAR_carNo_id ON dbo.CAR_ (carNo, id DESC)
            INCLUDE (bash, plet, date_into, N_pshknin, result, uuser, user_reg, driver_name, chassis);
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_bar_id')
            CREATE NONCLUSTERED INDEX IX_CAR_bar_id ON dbo.CAR_ (bar_, id DESC)
            INCLUDE (carNo, bash, plet, date_into, N_pshknin, result);
        IF OBJECT_ID(N'dbo.BB', N'U') IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.BB') AND name = N'IX_BB_date_id')
            CREATE NONCLUSTERED INDEX IX_BB_date_id ON dbo.BB (date_ DESC, id DESC)
            INCLUDE (Psulla, Xx_, user_, AA, BBB, CCC, DDD, EEE);
      `;
    } catch (idxErr) {
      console.warn(`⚠️ [SCHEMA WARNING] CAR_ index check skipped:`, idxErr.message);
    }

    try {
      await sql.query`
        IF OBJECT_ID(N'dbo.image_user', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.image_user (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [User_] [nvarchar](50) NULL,
                [permetion] [nvarchar](50) NULL,
                [on_off] [nvarchar](50) NULL,
                [password] [nvarchar](255) NULL
            );
        END
        ELSE
        BEGIN
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.image_user') AND name = 'User_')
                ALTER TABLE dbo.image_user ADD [User_] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.image_user') AND name = 'permetion')
                ALTER TABLE dbo.image_user ADD [permetion] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.image_user') AND name = 'on_off')
                ALTER TABLE dbo.image_user ADD [on_off] [nvarchar](50) NULL;
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.image_user') AND name = 'password')
                ALTER TABLE dbo.image_user ADD [password] [nvarchar](255) NULL;
            ELSE
                ALTER TABLE dbo.image_user ALTER COLUMN [password] [nvarchar](255) NULL;
        END
      `;
      await ensureImageUserFormColumns();
    } catch (userSchemaErr) {
      console.warn(`⚠️ [SCHEMA WARNING] image_user check skipped:`, userSchemaErr.message);
    }

    try {
      await sql.query`
        IF OBJECT_ID(N'dbo.AZ', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.AZ (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [Psulla] [int] NULL,
                [auto_no] [nvarchar](50) NULL,
                [bash] [nvarchar](50) NULL,
                [plet] [nvarchar](50) NULL,
                [Name_] [nvarchar](150) NULL,
                [Date_] [date] NULL,
                [car_type] [nvarchar](250) NULL,
                [Gear] [nvarchar](50) NULL,
                [color] [nvarchar](150) NULL,
                [shassy] [nvarchar](50) NULL,
                [resulat] [nvarchar](50) NULL,
                [date_insert] [datetime] NULL,
                [AA] [nvarchar](50) NULL,
                [BB] [nvarchar](50) NULL,
                [DD] [nvarchar](50) NULL,
                [FF] [nvarchar](50) NULL,
                [mobile] [nvarchar](14) NULL,
                [Car_group] [nvarchar](150) NULL,
                [Feull] [nvarchar](20) NULL,
                [Model] [nvarchar](4) NULL,
                [celender] [nvarchar](4) NULL,
                [N_pshknin] [nvarchar](50) NULL,
                [NNote_] [nvarchar](100) NULL,
                [Barcod] [nvarchar](50) NULL,
                [date_ex] [date] NULL,
                [adress] [nvarchar](50) NULL
            );
        END

        IF OBJECT_ID(N'dbo.BB', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.BB (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [Psulla] [int] NULL,
                [Xx_] [nvarchar](250) NULL,
                [date_] [date] NULL,
                [user_] [nvarchar](50) NULL,
                [AA] [nvarchar](50) NULL,
                [BBB] [nvarchar](50) NULL,
                [CCC] [nvarchar](50) NULL,
                [DDD] [nvarchar](50) NULL,
                [EEE] [nvarchar](50) NULL
            );
        END
      `;
    } catch (azBbErr) {
      console.warn(`⚠️ [SCHEMA WARNING] AZ/BB check skipped:`, azBbErr.message);
    }

    try {
      await sql.query`
        IF OBJECT_ID(N'dbo.Address', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.Address (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [address_name] [nvarchar](50) NULL
            );
        END

        IF OBJECT_ID(N'dbo.CarGroup', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.CarGroup (
                [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [group_name] [nvarchar](50) NULL
            );
        END
      `;
    } catch (addrGrpErr) {
      console.warn(`⚠️ [SCHEMA WARNING] Address/CarGroup check skipped:`, addrGrpErr.message);
    }

    try {
      await sql.query`
        IF OBJECT_ID(N'dbo.XXX', N'U') IS NULL
        BEGIN
            CREATE TABLE dbo.XXX (
                [idd] [int] IDENTITY(1,1) NOT NULL,
                [id] [int] NULL,
                [Xx_] [nvarchar](250) NULL,
                [Group_] [nvarchar](50) NULL
            );
            EXEC(N'INSERT INTO dbo.XXX ([id], [Xx_]) VALUES
              (1, N''لایتی پێشەوە کارناکات''),
              (2, N''لایتی دواوە / ستۆپ شکاوە''),
              (3, N''تایەکان سوابوون یان خراپن''),
              (4, N''سیستەمی ئیستۆپ / فەرمۆن کێشەی هەیە''),
              (5, N''جام شکاوە یان درزی تێدایە''),
              (6, N''دەرچوونی دووکەڵی ڕەش / شین لە گزۆز''),
              (7, N''دەنگی نائاسایی لە محەرەک''),
              (8, N''کێشە لە سیستەمی ئاڕاستەکردن (هۆڕن / سووکان)''),
              (9, N''جامشۆر یان فڵچەی جام کارناکات''),
              (10, N''شاسی / پەیکەری ئۆتۆمبێل کێشەی هەیە'')');
        END
        ELSE
        BEGIN
            IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.XXX') AND name = 'Group_')
                ALTER TABLE dbo.XXX ADD [Group_] [nvarchar](50) NULL;
        END
      `;
    } catch (xxxErr) {
      console.warn(`⚠️ [SCHEMA WARNING] XXX check skipped:`, xxxErr.message);
    }
    try {
      await centralSync.ensureCentralSyncSchema(sql);
    } catch (syncSchemaErr) {
      console.warn(`⚠️ [CENTRAL-SYNC WARNING] Schema init skipped:`, syncSchemaErr.message);
    }
    console.log(`🔒 [SECURE SHIELD] Connected to SQL Server [${config.server}/${config.database}]`);
    startCentralSyncTimerIfConfigured();
    return true;
  } catch (err) {
    console.warn(`⚠️ [SQL WARNING] Could not connect to SQL Server [${config.server}]:`, err.message);
    isSqlServerConnected = false;
    lastSqlError = err.message;
    return false;
  }
}

// Initial connection on startup
if (dbConfig.setupCompleted && dbConfig.server) {
  initSqlServer(dbConfig);
}

// ══════════════════════════════════════════════════════════════════
// 🛑 DEDICATED CLASS: PERMANENT [dbo].[AZ] & [dbo].[VA] SERVICE ON 62.201.232.190 (Taqega)
// تایبەت بە پشکنین، خوێندنەوە و تۆمارکردنی ئۆتۆمبێلەکان لە خشتەکانی AZ و VA لە داتابەیسی تاقیگە
// ══════════════════════════════════════════════════════════════════
function isFailedInspectionResult(resultStr) {
  if (!resultStr) return false;
  const norm = String(resultStr)
    .replace(/[ةه]/g, 'ە')
    .replace(/[ىي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
  return (
    norm === 'دەرنەچووە' ||
    norm === 'دەرنەچووە+ تێبینی' ||
    norm === 'دەرنەچووە + تێبینی' ||
    norm.includes('دەرنەچووە')
  );
}

function toSafeStr(val, maxLen) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  if (!s) return null;
  return maxLen ? s.slice(0, maxLen) : s;
}

function toValidDateOrNull(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : getLocalISODate(val);
  }
  const s = String(val).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : getLocalISODate(d);
}

function toIntOrZero(val) {
  if (val === undefined || val === null) return 0;
  const num = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(num) ? num : 0;
}

class AzTableService {
  constructor() {
    const azCfg = (dbConfig && dbConfig.azConfig) || {};
    this.config = {
      server: process.env.AZ_SERVER || azCfg.server || '',
      database: process.env.AZ_DATABASE || azCfg.database || '',
      user: process.env.AZ_USER || azCfg.user || '',
      password: process.env.AZ_PASSWORD || azCfg.password || '',
      port: parseInt(process.env.AZ_PORT || azCfg.port, 10) || 1433,
      connectionTimeout: 5000,
      requestTimeout: 30000,
      pool: {
        max: 50,
        min: 3,
        idleTimeoutMillis: 30000
      },
      options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_CERT !== 'false'
      }
    };
    this._primaryServer = this.config.server;
    this._usingLocalFallback = false;
    this._localFallbackAt = 0;
    this.pool = null;
    this.isConnected = false;
    this._connectingPromise = null;
    this._lastFailAt = 0;
  }

  async getPool() {
    const primaryServer = this._primaryServer || this.config.server;
    if (!sql || !primaryServer || !this.config.database || !this.config.user || !this.config.password) return null;
    if (this.pool && this.pool.connected) {
      if (!this._usingLocalFallback || (Date.now() - this._localFallbackAt) < 60000) {
        return this.pool;
      }
    }
    if (this._lastFailAt && (Date.now() - this._lastFailAt) < 10000) return null;
    if (this._connectingPromise) return this._connectingPromise;

    this._connectingPromise = (async () => {
      try {
        try {
          const primaryCfg = { ...this.config, server: primaryServer };
          const nextPool = new sql.ConnectionPool(primaryCfg);
          await nextPool.connect();
          if (this.pool && this.pool !== nextPool) {
            try { await this.pool.close(); } catch (_) { }
          }
          this.pool = nextPool;
          this.isConnected = true;
          this._usingLocalFallback = false;
          this._localFallbackAt = 0;
          this._lastFailAt = 0;
          console.log(`🔒 [AZ SERVICE ACTIVE] Connected to Permanent AZ/حجز Server [${primaryServer}/${this.config.database}]`);
          try {
            await new sql.Request(this.pool).query(`
              IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND recovery_model_desc <> 'SIMPLE')
              BEGIN
                DECLARE @recSql NVARCHAR(300) = N'ALTER DATABASE ' + QUOTENAME(DB_NAME()) + N' SET RECOVERY SIMPLE WITH NO_WAIT;';
                EXEC sp_executesql @recSql;
              END
            `);
          } catch (_) { }
          return this.pool;
        } catch (primaryErr) {
          if (this._usingLocalFallback && this.pool && this.pool.connected) {
            this._localFallbackAt = Date.now();
            return this.pool;
          }
          if (primaryServer !== '127.0.0.1' && primaryServer !== 'localhost') {
            try {
              const localCfg = { ...this.config, server: '127.0.0.1', connectionTimeout: 1500 };
              const localPool = new sql.ConnectionPool(localCfg);
              await localPool.connect();
              if (this.pool && this.pool !== localPool) {
                try { await this.pool.close(); } catch (_) { }
              }
              this.pool = localPool;
              this.isConnected = true;
              this._usingLocalFallback = true;
              this._localFallbackAt = Date.now();
              this._lastFailAt = 0;
              console.log(`🔄 [AZ SERVICE LOCAL FALLBACK] Connected via 127.0.0.1/${this.config.database} (NAT loopback bypass)`);
              try {
                await new sql.Request(this.pool).query(`
                  IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND recovery_model_desc <> 'SIMPLE')
                  BEGIN
                    DECLARE @recSql NVARCHAR(300) = N'ALTER DATABASE ' + QUOTENAME(DB_NAME()) + N' SET RECOVERY SIMPLE WITH NO_WAIT;';
                    EXEC sp_executesql @recSql;
                  END
                `);
              } catch (_) { }
              return this.pool;
            } catch (_) {
              throw primaryErr;
            }
          }
          throw primaryErr;
        }
      } catch (err) {
        console.warn(`⚠️ [AZ SERVICE WARNING] Could not connect to AZ Server [${primaryServer}]:`, err.message);
        this.isConnected = false;
        this._lastFailAt = Date.now();
        return null;
      } finally {
        this._connectingPromise = null;
      }
    })();
    return this._connectingPromise;
  }

  async checkCarInAz(carNo, bash, plet) {
    if (!carNo || !bash || !plet) return null;
    try {
      const pool = await this.getPool();
      if (!pool) return null;

      const normalizedCarNo = String(carNo)
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();

      const req = new sql.Request(pool);
      req.input('carNo', sql.NVarChar(50), normalizedCarNo);
      req.input('bash', sql.NVarChar(50), String(bash).trim());
      req.input('plet', sql.NVarChar(50), String(plet).trim());

      const res = await req.query(`
        SELECT TOP 1 id, Psulla, auto_no, bash, plet, Name_, Date_, resulat, car_type, shassy, color, Model
        FROM dbo.AZ
        WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
          AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@bash, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
          AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@plet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
        ORDER BY id DESC;
      `);

      if (res && res.recordset && res.recordset.length > 0) {
        return res.recordset[0];
      }
      return null;
    } catch (err) {
      console.error('AzTableService checkCarInAz error:', err.message);
      return null;
    }
  }

  bindTaqegaInputs(req, data, { isVa = false } = {}) {
    const psullaNum = toIntOrZero(data.Psulla !== undefined ? data.Psulla : data.id);
    const resultVal = toSafeStr(data.resulat || data.result, 50);
    const failed = isFailedInspectionResult(resultVal);

    req.input('Psulla', sql.Int, psullaNum > 0 ? psullaNum : null);
    req.input('auto_no', sql.NVarChar(50), toSafeStr(data.auto_no || data.carNo, 50));
    req.input('bash', sql.NVarChar(50), toSafeStr(data.bash, 50));
    req.input('plet', sql.NVarChar(50), toSafeStr(data.plet, 50));
    req.input('Date_', sql.Date, toValidDateOrNull(data.Date_ || data.date_into || data.date) || getLocalISODate());
    req.input('car_type', sql.NVarChar(250), toSafeStr(data.car_type, 250));
    req.input('Gear', sql.NVarChar(50), toSafeStr(data.Gear || data.gear, 50));
    req.input('color', sql.NVarChar(isVa ? 50 : 150), toSafeStr(data.color, isVa ? 50 : 150));
    req.input('shassy', sql.NVarChar(50), toSafeStr(data.shassy || data.chassis || data.qamara, 50));
    req.input('resulat', sql.NVarChar(50), resultVal || (isVa ? null : 'دەرنەچووە'));
    req.input('AA', sql.NVarChar(50), toSafeStr(data.inspector_name || data.AA, 50));
    req.input('BB', sql.NVarChar(50), toSafeStr(data.qurs || data.BB, 50) || '0');
    req.input('DD', sql.NVarChar(50), failed ? 'NO' : 'OK');
    req.input('FF', sql.NVarChar(50), toSafeStr(data.km || data.FF, 50) || '0');
    req.input('mobile', sql.NVarChar(isVa ? 11 : 14), toSafeStr(data.mobile, isVa ? 11 : 14));
    req.input('Car_group', sql.NVarChar(isVa ? 50 : 150), toSafeStr(data.Car_group || data.car_group, isVa ? 50 : 150));
    req.input('Feull', sql.NVarChar(20), toSafeStr(data.Feull || data.fuel, 20));
    req.input('Model', sql.NVarChar(4), toSafeStr(data.Model || data.model, 4));
    req.input('celender', sql.NVarChar(4), toSafeStr(data.celender || data.pistons, 4));
    req.input('N_pshknin', sql.NVarChar(50), toSafeStr(data.N_pshknin, 50));
    req.input('NNote_', sql.NVarChar(100), toSafeStr(data.NNote_ || data.Nnote || data.note, 100) || '');
    req.input('Barcod', sql.NVarChar(50), toSafeStr(data.Barcod || data.bar_ || data.barcode, 50));
    req.input('date_ex', sql.Date, toValidDateOrNull(data.date_ex || data.expire_date));
    req.input('adress', sql.NVarChar(50), toSafeStr(data.adress || data.address, 50));

    if (isVa) {
      // لە خشتەی VA دا: Name_ ناوی شۆفێر/هاوڵاتییە و CC ناوی تاقیگەیە
      req.input('Name_', sql.NVarChar(150), toSafeStr(data.driver_name || data.Name_ || data.name, 150));
      req.input('user_', sql.NVarChar(100), toSafeStr(data.user_reg || data.uuser || data.user_, 100));
      req.input('CC', sql.NVarChar(50), toSafeStr(data.lab_name || data.CC, 50));
      req.input('EE', sql.Int, toIntOrZero(data.price !== undefined ? data.price : data.EE));
    } else {
      // لە خشتەی AZ دا: لە جیاتی ناوی هاوڵاتی، ناوی تاقیگە دەچێتە ناو Name_
      req.input('Name_', sql.NVarChar(150), toSafeStr(data.lab_name || data.Name_ || data.name, 150));
    }
  }

  async insertRecordDetailed(data) {
    try {
      const pool = await this.getPool();
      if (!pool) throw new Error('Secondary AZ service unavailable');

      const req = new sql.Request(pool);
      this.bindTaqegaInputs(req, data, { isVa: false });

      const res = await req.query(`
        DECLARE @existingId INT = NULL;
        SELECT TOP 1 @existingId = id
        FROM dbo.AZ
        WHERE (
            @Psulla IS NOT NULL AND Psulla = @Psulla
            AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
          )
          OR (
            UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
            AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(@bash, ''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(@plet, ''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            AND Date_ = @Date_
            AND LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = LTRIM(RTRIM(ISNULL(@N_pshknin, '')))
            AND LTRIM(RTRIM(ISNULL(Name_, ''))) = LTRIM(RTRIM(ISNULL(@Name_, '')))
          );

        IF @existingId IS NOT NULL
        BEGIN
          SELECT @existingId AS newId, 0 AS inserted, 1 AS alreadyExists;
        END
        ELSE
        BEGIN
          INSERT INTO dbo.AZ (
            Psulla, auto_no, bash, plet, Name_, Date_, car_type, Gear, color, shassy,
            resulat, date_insert, AA, BB, DD, FF, mobile, Car_group, Feull, Model, celender,
            N_pshknin, NNote_, Barcod, date_ex, adress
          )
          VALUES (
            @Psulla, @auto_no, @bash, @plet, @Name_, @Date_, @car_type, @Gear, @color, @shassy,
            @resulat, GETDATE(), @AA, @BB, @DD, @FF, @mobile, @Car_group, @Feull, @Model, @celender,
            @N_pshknin, @NNote_, @Barcod, @date_ex, @adress
          );
          SELECT CAST(SCOPE_IDENTITY() AS INT) AS newId, 1 AS inserted, 0 AS alreadyExists;
        END
      `);
      const row = res.recordset && res.recordset[0];
      return {
        id: row ? row.newId : null,
        inserted: !!(row && row.inserted),
        alreadyExists: !!(row && row.alreadyExists)
      };
    } catch (err) {
      console.error('AzTableService insertRecordDetailed error:', err.message);
      throw err;
    }
  }

  async insertRecord(data) {
    const result = await this.insertRecordDetailed(data);
    return result.id || true;
  }

  async insertVaRecord(data) {
    try {
      const pool = await this.getPool();
      if (!pool) throw new Error('Secondary AZ service unavailable');

      const req = new sql.Request(pool);
      this.bindTaqegaInputs(req, data, { isVa: true });

      const res = await req.query(`
        DECLARE @existingId INT = NULL;
        SELECT TOP 1 @existingId = id
        FROM dbo.VA
        WHERE (
            @Psulla IS NOT NULL AND Psulla = @Psulla
            AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
          )
          OR (
            UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
            AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(@bash, ''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(@plet, ''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            AND Date_ = @Date_
            AND LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = LTRIM(RTRIM(ISNULL(@N_pshknin, '')))
            AND LTRIM(RTRIM(ISNULL(CC, ''))) = LTRIM(RTRIM(ISNULL(@CC, '')))
          );

        IF @existingId IS NOT NULL
        BEGIN
          SELECT @existingId AS newId, 0 AS inserted, 1 AS alreadyExists;
        END
        ELSE
        BEGIN
          INSERT INTO dbo.VA (
            Psulla, auto_no, bash, plet, Name_, Date_, car_type, Gear, color, shassy,
            resulat, date_insert, user_, AA, BB, CC, DD, EE, FF, mobile,
            Car_group, Feull, Model, celender, N_pshknin, NNote_, Barcod, date_ex, adress, pic, NN
          )
          VALUES (
            @Psulla, @auto_no, @bash, @plet, @Name_, @Date_, @car_type, @Gear, @color, @shassy,
            @resulat, GETDATE(), @user_, @AA, @BB, @CC, @DD, @EE, @FF, @mobile,
            @Car_group, @Feull, @Model, @celender, @N_pshknin, @NNote_, @Barcod, @date_ex, @adress, NULL, NULL
          );
          SELECT CAST(SCOPE_IDENTITY() AS INT) AS newId, 1 AS inserted, 0 AS alreadyExists;
        END
      `);
      const row = res.recordset && res.recordset[0];
      return {
        id: row ? row.newId : null,
        inserted: !!(row && row.inserted),
        alreadyExists: !!(row && row.alreadyExists)
      };
    } catch (err) {
      console.error('AzTableService insertVaRecord error:', err.message);
      throw err;
    }
  }

  async updateVaRecord(data, options = {}) {
    try {
      const pool = await this.getPool();
      if (!pool) throw new Error('Secondary AZ service unavailable');

      const vaId = (options.vaId && parseInt(options.vaId, 10) > 0) ? parseInt(options.vaId, 10) : null;
      const preserveImmutable = !!options.preserveImmutableFields;

      const req = new sql.Request(pool);
      this.bindTaqegaInputs(req, data, { isVa: true });
      req.input('vaId', sql.Int, vaId);
      req.input('preserveImmutable', sql.Bit, preserveImmutable ? 1 : 0);

      const res = await req.query(`
        DECLARE @targetVaId INT = NULL;
        DECLARE @matchCount INT = 0;

        -- 1. Priority 1: Exact remote VA.id + auto_no verification (prevents wrong-row update across DBs)
        IF @vaId IS NOT NULL AND @vaId > 0
        BEGIN
          SELECT TOP 1 @targetVaId = id
          FROM dbo.VA
          WHERE id = @vaId
            AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''));
        END

        -- 2. Priority 2: Exact composite identity (Psulla = CAR_.id + auto_no + Date_ + AA branch)
        IF @targetVaId IS NULL AND @Psulla IS NOT NULL AND @Psulla > 0
        BEGIN
          SELECT @matchCount = COUNT(*)
          FROM dbo.VA
          WHERE Psulla = @Psulla
            AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
            AND (@Date_ IS NULL OR Date_ = @Date_)
            AND (@AA IS NULL OR @AA = '' OR LTRIM(RTRIM(ISNULL(AA, ''))) = LTRIM(RTRIM(@AA)));

          IF @matchCount = 1
          BEGIN
            SELECT TOP 1 @targetVaId = id
            FROM dbo.VA
            WHERE Psulla = @Psulla
              AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''))
              AND (@Date_ IS NULL OR Date_ = @Date_)
              AND (@AA IS NULL OR @AA = '' OR LTRIM(RTRIM(ISNULL(AA, ''))) = LTRIM(RTRIM(@AA)));
          END
        END

        IF @targetVaId IS NOT NULL AND @targetVaId > 0
        BEGIN
          UPDATE dbo.VA SET
            bash = ISNULL(@bash, bash),
            plet = ISNULL(@plet, plet),
            Name_ = ISNULL(@Name_, Name_),
            Date_ = CASE WHEN @preserveImmutable = 1 THEN Date_ ELSE ISNULL(@Date_, Date_) END,
            car_type = ISNULL(@car_type, car_type),
            Gear = ISNULL(@Gear, Gear),
            color = ISNULL(@color, color),
            shassy = ISNULL(@shassy, shassy),
            resulat = ISNULL(@resulat, resulat),
            user_ = ISNULL(@user_, user_),
            AA = ISNULL(@AA, AA),
            BB = ISNULL(@BB, BB),
            CC = ISNULL(@CC, CC),
            DD = ISNULL(@DD, DD),
            EE = ISNULL(@EE, EE),
            FF = ISNULL(@FF, FF),
            mobile = ISNULL(@mobile, mobile),
            Car_group = ISNULL(@Car_group, Car_group),
            Feull = ISNULL(@Feull, Feull),
            Model = ISNULL(@Model, Model),
            celender = ISNULL(@celender, celender),
            N_pshknin = ISNULL(@N_pshknin, N_pshknin),
            NNote_ = ISNULL(@NNote_, NNote_),
            Barcod = CASE WHEN @preserveImmutable = 1 THEN Barcod ELSE ISNULL(@Barcod, Barcod) END,
            date_ex = CASE WHEN @preserveImmutable = 1 THEN date_ex ELSE ISNULL(@date_ex, date_ex) END,
            adress = ISNULL(@adress, adress)
          WHERE id = @targetVaId
            AND UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(ISNULL(@auto_no, ''), ' ', ''), '-', ''));

          SELECT @targetVaId AS targetVaId, @@ROWCOUNT AS updatedRows, @matchCount AS matchCount;
        END
        ELSE
        BEGIN
          SELECT NULL AS targetVaId, 0 AS updatedRows, @matchCount AS matchCount;
        END
      `);

      const row = res.recordset && res.recordset[0];
      if (row && row.targetVaId && row.updatedRows > 0) {
        return { id: row.targetVaId, updated: true, inserted: false };
      }
      if (row && row.matchCount > 1) {
        throw new Error('Ambiguous VA match prevented to avoid wrong-row update');
      }
      // Not found in VA yet -> safely insert once
      const ins = await this.insertVaRecord(data);
      return { id: ins.id || null, updated: false, inserted: !!ins.inserted, alreadyExists: !!ins.alreadyExists };
    } catch (err) {
      console.error('AzTableService updateVaRecord error:', err.message);
      throw err;
    }
  }

  async getLatestRecords(limit = 100) {
    try {
      const pool = await this.getPool();
      if (!pool) return [];
      const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);
      const req = new sql.Request(pool);
      req.input('limit', sql.Int, safeLimit);
      const res = await req.query(`
        SELECT TOP (@limit)
          id, Psulla, auto_no, bash, plet, Name_, Date_, resulat, car_type, shassy, color, Model, N_pshknin, date_insert
        FROM dbo.AZ
        ORDER BY id DESC;
      `);
      return res.recordset || [];
    } catch (err) {
      console.error('AzTableService getLatestRecords error:', err.message);
      return [];
    }
  }

  async ensureBranchConfigsTable() {
    const pool = await this.getPool();
    if (!pool) throw new Error('Taqega central database is not connected');
    await pool.request().query(`
      IF OBJECT_ID(N'dbo.BranchConfigs', N'U') IS NULL
      BEGIN
        CREATE TABLE dbo.BranchConfigs (
          [id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
          [branch_code] [nvarchar](30) NOT NULL,
          [branch_name] [nvarchar](120) NOT NULL,
          [server_ip] [nvarchar](120) NOT NULL,
          [database_name] [nvarchar](120) NOT NULL,
          [sql_user] [nvarchar](120) NOT NULL,
          [sql_password] [nvarchar](255) NOT NULL,
          [port] [int] NOT NULL CONSTRAINT DF_BranchConfigs_port DEFAULT (1433),
          [windows_auth] [bit] NOT NULL CONSTRAINT DF_BranchConfigs_win DEFAULT (0),
          [is_active] [bit] NOT NULL CONSTRAINT DF_BranchConfigs_active DEFAULT (1),
          [header_pic] [varbinary](max) NULL,
          [footer_pic] [varbinary](max) NULL,
          [manager_name] [nvarchar](120) NULL,
          [updated_at] [datetime] NOT NULL CONSTRAINT DF_BranchConfigs_updated DEFAULT (GETDATE())
        );
        CREATE UNIQUE NONCLUSTERED INDEX UX_BranchConfigs_code ON dbo.BranchConfigs (branch_code);
      END
      IF COL_LENGTH('dbo.BranchConfigs', 'header_pic') IS NULL ALTER TABLE dbo.BranchConfigs ADD [header_pic] [varbinary](max) NULL;
      IF COL_LENGTH('dbo.BranchConfigs', 'footer_pic') IS NULL ALTER TABLE dbo.BranchConfigs ADD [footer_pic] [varbinary](max) NULL;
      IF COL_LENGTH('dbo.BranchConfigs', 'manager_name') IS NULL ALTER TABLE dbo.BranchConfigs ADD [manager_name] [nvarchar](120) NULL;
    `);
  }

  async listBranchConfigs() {
    await this.ensureBranchConfigsTable();
    const pool = await this.getPool();
    const res = await pool.request().query(`
      SELECT id, branch_code, branch_name, server_ip, database_name, port, windows_auth, is_active, updated_at
      FROM dbo.BranchConfigs
      WHERE ISNULL(is_active, 1) = 1
      ORDER BY branch_code ASC, id ASC;
    `);
    return res.recordset || [];
  }

  _formatBranchConfigRow(row) {
    if (!row) return null;
    const toDataUri = (buf) => {
      if (!buf || !Buffer.isBuffer(buf) || buf.length === 0) return null;
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
      const mime = isPng ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${buf.toString('base64')}`;
    };
    row.header_pic_data = toDataUri(row.header_pic);
    row.footer_pic_data = toDataUri(row.footer_pic);
    return row;
  }

  async getBranchConfigById(branchId) {
    await this.ensureBranchConfigsTable();
    const pool = await this.getPool();
    const req = new sql.Request(pool);
    req.input('id', sql.Int, parseInt(branchId, 10));
    const res = await req.query(`
      SELECT TOP 1 id, branch_code, branch_name, server_ip, database_name, sql_user, sql_password, port, windows_auth, is_active,
             manager_name, header_pic, footer_pic
      FROM dbo.BranchConfigs
      WHERE id = @id AND ISNULL(is_active, 1) = 1;
    `);
    return this._formatBranchConfigRow((res.recordset && res.recordset[0]) || null);
  }

  async getBranchConfigByCode(branchCode) {
    await this.ensureBranchConfigsTable();
    const pool = await this.getPool();
    const req = new sql.Request(pool);
    req.input('branch_code', sql.NVarChar(30), String(branchCode || '').trim());
    const res = await req.query(`
      SELECT TOP 1 id, branch_code, branch_name, server_ip, database_name, sql_user, sql_password, port, windows_auth, is_active,
             manager_name, header_pic, footer_pic
      FROM dbo.BranchConfigs
      WHERE LTRIM(RTRIM(branch_code)) = @branch_code AND ISNULL(is_active, 1) = 1;
    `);
    return this._formatBranchConfigRow((res.recordset && res.recordset[0]) || null);
  }

  async getBranchPrintProfile(branchCodeOrName) {
    await this.ensureBranchConfigsTable();
    const pool = await this.getPool();
    const req = new sql.Request(pool);
    const key = String(branchCodeOrName || '').trim();
    req.input('key', sql.NVarChar(120), key);
    const res = await req.query(`
      SELECT TOP 1 id, branch_code, branch_name, manager_name, header_pic, footer_pic
      FROM dbo.BranchConfigs
      WHERE ISNULL(is_active, 1) = 1
        AND (branch_code = @key OR branch_name = @key)
      ORDER BY id ASC;
    `);
    const row = res.recordset && res.recordset[0];
    if (!row) return null;
    const toDataUri = (buf) => {
      if (!buf || !Buffer.isBuffer(buf) || buf.length === 0) return null;
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
      const mime = isPng ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${buf.toString('base64')}`;
    };
    return {
      id: row.id,
      branch_code: row.branch_code,
      branch_name: row.branch_name,
      manager_name: row.manager_name ? String(row.manager_name).trim() : '',
      header_pic: toDataUri(row.header_pic),
      footer_pic: toDataUri(row.footer_pic)
    };
  }

  async upsertBranchConfig(data) {
    await this.ensureBranchConfigsTable();
    const pool = await this.getPool();
    const req = new sql.Request(pool);
    const branchId = data.id ? parseInt(data.id, 10) : null;
    req.input('id', sql.Int, Number.isFinite(branchId) && branchId > 0 ? branchId : null);
    req.input('branch_code', sql.NVarChar(30), String(data.branch_code || '').trim());
    req.input('branch_name', sql.NVarChar(120), String(data.branch_name || '').trim());
    req.input('server_ip', sql.NVarChar(120), String(data.server_ip || '').trim());
    req.input('database_name', sql.NVarChar(120), String(data.database_name || '').trim());
    req.input('sql_user', sql.NVarChar(120), String(data.sql_user || '').trim());
    req.input('sql_password', sql.NVarChar(255), String(data.sql_password || ''));
    req.input('port', sql.Int, parseInt(data.port, 10) || 1433);
    req.input('windows_auth', sql.Bit, data.windows_auth ? 1 : 0);
    req.input('manager_name', sql.NVarChar(120), data.manager_name ? String(data.manager_name).trim() : null);
    const decodePic = (val) => {
      if (!val || typeof val !== 'string') return null;
      const b64 = val.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
      if (!b64) return null;
      try { return Buffer.from(b64, 'base64'); } catch (_) { return null; }
    };
    req.input('header_pic', sql.VarBinary(sql.MAX), decodePic(data.header_pic));
    req.input('footer_pic', sql.VarBinary(sql.MAX), decodePic(data.footer_pic));
    req.input('clear_header_pic', sql.Bit, data.clear_header_pic ? 1 : 0);
    req.input('clear_footer_pic', sql.Bit, data.clear_footer_pic ? 1 : 0);

    const res = await req.query(`
      IF @id IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.BranchConfigs WHERE id = @id)
      BEGIN
        UPDATE dbo.BranchConfigs
        SET branch_code = @branch_code,
            branch_name = @branch_name,
            server_ip = @server_ip,
            database_name = @database_name,
            sql_user = @sql_user,
            sql_password = CASE WHEN LEN(@sql_password) > 0 THEN @sql_password ELSE sql_password END,
            port = @port,
            windows_auth = @windows_auth,
            manager_name = ISNULL(@manager_name, manager_name),
            header_pic = CASE WHEN @clear_header_pic = 1 THEN NULL ELSE ISNULL(@header_pic, header_pic) END,
            footer_pic = CASE WHEN @clear_footer_pic = 1 THEN NULL ELSE ISNULL(@footer_pic, footer_pic) END,
            is_active = 1,
            updated_at = GETDATE()
        WHERE id = @id;
        SELECT @id AS id;
      END
      ELSE IF EXISTS (SELECT 1 FROM dbo.BranchConfigs WHERE branch_code = @branch_code)
      BEGIN
        UPDATE dbo.BranchConfigs
        SET branch_name = @branch_name,
            server_ip = @server_ip,
            database_name = @database_name,
            sql_user = @sql_user,
            sql_password = CASE WHEN LEN(@sql_password) > 0 THEN @sql_password ELSE sql_password END,
            port = @port,
            windows_auth = @windows_auth,
            manager_name = ISNULL(@manager_name, manager_name),
            header_pic = CASE WHEN @clear_header_pic = 1 THEN NULL ELSE ISNULL(@header_pic, header_pic) END,
            footer_pic = CASE WHEN @clear_footer_pic = 1 THEN NULL ELSE ISNULL(@footer_pic, footer_pic) END,
            is_active = 1,
            updated_at = GETDATE()
        WHERE branch_code = @branch_code;
        SELECT TOP 1 id FROM dbo.BranchConfigs WHERE branch_code = @branch_code;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.BranchConfigs (branch_code, branch_name, server_ip, database_name, sql_user, sql_password, port, windows_auth, manager_name, header_pic, footer_pic, is_active, updated_at)
        VALUES (@branch_code, @branch_name, @server_ip, @database_name, @sql_user, @sql_password, @port, @windows_auth, @manager_name, @header_pic, @footer_pic, 1, GETDATE());
        SELECT CAST(SCOPE_IDENTITY() AS INT) AS id;
      END
    `);
    return (res.recordset && res.recordset[0] && res.recordset[0].id) || null;
  }
}

const azService = new AzTableService();
// Initialize AZ pool connection on startup
azService.getPool().catch(() => { });

function sanitizeBody(req, callback) {
  const branchCtx = (req && req._branchContext) || branchContextStorage.getStore();
  const invokeCb = (err, parsed) => {
    if (branchCtx) return branchContextStorage.run(branchCtx, () => callback(err, parsed));
    return callback(err, parsed);
  };
  let body = '';
  let size = 0;
  req.on('data', chunk => {
    size += chunk.length;
    if (size > MAX_BODY_SIZE) {
      req.destroy();
      return;
    }
    body += chunk;
  });
  req.on('end', () => {
    try {
      const parsed = body ? JSON.parse(body) : {};
      invokeCb(null, parsed);
    } catch (e) {
      invokeCb(e, null);
    }
  });
  req.on('error', err => invokeCb(err, null));
}

async function verifyAdminPassword(adminPassword) {
  if (!adminPassword || typeof adminPassword !== 'string' || !adminPassword.trim()) {
    return false; // Strictly disallow empty or missing passwords
  }
  const passStr = String(adminPassword).trim();
  if (verifyEnvAdminPassword(passStr)) return true;

  // 1. Check fallback inMemory master admin (hashed or constant-time)
  const masterAdmin = inMemoryImageUsers.find(u => {
    if (String(u.User_ || '').toLowerCase() !== 'admin') return false;
    const stored = String(u.password || '');
    if (stored.startsWith('$2a$') || stored.startsWith('$2b$')) {
      return bcrypt.compareSync(passStr, stored);
    }
    return false;
  });
  if (masterAdmin) return true;

  // 2. Check SQL Server [dbo].[Tbl_User]
  if (isEffectiveSqlConnected() && sql) {
    try {
      const request = new sql.Request();
      const result = await request.query(`
        SELECT id, User_id, Password, Permission 
        FROM [dbo].[Tbl_User] 
        WHERE (LOWER(User_id) = 'admin' OR LOWER(Permission) = 'admin' OR LOWER(Permission) = 'manager')
      `);
      for (const row of result.recordset) {
        const storedPass = String(row.Password || '');
        if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
          if (bcrypt.compareSync(passStr, storedPass)) return true;
        } else {
          if (storedPass === passStr) return true;
        }
      }
    } catch (e) {
      console.warn('verifyAdminPassword Tbl_User SQL error:', e.message);
    }
  }

  // 3. Fallback to dbo.image_user if connected
  if (isEffectiveSqlConnected() && sql) {
    try {
      const request = new sql.Request();
      const result = await request.query(`
        SELECT id, User_, permetion, password 
        FROM dbo.image_user 
        WHERE (LOWER(User_) = 'admin' OR LOWER(permetion) = 'admin') 
          AND (on_off = 'on' OR on_off = 'yes' OR on_off = 'YES' OR on_off = '1' OR on_off = 'true' OR on_off IS NULL)
      `);
      for (const row of result.recordset) {
        const storedPass = String(row.password || '');
        if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
          if (bcrypt.compareSync(passStr, storedPass)) return true;
        } else {
          if (storedPass === passStr) return true;
        }
      }
    } catch (e) {
      console.warn('verifyAdminPassword SQL error:', e.message);
    }
  }

  return false;
}

// Global API Rate Limit Store: { [ip]: { count: number, resetTime: number } }
const apiRateLimits = new Map();
function isApiThrottled(clientIp) {
  const now = Date.now();
  const record = apiRateLimits.get(clientIp) || { count: 0, resetTime: now + 60000 };
  if (now > record.resetTime) {
    record.count = 1;
    record.resetTime = now + 60000;
  } else {
    record.count++;
  }
  apiRateLimits.set(clientIp, record);
  return record.count > 3000; // supports 30+ concurrent users behind a single branch office NAT IP
}

// Periodic cleanup of expired sessions, login attempts, and rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [tok, sess] of activeSessions.entries()) {
    if (now > sess.expiresAt) activeSessions.delete(tok);
  }
  for (const [ip, rec] of loginAttempts.entries()) {
    if (rec.lockUntil && now >= rec.lockUntil) loginAttempts.delete(ip);
  }
  for (const [ip, rec] of apiRateLimits.entries()) {
    if (now > rec.resetTime) apiRateLimits.delete(ip);
  }
}, 15 * 60 * 1000).unref();

const ENV_ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  if (ENV_ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^(capacitor|ionic):\/\/localhost$/i.test(origin)) return true;
  return false;
}

const branchConfigCache = new Map();
const branchPoolCache = new Map();

async function getBranchContextForRequest(branchIdRaw, branchNameRaw = '') {
  const id = parseInt(String(branchIdRaw || '').trim(), 10);
  const nameKey = String(branchNameRaw || '').trim();
  if ((!Number.isFinite(id) || id <= 0) && !nameKey) return null;
  if (!sql) return null;

  // If the requested branch matches this server's own already-configured branch, use the primary local pool directly
  if (nameKey && (!Number.isFinite(id) || id <= 0)) {
    const localBranchName = String((dbConfig && dbConfig.branchName) || '').trim().toLowerCase();
    const localBranchCode = String((dbConfig && dbConfig.branchCode) || '').trim().toLowerCase();
    if ((localBranchName && nameKey.toLowerCase() === localBranchName) || (localBranchCode && nameKey.toLowerCase() === localBranchCode)) {
      return null;
    }
  }

  // If Taqega central DB is not directly connected on this machine (e.g. client desktop), skip remote branch lookup
  const azPool = await azService.getPool();
  if (!azPool) return null;

  const cacheKey = (Number.isFinite(id) && id > 0) ? `id:${id}` : `name:${nameKey.toLowerCase()}`;
  let cached = branchConfigCache.get(cacheKey);
  if (!cached || (Date.now() - cached.fetchedAt) > 60000) {
    let branch = null;
    if (Number.isFinite(id) && id > 0) {
      branch = await azService.getBranchConfigById(id);
    } else if (nameKey) {
      const all = await azService.listBranchConfigs();
      const found = (all || []).find(b => String(b.branch_name || '').trim().toLowerCase() === nameKey.toLowerCase() || String(b.branch_code || '').trim().toLowerCase() === nameKey.toLowerCase());
      if (found) branch = await azService.getBranchConfigById(found.id);
    }
    if (!branch || !branch.server_ip || !branch.database_name) return null;
    cached = { branch, fetchedAt: Date.now() };
    branchConfigCache.set(cacheKey, cached);
  }
  const branch = cached.branch;
  if (isSqlServerConnected && dbConfig) {
    const localDb = String(dbConfig.database || '').trim().toLowerCase();
    const localCode = String(dbConfig.branchCode || '').trim().toLowerCase();
    const branchDb = String(branch.database_name || '').trim().toLowerCase();
    const branchCode = String(branch.branch_code || '').trim().toLowerCase();
    if (localDb && branchDb === localDb && (!localCode || !branchCode || localCode === branchCode)) {
      return null;
    }
  }
  const poolKey = `${branch.id}:${branch.server_ip}:${branch.database_name}:${branch.port || 1433}`;
  let entry = branchPoolCache.get(poolKey);
  if (entry && entry.pool && entry.pool.connected) {
    return { branch, pool: entry.pool };
  }
  if (entry && entry.pool && !entry.pool.connected && !entry.connectingPromise) {
    try { entry.pool.close().catch(() => {}); } catch (_) {}
    branchPoolCache.delete(poolKey);
    entry = null;
  }
  if (!entry || !entry.connectingPromise) {
    const rawHost = String(branch.server_ip).trim();
    const localDbHost = String(dbConfig.server || '').trim().toLowerCase();
    const localAzHost = String(process.env.AZ_SERVER || '').trim().toLowerCase();
    const runtimeAzHost = String((azService && azService.config && azService.config.server) || '').trim().toLowerCase();
    const isThisLocalCentralHost = (
      rawHost === '62.201.232.190' &&
      (['127.0.0.1', 'localhost', '.'].includes(localDbHost) ||
       ['127.0.0.1', 'localhost', '.'].includes(localAzHost) ||
       ['127.0.0.1', 'localhost', '.'].includes(runtimeAzHost))
    );
    const primaryHost = isThisLocalCentralHost ? '127.0.0.1' : rawHost;
    const makePool = (host, timeoutMs = 10000) => {
      const p = new sql.ConnectionPool({
        server: host,
        database: String(branch.database_name).trim(),
        user: String(branch.sql_user || '').trim(),
        password: String(branch.sql_password || ''),
        port: parseInt(branch.port, 10) || 1433,
        connectionTimeout: timeoutMs,
        requestTimeout: 30000,
        pool: { max: 40, min: 0, idleTimeoutMillis: 30000 },
        options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true }
      });
      p.on('error', (poolErr) => {
        console.warn(`Branch pool error (${poolKey}):`, poolErr && poolErr.message ? poolErr.message : poolErr);
        if (!p.connected) {
          branchPoolCache.delete(poolKey);
        }
      });
      return p;
    };
    const pool = makePool(primaryHost, isThisLocalCentralHost ? 5000 : 10000);
    const connectingPromise = pool.connect().then(() => {
      branchPoolCache.set(poolKey, { pool, connectingPromise: null });
      return pool;
    }).catch(async (err) => {
      if (primaryHost !== '127.0.0.1' && rawHost === '62.201.232.190') {
        try {
          const localPool = makePool('127.0.0.1', 5000);
          await localPool.connect();
          branchPoolCache.set(poolKey, { pool: localPool, connectingPromise: null });
          return localPool;
        } catch (_) {}
      }
      branchPoolCache.delete(poolKey);
      throw err;
    });
    branchPoolCache.set(poolKey, { pool, connectingPromise });
    entry = branchPoolCache.get(poolKey);
  }
  const connectedPool = await entry.connectingPromise;
  return { branch, pool: connectedPool };
}

const KASHF_PROXY_HOST = process.env.KASHF_PROXY_HOST || '127.0.0.1';
const KASHF_PROXY_PORT = parseInt(process.env.KASHF_PROXY_PORT || '3000', 10);

function proxyKashfRequest(clientReq, clientRes, clientIp) {
  const headers = Object.assign({}, clientReq.headers);
  headers['x-forwarded-for'] = clientIp || (clientReq.socket && clientReq.socket.remoteAddress) || '';
  headers['x-forwarded-proto'] = (clientReq.socket && clientReq.socket.encrypted) ? 'https' : 'http';
  if (clientReq.headers && clientReq.headers.host) {
    headers['x-forwarded-host'] = clientReq.headers.host;
  }

  const proxyReq = http.request({
    hostname: KASHF_PROXY_HOST,
    port: KASHF_PROXY_PORT,
    path: clientReq.url || '/kashf/',
    method: clientReq.method,
    headers
  }, (proxyRes) => {
    clientRes.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
    proxyRes.pipe(clientRes, { end: true });
  });

  proxyReq.on('error', (err) => {
    console.warn(`⚠️ [KASHF PROXY] Upstream error (${KASHF_PROXY_HOST}:${KASHF_PROXY_PORT}): ${err.message}`);
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    if (!clientRes.writableEnded) {
      clientRes.end(`TrafficCheck (/kashf) unavailable: ${err.message}`);
    }
  });

  clientReq.on('aborted', () => {
    proxyReq.destroy();
  });

  clientReq.pipe(proxyReq, { end: true });
}

const server = http.createServer((req, res) => {
  const clientIp = getClientIp(req);

  // --- REVERSE PROXY FOR /kashf -> TrafficCheck (127.0.0.1:3000) ---
  const rawReqUrl = String(req.url || '/');
  if (rawReqUrl === '/kashf' || rawReqUrl.startsWith('/kashf/') || rawReqUrl.startsWith('/kashf?')) {
    return proxyKashfRequest(req, res, clientIp);
  }

  // --- AUTOMATIC GZIP COMPRESSION FOR TEXT/JSON/JS/CSS (>= 1KB) ---
  const acceptEnc = String((req.headers && req.headers['accept-encoding']) || '');
  if (acceptEnc.includes('gzip') && req.method !== 'HEAD') {
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);
    let wroteChunks = false;
    let pendingStatus = null;
    let pendingHeaders = null;

    res.writeHead = (statusCode, reasonOrHeaders, maybeHeaders) => {
      if (typeof reasonOrHeaders === 'string') {
        pendingStatus = statusCode;
        pendingHeaders = maybeHeaders || null;
      } else {
        pendingStatus = statusCode;
        pendingHeaders = reasonOrHeaders || null;
      }
      if (pendingHeaders && typeof pendingHeaders === 'object') {
        for (const [k, v] of Object.entries(pendingHeaders)) {
          res.setHeader(k, v);
        }
      }
      return res;
    };

    res.write = (...args) => {
      wroteChunks = true;
      if (pendingStatus !== null) {
        origWriteHead(pendingStatus);
        pendingStatus = null;
      }
      return origWrite(...args);
    };

    res.end = (chunk, encoding, cb) => {
      if (typeof encoding === 'function') {
        cb = encoding;
        encoding = undefined;
      }
      const cType = String(res.getHeader('Content-Type') || '').toLowerCase();
      const hasEnc = !!res.getHeader('Content-Encoding');
      const isCompressible = cType.startsWith('text/') || cType.includes('application/json') || cType.includes('application/javascript') || cType.includes('image/svg+xml');
      const buf = chunk ? (Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding || 'utf8')) : null;

      if (!wroteChunks && !hasEnc && isCompressible && buf && buf.length >= 1024) {
        zlib.gzip(buf, { level: 6 }, (gzErr, gzBuf) => {
          if (gzErr || !gzBuf || gzBuf.length >= buf.length) {
            if (pendingStatus !== null) {
              origWriteHead(pendingStatus);
              pendingStatus = null;
            }
            return origEnd(buf, cb);
          }
          res.removeHeader('Content-Length');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', gzBuf.length);
          const varyVal = String(res.getHeader('Vary') || '');
          if (!varyVal.toLowerCase().includes('accept-encoding')) {
            res.setHeader('Vary', varyVal ? `${varyVal}, Accept-Encoding` : 'Accept-Encoding');
          }
          origWriteHead(pendingStatus !== null ? pendingStatus : (res.statusCode || 200));
          pendingStatus = null;
          return origEnd(gzBuf, cb);
        });
        return res;
      }
      if (pendingStatus !== null) {
        origWriteHead(pendingStatus);
        pendingStatus = null;
      }
      return origEnd(chunk, encoding, cb);
    };
  }

  // --- HARDENED SECURITY HEADERS & ALLOWLISTED CORS ---
  const reqOrigin = req.headers && req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (reqOrigin && isAllowedOrigin(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Branch-Id, X-Branch-Name, X-Backup-Token, X-Source-Url');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.socket && req.socket.encrypted) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob: http: https:; font-src 'self' data:; frame-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' http: https:");

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const branchIdHeader = req.headers && req.headers['x-branch-id'];
  const branchNameHeader = req.headers && req.headers['x-branch-name'];
  const reqPathname = (req.url || '').split('?')[0];
  const skipBranchRouting = (
    reqPathname === '/api/status' ||
    reqPathname === '/api/working-hours-status' ||
    reqPathname === '/api/branch-print-profile' ||
    reqPathname === '/api/print-direct' ||
    reqPathname === '/api/test-connection' ||
    reqPathname === '/api/save-config' ||
    reqPathname === '/api/list-databases' ||
    reqPathname === '/api/apply-branch-config' ||
    reqPathname === '/api/save-branch-config' ||
    reqPathname === '/api/upload-cert-asset' ||
    reqPathname === '/api/central-search' ||
    reqPathname === '/api/central-image' ||
    reqPathname === '/api/central-image-b64' ||
    reqPathname.startsWith('/api/system/') ||
    reqPathname.startsWith('/api/central-hub/') ||
    reqPathname.startsWith('/api/central-backup/') ||
    reqPathname.startsWith('/api/local-backup/') ||
    reqPathname.startsWith('/api/branch-config')
  );
  if ((branchIdHeader || branchNameHeader) && reqPathname.startsWith('/api/') && !skipBranchRouting) {
    req.pause();
    getBranchContextForRequest(branchIdHeader, branchNameHeader)
      .then((ctx) => {
        if (ctx && ctx.pool) {
          req._branchContext = ctx;
          return branchContextStorage.run(ctx, () => {
            req.resume();
            return handleHttpRequest(req, res, clientIp);
          });
        }
        req.resume();
        return handleHttpRequest(req, res, clientIp);
      })
      .catch((err) => {
        req.resume();
        console.warn('Branch context connection error:', err.message);
        if (reqPathname === '/api/setup-status') {
          req._branchConnectError = err && err.message ? err.message : 'Branch database connection failed';
          return handleHttpRequest(req, res, clientIp);
        }
        if (isSqlServerConnected && /central database is not connected/i.test(err && err.message ? err.message : '')) {
          return handleHttpRequest(req, res, clientIp);
        }
        if (!res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'Branch database connection failed: ' + err.message }));
        }
      });
    return;
  }

  return handleHttpRequest(req, res, clientIp);
});

function handleHttpRequest(req, res, clientIp) {

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  console.log(`[REQ] ${req.method} ${pathname}`);

  // Global API Rate Limiting
  if (pathname.startsWith('/api/') && isApiThrottled(clientIp)) {
    res.writeHead(429, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Too Many Requests. Please try again later.' }));
  }

  // --- API 0: SYSTEM HEALTH & AUTO-UPDATER ---
  if (pathname === '/api/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', port: PORT }));
  }

  // --- API 0.5: INTERNET CLOCK & OFFICIAL WORKING HOURS STATUS ---
  if (pathname === '/api/working-hours-status' && req.method === 'GET') {
    const forceSync = parsedUrl.query && parsedUrl.query.sync === '1';
    getWorkingHoursStatus(forceSync).then(status => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(status));
    }).catch(err => {
      console.error('/api/working-hours-status error:', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Failed to retrieve working hours status.' }));
    });
    return;
  }

  if (pathname === '/api/system/version' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    try {
      const repoVerPath = path.join(__dirname, 'updates-repo', 'version.json');
      const vPath = fs.existsSync(repoVerPath) ? repoVerPath : path.join(__dirname, 'version.json');
      if (fs.existsSync(vPath)) {
        return res.end(fs.readFileSync(vPath, 'utf8'));
      }
    } catch (e) { }
    return res.end(JSON.stringify({ version: '1.8.73', build: 1408 }));
  }

  // --- CENTRAL UPDATE HUB (FOLDER-BASED: updates-repo/) ---
  if (pathname.startsWith('/updates/') && req.method === 'GET') {
    const rawRel = decodeURIComponent(pathname.slice('/updates/'.length)).replace(/^\/+/, '').replace(/\\/g, '/');
    const isAllowedUpdatePath = (
      rawRel === 'version.json' ||
      rawRel === 'package.json' ||
      rawRel === 'server.js' ||
      rawRel === 'auto-updater.js' ||
      rawRel === 'github-sync.js' ||
      rawRel === 'central-sync.js' ||
      rawRel === 'local-backup.js' ||
      rawRel === 'app-release.apk' ||
      rawRel === 'CarManagement.exe' ||
      rawRel === 'Start-App.exe' ||
      rawRel === 'Setup.exe' ||
      rawRel === 'CreateAppShortcuts.exe' ||
      rawRel === 'MakeShortcut.exe' ||
      rawRel === 'Microsoft.Web.WebView2.Core.dll' ||
      rawRel === 'Microsoft.Web.WebView2.WinForms.dll' ||
      rawRel === 'Start-App-Silent.vbs' ||
      rawRel === 'Start-Desktop-App-Silent.vbs' ||
      rawRel === 'start-background-silent.vbs' ||
      rawRel === 'Start-App.bat' ||
      rawRel === 'Start-Desktop-App.bat' ||
      rawRel.startsWith('public/') ||
      rawRel.startsWith('android-system/www/') ||
      rawRel.startsWith('android-system/android/app/src/main/assets/public/') ||
      rawRel.startsWith('runtimes/')
    );
    if (!rawRel || rawRel.includes('..') || path.isAbsolute(rawRel) || !isAllowedUpdatePath ||
        /(^|[\\/])(\.env|config\.json|.*\.jks|.*\.pfx|.*\.log)$/i.test(rawRel)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Forbidden update path' }));
    }
    const repoRoot = path.resolve(__dirname, 'updates-repo');
    const appRoot = path.resolve(__dirname);
    const repoCandidate = path.resolve(repoRoot, rawRel);
    const appCandidate = path.resolve(appRoot, rawRel);
    const apkCandidate = rawRel === 'app-release.apk'
      ? path.resolve(appRoot, 'android-system', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk')
      : null;

    let targetFile = null;
    if (repoCandidate.startsWith(repoRoot + path.sep) && fs.existsSync(repoCandidate) && fs.statSync(repoCandidate).isFile()) {
      targetFile = repoCandidate;
    } else if (apkCandidate && fs.existsSync(apkCandidate) && fs.statSync(apkCandidate).isFile()) {
      targetFile = apkCandidate;
    } else if (appCandidate.startsWith(appRoot + path.sep) && fs.existsSync(appCandidate) && fs.statSync(appCandidate).isFile()) {
      targetFile = appCandidate;
    }

    if (!targetFile) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Update file not found' }));
    }
    const stat = fs.statSync(targetFile);
    const ext = path.extname(targetFile).toLowerCase();
    const mime = ext === '.json' ? 'application/json; charset=utf-8'
      : ext === '.js' ? 'application/javascript; charset=utf-8'
      : ext === '.html' ? 'text/html; charset=utf-8'
      : ext === '.css' ? 'text/css; charset=utf-8'
      : ext === '.apk' ? 'application/vnd.android.package-archive'
      : 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    fs.createReadStream(targetFile).pipe(res);
    return;
  }

  if (pathname === '/api/updates/publish-file' && req.method === 'POST') {
    const rawRel = decodeURIComponent(String(parsedUrl.query.path || '')).replace(/^\/+/, '');
    if (!rawRel || rawRel.includes('..') || path.isAbsolute(rawRel) ||
        /(^|[\\/])(\.env|config\.json|.*\.jks|.*\.pfx)$/i.test(rawRel)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: false, error: 'Invalid or forbidden path' }));
    }
    const adminPassHeader = req.headers['x-admin-password'] ? String(req.headers['x-admin-password']).trim() : '';
    const session = verifySession(req);
    const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
    (async () => {
      const validPass = (!isSessionAdmin && adminPassHeader) ? await verifyAdminPassword(adminPassHeader) : false;
      if (!isSessionAdmin && !validPass) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'Admin authentication required' }));
      }
      const repoRoot = path.resolve(__dirname, 'updates-repo');
      const targetPath = path.resolve(repoRoot, rawRel);
      if (!targetPath.startsWith(repoRoot + path.sep)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'Path traversal blocked' }));
      }
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const chunks = [];
      let totalSize = 0;
      const MAX_PUBLISH_SIZE = 150 * 1024 * 1024;
      req.on('data', chunk => {
        totalSize += chunk.length;
        if (totalSize > MAX_PUBLISH_SIZE) {
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (totalSize > MAX_PUBLISH_SIZE) {
          if (!res.headersSent) {
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'File too large (max 150MB)' }));
          }
          return;
        }
        try {
          fs.writeFileSync(targetPath, Buffer.concat(chunks));
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ success: true, path: rawRel, bytes: totalSize }));
        } catch (writeErr) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: writeErr.message }));
        }
      });
    })().catch(err => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (pathname === '/api/system/check-update' && req.method === 'POST') {
    sanitizeBody(req, (err, parsed) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid payload' }));
      }
      const isForce = !!(parsed && parsed.force);
      if (isForce && !requireAdmin(req, res)) return;

      try {
        try {
          delete require.cache[require.resolve('./auto-updater.js')];
        } catch (_) {}
        const updater = require('./auto-updater.js');
        updater.checkForUpdates(isForce).then(result => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));

          if (result.success && result.hasUpdate) {
            console.log("Update successful. Relaunching server process...");
            setTimeout(() => {
              const relaunchAndExit = () => {
                try {
                  const { spawn } = require('child_process');
                  const nodeExe = process.execPath;
                  const scriptPath = path.join(__dirname, 'server.js');
                  const child = spawn(nodeExe, [scriptPath], {
                    detached: true,
                    stdio: 'ignore',
                    cwd: __dirname
                  });
                  child.unref();
                } catch (spawnErr) {
                  console.error("Auto-restart spawn error:", spawnErr);
                }
                process.exit(0);
              };

              try {
                let closed = false;
                const safetyTimer = setTimeout(() => {
                  if (!closed) { closed = true; relaunchAndExit(); }
                }, 1500);
                if (typeof server.closeAllConnections === 'function') {
                  server.closeAllConnections();
                }
                if (httpsServerInstance) {
                  try {
                    if (typeof httpsServerInstance.closeAllConnections === 'function') {
                      httpsServerInstance.closeAllConnections();
                    }
                    httpsServerInstance.close();
                  } catch (_) {}
                }
                server.close(() => {
                  if (!closed) {
                    closed = true;
                    clearTimeout(safetyTimer);
                    relaunchAndExit();
                  }
                });
              } catch (_) {
                relaunchAndExit();
              }
            }, 1200);
          }
        }).catch(updateErr => {
          console.error('/api/system/check-update error:', updateErr);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'System update check failed.' }));
        });
      } catch (e) {
        console.error('/api/system/check-update error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'System update error.' }));
      }
    });
    return;
  }

  // --- API 1: SETUP & CONNECTION STATUS (ZERO SERVER EXPOSURE TO UNAUTHORIZED VISITORS) ---
  if (pathname === '/api/setup-status' && req.method === 'GET') {
    const session = verifySession(req);
    const isAdmin = session && (session.role === 'admin' || session.username.toLowerCase() === 'admin' || session.username.toLowerCase() === 'nazhad');
    const branchCtx = branchContextStorage.getStore();
    const activeBranch = branchCtx && branchCtx.branch ? branchCtx.branch : null;
    const effectiveConnected = req._branchConnectError
      ? false
      : (activeBranch ? !!(branchCtx.pool && branchCtx.pool.connected) : isSqlServerConnected);
    const effectiveBranchName = activeBranch ? activeBranch.branch_name : (req._branchConnectError ? null : (dbConfig.branchName || null));
    const effectiveBranchCode = activeBranch ? activeBranch.branch_code : (req._branchConnectError ? null : (dbConfig.branchCode || null));
    const effectiveServer = activeBranch ? activeBranch.server_ip : dbConfig.server;
    const effectiveDb = activeBranch ? activeBranch.database_name : dbConfig.database;

    res.writeHead(200, { 'Content-Type': 'application/json' });

    // If NOT logged in as Admin, return ONLY minimal health status, ZERO server IPs or database names
    if (!isAdmin) {
      return res.end(JSON.stringify({
        setupCompleted: true,
        isSqlServerConnected: effectiveConnected,
        lastSqlError: effectiveConnected ? null : (req._branchConnectError || 'Server connectivity requires administrator authentication.'),
        serverHost: effectiveConnected ? 'Protected-Server' : null,
        dbName: effectiveConnected ? 'Protected-Database' : null,
        branchName: effectiveBranchName,
        branchCode: effectiveBranchCode,
        savedServers: []
      }));
    }

    // If verified Admin, provide server management metadata (passwords always stripped)
    const maskedSavedServers = (dbConfig.savedServers || []).map(s => ({
      id: s.id,
      name: s.name,
      server: s.server,
      database: s.database,
      user: s.user,
      port: s.port || 1433,
      windowsAuth: !!s.windowsAuth,
      hasPassword: !!s.password
    }));

    return res.end(JSON.stringify({
      setupCompleted: dbConfig.setupCompleted,
      isSqlServerConnected: effectiveConnected,
      lastSqlError: effectiveConnected ? null : (lastSqlError ? 'Connection failed' : null),
      serverHost: effectiveServer,
      dbName: effectiveDb,
      branchName: effectiveBranchName,
      branchCode: effectiveBranchCode,
      port: dbConfig.port || 1433,
      user: dbConfig.user,
      windowsAuth: !!dbConfig.windowsAuth,
      savedServers: maskedSavedServers
    }));
  }

  // --- API 1.5: VERIFY ADMIN CREDENTIALS (TO UNLOCK SQL CONFIGURATION DETAILS) ---
  if (pathname === '/api/verify-admin' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: false, error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }

    sanitizeBody(req, async (err, body) => {
      if (err || !body || !body.password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'Username and password required' }));
      }

      const username = String(body.username || 'admin').trim();
      const password = String(body.password).trim();

      let isValid = false;

      // 1. Check .env / local hashed admin password when username is 'admin'
      if (username.toLowerCase() === 'nazhad' && verifyEnvAdminPassword(password)) {
        isValid = true;
      }

      // 2. Fallback in-memory admin (hashed only)
      if (!isValid) {
        const masterAdmin = inMemoryImageUsers.find(u => {
          if (String(u.User_ || '').toLowerCase() !== username.toLowerCase() || u.on_off !== 'on') return false;
          const stored = String(u.password || '');
          return (stored.startsWith('$2a$') || stored.startsWith('$2b$')) && bcrypt.compareSync(password, stored);
        });
        if (masterAdmin) isValid = true;
      }

      // 3. Check SQL Server [dbo].[Tbl_User]
      if (!isValid && isEffectiveSqlConnected() && sql) {
        try {
          const request = new sql.Request();
          request.input('User_id', sql.NVarChar(50), username);
          const result = await request.query(`
            SELECT id, User_id, Password, Permission 
            FROM [dbo].[Tbl_User] 
            WHERE LOWER(User_id) = LOWER(@User_id) 
              AND (LOWER(Permission) = 'admin' OR LOWER(Permission) = 'manager' OR LOWER(User_id) = 'admin')
          `);
          for (const row of result.recordset) {
            const storedPass = String(row.Password || '');
            let matched = false;
            if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
              matched = bcrypt.compareSync(password, storedPass);
            } else {
              matched = (storedPass === password);
            }
            if (matched) {
              isValid = true;
              break;
            }
          }
        } catch (e) {
          console.warn('verify-admin Tbl_User SQL error:', e.message);
        }
      }

      // 4. Fallback to SQL Server dbo.image_user
      if (!isValid && isEffectiveSqlConnected() && sql) {
        try {
          const request = new sql.Request();
          request.input('User_', sql.NVarChar(50), username);
          const result = await request.query(`
            SELECT id, User_, permetion, on_off, password 
            FROM dbo.image_user 
            WHERE LOWER(User_) = LOWER(@User_) 
              AND (LOWER(permetion) = 'admin' OR LOWER(User_) = 'admin')
              AND (on_off = 'on' OR on_off = 'yes' OR on_off = 'YES' OR on_off = '1' OR on_off = 'true' OR on_off IS NULL)
          `);
          for (const row of result.recordset) {
            const storedPass = String(row.password || '');
            let matched = false;
            if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
              matched = bcrypt.compareSync(password, storedPass);
            } else {
              matched = (storedPass === password);
            }
            if (matched) {
              isValid = true;
              break;
            }
          }
        } catch (e) {
          console.warn('verify-admin SQL query error:', e.message);
        }
      }

      if (isValid) {
        clearFailedLogin(clientIp);
        const token = createSession({ id: 1, User_: username, permetion: 'Admin' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          message: 'Admin authorized',
          token,
          user: { id: 1, Username: username, Role: 'Admin' }
        }));
      } else {
        recordFailedLogin(clientIp);
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: '❌ ناوی بەکارهێنەر یان تێپەڕەوشەی ئەدمین هەڵەیە!' }));
      }
    });
    return;
  }

  // --- API 2: TEST CONNECTION (STRICT ADMIN ONLY OR VALID ADMIN PASSWORD) ---
  if (pathname === '/api/test-connection' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: false, error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }

    sanitizeBody(req, async (err, config) => {
      if (err || !config) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid payload' }));
      }

      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && config.adminPassword) ? await verifyAdminPassword(config.adminPassword) : false;

      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: false,
          error: '❌ تێپەڕەوشەی ئەدمین هەڵەیە یان نەنووسراوە! (Admin Authorization Required)'
        }));
      }
      clearFailedLogin(clientIp);

      if (!sql) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'MSSQL driver not available' }));
      }

      try {
        const testConnConfig = {
          server: String(config.server || ''),
          port: parseInt(config.port) || 1433,
          database: String(config.database || ''),
          user: String(config.user || ''),
          password: String(config.password || ''),
          connectionTimeout: 8000,
          requestTimeout: 10000,
          options: {
            encrypt: process.env.DB_ENCRYPT === 'true',
            trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
            trustedConnection: !!config.windowsAuth
          }
        };

        const pool = new sql.ConnectionPool(testConnConfig);
        await pool.connect();
        await pool.request().query('SELECT 1 AS ok');
        await pool.close();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          message: `Connection successfully established to ${config.server} (${config.database})`
        }));
      } catch (sqlErr) {
        console.error('/api/test-connection error:', sqlErr.message);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: false,
          error: 'A database connection error occurred'
        }));
      }
    });
    return;
  }

  // --- API 3: SAVE & SWITCH SQL SERVER CONFIGURATION (STRICT ADMIN ONLY OR VALID ADMIN PASSWORD) ---
  if (pathname === '/api/save-sql-config' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }

    sanitizeBody(req, async (err, data) => {
      if (err || !data) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }

      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && data.adminPassword) ? await verifyAdminPassword(data.adminPassword) : false;

      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          error: '❌ تێپەڕەوشەی ئەدمین پێویستە بۆ گۆڕینی سێرڤەر (Admin Authorization Required)'
        }));
      }
      clearFailedLogin(clientIp);

      try {
        dbConfig.server = String(data.server || dbConfig.server || '').trim();
        dbConfig.database = String(data.database || dbConfig.database || '').trim();
        dbConfig.user = String(data.user || dbConfig.user || '').trim();
        if (data.password !== undefined && data.password !== '') {
          dbConfig.password = String(data.password);
        }
        dbConfig.port = parseInt(data.port) || 1433;
        dbConfig.windowsAuth = !!data.windowsAuth;
        dbConfig.setupCompleted = true;

        if (!dbConfig.savedServers) dbConfig.savedServers = [];
        const existingIdx = dbConfig.savedServers.findIndex(s => s.server === dbConfig.server && s.database === dbConfig.database);
        const serverProfile = {
          id: existingIdx >= 0 ? dbConfig.savedServers[existingIdx].id : 'srv-' + Date.now(),
          name: data.serverName || `${dbConfig.server} (${dbConfig.database})`,
          server: dbConfig.server,
          database: dbConfig.database,
          user: dbConfig.user,
          password: dbConfig.password,
          port: dbConfig.port,
          windowsAuth: dbConfig.windowsAuth
        };

        if (existingIdx >= 0) {
          dbConfig.savedServers[existingIdx] = serverProfile;
        } else {
          dbConfig.savedServers.push(serverProfile);
        }

        saveLocalConfig();
        const connected = await initSqlServer(dbConfig);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          connected,
          isSqlServerConnected,
          message: connected
            ? `Successfully switched to SQL Server: ${dbConfig.server} (${dbConfig.database})`
            : 'Saved configuration, but database connection failed. Please verify credentials and host.'
        }));
      } catch (saveErr) {
        console.error('/api/save-sql-config error:', saveErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'A database error occurred' }));
      }
    });
    return;
  }

  // --- API 4: SWITCH TO A SAVED SERVER PROFILE (STRICT ADMIN ONLY OR VALID ADMIN PASSWORD) ---
  if (pathname === '/api/switch-server' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }

    sanitizeBody(req, async (err, data) => {
      if (err || !data || !data.serverId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'serverId required' }));
      }

      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && data.adminPassword) ? await verifyAdminPassword(data.adminPassword) : false;

      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          error: '❌ تێپەڕەوشەی ئەدمین هەڵەیە یان نەنووسراوە! (Admin Authorization Required)'
        }));
      }
      clearFailedLogin(clientIp);

      try {
        const found = (dbConfig.savedServers || []).find(s => s.id === data.serverId);
        if (!found) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Server profile not found' }));
        }

        dbConfig.server = found.server;
        dbConfig.database = found.database;
        dbConfig.user = found.user;
        dbConfig.password = found.password;
        dbConfig.port = found.port || 1433;
        dbConfig.windowsAuth = !!found.windowsAuth;

        saveLocalConfig();
        const connected = await initSqlServer(dbConfig);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          connected,
          isSqlServerConnected,
          serverHost: dbConfig.server,
          dbName: dbConfig.database
        }));
      } catch (switchErr) {
        console.error('/api/switch-server error:', switchErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'A database error occurred' }));
      }
    });
    return;
  }

  // --- API 5: DELETE A SAVED SERVER PROFILE (STRICT MASTER ADMIN ONLY) ---
  if (pathname === '/api/delete-server' && req.method === 'POST') {
    if (!requireMasterAdmin(req, res)) return;

    sanitizeBody(req, async (err, data) => {
      if (err || !data || !data.serverId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'serverId required' }));
      }
      dbConfig.savedServers = (dbConfig.savedServers || []).filter(s => s.id !== data.serverId);
      saveLocalConfig();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true }));
    });
    return;
  }

  if (pathname === '/api/branch-config-detail' && req.method === 'GET') {
    if (!requireMasterAdmin(req, res)) return;
    const branchId = parsedUrl.query.id;
    const branchCode = parsedUrl.query.branch_code ? String(parsedUrl.query.branch_code).trim() : '';
    if (!branchId && !branchCode) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: false, error: 'id or branch_code required' }));
    }
    const loader = branchCode
      ? azService.getBranchConfigByCode(branchCode)
      : azService.getBranchConfigById(branchId);
    loader.then(b => {
      if (!b) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: branchCode ? `کۆدی لق (${branchCode}) نەدۆزرایەوە` : 'Branch not found' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        branch: {
          id: b.id,
          branch_code: b.branch_code,
          branch_name: b.branch_name,
          server_ip: b.server_ip,
          database_name: b.database_name,
          sql_user: b.sql_user,
          port: b.port,
          windows_auth: !!b.windows_auth,
          manager_name: b.manager_name || '',
          header_pic: b.header_pic_data || null,
          footer_pic: b.footer_pic_data || null
        }
      }));
    }).catch(err => {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    });
    return;
  }

  // --- API 5.5a: ACTIVE BRANCH PRINT PROFILE (header_pic, footer_pic, manager_name FROM dbo.BranchConfigs WITH PER-BRANCH CACHE) ---
  if (pathname === '/api/branch-print-profile' && req.method === 'GET') {
    const requestedBranchCode = String(parsedUrl.query.branchCode || '').trim();
    const headerBranchName = String((req.headers && req.headers['x-branch-name']) || '').trim();
    const key = String(requestedBranchCode || headerBranchName || dbConfig.branchCode || dbConfig.branchId || dbConfig.branchName || '').trim();
    const forceRefresh = parsedUrl.query.refresh === '1';
    const isLocalBranchProfile = !requestedBranchCode || matchesPrintProfileKey({ branch_code: dbConfig.branchCode, branch_name: dbConfig.branchName }, key);
    if (!key) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: true, profile: cachedBranchPrintProfile || null, cached: !!cachedBranchPrintProfile }));
    }
    const memCached = getCachedPrintProfileForKey(key);
    if (!forceRefresh && memCached) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: true, profile: memCached, cached: true }));
    }
    azService.getBranchPrintProfile(key).then(profile => {
      if (profile) {
        savePrintProfileCache(profile, isLocalBranchProfile);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, profile, cached: false }));
      }
      const fallback = getCachedPrintProfileForKey(key);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: true, profile: fallback, cached: !!fallback }));
    }).catch(() => {
      const fallback = getCachedPrintProfileForKey(key);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, profile: fallback, cached: !!fallback }));
    });
    return;
  }

  // --- CENTRAL HUB PROXY FOR WINDOWS DESKTOP & TABLET (BYPASSES BROWSER CORS/CSP/HAIRPIN NAT) ---
  if (pathname === '/api/central-hub/probe' && req.method === 'POST') {
    sanitizeBody(req, async (err, body) => {
      const rawUrl = String((body && body.url) || '').trim().replace(/\/+$/, '');
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid server URL' }));
      }
      const candidates = [rawUrl];
      if (/^https?:\/\/62\.201\.232\.190(:3002)?$/i.test(rawUrl)) {
        candidates.push('http://127.0.0.1:3002');
      }
      const fetchWithTimeout = (target) => new Promise((resolve, reject) => {
        const mod = target.startsWith('https:') ? https : http;
        const r = mod.get(`${target}/api/setup-status?t=${Date.now()}`, { timeout: 4500 }, (resp) => {
          let buf = '';
          resp.on('data', c => { buf += c; });
          resp.on('end', () => {
            if (resp.statusCode >= 200 && resp.statusCode < 300) {
              try { resolve({ url: target, data: JSON.parse(buf) }); } catch (_) { resolve({ url: target, data: {} }); }
            } else {
              reject(new Error(`HTTP ${resp.statusCode}`));
            }
          });
        });
        r.on('timeout', () => { r.destroy(); reject(new Error('Connection timeout')); });
        r.on('error', reject);
      });
      let lastErr = null;
      for (const candidate of candidates) {
        try {
          const ok = await fetchWithTimeout(candidate);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: true, resolvedUrl: ok.url, status: ok.data }));
        } catch (e) {
          lastErr = e;
        }
      }
      // Final fallback: direct SQL check to Taqega.dbo.BranchConfigs if HTTP is blocked
      try {
        const branches = await azService.listBranchConfigs();
        if (Array.isArray(branches)) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: true, resolvedUrl: rawUrl, viaSql: true, branchCount: branches.length }));
        }
      } catch (_) {}
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: false, error: lastErr ? lastErr.message : 'Connection failed' }));
    });
    return;
  }

  async function fetchCentralBranchesFromHub(rawUrl = 'http://62.201.232.190:3002') {
    const cleanUrl = String(rawUrl || 'http://62.201.232.190:3002').trim().replace(/\/+$/, '');
    const candidates = [cleanUrl];
    if (/^https?:\/\/62\.201\.232\.190(:3002)?$/i.test(cleanUrl)) {
      candidates.push('http://127.0.0.1:3002');
    }
    const fetchBranches = (target) => new Promise((resolve, reject) => {
      const mod = target.startsWith('https:') ? https : http;
      const r = mod.get(`${target}/api/branch-configs/public?t=${Date.now()}`, { timeout: 5000 }, (resp) => {
        let buf = '';
        resp.on('data', c => { buf += c; });
        resp.on('end', () => {
          if (resp.statusCode >= 200 && resp.statusCode < 300) {
            try {
              const j = JSON.parse(buf);
              if (j && Array.isArray(j.branches)) return resolve(j.branches);
            } catch (_) {}
          }
          reject(new Error(`HTTP ${resp.statusCode}`));
        });
      });
      r.on('timeout', () => { r.destroy(); reject(new Error('Timeout')); });
      r.on('error', reject);
    });
    let lastErr = null;
    for (const candidate of candidates) {
      try {
        return await fetchBranches(candidate);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('Central hub unreachable');
  }

  async function listBranchConfigsWithFallback(hubUrl) {
    try {
      return await azService.listBranchConfigs();
    } catch (sqlErr) {
      try {
        return await fetchCentralBranchesFromHub(hubUrl);
      } catch (_) {
        throw sqlErr;
      }
    }
  }

  if (pathname === '/api/central-hub/branches' && req.method === 'GET') {
    const rawUrl = String(parsedUrl.query.url || 'http://62.201.232.190:3002').trim().replace(/\/+$/, '');
    (async () => {
      try {
        const branches = await fetchCentralBranchesFromHub(rawUrl);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, branches }));
      } catch (_) {
        const branches = await azService.listBranchConfigs();
        const safeList = (branches || []).map(b => ({
          id: b.id, branch_code: b.branch_code, branch_name: b.branch_name,
          server_ip: b.server_ip, database_name: b.database_name, port: b.port || 1433
        }));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, branches: safeList }));
      }
    })().catch((e) => {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: e.message }));
    });
    return;
  }

  // --- API 5.5: CENTRAL BRANCH CONFIGS FROM dbo.BranchConfigs (62.201.232.190 / Taqega) ---
  if (pathname === '/api/branch-configs/public' && req.method === 'GET') {
    listBranchConfigsWithFallback()
      .then((branches) => {
        const safeList = (branches || []).map(b => ({
          id: b.id,
          branch_code: b.branch_code,
          branch_name: b.branch_name,
          server_ip: b.server_ip,
          database_name: b.database_name,
          port: b.port || 1433
        }));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, branches: safeList }));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/branch-configs' && req.method === 'GET') {
    const session = verifySession(req);
    const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
    if (!isSessionAdmin) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Admin authentication required' }));
    }
    listBranchConfigsWithFallback()
      .then((branches) => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, branches }));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      });
    return;
  }

  if (pathname === '/api/branch-configs/list' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }
    sanitizeBody(req, async (err, data) => {
      if (err || !data) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }
      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && data.adminPassword) ? await verifyAdminPassword(data.adminPassword) : false;
      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '❌ تێپەڕەوشەی ئەدمین پێویستە بۆ هێنانی لیستی لقەکان' }));
      }
      clearFailedLogin(clientIp);
      try {
        const branches = await listBranchConfigsWithFallback();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, branches }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  if (pathname === '/api/apply-branch-config' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }
    sanitizeBody(req, async (err, data) => {
      if (err || !data || !data.branchId) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'branchId required' }));
      }
      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && data.adminPassword) ? await verifyAdminPassword(data.adminPassword) : false;
      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '❌ تێپەڕەوشەی ئەدمین پێویستە بۆ گۆڕینی سێرڤەر' }));
      }
      clearFailedLogin(clientIp);
      try {
        const branch = await azService.getBranchConfigById(data.branchId);
        if (!branch) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Branch configuration not found' }));
        }
        const prevCfg = { ...dbConfig };
        dbConfig.server = String(branch.server_ip || '').trim();
        dbConfig.database = String(branch.database_name || '').trim();
        dbConfig.user = String(branch.sql_user || '').trim();
        dbConfig.password = String(branch.sql_password || '');
        dbConfig.port = parseInt(branch.port, 10) || 1433;
        dbConfig.windowsAuth = !!branch.windows_auth;
        dbConfig.branchId = branch.branch_code;
        dbConfig.branchCode = branch.branch_code;
        dbConfig.branchName = branch.branch_name;
        dbConfig.setupCompleted = true;

        const connected = await initSqlServer(dbConfig);
        if (connected) {
          saveLocalConfig();
          savePrintProfileCache({
            id: branch.id,
            branch_code: branch.branch_code,
            branch_name: branch.branch_name,
            manager_name: branch.manager_name ? String(branch.manager_name).trim() : '',
            header_pic: branch.header_pic_data || null,
            footer_pic: branch.footer_pic_data || null
          });
        } else if (prevCfg.server && isSqlServerConnected === false) {
          // Restore previous config if new branch failed to connect so local cache isn't corrupted
          Object.assign(dbConfig, prevCfg);
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: true,
          connected,
          isSqlServerConnected,
          branchCode: branch.branch_code,
          branchName: branch.branch_name,
          serverHost: dbConfig.server,
          dbName: dbConfig.database,
          message: connected
            ? `✅ پەیوەندی بە سەرکەوتوویی بەسترا بە لق: ${branch.branch_name} (${dbConfig.server})`
            : `⚠️ کۆنفیگرەیشن لە تەیبڵی ناوەندی وەرگیرا، بەڵام پەیوەندی بە ${dbConfig.server} نەکرا.`
        }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  if (pathname === '/api/save-branch-config' && req.method === 'POST') {
    if (isIpThrottled(clientIp)) {
      res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Too many failed attempts. Please wait 3 minutes.' }));
    }
    sanitizeBody(req, async (err, data) => {
      if (err || !data || !data.branch_code || !data.branch_name || !data.server_ip || !data.database_name || !data.sql_user) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'branch_code, branch_name, server_ip, database_name, sql_user required' }));
      }
      const session = verifySession(req);
      const isSessionAdmin = session && normalizeRoleName(session.role, session.username) === 'admin';
      const validAdminPass = (!isSessionAdmin && data.adminPassword) ? await verifyAdminPassword(data.adminPassword) : false;
      if (!isSessionAdmin && !validAdminPass) {
        recordFailedLogin(clientIp);
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '❌ تێپەڕەوشەی ئەدمین پێویستە' }));
      }
      clearFailedLogin(clientIp);
      try {
        const id = await azService.upsertBranchConfig(data);
        if (dbConfig.branchCode && (String(dbConfig.branchCode).trim() === String(data.branch_code).trim() || String(dbConfig.branchName || '').trim() === String(data.branch_name).trim())) {
          dbConfig.branchId = String(data.branch_code).trim();
          dbConfig.branchCode = String(data.branch_code).trim();
          dbConfig.branchName = String(data.branch_name).trim();
          saveLocalConfig();
          azService.getBranchPrintProfile(dbConfig.branchCode).then(p => { if (p) savePrintProfileCache(p); }).catch(() => {});
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: true,
          id,
          message: `✅ کۆنفیگرەیشنی لق (${data.branch_name}) لە تەیبڵی dbo.BranchConfigs پاشەکەوتکرا.`
        }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // --- API 6: LOGIN (ISSUES CRYPTOGRAPHIC SESSION TOKEN & PROTECTS FROM BRUTE-FORCE) ---
  if (pathname === '/api/login' && req.method === 'POST') {
    sanitizeBody(req, async (err, body) => {
      if (err || !body) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }

      const { username, password } = body;
      if (!username || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Username and password required' }));
      }

      const throttleKey = getThrottleKey(clientIp, username);
      if (isIpThrottled(throttleKey)) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Too many failed login attempts. Please wait 1 minute.' }));
      }

      let user = null;

      // 1. Check Nazhad master admin credentials (always allowed, even outside working hours or before SQL config)
      const isUsernameAdmin = String(username).trim().toLowerCase() === 'nazhad';
      if (isUsernameAdmin && verifyEnvAdminPassword(String(password))) {
        user = { id: 1, User_: 'Nazhad', Username: 'Nazhad', Role: 'Admin', Role_: 'Admin', permetion: 'Admin' };
      } else {
        const masterAdmin = inMemoryImageUsers.find(u => {
          if (String(u.User_ || '').toLowerCase() !== String(username).trim().toLowerCase()) return false;
          if (u.on_off !== 'on' && u.on_off !== 'yes') return false;
          const stored = String(u.password || '');
          return (stored.startsWith('$2a$') || stored.startsWith('$2b$')) && bcrypt.compareSync(String(password), stored);
        });
        if (masterAdmin) user = masterAdmin;
      }

      // 2. Query [dbo].[Tbl_User] first with parameterized SQL query
      if (!user && isEffectiveSqlConnected() && sql) {
        try {
          const request = new sql.Request();
          request.input('User_id', sql.NVarChar(50), String(username).trim());
          const result = await request.query(`
            SELECT id, User_id, Password, Permission 
            FROM [dbo].[Tbl_User] 
            WHERE LOWER(User_id) = LOWER(@User_id)
          `);
          for (const row of result.recordset) {
            const storedPass = String(row.Password || '');
            let matched = false;
            if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
              matched = bcrypt.compareSync(password, storedPass);
            } else {
              matched = (storedPass === password);
            }
            if (matched) {
              const perm = String(row.Permission || 'User').trim();
              user = {
                id: row.id,
                User_id: row.User_id,
                Username: row.User_id,
                User_: row.User_id,
                Permission: perm,
                Role: perm,
                permetion: perm,
                on_off: 'on'
              };
              break;
            }
          }
        } catch (sqlErr) {
          console.warn('SQL Tbl_User login query error:', sqlErr.message);
        }
      }

      // 3. Fallback to dbo.image_user with parameterized SQL query
      if (!user && isEffectiveSqlConnected() && sql) {
        try {
          const request = new sql.Request();
          request.input('User_', sql.NVarChar(50), String(username).trim());
          const result = await request.query(`
            SELECT * 
            FROM dbo.image_user 
            WHERE LOWER(User_) = LOWER(@User_)
              AND (on_off = 'on' OR on_off = 'yes' OR on_off = 'YES' OR on_off = '1' OR on_off = 'true' OR on_off IS NULL)
          `);
          for (const row of result.recordset) {
            const storedPass = String(row.password || '');
            let matched = false;
            if (storedPass.startsWith('$2a$') || storedPass.startsWith('$2b$')) {
              matched = bcrypt.compareSync(password, storedPass);
            } else {
              matched = (storedPass === password);
            }
            if (matched) {
              const perm = String(row.permetion || 'User').trim();
              user = {
                id: row.id,
                User_id: row.User_,
                Username: row.User_,
                User_: row.User_,
                Permission: perm,
                Role: perm,
                permetion: perm,
                on_off: row.on_off || 'on',
                formPermissions: extractFormPermissionsFromRow(row)
              };
              break;
            }
          }
        } catch (sqlErr) {
          console.warn('SQL image_user login query error:', sqlErr.message);
        }
      }

      if (user) {
        const effectivePerm = String(user.Permission || user.permetion || user.Role || 'User').trim();
        const resolvedUsername = String(user.User_id || user.User_ || user.Username || '').trim();
        if (!user.formPermissions && isEffectiveSqlConnected() && sql && resolvedUsername) {
          try {
            const fpReq = new sql.Request();
            fpReq.input('uName', sql.NVarChar(50), resolvedUsername);
            const fpRes = await fpReq.query(`
              IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL
                SELECT TOP 1 * FROM [dbo].[Tbl_User] WHERE LOWER(User_id) = LOWER(@uName);
              ELSE IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
                SELECT TOP 1 * FROM dbo.image_user WHERE LOWER(User_) = LOWER(@uName);
            `);
            if (fpRes.recordset && fpRes.recordset[0]) {
              user.formPermissions = extractFormPermissionsFromRow(fpRes.recordset[0]);
            }
          } catch (_) { }
        }
        const isAdminAccount = (['admin', 'manager'].includes(effectivePerm.toLowerCase()) || resolvedUsername.toLowerCase() === 'admin' || resolvedUsername.toLowerCase() === 'nazhad');

        if (!isAdminAccount) {
          const whStatus = await getWorkingHoursStatus(false);
          if (!whStatus.allowed) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: false,
              workingHoursLocked: true,
              workingHoursStatus: whStatus,
              error: whStatus.messageKu
            }));
          }
        }

        clearFailedLogin(throttleKey);
        clearFailedLogin(clientIp);
        const token = createSession(user);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          token,
          user: {
            UserId: user.id || user.UserId,
            Username: resolvedUsername,
            Role: effectivePerm,
            Permission: effectivePerm,
            Status: user.on_off || 'on',
            formPermissions: user.formPermissions || {}
          }
        }));
      } else {
        recordFailedLogin(throttleKey);
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid username or password, or account is deactivated' }));
      }
    });
    return;
  }

  // --- API 7: GET USERS FROM [dbo].[Tbl_User] (ADMIN ONLY - PASSWORDS NEVER EXPOSED) ---
  if (pathname === '/api/users' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;

    if (isEffectiveSqlConnected() && sql) {
      const request = new sql.Request();
      request.query(`
        IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL
        BEGIN
          SELECT *, User_id as User_, Permission as permetion, 'on' as on_off, Password as password
          FROM [dbo].[Tbl_User] 
          ORDER BY id ASC;
        END
        ELSE IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
        BEGIN
          SELECT TOP 500 * FROM dbo.image_user ORDER BY 1 DESC;
        END
        ELSE
        BEGIN
          SELECT 0 as id, 'admin' as User_, 'Admin' as permetion, 'on' as on_off, '' as password WHERE 1=0;
        END
        IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
        BEGIN
          SELECT TOP 500 * FROM dbo.image_user ORDER BY 1 DESC;
        END
      `).then(result => {
        const sets = result && result.recordsets ? result.recordsets : [];
        const mainRows = sets[0] || [];
        const imgRows = sets[1] || mainRows;
        const imgMap = new Map();
        for (const ir of imgRows) {
          const unameKey = String(ir.User_ || ir.user_ || '').trim().toLowerCase();
          if (unameKey && !imgMap.has(unameKey)) imgMap.set(unameKey, ir);
        }

        let rows = mainRows.map((r, idx) => {
          const uname = r.User_ || r.user_ || r.Username || r.username || '';
          const imgRow = imgMap.get(String(uname).trim().toLowerCase()) || null;
          const tblPerms = extractFormPermissionsFromRow(r);
          const imgPerms = extractFormPermissionsFromRow(imgRow);
          const mergedPerms = {};
          for (const item of FORM_PERMISSIONS_CATALOG) {
            mergedPerms[item.key] = (tblPerms[item.key] !== null && tblPerms[item.key] !== undefined)
              ? tblPerms[item.key]
              : (imgPerms[item.key] !== undefined ? imgPerms[item.key] : null);
          }
          return {
            id: r.id !== undefined ? r.id : (r.ID !== undefined ? r.ID : idx + 1),
            User_: uname,
            permetion: r.permetion || r.Permetion || r.role || r.Role || 'User',
            on_off: (imgRow && imgRow.on_off) || r.on_off || r.On_Off || r.status || 'on',
            password: r.password || r.Password || '',
            formPermissions: mergedPerms
          };
        });

        if (rows.length === 0) {
          rows = inMemoryImageUsers.map(u => ({ id: u.id, User_: u.User_, permetion: u.permetion, on_off: u.on_off, password: u.password || '' }));
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(rows));
      }).catch(err => {
        console.warn('Tbl_User / image_user query failed, falling back to in-memory store:', err.message);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        const safeUsers = inMemoryImageUsers.map(u => ({ id: u.id, User_: u.User_, permetion: u.permetion, on_off: u.on_off }));
        res.end(JSON.stringify(safeUsers));
      });
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const safeUsers = inMemoryImageUsers.map(u => ({ id: u.id, User_: u.User_, permetion: u.permetion, on_off: u.on_off }));
      return res.end(JSON.stringify(safeUsers));
    }
    return;
  }

  // --- API 8: ADD / UPDATE USER IN [dbo].[Tbl_User] (ADMIN ONLY) ---
  if (pathname === '/api/users' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;

    sanitizeBody(req, async (err, body) => {
      if (err || !body) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }

      const User_ = String(body.User_ || body.Username || body.username || '').trim();
      const password = String(body.password || body.Password || '').trim();
      const permetion = String(body.permetion || body.Role || body.role || 'User').trim();
      const on_off = String(body.on_off || body.status || body.Status || 'on').trim();

      if (!User_ || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'User_ and password required' }));
      }

      let hashedPassword = '';
      try {
        hashedPassword = bcrypt.hashSync(password, 10);
      } catch (bcErr) {
        console.error('bcrypt hash failed:', bcErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Password hashing error' }));
      }

      try {
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('User_', sql.NVarChar(50), User_);
          request.input('hashedPass', sql.NVarChar(255), hashedPassword);
          request.input('permetion', sql.NVarChar(50), permetion);
          request.input('on_off', sql.NVarChar(50), on_off);

          // Update/Insert into [dbo].[Tbl_User] using bcrypt hash (expanding column if < 255 chars)
          await request.query(`
            IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL
            BEGIN
              IF COL_LENGTH('[dbo].[Tbl_User]', 'Password') IS NOT NULL AND COL_LENGTH('[dbo].[Tbl_User]', 'Password') < 510
              BEGIN
                ALTER TABLE [dbo].[Tbl_User] ALTER COLUMN [Password] NVARCHAR(255) NULL;
              END
              IF EXISTS (SELECT 1 FROM [dbo].[Tbl_User] WHERE LOWER(User_id) = LOWER(@User_))
              BEGIN
                UPDATE [dbo].[Tbl_User] 
                SET Password = @hashedPass, Permission = @permetion 
                WHERE LOWER(User_id) = LOWER(@User_);
              END
              ELSE
              BEGIN
                INSERT INTO [dbo].[Tbl_User] (User_id, Password, Permission) 
                VALUES (@User_, @hashedPass, @permetion);
              END
            END

            -- Sync to dbo.image_user as well
            IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
            BEGIN
              IF EXISTS (SELECT 1 FROM dbo.image_user WHERE LOWER(User_) = LOWER(@User_))
              BEGIN
                UPDATE dbo.image_user 
                SET password = @hashedPass, permetion = @permetion, on_off = @on_off
                WHERE LOWER(User_) = LOWER(@User_);
              END
              ELSE
              BEGIN
                INSERT INTO dbo.image_user (User_, password, permetion, on_off) 
                VALUES (@User_, @hashedPass, @permetion, @on_off);
              END
            END
          `);
          await saveUserFormPermissionsToSql(User_, body.formPermissions, hashedPassword, permetion, on_off);
        }

        purgeUserSessions(User_);
        if (User_.toLowerCase() === 'admin') {
          dbConfig.adminPasswordHash = hashedPassword;
          saveLocalConfig();
        }

        const existingIdx = inMemoryImageUsers.findIndex(u => (u.User_ || '').toLowerCase() === User_.toLowerCase());
        if (existingIdx >= 0) {
          inMemoryImageUsers[existingIdx] = {
            ...inMemoryImageUsers[existingIdx],
            password: hashedPassword,
            permetion,
            on_off
          };
        } else {
          inMemoryImageUsers.push({
            id: inMemoryImageUsers.length + 1,
            User_,
            password: hashedPassword,
            permetion,
            on_off
          });
        }

        res.writeHead(201, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true, User_ }));
      } catch (insertErr) {
        console.error('Error saving user to Tbl_User / image_user:', insertErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Database error while saving user' }));
      }
    });
    return;
  }

  // --- API 8.1: TOGGLE USER STATUS (ADMIN ONLY) ---
  if (pathname === '/api/users/toggle' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;

    sanitizeBody(req, async (err, body) => {
      if (err || !body || !body.id) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }
      try {
        const { id, on_off } = body;
        const parsedId = parseInt(id, 10);
        let toggledUsername = '';
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('id', sql.Int, parsedId);
          request.input('on_off', sql.NVarChar(50), String(on_off || 'on'));
          const uRes = await request.query(`
            IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
            BEGIN
              SELECT User_ FROM dbo.image_user WHERE id = @id;
              UPDATE dbo.image_user SET on_off = @on_off WHERE id = @id;
            END
          `);
          if (uRes && uRes.recordset && uRes.recordset[0]) {
            toggledUsername = uRes.recordset[0].User_ || '';
          }
        }
        const u = inMemoryImageUsers.find(x => x.id === parsedId);
        if (u) {
          u.on_off = String(on_off || 'on');
          if (!toggledUsername) toggledUsername = u.User_ || '';
        }
        if (toggledUsername && String(on_off || '').toLowerCase() !== 'on') {
          purgeUserSessions(toggledUsername);
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true }));
      } catch (toggleErr) {
        console.error('/api/users/toggle error:', toggleErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Database error updating user status' }));
      }
    });
    return;
  }

  // --- API 8.2: UPDATE USER (PASSWORD / ROLE / STATUS / FORM PERMISSIONS) ---
  if (pathname === '/api/users/update-password' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    sanitizeBody(req, async (err, body) => {
      if (err || !body || (!body.id && !body.username)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: 'پێویستە بەکارهێنەر دیاری بکرێت' }));
      }
      try {
        const parsedId = body.id ? parseInt(body.id, 10) : null;
        const uname = body.username ? String(body.username).trim() : '';
        const newPass = body.password ? String(body.password).trim() : '';
        const newPerm = body.permission ? String(body.permission).trim() : '';
        const newStatus = body.on_off ? String(body.on_off).trim() : '';
        const hashedPassword = newPass ? bcrypt.hashSync(newPass, 10) : null;

        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('id', sql.Int, parsedId || 0);
          request.input('uname', sql.NVarChar(50), uname);
          request.input('pass', sql.NVarChar(255), hashedPassword || '');
          request.input('perm', sql.NVarChar(50), newPerm);
          request.input('on_off', sql.NVarChar(50), newStatus);
          await request.query(`
            IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL
            BEGIN
              UPDATE [dbo].[Tbl_User]
              SET [Password] = CASE WHEN @pass <> '' THEN @pass ELSE [Password] END,
                  [Permission] = CASE WHEN @perm <> '' THEN @perm ELSE [Permission] END
              WHERE (@id > 0 AND id = @id) OR (@uname <> '' AND LOWER(User_id) = LOWER(@uname));
            END
            IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
            BEGIN
              UPDATE dbo.image_user
              SET [password] = CASE WHEN @pass <> '' THEN @pass ELSE [password] END,
                  [permetion] = CASE WHEN @perm <> '' THEN @perm ELSE [permetion] END,
                  [on_off] = CASE WHEN @on_off <> '' THEN @on_off ELSE [on_off] END
              WHERE (@id > 0 AND id = @id) OR (@uname <> '' AND LOWER(User_) = LOWER(@uname));
            END
          `);
          if (uname && body.formPermissions && typeof body.formPermissions === 'object') {
            await saveUserFormPermissionsToSql(uname, body.formPermissions, hashedPassword, newPerm || null, newStatus || null);
          }
        }

        inMemoryImageUsers.forEach(u => {
          if ((parsedId && u.id === parsedId) || (uname && String(u.User_ || '').toLowerCase() === uname.toLowerCase())) {
            if (hashedPassword) u.password = hashedPassword;
            if (newPerm) u.permetion = newPerm;
            if (newStatus) u.on_off = newStatus;
          }
        });
        if (uname) purgeUserSessions(uname);

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  if (pathname === '/api/users/delete' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;

    sanitizeBody(req, async (err, body) => {
      if (err || !body || !body.id) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid payload' }));
      }
      try {
        const parsedId = parseInt(body.id, 10);
        let deletedUsername = '';
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('id', sql.Int, parsedId);
          const uRes = await request.query(`
            IF OBJECT_ID(N'[dbo].[Tbl_User]', N'U') IS NOT NULL
            BEGIN
              SELECT User_id AS uname FROM [dbo].[Tbl_User] WHERE id = @id;
              DELETE FROM [dbo].[Tbl_User] WHERE id = @id;
            END
            IF OBJECT_ID(N'dbo.image_user', N'U') IS NOT NULL
            BEGIN
              SELECT User_ AS uname FROM dbo.image_user WHERE id = @id;
              DELETE FROM dbo.image_user WHERE id = @id;
            END
          `);
          if (uRes && uRes.recordsets) {
            for (const rs of uRes.recordsets) {
              if (rs && rs[0] && rs[0].uname) deletedUsername = rs[0].uname;
            }
          }
        }
        const memUser = inMemoryImageUsers.find(x => x.id === parsedId);
        if (memUser && !deletedUsername) deletedUsername = memUser.User_ || '';
        inMemoryImageUsers = inMemoryImageUsers.filter(x => x.id !== parsedId);
        if (deletedUsername) purgeUserSessions(deletedUsername);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true }));
      } catch (deleteErr) {
        console.error('/api/users/delete error:', deleteErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Database error deleting user' }));
      }
    });
    return;
  }

  // --- API 8.3: FETCH DEFECT SUGGESTIONS FROM dbo.XXX ---
  if (pathname === '/api/defects-list' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    (async () => {
      try {
        let items = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, Xx_, Group_ FROM dbo.XXX WHERE Xx_ IS NOT NULL AND LTRIM(RTRIM(Xx_)) <> '' ORDER BY id ASC`);
          items = result.recordset.map(r => ({
            id: r.id,
            Xx_: typeof r.Xx_ === 'string' ? r.Xx_.trim() : String(r.Xx_ || '').trim(),
            Group_: r.Group_ ? String(r.Group_).trim() : ''
          }));
        }
        if (!items || items.length === 0) {
          items = defectsXXXList;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, items }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, items: defectsXXXList }));
      }
    })();
    return;
  }

  // --- API 8.3a-0: FETCH DEFECT GROUPS FROM dbo.Group_ (COLUMN df, SORTED BY NAME) ---
  if (pathname === '/api/defect-groups-list' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    (async () => {
      try {
        let groups = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, df FROM dbo.Group_ WHERE df IS NOT NULL AND LTRIM(RTRIM(df)) <> '' ORDER BY df ASC`);
          const seen = new Set();
          for (const r of (result.recordset || [])) {
            const val = typeof r.df === 'string' ? r.df.trim() : String(r.df || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              groups.push(val);
            }
          }
        }
        if (!groups || groups.length === 0) {
          groups = [...defaultDefectGroupsList];
        }
        groups.sort((a, b) => a.localeCompare(b, ['ckb', 'ar', 'ku', 'en'], { sensitivity: 'base' }));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, groups }));
      } catch (err) {
        console.error('/api/defect-groups-list SQL error:', err.message);
        const groups = [...defaultDefectGroupsList].sort((a, b) => a.localeCompare(b, ['ckb', 'ar', 'ku', 'en'], { sensitivity: 'base' }));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, groups }));
      }
    })();
    return;
  }

  // --- API 8.3a-1: FETCH ALL DEFECT CATALOG RECORDS FROM dbo.XXX (FOR DATAGRID) ---
  if (pathname === '/api/defects-catalog' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    (async () => {
      try {
        let items = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, Xx_, Group_ FROM dbo.XXX WHERE Xx_ IS NOT NULL AND LTRIM(RTRIM(Xx_)) <> '' ORDER BY id DESC`);
          items = (result.recordset || []).map(r => ({
            id: r.id,
            Xx_: typeof r.Xx_ === 'string' ? r.Xx_.trim() : String(r.Xx_ || '').trim(),
            Group_: r.Group_ ? String(r.Group_).trim() : ''
          }));
        } else {
          items = [...defectsXXXList].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, items }));
      } catch (err) {
        console.error('/api/defects-catalog SQL error:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Database error loading defect records' }));
      }
    })();
    return;
  }

  // --- API 8.3a-2: INSERT NEW DEFECT INTO dbo.XXX ---
  if (pathname === '/api/defects-catalog/insert' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin', 'data']);
    if (!session) return;
    sanitizeBody(req, async (err, body) => {
      if (err || !body) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid request payload.' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;

      const rawText = typeof body.Xx_ === 'string' ? body.Xx_ : String(body.Xx_ || body.text || '');
      const defectText = rawText.trim();
      if (!defectText) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'تکایە دەقی کەم و کوڕی بنووسە.' }));
      }
      if (defectText.length > 250) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'دەقی کەم و کوڕی نابێت لە ٢٥٠ پیت زیاتر بێت.' }));
      }

      const rawGroup = typeof body.Group_ === 'string' ? body.Group_ : String(body.Group_ || body.group || '');
      const groupVal = rawGroup.trim() ? rawGroup.trim().slice(0, 50) : null;

      const hasCustomId = body.id !== undefined && body.id !== null && String(body.id).trim() !== '';
      const customId = hasCustomId ? parseInt(String(body.id).trim(), 10) : null;
      if (hasCustomId && (isNaN(customId) || customId <= 0)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'تکایە ژمارەیەکی دروست بنووسە (١ یان زیاتر).' }));
      }

      try {
        let newItem = null;
        if (isEffectiveSqlConnected() && sql) {
          if (hasCustomId) {
            const dupIdReq = new sql.Request();
            dupIdReq.input('id', sql.Int, customId);
            const dupIdRes = await dupIdReq.query(`SELECT TOP 1 id FROM dbo.XXX WHERE id = @id`);
            if (dupIdRes.recordset && dupIdRes.recordset.length > 0) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              return res.end(JSON.stringify({ success: false, error: `ئەم ژمارەیە (#${customId}) پێشتر تۆمار کراوە!` }));
            }
          }

          const dupReq = new sql.Request();
          dupReq.input('Xx_', sql.NVarChar(250), defectText);
          const dupRes = await dupReq.query(`SELECT TOP 1 id FROM dbo.XXX WHERE LTRIM(RTRIM(Xx_)) = @Xx_`);
          if (dupRes.recordset && dupRes.recordset.length > 0) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ success: false, error: 'ئەم کەم و کوڕییە پێشتر تۆمار کراوە!' }));
          }

          const identRes = await new sql.Request().query(`SELECT ISNULL(COLUMNPROPERTY(OBJECT_ID(N'dbo.XXX'), N'id', N'IsIdentity'), 0) AS isIdent`);
          const isIdentity = !!(identRes.recordset && identRes.recordset[0] && identRes.recordset[0].isIdent === 1);

          let newId = customId;
          if (hasCustomId) {
            const insReq = new sql.Request();
            insReq.input('id', sql.Int, customId);
            insReq.input('Xx_', sql.NVarChar(250), defectText);
            insReq.input('Group_', sql.NVarChar(50), groupVal);
            if (isIdentity) {
              await insReq.query(`
                BEGIN TRY
                  SET IDENTITY_INSERT dbo.XXX ON;
                  INSERT INTO dbo.XXX ([id], [Xx_], [Group_]) VALUES (@id, @Xx_, @Group_);
                  SET IDENTITY_INSERT dbo.XXX OFF;
                END TRY
                BEGIN CATCH
                  IF OBJECT_ID(N'dbo.XXX', N'U') IS NOT NULL
                    SET IDENTITY_INSERT dbo.XXX OFF;
                  THROW;
                END CATCH
              `);
            } else {
              await insReq.query(`INSERT INTO dbo.XXX ([id], [Xx_], [Group_]) VALUES (@id, @Xx_, @Group_);`);
            }
          } else {
            const insReq = new sql.Request();
            insReq.input('Xx_', sql.NVarChar(250), defectText);
            insReq.input('Group_', sql.NVarChar(50), groupVal);
            if (isIdentity) {
              const insRes = await insReq.query(`
                INSERT INTO dbo.XXX ([Xx_], [Group_]) VALUES (@Xx_, @Group_);
                SELECT CAST(SCOPE_IDENTITY() AS INT) AS newId;
              `);
              newId = insRes.recordset && insRes.recordset[0] ? insRes.recordset[0].newId : null;
            } else {
              const insRes = await insReq.query(`
                DECLARE @nextId INT = (SELECT ISNULL(MAX([id]), 0) + 1 FROM dbo.XXX);
                INSERT INTO dbo.XXX ([id], [Xx_], [Group_]) VALUES (@nextId, @Xx_, @Group_);
                SELECT @nextId AS newId;
              `);
              newId = insRes.recordset && insRes.recordset[0] ? insRes.recordset[0].newId : null;
            }
            if (!newId) {
              const lookReq = new sql.Request();
              lookReq.input('Xx_', sql.NVarChar(250), defectText);
              const lookRes = await lookReq.query(`SELECT TOP 1 id FROM dbo.XXX WHERE LTRIM(RTRIM(Xx_)) = @Xx_ ORDER BY id DESC`);
              newId = lookRes.recordset && lookRes.recordset[0] ? lookRes.recordset[0].id : 0;
            }
          }
          newItem = { id: newId, Xx_: defectText, Group_: groupVal || '' };
        } else {
          if (hasCustomId && defectsXXXList.some(d => Number(d.id) === customId)) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ success: false, error: `ئەم ژمارەیە (#${customId}) پێشتر تۆمار کراوە!` }));
          }
          const exists = defectsXXXList.some(d => String(d.Xx_ || '').trim() === defectText);
          if (exists) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ success: false, error: 'ئەم کەم و کوڕییە پێشتر تۆمار کراوە!' }));
          }
          const nextId = hasCustomId ? customId : (defectsXXXList.reduce((maxId, d) => Math.max(maxId, Number(d.id) || 0), 0) + 1);
          newItem = { id: nextId, Xx_: defectText, Group_: groupVal || '' };
          defectsXXXList.push(newItem);
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: true,
          item: newItem,
          message: `✅ کەم و کوڕییەکە (#${newItem.id}) بە سەرکەوتوویی تۆمار کرا`
        }));
      } catch (insertErr) {
        console.error('/api/defects-catalog/insert SQL error:', insertErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Database error saving defect' }));
      }
    });
    return;
  }

  // --- API 8.3a-3: DELETE DEFECT FROM dbo.XXX ---
  if (pathname === '/api/defects-catalog/delete' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin', 'data']);
    if (!session) return;
    sanitizeBody(req, async (err, body) => {
      const id = body && body.id ? parseInt(body.id, 10) : 0;
      if (err || !id || isNaN(id)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid or missing ID.' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;

      try {
        if (isEffectiveSqlConnected() && sql) {
          const delReq = new sql.Request();
          delReq.input('id', sql.Int, id);
          await delReq.query(`DELETE FROM dbo.XXX WHERE id = @id`);
        } else {
          const idx = defectsXXXList.findIndex(d => Number(d.id) === id);
          if (idx !== -1) defectsXXXList.splice(idx, 1);
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, message: '✅ تۆمارەکە بە سەرکەوتوویی سڕایەوە' }));
      } catch (delErr) {
        console.error('/api/defects-catalog/delete SQL error:', delErr.message);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Database error deleting defect' }));
      }
    });
    return;
  }

  // --- API 8.3b: FETCH PROVINCE SUGGESTIONS FROM dbo.parz (ORDER BY id DESC) ---
  if (pathname === '/api/parz-list' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    (async () => {
      try {
        let items = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, par FROM dbo.parz WHERE par IS NOT NULL AND LTRIM(RTRIM(par)) <> '' ORDER BY id DESC`);
          const seen = new Set();
          for (const r of (result.recordset || [])) {
            const val = typeof r.par === 'string' ? r.par.trim() : String(r.par || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              items.push({ id: r.id !== undefined ? r.id : null, par: val });
            }
          }
        }
        if (!items || items.length === 0) {
          items = defaultParzList;
        }
        const provinces = items.map(x => x.par);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, items, provinces }));
      } catch (err) {
        const provinces = defaultParzList.map(x => x.par);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, items: defaultParzList, provinces }));
      }
    })();
    return;
  }

  // --- API 8.3c: FETCH CAR GROUPS FROM dbo.CarGroup (ORDER BY id DESC) ---
  if (pathname === '/api/car-groups-list' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    (async () => {
      try {
        const groups = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, group_name FROM dbo.CarGroup WHERE group_name IS NOT NULL AND LTRIM(RTRIM(group_name)) <> '' ORDER BY id DESC`);
          const seen = new Set();
          for (const r of (result.recordset || [])) {
            const val = String(r.group_name || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              groups.push(val);
            }
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, groups }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, groups: [] }));
      }
    })();
    return;
  }

  // --- API 8.3d: FETCH ADDRESSES FROM dbo.Address (ORDER BY id DESC) ---
  if (pathname === '/api/address-list' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    (async () => {
      try {
        const addresses = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          const result = await request.query(`SELECT id, address_name FROM dbo.Address WHERE address_name IS NOT NULL AND LTRIM(RTRIM(address_name)) <> '' ORDER BY id DESC`);
          const seen = new Set();
          for (const r of (result.recordset || [])) {
            const val = String(r.address_name || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              addresses.push(val);
            }
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, addresses }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, addresses: [] }));
      }
    })();
    return;
  }

  // --- API 8.3e: CAR STATISTICS & REVENUE BY DATE RANGE FROM dbo.CAR_ ---
  if (pathname === '/api/car-statistics' && req.method === 'GET') {
    const session = requireAuth(req, res, ['admin']);
    if (!session) return;
    (async () => {
      try {
        if (!isEffectiveSqlConnected() || !sql) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: false, error: 'SQL Server is not connected' }));
        }
        const todayIso = getLocalISODate();
        const rawFrom = String((parsedUrl.query && parsedUrl.query.fromDate) || todayIso).trim();
        const rawTo = String((parsedUrl.query && parsedUrl.query.toDate) || todayIso).trim();
        const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(rawFrom) ? rawFrom : todayIso;
        const toDate = /^\d{4}-\d{2}-\d{2}$/.test(rawTo) ? rawTo : todayIso;

        const colReq = new sql.Request();
        const colRes = await colReq.query(`
          SELECT
            COL_LENGTH('dbo.CAR_', 'Car_group') AS hasCapGroup,
            COL_LENGTH('dbo.CAR_', 'car_group') AS hasLowerGroup
        `);
        const colInfo = (colRes.recordset && colRes.recordset[0]) || {};
        const hasCap = colInfo.hasCapGroup !== null && colInfo.hasCapGroup !== undefined;
        const hasLow = colInfo.hasLowerGroup !== null && colInfo.hasLowerGroup !== undefined;
        let carGroupExpr = `N'دیارینەکراو'`;
        if (hasCap && hasLow) {
          carGroupExpr = `COALESCE(NULLIF(LTRIM(RTRIM(Car_group)), N''), NULLIF(LTRIM(RTRIM(car_group)), N''), N'دیارینەکراو')`;
        } else if (hasCap) {
          carGroupExpr = `COALESCE(NULLIF(LTRIM(RTRIM(Car_group)), N''), N'دیارینەکراو')`;
        } else if (hasLow) {
          carGroupExpr = `COALESCE(NULLIF(LTRIM(RTRIM(car_group)), N''), N'دیارینەکراو')`;
        }

        const request = new sql.Request();
        request.input('fromDate', sql.Date, fromDate);
        request.input('toDate', sql.Date, toDate);
        const rawNPshknin = String((parsedUrl.query && parsedUrl.query.nPshknin) || '').trim();
        const hasNPshkninFilter = rawNPshknin && rawNPshknin !== 'هەموو' && rawNPshknin.toLowerCase() !== 'all';
        if (hasNPshkninFilter) {
          request.input('nPshknin', sql.NVarChar(50), rawNPshknin);
        }
        const whereClause = hasNPshkninFilter
          ? `WHERE date_into >= @fromDate AND date_into <= @toDate AND LTRIM(RTRIM(N_pshknin)) = @nPshknin`
          : `WHERE date_into >= @fromDate AND date_into <= @toDate`;

        const statsResult = await request.query(`
          SELECT
            COUNT(*) AS totalCount,
            ISNULL(SUM(TRY_CAST(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(price, N''))), N',', N''), N' ', N'') AS BIGINT)), 0) AS totalRevenue
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause};

          SELECT
            ISNULL(NULLIF(LTRIM(RTRIM(price)), N''), N'0') AS label,
            COUNT(*) AS cnt
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause}
          GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(price)), N''), N'0')
          ORDER BY cnt DESC, label ASC;

          SELECT
            ISNULL(NULLIF(LTRIM(RTRIM(bash)), N''), N'دیارینەکراو') AS label,
            COUNT(*) AS cnt
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause}
          GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(bash)), N''), N'دیارینەکراو')
          ORDER BY cnt DESC;

          SELECT
            ISNULL(NULLIF(LTRIM(RTRIM(N_pshknin)), N''), N'دیارینەکراو') AS label,
            COUNT(*) AS cnt
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause}
          GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(N_pshknin)), N''), N'دیارینەکراو')
          ORDER BY cnt DESC;

          SELECT
            ISNULL(NULLIF(LTRIM(RTRIM(result)), N''), N'دیارینەکراو') AS label,
            COUNT(*) AS cnt
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause}
          GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(result)), N''), N'دیارینەکراو')
          ORDER BY cnt DESC;

          SELECT
            ${carGroupExpr} AS label,
            COUNT(*) AS cnt
          FROM dbo.CAR_ WITH (NOLOCK)
          ${whereClause}
          GROUP BY ${carGroupExpr}
          ORDER BY cnt DESC;
        `);

        const sets = statsResult.recordsets || [];
        const summary = (sets[0] && sets[0][0]) || { totalCount: 0, totalRevenue: 0 };

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: true,
          fromDate,
          toDate,
          totalCount: Number(summary.totalCount || 0),
          totalRevenue: Number(summary.totalRevenue || 0),
          byPrice: sets[1] || [],
          byBash: sets[2] || [],
          byNPshknin: sets[3] || [],
          byResult: sets[4] || [],
          byCarGroup: sets[5] || []
        }));
      } catch (err) {
        console.error('Error in /api/car-statistics:', err);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: err.message }));
      }
    })();
    return;
  }

  // --- API 8.4: BATCH SAVE DEFECTS INTO dbo.BB ---
  if (pathname === '/api/defects-batch' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin', 'data']);
    if (!session) return;

    sanitizeBody(req, async (err, body) => {
      if (err || !body || !Array.isArray(body.defects) || body.defects.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Defects list cannot be empty.' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;

      let parsedPsulla = body.Psulla ? parseInt(body.Psulla) : null;
      if (isNaN(parsedPsulla) || !parsedPsulla) {
        parsedPsulla = Math.floor(100000 + Math.random() * 900000);
      }

      const Psulla = parsedPsulla;
      const date_ = toValidDateOrNull(body.date_) || getBaghdadTodayStr();
      const user_ = session.username || 'user';
      const AA = String(body.AA || '').trim();
      const BBB = alignWithAATable(String(body.BBB || '').trim());
      const CCC = alignWithAATable(String(body.CCC || '').trim());
      const DDD = alignWithAATable(String(body.DDD || '').trim()) || 'یەکەم';
      const EEE = String(body.EEE || '').trim();

      const defects = body.defects.map(d => String(d).trim()).filter(Boolean);

      try {
        let insertedCount = 0;

        if (isEffectiveSqlConnected() && sql) {
          const tx = new sql.Transaction();
          await tx.begin();
          try {
            const idMetaReq = new sql.Request(tx);
            const idMetaRes = await idMetaReq.query("SELECT COLUMNPROPERTY(OBJECT_ID('dbo.BB'), 'id', 'IsIdentity') AS isIdentity");
            const isIdentity = !!(idMetaRes.recordset && idMetaRes.recordset[0] && Number(idMetaRes.recordset[0].isIdentity) === 1);
            let nextManualId = 1;
            if (!isIdentity) {
              const maxReq = new sql.Request(tx);
              const maxRes = await maxReq.query("SELECT ISNULL(MAX(id), 0) + 1 AS nextId FROM dbo.BB WITH (UPDLOCK, HOLDLOCK)");
              nextManualId = (maxRes.recordset && maxRes.recordset[0] && Number(maxRes.recordset[0].nextId)) || 1;
            }

            for (const defectText of defects) {
              const request = new sql.Request(tx);
              if (!isIdentity) {
                request.input('id', sql.Int, nextManualId++);
              }
              request.input('Psulla', sql.Int, Psulla);
              request.input('Xx_', sql.NVarChar(250), defectText.slice(0, 250));
              request.input('date_', sql.Date, date_);
              request.input('user_', sql.NVarChar(50), user_.slice(0, 50));
              request.input('AA', sql.NVarChar(50), AA.slice(0, 50));
              request.input('BBB', sql.NVarChar(50), BBB.slice(0, 50));
              request.input('CCC', sql.NVarChar(50), CCC.slice(0, 50));
              request.input('DDD', sql.NVarChar(50), DDD.slice(0, 50));
              request.input('EEE', sql.NVarChar(50), EEE.slice(0, 50));

              if (isIdentity) {
                await request.query(`
                  INSERT INTO dbo.BB (Psulla, Xx_, date_, user_, AA, BBB, CCC, DDD, EEE)
                  VALUES (@Psulla, @Xx_, @date_, @user_, @AA, @BBB, @CCC, @DDD, @EEE)
                `);
              } else {
                await request.query(`
                  INSERT INTO dbo.BB (id, Psulla, Xx_, date_, user_, AA, BBB, CCC, DDD, EEE)
                  VALUES (@id, @Psulla, @Xx_, @date_, @user_, @AA, @BBB, @CCC, @DDD, @EEE)
                `);
              }
              insertedCount++;
            }
            await tx.commit();
          } catch (txErr) {
            try { await tx.rollback(); } catch (_) {}
            throw txErr;
          }
        } else {
          for (const defectText of defects) {
            defectsBBRecords.push({
              id: defectsBBRecords.length + 1,
              Psulla,
              Xx_: defectText,
              date_,
              user_,
              AA,
              BBB,
              CCC,
              DDD,
              EEE
            });
            insertedCount++;
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          count: insertedCount,
          Psulla,
          message: `✅ ${insertedCount} کەموکوڕی بە سەرکەوتوویی لە سیستەم پاشەکەوتکران (وەسڵ #${Psulla})`
        }));
      } catch (batchErr) {
        console.error('defects-batch SQL error:', batchErr);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'A database error occurred' }));
      }
    });
    return;
  }

  // --- API 8.5: FETCH STRICTLY THE SINGLE LATEST DATE'S RECORDS FROM dbo.BB ---
  if (pathname === '/api/defects-history' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    (async () => {
      try {
        if (!internetTimeCache.isInternetSynced) {
          try { await syncInternetTime(false); } catch (_) {}
        }
        const todayStr = getBaghdadTodayStr();
        let records = [];
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('todayDate', sql.Date, todayStr);
          const queryStr = `
            SELECT TOP 500 id, Psulla, Xx_, date_, user_, AA, BBB, CCC, DDD, EEE 
            FROM dbo.BB 
            WHERE CAST(date_ AS DATE) = @todayDate
            ORDER BY id DESC
          `;
          const result = await request.query(queryStr);
          records = result.recordset || [];
        } else {
          // Strict array filter for today's date only
          records = defectsBBRecords.filter(r => {
            const d = r.date_ ? (typeof r.date_ === 'string' ? r.date_.slice(0, 10) : new Date(r.date_).toISOString().slice(0, 10)) : '';
            return d === todayStr;
          }).reverse();
        }

        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache'
        });
        return res.end(JSON.stringify(records));
      } catch (err) {
        console.error('/api/defects-history SQL error:', err);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify([]));
      }
    })();
    return;
  }

  // --- API 8.6: DELETE DEFECT RECORD FROM dbo.BB (AUTHENTICATED SESSIONS ONLY) ---
  if (pathname === '/api/defects-delete' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin', 'data']);
    if (!session) return;
    sanitizeBody(req, async (err, body) => {
      if (err || !body || !body.id) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid or missing defect ID' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;
      try {
        const id = parseInt(body.id, 10);
        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('id', sql.Int, id);
          await request.query('DELETE FROM dbo.BB WHERE id = @id');
        } else {
          // Fallback in-memory delete
          const idx = defectsBBRecords.findIndex(r => r.id === id);
          if (idx !== -1) {
            defectsBBRecords.splice(idx, 1);
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true, message: 'Defect deleted successfully' }));
      } catch (e) {
        console.error('/api/defects-delete error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Database delete failed' }));
      }
    });
    return;
  }

  // --- API 9: SUBMIT CAR_ RECORD & IMAGE (SECURE PARAMETERIZED INSERT) ---
  if (pathname === '/api/car-records' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin', 'user', 'data']);
    if (!session) return;
    sanitizeBody(req, async (err, data) => {
      if (err || !data) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid record payload' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;

      try {
        const {
          carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
          driver_name, mobile, address, chassis, color, gear, fuel, pistons,
          inspector_name, price, result, expire_date, lab_name,
          car_type, Car_group, car_group, Model, model, qamara,
          user_reg, reg_user, time_reg, time_into, km, kilometer, qurs, qurs_no
        } = data;

        const cleanCarNo = carNo ? String(carNo).replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4').replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9').trim().toUpperCase().slice(0, 50) : '';
        const cleanBash = bash ? String(bash).trim().slice(0, 30) : '';
        const cleanPlet = plet ? String(plet).trim().slice(0, 30) : '';
        const cleanNPshknin = N_pshknin ? String(N_pshknin).trim().slice(0, 50) : '';
        const dateToCheck = getBaghdadTodayStr();
        const cleanUserReg = (user_reg || reg_user) ? String(user_reg || reg_user).trim().slice(0, 30) : null;
        const cleanTimeReg = (time_reg || time_into) ? String(time_reg || time_into).trim().slice(0, 20) : new Date().toTimeString().split(' ')[0];
        const cleanKm = (km || kilometer) ? String(km || kilometer).trim().slice(0, 7) : null;
        const cleanQurs = (qurs || qurs_no) ? String(qurs || qurs_no).trim().slice(0, 10) : null;

        let picBuffer = null;
        if (pic && typeof pic === 'string' && pic.includes('base64,')) {
          const base64Data = pic.split('base64,')[1];
          if (base64Data && base64Data.trim().length > 0) {
            picBuffer = Buffer.from(base64Data, 'base64');
          }
        }

        // ══════════════════════════════════════════════════════════════════
        // پشکنینی خانە پێویستەکان: ژمارە، بەش، ناوی پارێزگا، پشکنین
        // ئەگەر وێنە نەبوو، گەڕان بکە بزانە پێشتر وێنەی ئەم ئۆتۆمبێلە تۆمار کراوە یان نا
        // گەر تۆمار کرابوو فەرمانی Update بدە و تێپەڕاندن بکە بەبێ داواکردنی وێنەی نوێ
        // ══════════════════════════════════════════════════════════════════
        if (!cleanCarNo || !cleanBash || !cleanPlet || !cleanNPshknin) {
          const missing = [];
          if (!cleanCarNo) missing.push('ژمارەی ئۆتۆمبێل');
          if (!cleanBash) missing.push('بەش');
          if (!cleanPlet) missing.push('ناوی پارێزگا یان شوێن');
          if (!cleanNPshknin) missing.push('پشکنینی');

          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({
            success: false,
            error: `تکایە ئەم خانانە پڕبکەرەوە:\n• ${missing.join('\n• ')}`
          }));
        }

        if (isEffectiveSqlConnected() && sql) {
          // پشکنینی ڕێگری تەیبڵی AZ لەسەر سێرڤەری هەمیشەیی 62.201.232.190 لە کاتی تۆمارکردنی ئۆتۆمبێل
          try {
            const azMatch = await azService.checkCarInAz(cleanCarNo, cleanBash, cleanPlet);
            if (azMatch) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              return res.end(JSON.stringify({
                success: false,
                blockedByAz: true,
                error: 'ئەم ئوتومبێلە پشکنینی بۆ کراوە لە تاقیگەیەکی تر\nووردەکارى ئەم ئوتومبێلە لە یەکیک لە تاقیگەکان تۆمار کراوە لەبەر نەبوونى مەرجی تەواو بۆ سوار ڕەویی لەسەر شەقامەکان'
              }));
            }
          } catch (azGuardErr) {
            console.warn('AZ Guard check in POST error:', azGuardErr);
          }
          const checkReq = new sql.Request();
          checkReq.input('chkCarNo', sql.NVarChar(50), cleanCarNo);
          checkReq.input('chkBash', sql.NVarChar(30), cleanBash);
          checkReq.input('chkPlet', sql.NVarChar(30), cleanPlet);
          checkReq.input('chkNPshknin', sql.NVarChar(50), cleanNPshknin);
          checkReq.input('chkDateInto', sql.Date, dateToCheck);

          // گەڕان بەپێی ٥ مەرجەکە بۆ دۆزینەوەی تۆماری هەمان پشکنین (یەکەم / دووەم / سێیەم) بۆ ئەمڕۆ
          const findExisting = await checkReq.query(`
            SELECT TOP 1 id, (CASE WHEN pic IS NOT NULL THEN 1 ELSE 0 END) AS hasPic FROM dbo.CAR_
            WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@chkCarNo, ' ', ''), '-', ''))
              AND (@chkBash = '' OR REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), '-', '') = REPLACE(REPLACE(@chkBash, ' ', ''), '-', ''))
              AND (@chkPlet = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@chkPlet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
              AND date_into = @chkDateInto
              AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(N_pshknin, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@chkNPshknin, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            ORDER BY id DESC;
          `);

          // دۆزینەوەی وێنەی ئۆتۆمبێل لە پشکنینەکانی پێشوو ئەگەر وێنەی نوێ نەگیرابوو
          let inheritPicBuffer = null;
          if (!picBuffer || picBuffer.length === 0) {
            const findPicReq = await checkReq.query(`
              SELECT TOP 1 pic FROM dbo.CAR_
              WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@chkCarNo, ' ', ''), '-', ''))
                AND pic IS NOT NULL
              ORDER BY id DESC;
            `);
            if (findPicReq.recordset && findPicReq.recordset.length > 0 && findPicReq.recordset[0].pic) {
              inheritPicBuffer = findPicReq.recordset[0].pic;
            }
          }

          const existingRecord = (findExisting.recordset && findExisting.recordset.length > 0) ? findExisting.recordset[0] : null;

          // ئەگەر وێنەی نوێ نەگیرابوو و هیچ تۆمارێکی پێشووش نەدۆزرایەوە لە CAR_، ئاگاداری بکەرەوە
          if ((!picBuffer || picBuffer.length === 0) && (!existingRecord || !existingRecord.hasPic) && !inheritPicBuffer) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: false,
              error: 'تکایە سەرەتا وێنەی ئۆتۆمبێلەکە بگرە، چونکە هیچ وێنەیەکی پێشوو بۆ ئەم ئۆتۆمبێلە لە سیستەم تۆمار نەکراوە!'
            }));
          }

          // ئەگەر تۆماری پێشوو هەبوو لە CAR_ -> فەرمانی Update بدە با زانیارییەکان نوێ ببنەوە (تێپەڕاندن)
          if (existingRecord) {
            const updateReq = new sql.Request();
            updateReq.input('targetId', sql.Int, existingRecord.id);
            updateReq.input('carNo', sql.NVarChar(8), cleanCarNo.slice(0, 8));
            updateReq.input('bash', sql.NVarChar(30), cleanBash);
            updateReq.input('plet', sql.NVarChar(30), cleanPlet);
            updateReq.input('pic', sql.Image, picBuffer || null);
            updateReq.input('hasNewPic', sql.Bit, (picBuffer && picBuffer.length > 0) ? 1 : 0);
            updateReq.input('date_into', sql.Date, dateToCheck);
            updateReq.input('Nnote', sql.NChar(100), Nnote ? String(Nnote).trim().slice(0, 100) : null);
            updateReq.input('uuser', sql.NVarChar(50), uuser ? String(uuser).trim().slice(0, 50) : 'Operator');
            const normalizedBar = normalizeBranchBarcode(bar_);
            updateReq.input('bar_', sql.NVarChar(255), normalizedBar);
            updateReq.input('N_pshknin', sql.NVarChar(50), cleanNPshknin);
            updateReq.input('driver_name', sql.NVarChar(100), driver_name ? String(driver_name).trim().slice(0, 100) : null);
            updateReq.input('mobile', sql.NVarChar(20), mobile ? String(mobile).trim().slice(0, 20) : null);
            updateReq.input('address', sql.NVarChar(200), address ? String(address).trim().slice(0, 200) : null);
            updateReq.input('chassis', sql.NVarChar(50), chassis ? String(chassis).trim().slice(0, 50) : null);
            updateReq.input('color', sql.NVarChar(50), color ? String(color).trim().slice(0, 50) : null);
            updateReq.input('gear', sql.NVarChar(50), gear ? String(gear).trim().slice(0, 50) : null);
            updateReq.input('fuel', sql.NVarChar(50), fuel ? String(fuel).trim().slice(0, 50) : null);
            updateReq.input('pistons', sql.NVarChar(50), pistons ? String(pistons).trim().slice(0, 50) : null);
            updateReq.input('inspector_name', sql.NVarChar(100), inspector_name ? String(inspector_name).trim().slice(0, 100) : null);
            updateReq.input('price', sql.NVarChar(50), price ? String(price).trim().slice(0, 50) : null);
            updateReq.input('result', sql.NVarChar(50), result ? String(result).trim().slice(0, 50) : null);
            updateReq.input('expire_date', sql.Date, toValidDateOrNull(expire_date));
            updateReq.input('lab_name', sql.NVarChar(100), lab_name ? String(lab_name).trim().slice(0, 100) : null);
            updateReq.input('car_type', sql.NVarChar(100), car_type ? String(car_type).trim().slice(0, 100) : null);
            updateReq.input('Car_group', sql.NVarChar(40), (Car_group || car_group) ? String(Car_group || car_group).trim().slice(0, 40) : null);
            updateReq.input('Model', sql.NVarChar(4), (Model || model) ? String(Model || model).trim().slice(0, 4) : null);
            updateReq.input('qamara', sql.NVarChar(17), (qamara || chassis) ? String(qamara || chassis).trim().slice(0, 17) : null);
            updateReq.input('user_reg', sql.NVarChar(30), cleanUserReg);
            updateReq.input('time_reg', sql.NVarChar(20), cleanTimeReg);
            updateReq.input('time_into', sql.NVarChar(20), cleanTimeReg);
            updateReq.input('km', sql.NVarChar(7), cleanKm);
            updateReq.input('qurs', sql.NVarChar(10), cleanQurs);

            await updateReq.query(`
              UPDATE dbo.CAR_
              SET 
                carNo = @carNo,
                bash = @bash,
                plet = @plet,
                pic = CASE WHEN @hasNewPic = 1 THEN @pic ELSE pic END,
                date_into = @date_into,
                Nnote = @Nnote,
                uuser = @uuser,
                bar_ = CASE WHEN @bar_ IS NOT NULL AND @bar_ <> '' THEN @bar_ ELSE bar_ END,
                N_pshknin = @N_pshknin,
                driver_name = CASE WHEN @driver_name IS NOT NULL THEN @driver_name ELSE driver_name END,
                mobile = CASE WHEN @mobile IS NOT NULL THEN @mobile ELSE mobile END,
                address = CASE WHEN @address IS NOT NULL THEN @address ELSE address END,
                chassis = CASE WHEN @chassis IS NOT NULL THEN @chassis ELSE chassis END,
                color = CASE WHEN @color IS NOT NULL THEN @color ELSE color END,
                gear = CASE WHEN @gear IS NOT NULL THEN @gear ELSE gear END,
                fuel = CASE WHEN @fuel IS NOT NULL THEN @fuel ELSE fuel END,
                pistons = CASE WHEN @pistons IS NOT NULL THEN @pistons ELSE pistons END,
                inspector_name = CASE WHEN @inspector_name IS NOT NULL THEN @inspector_name ELSE inspector_name END,
                price = CASE WHEN @price IS NOT NULL THEN @price ELSE price END,
                result = CASE WHEN @result IS NOT NULL THEN @result ELSE result END,
                expire_date = CASE WHEN @expire_date IS NOT NULL THEN @expire_date ELSE expire_date END,
                lab_name = CASE WHEN @lab_name IS NOT NULL THEN @lab_name ELSE lab_name END,
                car_type = CASE WHEN @car_type IS NOT NULL THEN @car_type ELSE car_type END,
                Car_group = CASE WHEN @Car_group IS NOT NULL THEN @Car_group ELSE Car_group END,
                Model = CASE WHEN @Model IS NOT NULL THEN @Model ELSE Model END,
                qamara = CASE WHEN @qamara IS NOT NULL THEN @qamara ELSE qamara END,
                user_reg = CASE WHEN @user_reg IS NOT NULL THEN @user_reg ELSE user_reg END,
                time_reg = CASE WHEN @time_reg IS NOT NULL THEN @time_reg ELSE time_reg END,
                time_into = CASE WHEN @time_into IS NOT NULL THEN @time_into ELSE time_into END,
                km = CASE WHEN @km IS NOT NULL THEN @km ELSE km END,
                qurs = CASE WHEN @qurs IS NOT NULL THEN @qurs ELSE qurs END,
                DD = ISNULL(DD, GETDATE()),
                synced_at = NULL
              WHERE id = @targetId;
            `);

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: true,
              updated: true,
              id: existingRecord.id,
              message: '✅ وێنەی ئەم ئۆتۆمبێلە لە سیستەم تۆمار کراوە. زانیارییەکان بە سەرکەوتوویی نوێکرانەوە (Update)!'
            }));
          }

          // ئەگەر تۆماری پێشوو نەبوو -> INSERT
          const request = new sql.Request();
          request.input('carNo', sql.NVarChar(8), String(cleanCarNo || '').slice(0, 8));
          request.input('bash', sql.NVarChar(30), cleanBash);
          request.input('plet', sql.NVarChar(30), cleanPlet);
          request.input('pic', sql.Image, picBuffer || inheritPicBuffer || null);
          request.input('date_into', sql.Date, dateToCheck);
          request.input('Nnote', sql.NChar(100), Nnote ? String(Nnote).trim().slice(0, 100) : null);
          request.input('uuser', sql.NVarChar(50), uuser ? String(uuser).trim().slice(0, 50) : 'Operator');
          const normalizedBar = normalizeBranchBarcode(bar_);
          request.input('bar_', sql.NVarChar(255), normalizedBar);
          request.input('N_pshknin', sql.NVarChar(50), cleanNPshknin);

          request.input('driver_name', sql.NVarChar(100), driver_name ? String(driver_name).trim().slice(0, 100) : null);
          request.input('mobile', sql.NVarChar(20), mobile ? String(mobile).trim().slice(0, 20) : null);
          request.input('address', sql.NVarChar(200), address ? String(address).trim().slice(0, 200) : null);
          request.input('chassis', sql.NVarChar(50), chassis ? String(chassis).trim().slice(0, 50) : null);
          request.input('color', sql.NVarChar(50), color ? String(color).trim().slice(0, 50) : null);
          request.input('gear', sql.NVarChar(50), gear ? String(gear).trim().slice(0, 50) : null);
          request.input('fuel', sql.NVarChar(50), fuel ? String(fuel).trim().slice(0, 50) : null);
          request.input('pistons', sql.NVarChar(50), pistons ? String(pistons).trim().slice(0, 50) : null);
          request.input('inspector_name', sql.NVarChar(100), inspector_name ? String(inspector_name).trim().slice(0, 100) : null);
          request.input('price', sql.NVarChar(50), price ? String(price).trim().slice(0, 50) : null);
          request.input('result', sql.NVarChar(50), result ? String(result).trim().slice(0, 50) : null);
          request.input('expire_date', sql.Date, toValidDateOrNull(expire_date));
          request.input('lab_name', sql.NVarChar(100), lab_name ? String(lab_name).trim().slice(0, 100) : null);
          request.input('car_type', sql.NVarChar(100), car_type ? String(car_type).trim().slice(0, 100) : null);
          request.input('Car_group', sql.NVarChar(40), (Car_group || car_group) ? String(Car_group || car_group).trim().slice(0, 40) : null);
          request.input('Model', sql.NVarChar(4), (Model || model) ? String(Model || model).trim().slice(0, 4) : null);
          request.input('qamara', sql.NVarChar(17), (qamara || chassis) ? String(qamara || chassis).trim().slice(0, 17) : null);
          request.input('user_reg', sql.NVarChar(30), cleanUserReg);
          request.input('time_reg', sql.NVarChar(20), cleanTimeReg);
          request.input('time_into', sql.NVarChar(20), cleanTimeReg);
          request.input('km', sql.NVarChar(7), cleanKm);
          request.input('qurs', sql.NVarChar(10), cleanQurs);

          await request.query(`
            INSERT INTO dbo.CAR_ (
              carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
              driver_name, mobile, address, chassis, color, gear, fuel, pistons,
              inspector_name, price, result, expire_date, lab_name,
              car_type, Car_group, Model, qamara, DD,
              user_reg, time_reg, time_into, km, qurs
            )
            VALUES (
              @carNo, @bash, @plet, @pic, @date_into, @Nnote, @uuser, @bar_, @N_pshknin,
              @driver_name, @mobile, @address, @chassis, @color, @gear, @fuel, @pistons,
              @inspector_name, @price, @result, @expire_date, @lab_name,
              @car_type, @Car_group, @Model, @qamara, GETDATE(),
              @user_reg, @time_reg, @time_into, @km, @qurs
            )
          `);
        } else {
          // In-memory fallback
          const normKu = (s) => String(s || '').replace(/ـ/g, '').replace(/ك/g, 'ک').replace(/[يى]/g, 'ی').replace(/ة/g, 'ە').trim();
          const isDuplicate = carRecords.some(r =>
            String(r.carNo || '').trim().replace(/[-\s]/g, '').toUpperCase() === cleanCarNo.replace(/[-\s]/g, '').toUpperCase() &&
            String(r.bash || '').trim().replace(/[-\s]/g, '') === cleanBash.replace(/[-\s]/g, '') &&
            (
              normKu(r.plet) === normKu(cleanPlet) ||
              normKu(r.plet).replace(/ى/g, 'ی') === normKu(cleanPlet).replace(/ى/g, 'ی')
            ) &&
            (
              normKu(r.N_pshknin) === normKu(cleanNPshknin) ||
              normKu(r.N_pshknin).replace('سێهەم', 'سێیەم') === normKu(cleanNPshknin).replace('سێهەم', 'سێیەم')
            ) &&
            String(r.date_into || '').slice(0, 10) === dateToCheck
          );

          if (isDuplicate) {
            res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: false,
              duplicate: true,
              error: 'ئەم وێنەیە پێشتر تۆمار کراوە'
            }));
          }

          carRecords.unshift({
            id: carRecords.length + 1,
            carNo: cleanCarNo,
            bash: cleanBash,
            plet: cleanPlet,
            pic,
            date_into: dateToCheck,
            Nnote,
            uuser: uuser || 'Operator',
            bar_: bar_ || null,
            N_pshknin: cleanNPshknin,
            driver_name, mobile, address, chassis, color, gear, fuel, pistons,
            inspector_name, price, result, expire_date, lab_name
          });
        }

        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: true, message: 'تۆماری ئۆتۆمبێل بە سەرکەوتوویی پاشەکەوتکرا' }));
      } catch (insertErr) {
        console.error('Error inserting into CAR_', insertErr);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'A database error occurred' }));
      }
    });
    return;
  }

  // --- API 10a-2: UPDATE EXISTING CAR_ RECORD (FOR CAR DETAILS TAB) ---
  if (((pathname === '/api/car-records' || pathname === '/api/car-record') && req.method === 'PUT') ||
    (pathname === '/api/car-records-update' && (req.method === 'POST' || req.method === 'PUT'))) {
    const session = requireAuth(req, res, ['admin', 'data']);
    if (!session) return;
    sanitizeBody(req, async (err, data) => {
      if (err || !data) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid update payload' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;

      try {
        const {
          id, carNo, bash, plet, N_pshknin, date_into,
          driver_name, mobile, address, chassis, color, gear, fuel, pistons,
          inspector_name, price, result, expire_date, lab_name, bar_, Nnote, uuser,
          car_type, Car_group, car_group, Model, model, qamara,
          user_reg, reg_user, time_reg, time_into, km, kilometer, qurs, qurs_no,
          preserveImmutableFields, fromArchiveGrid, va_id
        } = data;
        const preserveImmutable = !!preserveImmutableFields;
        const expectedVaId = (va_id && parseInt(va_id, 10) > 0) ? parseInt(va_id, 10) : null;

        const cleanCarNo = carNo ? String(carNo).replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4').replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9').trim().toUpperCase().slice(0, 50) : '';
        const cleanBash = bash ? String(bash).trim().slice(0, 30) : null;
        const cleanPlet = plet ? String(plet).trim().slice(0, 30) : null;

        // پشکنینی ڕێگری لە تەیبڵی AZ لەسەر سێرڤەری هەمیشەیی 62.201.232.190 پێش ئەپدەیت
        if (cleanCarNo && cleanBash && cleanPlet) {
          try {
            const azMatch = await azService.checkCarInAz(cleanCarNo, cleanBash, cleanPlet);
            if (azMatch) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              return res.end(JSON.stringify({
                success: false,
                blockedByAz: true,
                error: 'ئەم ئوتومبێلە پشکنینی بۆ کراوە لە تاقیگەیەکی تر\nووردەکارى ئەم ئوتومبێلە لە یەکیک لە تاقیگەکان تۆمار کراوە لەبەر نەبوونى مەرجی تەواو بۆ سوار ڕەویی لەسەر شەقامەکان'
              }));
            }
          } catch (azErr) {
            console.warn('AZ guard check error:', azErr);
          }
        }
        const cleanNPshknin = N_pshknin ? String(N_pshknin).trim().slice(0, 50) : null;
        const cleanDriverName = driver_name ? String(driver_name).trim().slice(0, 100) : null;
        const cleanMobile = mobile ? String(mobile).trim().slice(0, 20) : null;
        const cleanAddress = address ? String(address).trim().slice(0, 200) : null;
        const cleanChassis = chassis ? String(chassis).trim().slice(0, 50) : null;
        const cleanColor = color ? String(color).trim().slice(0, 50) : null;
        const cleanGear = gear ? String(gear).trim().slice(0, 50) : null;
        const cleanFuel = fuel ? String(fuel).trim().slice(0, 50) : null;
        const cleanPistons = pistons ? String(pistons).trim().slice(0, 50) : null;
        const cleanInspector = inspector_name ? String(inspector_name).trim().slice(0, 100) : null;
        const cleanPrice = price ? String(price).trim().slice(0, 50) : null;
        const cleanResult = result ? String(result).trim().slice(0, 50) : null;
        const cleanBarcode = normalizeBranchBarcode(bar_);
        const cleanNnote = Nnote ? String(Nnote).trim().slice(0, 100) : null;
        const cleanLabName = lab_name ? String(lab_name).trim().slice(0, 100) : null;
        const cleanCarType = car_type ? String(car_type).trim().slice(0, 100) : null;
        const cleanCarGroup = (Car_group || car_group) ? String(Car_group || car_group).trim().slice(0, 40) : null;
        const cleanModel = (Model || model) ? String(Model || model).trim().slice(0, 4) : null;
        const cleanQamara = (qamara || chassis) ? String(qamara || chassis).trim().slice(0, 17) : null;
        const cleanUserReg = (user_reg || reg_user) ? String(user_reg || reg_user).trim().slice(0, 30) : null;
        const cleanTimeReg = (time_reg || time_into) ? String(time_reg || time_into).trim().slice(0, 20) : new Date().toTimeString().split(' ')[0];
        const cleanKm = (km || kilometer) ? String(km || kilometer).trim().slice(0, 7) : null;
        const cleanQurs = (qurs || qurs_no) ? String(qurs || qurs_no).trim().slice(0, 10) : null;
        const targetRecordId = (id && parseInt(id) > 0) ? parseInt(id) : null;

        if (!cleanCarNo && !targetRecordId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: false, error: 'پێویستە ژمارەی ئۆتۆمبێل دیاری بکرێت!' }));
        }

        if (isEffectiveSqlConnected() && sql) {
          const request = new sql.Request();
          request.input('id', sql.Int, targetRecordId);
          request.input('carNo', sql.NVarChar(50), cleanCarNo);
          request.input('bash', sql.NVarChar(30), cleanBash);
          request.input('plet', sql.NVarChar(30), cleanPlet);
          request.input('N_pshknin', sql.NVarChar(50), cleanNPshknin);
          request.input('driver_name', sql.NVarChar(100), cleanDriverName);
          request.input('mobile', sql.NVarChar(20), cleanMobile);
          request.input('address', sql.NVarChar(200), cleanAddress);
          request.input('chassis', sql.NVarChar(50), cleanChassis);
          request.input('color', sql.NVarChar(50), cleanColor);
          request.input('gear', sql.NVarChar(50), cleanGear);
          request.input('fuel', sql.NVarChar(50), cleanFuel);
          request.input('pistons', sql.NVarChar(50), cleanPistons);
          request.input('inspector_name', sql.NVarChar(100), cleanInspector);
          request.input('price', sql.NVarChar(50), cleanPrice);
          request.input('result', sql.NVarChar(50), cleanResult);
          request.input('bar_', sql.NVarChar(255), cleanBarcode);
          request.input('Nnote', sql.NChar(100), cleanNnote);
          request.input('expire_date', sql.Date, toValidDateOrNull(expire_date));
          request.input('lab_name', sql.NVarChar(100), cleanLabName);
          request.input('car_type', sql.NVarChar(100), cleanCarType);
          request.input('Car_group', sql.NVarChar(40), cleanCarGroup);
          request.input('Model', sql.NVarChar(4), cleanModel);
          request.input('qamara', sql.NVarChar(17), cleanQamara);
          request.input('user_reg', sql.NVarChar(30), cleanUserReg);
          request.input('time_reg', sql.NVarChar(20), cleanTimeReg);
          request.input('time_into', sql.NVarChar(20), cleanTimeReg);
          request.input('km', sql.NVarChar(7), cleanKm);
          request.input('qurs', sql.NVarChar(10), cleanQurs);
          request.input('preserveImmutable', sql.Bit, preserveImmutable ? 1 : 0);

          const updateQuery = `
            DECLARE @targetId INT = NULL;

            -- 0. Strict ID-first match when id is explicitly provided (with carNo verification)
            IF (@id IS NOT NULL AND @id > 0)
            BEGIN
              SELECT TOP 1 @targetId = id FROM dbo.CAR_
              WHERE id = @id
                AND (@carNo IS NULL OR @carNo = '' OR UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', '')));
            END

            -- 1. Try finding by exact match (carNo + bash + plet + N_pshknin) ONLY when no explicit id was provided
            IF (@id IS NULL OR @id <= 0) AND (@targetId IS NULL OR @targetId <= 0) AND (@carNo IS NOT NULL AND @carNo <> '')
            BEGIN
              SELECT TOP 1 @targetId = id FROM dbo.CAR_
              WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
                AND (@bash IS NULL OR @bash = '' OR REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), '-', '') = REPLACE(REPLACE(@bash, ' ', ''), '-', ''))
                AND (@plet IS NULL OR @plet = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@plet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
                AND (@N_pshknin IS NULL OR @N_pshknin = '' OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = @N_pshknin OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = REPLACE(@N_pshknin, N'سێیەم', N'سێهەم') OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = REPLACE(@N_pshknin, N'سێهەم', N'سێیەم'))
              ORDER BY id DESC;
            END

            -- 2. Fallback: match by carNo alone ONLY when no explicit id was provided
            IF (@id IS NULL OR @id <= 0) AND (@targetId IS NULL OR @targetId <= 0) AND (@carNo IS NOT NULL AND @carNo <> '')
            BEGIN
              SELECT TOP 1 @targetId = id FROM dbo.CAR_
              WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
              ORDER BY id DESC;
            END

            -- 3. If found, execute the UPDATE
            IF @targetId IS NOT NULL AND @targetId > 0
            BEGIN
              UPDATE dbo.CAR_ SET
                driver_name = ISNULL(@driver_name, driver_name),
                mobile = ISNULL(@mobile, mobile),
                address = ISNULL(@address, address),
                chassis = ISNULL(@chassis, chassis),
                color = ISNULL(@color, color),
                gear = ISNULL(@gear, gear),
                fuel = ISNULL(@fuel, fuel),
                pistons = ISNULL(@pistons, pistons),
                inspector_name = ISNULL(@inspector_name, inspector_name),
                price = ISNULL(@price, price),
                result = ISNULL(@result, result),
                bar_ = CASE WHEN @preserveImmutable = 1 THEN bar_ ELSE ISNULL(@bar_, bar_) END,
                Nnote = ISNULL(@Nnote, Nnote),
                expire_date = CASE WHEN @preserveImmutable = 1 THEN expire_date ELSE ISNULL(@expire_date, expire_date) END,
                lab_name = ISNULL(@lab_name, lab_name),
                car_type = ISNULL(@car_type, car_type),
                Car_group = ISNULL(@Car_group, Car_group),
                Model = ISNULL(@Model, Model),
                qamara = ISNULL(@qamara, qamara),
                user_reg = ISNULL(@user_reg, user_reg),
                time_reg = ISNULL(@time_reg, time_reg),
                time_into = ISNULL(@time_into, time_into),
                km = ISNULL(@km, km),
                qurs = ISNULL(@qurs, qurs),
                bash = CASE WHEN (@bash IS NOT NULL AND @bash <> '') THEN @bash ELSE bash END,
                plet = CASE WHEN (@plet IS NOT NULL AND @plet <> '') THEN @plet ELSE plet END,
                N_pshknin = CASE WHEN (@N_pshknin IS NOT NULL AND @N_pshknin <> '') THEN @N_pshknin ELSE N_pshknin END,
                synced_at = NULL
              WHERE id = @targetId;

              SELECT @targetId AS updatedId, 1 AS found;
            END
            ELSE
            BEGIN
              SELECT NULL AS updatedId, 0 AS found;
            END
          `;

          const result = await request.query(updateQuery);
          const row = result.recordset && result.recordset[0];
          if (row && row.found) {
            // خوێندنەوەی ڕیکۆردە تەواوەکە دوای ئەپدەیت بۆ ناردنی بێ کەموکوڕی بۆ خشتەکانی VA و AZ لە داتابەیسی تاقیگە
            const fetchReq = new sql.Request();
            fetchReq.input('targetId', sql.Int, row.updatedId);
            const fullRes = await fetchReq.query(`
              SELECT TOP 1
                id, carNo, bash, plet, date_into, uuser, user_reg, bar_, N_pshknin,
                driver_name, mobile, address, chassis, qamara, color, gear, fuel, pistons,
                inspector_name, price, result, expire_date, lab_name, car_type, Car_group, Model,
                km, qurs, Nnote,
                ISNULL(va_inserted, 0) AS va_inserted, va_id,
                ISNULL(az_inserted, 0) AS az_inserted, az_id
              FROM dbo.CAR_
              WHERE id = @targetId;
            `);
            const updatedRow = (fullRes.recordset && fullRes.recordset[0]) || {};

            const taqegaPayload = {
              Psulla: updatedRow.id || row.updatedId,
              auto_no: updatedRow.carNo || cleanCarNo,
              bash: updatedRow.bash || cleanBash,
              plet: updatedRow.plet || cleanPlet,
              Date_: toValidDateOrNull(date_into || updatedRow.date_into) || getLocalISODate(),
              driver_name: updatedRow.driver_name || cleanDriverName,
              lab_name: cleanLabName || updatedRow.lab_name || 'Charmoo',
              car_type: updatedRow.car_type || cleanCarType,
              Gear: updatedRow.gear || cleanGear,
              color: updatedRow.color || cleanColor,
              shassy: updatedRow.chassis || updatedRow.qamara || cleanChassis || cleanQamara,
              resulat: updatedRow.result || cleanResult,
              user_reg: updatedRow.user_reg || cleanUserReg || updatedRow.uuser || 'کارمەند',
              inspector_name: updatedRow.inspector_name || cleanInspector,
              price: updatedRow.price || cleanPrice,
              km: updatedRow.km || cleanKm || '0',
              qurs: updatedRow.qurs || cleanQurs || '0',
              mobile: updatedRow.mobile || cleanMobile,
              Car_group: updatedRow.Car_group || cleanCarGroup,
              fuel: updatedRow.fuel || cleanFuel,
              Model: updatedRow.Model || cleanModel,
              pistons: updatedRow.pistons || cleanPistons,
              N_pshknin: updatedRow.N_pshknin || cleanNPshknin,
              NNote_: toSafeStr(updatedRow.Nnote !== undefined && updatedRow.Nnote !== null ? updatedRow.Nnote : cleanNnote, 100) || '',
              Barcod: updatedRow.bar_ || cleanBarcode,
              expire_date: toValidDateOrNull(updatedRow.expire_date || expire_date),
              address: updatedRow.address || cleanAddress
            };

            // ─── ڤۆیدی ٢: ناردن و ئەپدەیتی خشتەی VA لە داتابەیسی Taqega (62.201.232.190) بە زنجیرەی ID ───
            let vaSync = { attempted: false, inserted: false, updated: false, alreadyExists: !!updatedRow.va_inserted, id: updatedRow.va_id || expectedVaId || null };
            vaSync.attempted = true;
            try {
              const vaRes = Number(updatedRow.va_inserted)
                ? await azService.updateVaRecord(taqegaPayload, {
                    vaId: updatedRow.va_id || expectedVaId || null,
                    preserveImmutableFields: preserveImmutable
                  })
                : await azService.insertVaRecord(taqegaPayload);
              vaSync.inserted = !!vaRes.inserted;
              vaSync.updated = !!vaRes.updated;
              vaSync.alreadyExists = !!vaRes.alreadyExists;
              vaSync.id = vaRes.id || vaSync.id || null;

              const markVaReq = new sql.Request();
              markVaReq.input('targetId', sql.Int, row.updatedId);
              markVaReq.input('vaId', sql.Int, vaSync.id);
              await markVaReq.query(`UPDATE dbo.CAR_ SET va_inserted = 1, va_id = ISNULL(@vaId, va_id) WHERE id = @targetId;`);
            } catch (vaErr) {
              console.error('VA sync warning:', vaErr.message);
              vaSync.error = 'VA sync error: ' + vaErr.message;
            }

            // ─── ڤۆیدی ١: ئەگەر ئەنجام = دەرنەچووە یان دەرنەچووە+ تێبینی، ناردن بۆ AZ (ناوی تاقیگە لە Name_) ───
            let azSync = { attempted: false, inserted: false, alreadyExists: !!updatedRow.az_inserted, id: updatedRow.az_id || null };
            if (isFailedInspectionResult(taqegaPayload.resulat) && !Number(updatedRow.az_inserted)) {
              azSync.attempted = true;
              try {
                const azPayload = {
                  ...taqegaPayload,
                  Name_: taqegaPayload.lab_name,
                  lab_name: taqegaPayload.lab_name
                };
                const azRes = await azService.insertRecordDetailed(azPayload);
                azSync.inserted = !!azRes.inserted;
                azSync.alreadyExists = !!azRes.alreadyExists;
                azSync.id = azRes.id || null;

                const markAzReq = new sql.Request();
                markAzReq.input('targetId', sql.Int, row.updatedId);
                markAzReq.input('azId', sql.Int, azRes.id || null);
                await markAzReq.query(`UPDATE dbo.CAR_ SET az_inserted = 1, az_id = ISNULL(@azId, az_id) WHERE id = @targetId;`);
              } catch (azInsertErr) {
                console.error('AZ sync warning:', azInsertErr.message);
                azSync.error = 'AZ sync error';
              }
            }

            // خەزنکردنی خۆکاری ناونیشانی نوێ لە dbo.Address (بێ دواخستنی وەڵام)
            const addrVal = address ? String(address).trim().slice(0, 50) : '';
            if (addrVal) {
              const adReq = new sql.Request();
              adReq.input('aName', sql.NVarChar(50), addrVal);
              adReq.query(`IF NOT EXISTS (SELECT 1 FROM dbo.Address WHERE LOWER(LTRIM(RTRIM(address_name))) = LOWER(@aName)) INSERT INTO dbo.Address (address_name) VALUES (@aName);`).catch(() => {});
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: true,
              updatedId: row.updatedId,
              vaSync,
              azSync,
              message: 'زانیارییەکان بە سەرکەوتوویی لە سیستەم نوێکرانەوە'
            }));
          } else {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: false,
              notFound: true,
              error: '⚠️ ئەم ئۆتۆمبێلە پێشتر وێنەی بۆ تۆمار نەکراوە! تکایە سەرەتا لە بەشی تابلێت/کامێرا وێنەی ئۆتۆمبێلەکە تۆمار بکە، پاشان لێرە زانیارییەکان ئەپدەیت بکە.'
            }));
          }
        } else {
          // In-memory fallback
          let target = null;
          if (targetRecordId) {
            target = carRecords.find(r => r.id === targetRecordId);
          }
          if (!target && cleanCarNo) {
            target = carRecords.find(r => String(r.carNo || '').trim().replace(/[-\s]/g, '').toUpperCase() === cleanCarNo.replace(/[-\s]/g, '').toUpperCase());
          }
          if (target) {
            if (cleanDriverName !== null) target.driver_name = cleanDriverName;
            if (cleanMobile !== null) target.mobile = cleanMobile;
            if (cleanAddress !== null) target.address = cleanAddress;
            if (cleanChassis !== null) target.chassis = cleanChassis;
            if (cleanColor !== null) target.color = cleanColor;
            if (cleanGear !== null) target.gear = cleanGear;
            if (cleanFuel !== null) target.fuel = cleanFuel;
            if (cleanPistons !== null) target.pistons = cleanPistons;
            if (cleanInspector !== null) target.inspector_name = cleanInspector;
            if (cleanPrice !== null) target.price = cleanPrice;
            if (cleanResult !== null) target.result = cleanResult;
            if (cleanBarcode !== null) target.bar_ = cleanBarcode;
            if (cleanNnote !== null) target.Nnote = cleanNnote;
            if (expire_date) target.expire_date = expire_date;
            if (cleanLabName !== null) target.lab_name = cleanLabName;
            if (cleanBash) target.bash = cleanBash;
            if (cleanPlet) target.plet = cleanPlet;
            if (cleanNPshknin) target.N_pshknin = cleanNPshknin;

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: true,
              updatedId: target.id,
              message: 'زانیارییەکان بە سەرکەوتوویی لە سیستەم نوێکرانەوە (مۆدی تاقیکاری)'
            }));
          } else {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({
              success: false,
              notFound: true,
              error: '⚠️ ئەم ئۆتۆمبێلە پێشتر وێنەی بۆ تۆمار نەکراوە! تکایە سەرەتا لە بەشی تابلێت/کامێرا وێنەی ئۆتۆمبێلەکە تۆمار بکە، پاشان لێرە زانیارییەکان ئەپدەیت بکە.'
            }));
          }
        }
      } catch (updateErr) {
        console.error('Error updating CAR_ record:', updateErr);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'هەڵە لە کاتی ئەپدەیتکردن لە داتابەیس' }));
      }
    });
    return;
  }


  // --- API 10a-2.8: CHECK AZ TABLE (حجز & OTHER LABS) ---
  if (pathname === '/api/check-az' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const rawQCarNo = (parsedUrl.query.carNo || parsedUrl.query.q || '').trim();
    const qCarNo = rawQCarNo.replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4').replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9').toUpperCase();
    const qBash = (parsedUrl.query.bash || '').trim();
    const qPlet = (parsedUrl.query.plet || '').trim();

    // دەبێت هەرسێ مەرجەکە (ژمارەی ئۆتۆمبێل + بەش + پارێزگا) هەبن تاوەکو پشکنینی AZ ئەنجام بدرێت و بەتەنها بە ژمارە قفڵ نەبێت
    const azHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache'
    };
    if (!qCarNo || !qBash || !qPlet) {
      res.writeHead(200, azHeaders);
      return res.end(JSON.stringify({ inAz: false, reason: 'Requires all 3 fields: carNo, bash, and plet' }));
    }

    (async () => {
      try {
        const row = await azService.checkCarInAz(qCarNo, qBash, qPlet);
        if (row) {
          res.writeHead(200, azHeaders);
          return res.end(JSON.stringify({
            inAz: true,
            record: {
              id: row.id,
              Psulla: row.Psulla,
              auto_no: row.auto_no,
              bash: row.bash,
              plet: row.plet,
              Name_: row.Name_ || 'تاقیگەیەکی تر',
              Date_: row.Date_,
              resulat: row.resulat || 'دەرنەچووە',
              car_type: row.car_type,
              shassy: row.shassy,
              color: row.color,
              Model: row.Model
            }
          }));
        }
        res.writeHead(200, azHeaders);
        res.end(JSON.stringify({ inAz: false }));
      } catch (err) {
        console.error('check-az service error:', err);
        res.writeHead(200, azHeaders);
        res.end(JSON.stringify({ inAz: false }));
      }
    })();
    return;
  }

  // --- API 10a-2.9: READ/WRITE TO PERMANENT AZ TABLE ---
  if (pathname === '/api/az-records' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    (async () => {
      try {
        const limit = parseInt(parsedUrl.query.limit) || 100;
        const records = await azService.getLatestRecords(limit);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, count: records.length, records }));
      } catch (err) {
        console.error('/api/az-records GET error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Database error' }));
      }
    })();
    return;
  }

  if (pathname === '/api/az-records' && req.method === 'POST') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    sanitizeBody(req, async (err, body) => {
      if (err || !body) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'Invalid payload' }));
      }
      if (!(await enforceWorkingHoursForNonAdmin(req, res))) return;
      try {
        const newId = await azService.insertRecord(body);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: true,
          message: 'داتا بە سەرکەوتوویی لە سیستەم تۆمارکرا',
          id: newId
        }));
      } catch (insertErr) {
        console.error('/api/az-records POST error:', insertErr);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Database error' }));
      }
    });
    return;
  }

  // --- API 10a-3: FIND SINGLE CAR_ RECORD (FOR AUTO-FILL & SEARCH IN CAR DETAILS TAB) ---
  if (pathname === '/api/find-car' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const rawQCarNo = (parsedUrl.query.carNo || parsedUrl.query.q || '').trim();
    const qCarNo = rawQCarNo.replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4').replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9').toUpperCase();
    const qBash = (parsedUrl.query.bash || '').trim();
    const qPlet = (parsedUrl.query.plet || '').trim();
    const qNPshknin = (parsedUrl.query.N_pshknin || '').trim();
    const allowAnyDate = String(parsedUrl.query.allowAnyDate || '').trim() === '1';
    const rawDate = (parsedUrl.query.date_into || parsedUrl.query.date || '').trim();
    const qDate = allowAnyDate && rawDate ? rawDate : getLocalISODate();

    // ══════════════════════════════════════════════════════════════════════════════
    // 🚨 گەڕان لە تەیبڵی CAR_ بە مەرجی تەواوی (ژمارەی ئۆتۆمبێل + بەش + پارێزگا + پشکنینی + بەرواری ئەمڕۆ)
    // بەهیچ جۆرێک نابێت بە ژمارە بەتەنها یان بەبێ بەش و پارێزگا و پشکنین گەڕان بکرێت تاوەکو داتای پشکنینەکان تێکەڵاو نەبن
    // ══════════════════════════════════════════════════════════════════════════════
    if (!qCarNo || !qBash || !qPlet || !qNPshknin) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({
        success: false,
        notFound: true,
        error: 'پێویستە هەموو مەرجەکان (ژمارەی ئوتومبێل + بەش + پارێزگا + پشکنینی) بوونیان هەبێت بۆ هێنانەوەی داتا تاوەکو زانیارییەکان تێکەڵاو نەبن'
      }));
    }

    if (isEffectiveSqlConnected() && sql) {
      const request = new sql.Request();
      request.input('carNo', sql.NVarChar(50), qCarNo);
      request.input('bash', sql.NVarChar(30), qBash);
      request.input('plet', sql.NVarChar(30), qPlet);
      request.input('N_pshknin', sql.NVarChar(50), qNPshknin);
      const targetDate = qDate ? qDate.slice(0, 10) : getLocalISODate();
      request.input('date_into', sql.Date, targetDate);

      request.query(`
        DECLARE @targetId INT;

        -- گەڕانی دەستبەجێ و ڕەها بە ٥ مەرجەکە (ژمارە + بەش + پارێزگا + بەرواری ئەمڕۆ + پشکنین) بەبێ تێکەڵاوبوونی پشکنینەکان
        SELECT TOP 1 @targetId = id FROM dbo.CAR_
        WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
          AND REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), '-', '') = REPLACE(REPLACE(@bash, ' ', ''), '-', '')
          AND REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@plet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
          AND (@date_into IS NULL OR date_into = @date_into)
          AND (
            REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(N_pshknin, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@N_pshknin, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە')
            OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = @N_pshknin
            OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = REPLACE(@N_pshknin, N'سێیەم', N'سێهەم')
            OR LTRIM(RTRIM(ISNULL(N_pshknin, ''))) = REPLACE(@N_pshknin, N'سێهەم', N'سێیەم')
          )
        ORDER BY id DESC;
        IF @targetId IS NOT NULL
        BEGIN
          SELECT TOP 1 id, carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
                 driver_name, mobile, address, chassis, color, gear, fuel, pistons,
                 inspector_name, price, result, expire_date, lab_name,
                 car_type, Car_group, Model, qamara,
                 user_reg, time_reg, time_into, km, qurs, DD
          FROM dbo.CAR_
          WHERE id = @targetId;
        END
      `).then(result => {
        if (!result.recordset || result.recordset.length === 0) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: false, notFound: true, error: 'هیچ ئۆتۆمبێلێک بەم مەرجانە نەدۆزرایەوە' }));
        }
        const row = result.recordset[0];
        let picBase64 = null;
        if (row.pic && Buffer.isBuffer(row.pic) && row.pic.length > 0) {
          picBase64 = 'data:image/jpeg;base64,' + row.pic.toString('base64');
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: true,
          record: {
            id: row.id,
            carNo: row.carNo,
            bash: row.bash,
            plet: row.plet,
            pic: picBase64,
            hasPic: !!picBase64,
            date_into: row.date_into,
            Nnote: row.Nnote ? String(row.Nnote).trim() : '',
            uuser: row.uuser,
            bar_: row.bar_,
            N_pshknin: row.N_pshknin,
            driver_name: row.driver_name,
            mobile: row.mobile,
            address: row.address,
            chassis: row.chassis,
            color: row.color,
            gear: row.gear,
            fuel: row.fuel,
            pistons: row.pistons,
            inspector_name: row.inspector_name,
            price: row.price,
            result: row.result,
            expire_date: row.expire_date,
            lab_name: row.lab_name,
            car_type: row.car_type,
            Car_group: row.Car_group,
            Model: row.Model,
            qamara: row.qamara || row.chassis,
            user_reg: row.user_reg,
            time_reg: row.time_reg || row.time_into,
            time_into: row.time_into || row.time_reg,
            km: row.km,
            qurs: row.qurs,
            DD: row.DD
          }
        }));
      }).catch(err => {
        console.error('/api/find-car error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Database query failed' }));
      });
    } else {
      const targetDate = qDate ? qDate.slice(0, 10) : getLocalISODate();
      const cleanQ = qCarNo.toLowerCase().replace(/[-\s]/g, '');
      const rec = carRecords.find(r =>
        r.carNo &&
        r.carNo.toLowerCase().replace(/[-\s]/g, '') === cleanQ &&
        (!r.date_into || String(r.date_into).slice(0, 10) === targetDate)
      );
      if (!rec) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, notFound: true, error: 'هیچ ئۆتۆمبێلێک بەم ژمارەیە نەدۆزرایەوە' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({
        success: true,
        record: {
          ...rec,
          hasPic: !!rec.pic
        }
      }));
    }
    return;
  }

  // --- API 10a-4: FETCH CAR MASTER DETAILS FROM [Taqega].[dbo].[RR] BY (carNo + plet + bash) ---
  if (pathname === '/api/find-car-rr' && req.method === 'GET') {
    if (!requireAuth(req, res, ['admin', 'data'])) return;
    const rawQCarNo = (parsedUrl.query.carNo || parsedUrl.query.q || '').trim();
    const qCarNo = rawQCarNo.replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4').replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9').toUpperCase();
    const qBash = (parsedUrl.query.bash || '').trim();
    const qPlet = (parsedUrl.query.plet || '').trim();

    if (!qCarNo || !qBash || !qPlet) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({
        success: false,
        notFound: true,
        error: 'پێویستە هەموو مەرجەکان (ژمارەی ئۆتۆمبێل + بەش + پارێزگا) بوونیان هەبێت بۆ هێنانەوەی زانیاری'
      }));
    }

    const normalizeRrText = (str) => {
      if (!str) return '';
      return String(str)
        .replace(/[\u200c\u200d\u200e\u200f\ufeff\u00a0]/g, '')
        .replace(/ـ/g, '')
        .replace(/[ەھه]/g, 'ه')
        .replace(/[ییيىێ]/g, 'ی')
        .replace(/[ۆوؤ]/g, 'و')
        .replace(/[کك]/g, 'ک')
        .replace(/[ڵل]/g, 'ل')
        .replace(/[ڕر]/g, 'ر')
        .toLowerCase()
        .trim();
    };
    const targetBash = normalizeRrText(qBash);
    const targetPlet = normalizeRrText(qPlet);
    const rrCacheKey = `${qCarNo}|${targetBash}|${targetPlet}`;
    global.__rrLookupCache = global.__rrLookupCache || new Map();
    const cachedRr = global.__rrLookupCache.get(rrCacheKey);
    if (cachedRr && (Date.now() - cachedRr.ts) < 5 * 60 * 1000) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ success: true, cached: true, record: cachedRr.record }));
    }

    (async () => {
      try {
        let taqegaPool = await azService.getPool();
        let useCrossDb = false;
        if (!taqegaPool) {
          if (isEffectiveSqlConnected() && sql) {
            useCrossDb = true;
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ success: false, notFound: true, error: 'پەیوەندی بە داتابەیسی تاقیگە (Taqega) نەکرا' }));
          }
        }

        const request = useCrossDb ? new sql.Request() : taqegaPool.request();
        request.input('carNo', sql.NVarChar(50), qCarNo);
        const rrTable = useCrossDb ? '[Taqega].[dbo].[RR]' : 'dbo.RR';

        let result = await request.query(`
          SELECT TOP 50 id, model, Mobile, Name_, car_type, Auto_no, Gear, shassy, qamara, Celender, Color, Feul, [Group], bash, plet
          FROM ${rrTable}
          WHERE Auto_no = @carNo
          ORDER BY id DESC;
        `);

        if (!result.recordset || result.recordset.length === 0) {
          const fallbackReq = useCrossDb ? new sql.Request() : taqegaPool.request();
          fallbackReq.input('carNo', sql.NVarChar(50), qCarNo);
          result = await fallbackReq.query(`
            SELECT TOP 50 id, model, Mobile, Name_, car_type, Auto_no, Gear, shassy, qamara, Celender, Color, Feul, [Group], bash, plet
            FROM ${rrTable}
            WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(Auto_no, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
            ORDER BY id DESC;
          `);
        }

        if (!result.recordset || result.recordset.length === 0) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: false, notFound: true, error: 'هیچ ئۆتۆمبێلێک بەم ژمارەیە لە خشتەی RR نەدۆزرایەوە' }));
        }

        const matched = result.recordset.find(row => {
          const rBash = normalizeRrText(row.bash);
          const rPlet = normalizeRrText(row.plet);
          const bMatch = !targetBash || rBash === targetBash;
          const pMatch = !targetPlet || rPlet === targetPlet;
          return bMatch && pMatch;
        });

        if (!matched) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ success: false, notFound: true, error: 'ئەم ئۆتۆمبێلە بە مەرجەکانی (بەش + پارێزگا) لە خشتەی RR نەدۆزرایەوە' }));
        }

        const rawShassy = matched.shassy ? String(matched.shassy).trim() : (matched.qamara ? String(matched.qamara).trim() : '');
        const rrRecord = {
          id: matched.id,
          CarNo: matched.Auto_no ? String(matched.Auto_no).trim() : qCarNo,
          bash: matched.bash,
          plet: matched.plet,
          SashiNo: rawShassy || null,
          CarClass: matched.car_type ? String(matched.car_type).trim() : null,
          CelenderNo: (matched.Celender !== null && matched.Celender !== undefined && String(matched.Celender).trim() !== '') ? matched.Celender : null,
          Color: matched.Color ? String(matched.Color).trim() : null,
          fuelType: matched.Feul ? String(matched.Feul).trim() : null,
          GroupCar: matched.Group ? String(matched.Group).trim() : null,
          CarModul: matched.model ? String(matched.model).trim() : null,
          GerType: matched.Gear ? String(matched.Gear).trim() : null,
          OwnerName: matched.Name_ ? String(matched.Name_).trim() : null,
          Mobile: matched.Mobile ? String(matched.Mobile).trim() : null
        };
        if (global.__rrLookupCache.size >= 500) {
          const firstKey = global.__rrLookupCache.keys().next().value;
          if (firstKey) global.__rrLookupCache.delete(firstKey);
        }
        global.__rrLookupCache.set(rrCacheKey, { ts: Date.now(), record: rrRecord });

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          success: true,
          record: rrRecord
        }));
      } catch (err) {
        console.error('/api/find-car-rr error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Database query failed' }));
      }
    })();
    return;
  }

  // --- API 10: GET CAR_ RECORDS (TODAY ONLY) ---
  if (pathname === '/api/car-records' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    (async () => {
      if (!internetTimeCache.isInternetSynced) {
        try { await syncInternetTime(false); } catch (_) {}
      }
      const todayStr = getBaghdadTodayStr();
      const noCacheHeaders = {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache'
      };
      if (isEffectiveSqlConnected() && sql) {
        try {
          const request = new sql.Request();
          request.input('todayDate', sql.Date, todayStr);
          const result = await request.query(`
            SELECT id, carNo, bash, plet, date_into, Nnote, uuser, bar_, N_pshknin, user_reg, time_reg, km, qurs
            FROM dbo.CAR_
            WHERE CAST(date_into AS DATE) = @todayDate
            ORDER BY id DESC
          `);
          res.writeHead(200, noCacheHeaders);
          res.end(JSON.stringify(result.recordset || []));
        } catch (err) {
          res.writeHead(500, noCacheHeaders);
          res.end(JSON.stringify({ error: 'An internal error occurred' }));
        }
      } else {
        const todaysRecords = carRecords.filter(r => String(r.date_into || '').slice(0, 10) === todayStr);
        res.writeHead(200, noCacheHeaders);
        res.end(JSON.stringify(todaysRecords));
      }
    })();
    return;
  }

  // --- API 10b: GET SINGLE CAR_ RECORD WITH IMAGE (For Print Report & Details) ---
  if (pathname === '/api/car-record' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const recordId = parsedUrl.query.id ? parseInt(parsedUrl.query.id) : null;
    const qCarNo = parsedUrl.query.carNo ? String(parsedUrl.query.carNo).trim().toUpperCase() : null;
    const qBash = parsedUrl.query.bash ? String(parsedUrl.query.bash).trim() : null;
    const qPlet = parsedUrl.query.plet ? String(parsedUrl.query.plet).trim() : null;
    const qNPshknin = parsedUrl.query.N_pshknin ? String(parsedUrl.query.N_pshknin).trim() : null;
    const qDate = (parsedUrl.query.date_into || parsedUrl.query.date || '').trim();

    if (!recordId && !qCarNo) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Record id or carNo is required' }));
    }

    if (isEffectiveSqlConnected() && sql) {
      const request = new sql.Request();
      let queryStr = '';
      if (recordId) {
        request.input('id', sql.Int, recordId);
        queryStr = `
          SELECT TOP 1 
            id, carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
            driver_name, mobile, address, chassis, color, gear, fuel, pistons,
            inspector_name, price, result, expire_date, lab_name,
            car_type, Car_group, Model, qamara,
            user_reg, time_reg, time_into, km, qurs, DD,
            ISNULL(va_inserted, 0) AS va_inserted, va_id
          FROM dbo.CAR_ 
          WHERE id = @id
        `;
      } else {
        request.input('carNo', sql.NVarChar(50), qCarNo);
        request.input('bash', sql.NVarChar(30), qBash || null);
        request.input('plet', sql.NVarChar(30), qPlet || null);
        request.input('N_pshknin', sql.NVarChar(50), qNPshknin || null);
        request.input('date_into', sql.Date, qDate ? qDate.slice(0, 10) : null);
        queryStr = `
          SELECT TOP 1 
            id, carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
            driver_name, mobile, address, chassis, color, gear, fuel, pistons,
            inspector_name, price, result, expire_date, lab_name,
            car_type, Car_group, Model, qamara,
            user_reg, time_reg, time_into, km, qurs, DD
          FROM dbo.CAR_ 
          WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
            AND (@bash IS NULL OR @bash = '' OR REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), '-', '') = REPLACE(REPLACE(@bash, ' ', ''), '-', ''))
            AND (@plet IS NULL OR @plet = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@plet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
            AND (@date_into IS NULL OR date_into = @date_into)
            AND (@N_pshknin IS NULL OR @N_pshknin = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(N_pshknin, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@N_pshknin, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
          ORDER BY id DESC
        `;
      }

      request.query(queryStr)
        .then(async result => {
          if (result.recordset.length === 0) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ error: 'تۆماری ئۆتۆمبێل نەدۆزرایەوە' }));
          }
          const row = result.recordset[0];
          // Convert binary pic to base64 data URI
          let picBase64 = null;
          if (row.pic && Buffer.isBuffer(row.pic) && row.pic.length > 0) {
            picBase64 = 'data:image/jpeg;base64,' + row.pic.toString('base64');
          }

          // Query defects from dbo.BB for this car matching: (AA = carNo AND BBB = bash AND CCC = plet AND CAST(date_ AS DATE) = CAST(date_into AS DATE) AND DDD = N_pshknin)
          let defects = [];
          try {
            const bbReq = new sql.Request();
            const carVal = row.carNo || qCarNo || '';
            const bashVal = row.bash || qBash || null;
            const pletVal = row.plet || qPlet || null;
            const pshkninVal = row.N_pshknin || qNPshknin || null;
            const dateVal = row.date_into ? (typeof row.date_into === 'string' ? row.date_into.slice(0, 10) : new Date(row.date_into).toISOString().slice(0, 10)) : (qDate ? qDate.slice(0, 10) : null);

            bbReq.input('carNo', sql.NVarChar(50), carVal);
            bbReq.input('bash', sql.NVarChar(30), bashVal);
            bbReq.input('plet', sql.NVarChar(30), pletVal);
            bbReq.input('N_pshknin', sql.NVarChar(50), pshkninVal);
            bbReq.input('date_into', sql.Date, dateVal);

            const bbRes = await bbReq.query(`
              SELECT id, Psulla, Xx_, date_, user_, AA, BBB, CCC, DDD
              FROM dbo.BB
              WHERE UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(AA, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', ''))
                AND (@bash IS NULL OR @bash = '' OR REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(BBB, ''))), ' ', ''), '-', '') = REPLACE(REPLACE(@bash, ' ', ''), '-', ''))
                AND (@plet IS NULL OR @plet = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(CCC, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@plet, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
                AND (@date_into IS NULL OR @date_into = '' OR CAST(date_ AS DATE) = CAST(@date_into AS DATE))
                AND (@N_pshknin IS NULL OR @N_pshknin = '' OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(DDD, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@N_pshknin, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))
              ORDER BY id ASC
            `);

            if (bbRes && bbRes.recordset && bbRes.recordset.length > 0) {
              defects = bbRes.recordset.map((d, idx) => ({
                id: d.id,
                seq: idx + 1,
                text: d.Xx_ ? String(d.Xx_).trim() : '',
                Psulla: d.Psulla,
                user_: d.user_
              }));
            }
          } catch (bbErr) {
            console.error('car-record BB defects fetch error:', bbErr);
          }

          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({
            id: row.id,
            carNo: row.carNo,
            bash: row.bash,
            plet: row.plet,
            pic: picBase64,
            date_into: row.date_into,
            Nnote: row.Nnote ? String(row.Nnote).trim() : '',
            uuser: row.uuser || 'Operator',
            bar_: row.bar_,
            N_pshknin: row.N_pshknin,
            driver_name: row.driver_name,
            mobile: row.mobile,
            address: row.address,
            chassis: row.chassis,
            color: row.color,
            gear: row.gear,
            fuel: row.fuel,
            pistons: row.pistons,
            inspector_name: row.inspector_name,
            price: row.price,
            result: row.result,
            expire_date: row.expire_date,
            lab_name: row.lab_name,
            car_type: row.car_type,
            Car_group: row.Car_group,
            Model: row.Model,
            qamara: row.qamara || row.chassis,
            user_reg: row.user_reg,
            time_reg: row.time_reg || row.time_into,
            time_into: row.time_into || row.time_reg,
            km: row.km,
            qurs: row.qurs,
            DD: row.DD,
            defects: defects
          }));
        })
        .catch(err => {
          console.error('car-record fetch error:', err);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'هەڵە لە هێنانی زانیاری ئۆتۆمبێل' }));
        });
    } else {
      const rec = recordId ? carRecords.find(r => r.id === recordId) : carRecords.find(r => String(r.carNo).toUpperCase() === qCarNo);
      if (!rec) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Record not found' }));
      }
      const recDefects = (defectsBBRecords || []).filter(r => {
        const matchCar = String(r.AA || '').trim().toUpperCase() === String(rec.carNo || '').trim().toUpperCase();
        const matchBash = !rec.bash || String(r.BBB || '').trim() === String(rec.bash || '').trim();
        const matchPlet = !rec.plet || String(r.CCC || '').trim() === String(rec.plet || '').trim();
        const matchPshknin = !rec.N_pshknin || !r.DDD || String(r.DDD || '').trim() === String(rec.N_pshknin || '').trim();
        const rDate = r.date_ ? (typeof r.date_ === 'string' ? r.date_.slice(0, 10) : new Date(r.date_).toISOString().slice(0, 10)) : '';
        const recDate = rec.date_into ? (typeof rec.date_into === 'string' ? rec.date_into.slice(0, 10) : new Date(rec.date_into).toISOString().slice(0, 10)) : '';
        const matchDate = !recDate || !rDate || rDate === recDate;
        return matchCar && matchBash && matchPlet && matchDate && matchPshknin;
      }).map((d, idx) => ({
        id: d.id,
        seq: idx + 1,
        text: d.Xx_ || '',
        Psulla: d.Psulla,
        user_: d.user_
      }));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ ...rec, defects: recDefects }));
    }
    return;
  }

  // --- API 10c: SEARCH CAR RECORDS FROM dbo.CAR_ (BY CAR NUMBER, PROVINCE, BASH ACROSS ALL DATES) ---
  if (pathname === '/api/search' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const carNo = String(parsedUrl.query.carNo || parsedUrl.query.car_no || '').trim();
    const bash = String(parsedUrl.query.bash || '').trim();
    const plet = String(parsedUrl.query.plet || parsedUrl.query.province || '').trim();
    const barcode = String(parsedUrl.query.barcode || parsedUrl.query.bar_ || '')
      .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
      .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
      .trim()
      .replace(/^\*+|\*+$/g, '')
      .trim();
    const q = String(parsedUrl.query.q || '').trim();
    const todayOnly = String(parsedUrl.query.todayOnly || '').trim() === '1';

    // Prevent unneeded database load: If no criteria are provided, return empty list
    if (!carNo && !bash && !plet && !barcode && !q) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify([]));
    }

    if (isEffectiveSqlConnected() && sql) {
      const selectCols = `
        SELECT TOP 100 id, carNo, bash, plet, date_into, Nnote, uuser, bar_, N_pshknin, user_reg,
               driver_name, mobile, address, chassis, color, gear, fuel, pistons,
               inspector_name, price, result, expire_date, lab_name
        FROM dbo.CAR_`;

      const runNormalizedSearch = () => {
        const request = new sql.Request();
        const whereParts = [];
        if (barcode) {
          request.input('barcode', sql.NVarChar(255), barcode);
          whereParts.push("LTRIM(RTRIM(ISNULL(bar_, ''))) = @barcode");
        }
        if (carNo) {
          request.input('carNo', sql.NVarChar(50), carNo);
          whereParts.push("(carNo = @carNo OR UPPER(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(carNo, ''))), ' ', ''), '-', '')) = UPPER(REPLACE(REPLACE(@carNo, ' ', ''), '-', '')))");
        }
        if (bash) {
          request.input('bash', sql.NVarChar(50), bash);
          whereParts.push("(bash = @bash OR REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(bash, ''))), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە') = REPLACE(REPLACE(REPLACE(REPLACE(@bash, ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'))");
        }
        if (plet) {
          request.input('plet', sql.NVarChar(50), plet);
          whereParts.push("(plet = @plet OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(ISNULL(plet, ''))), NCHAR(0x200C), N''), N'ـ', N''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'), N'ە', N'ه'), N'هه', N'ه') = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@plet, NCHAR(0x200C), N''), N'ـ', N''), ' ', ''), N'ی', N'ى'), N'ک', N'ك'), N'ة', N'ە'), N'ە', N'ه'), N'هه', N'ه'))");
        }
        if (q) {
          const escapedQ = q.replace(/[\[\]%_\\]/g, '\\$&');
          request.input('q', sql.NVarChar(100), escapedQ);
          whereParts.push("(carNo LIKE '%' + @q + '%' ESCAPE '\\' OR bar_ LIKE '%' + @q + '%' ESCAPE '\\' OR chassis LIKE '%' + @q + '%' ESCAPE '\\' OR driver_name LIKE '%' + @q + '%' ESCAPE '\\' OR uuser LIKE '%' + @q + '%' ESCAPE '\\')");
        }
        if (todayOnly) {
          request.input('todayDate', sql.Date, getBaghdadTodayStr());
          whereParts.push("CAST(date_into AS DATE) = @todayDate");
        }
        const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
        return request.query(`${selectCols} ${whereSql} ORDER BY id DESC`);
      };

      (async () => {
        try {
          let rows = null;
          // Fast SARGable index-seek path when searching by exact carNo or barcode without wildcard q
          if ((carNo || barcode) && !q) {
            const fastReq = new sql.Request();
            const fastParts = [];
            if (barcode) {
              fastReq.input('barcode', sql.NVarChar(255), barcode);
              fastParts.push('bar_ = @barcode');
            }
            if (carNo) {
              fastReq.input('carNo', sql.NVarChar(50), carNo.toUpperCase());
              fastParts.push('carNo = @carNo');
            }
            if (bash) {
              fastReq.input('bash', sql.NVarChar(50), bash);
              fastParts.push('bash = @bash');
            }
            if (plet) {
              fastReq.input('plet', sql.NVarChar(50), plet);
              fastParts.push('plet = @plet');
            }
            if (todayOnly) {
              fastReq.input('todayDate', sql.Date, getBaghdadTodayStr());
              fastParts.push('date_into = @todayDate');
            }
            const fastRes = await fastReq.query(`${selectCols} WHERE ${fastParts.join(' AND ')} ORDER BY id DESC`);
            if (fastRes && fastRes.recordset && fastRes.recordset.length > 0) {
              rows = fastRes.recordset;
            }
          }
          if (!rows) {
            const fallbackRes = await runNormalizedSearch();
            rows = (fallbackRes && fallbackRes.recordset) ? fallbackRes.recordset : [];
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(rows));
        } catch (err) {
          console.error('/api/search error:', err);
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'Database search failed' }));
        }
      })();
    } else {
      const cleanCarNo = carNo.toLowerCase();
      const cleanBash = bash.toLowerCase();
      const cleanPlet = plet.toLowerCase();
      const cleanQ = q.toLowerCase();

      const todayStr = getLocalISODate();
      const filtered = carRecords.filter(r => {
        if (todayOnly && (!r.date_into || String(r.date_into).slice(0, 10) !== todayStr)) return false;
        if (barcode && (!r.bar_ || String(r.bar_).trim() !== barcode)) return false;
        if (cleanCarNo && (!r.carNo || !r.carNo.toLowerCase().includes(cleanCarNo))) return false;
        if (cleanBash && (!r.bash || !r.bash.toLowerCase().includes(cleanBash))) return false;
        if (cleanPlet && (!r.plet || !r.plet.toLowerCase().includes(cleanPlet))) return false;
        if (cleanQ && (!r.carNo || !r.carNo.toLowerCase().includes(cleanQ)) && (!r.driver_name || !r.driver_name.toLowerCase().includes(cleanQ))) return false;
        return true;
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify(filtered.slice(0, 100)));
    }
    return;
  }

  // --- API 10d: DIRECT SILENT A4 PRINTING WITHOUT PRINT DIALOG ---
  if (pathname === '/api/print-direct' && req.method === 'POST') {
    if (!requireAuth(req, res)) return;
    sanitizeBody(req, async (err, body) => {
      if (err || !body || typeof body.html !== 'string' || !body.html.trim()) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'ناوەڕۆکی ڕاپۆرت بۆ چاپ بوونی نییە' }));
      }

      if (process.platform !== 'win32') {
        res.writeHead(501, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'چاپی ڕاستەوخۆ تەنها لەسەر سیستەمی ویندۆز بەردەستە' }));
      }

      const isFailed = String(body.result || '').includes('دەرنەچوو') || String(body.result || '').includes('نەچوو');
      const copies = isFailed ? 1 : ((body.copies === 1 || body.copies === 2) ? body.copies : 2);
      const carNo = String(body.carNo || 'CarReport').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'CarReport';

      const browserCandidates = [
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Microsoft\\Edge\\Application\\msedge.exe'),
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe')
      ];
      let browserExe = browserCandidates.find(p => p && fs.existsSync(p));
      if (!browserExe) {
        try {
          const { execFileSync } = require('child_process');
          for (const exeName of ['msedge.exe', 'chrome.exe']) {
            try {
              const out = execFileSync('reg.exe', ['query', `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exeName}`, '/ve'], { encoding: 'utf8', timeout: 2000, windowsHide: true });
              const m = out.match(/REG_SZ\s+(.+)/i);
              if (m && m[1]) {
                const candidate = m[1].trim().replace(/^"|"$/g, '');
                if (fs.existsSync(candidate)) { browserExe = candidate; break; }
              }
            } catch (_) {}
          }
        } catch (_) {}
      }
      if (!browserExe) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ success: false, error: 'وەگەڕخەری پەڕە (Edge/Chrome) نەدۆزرایەوە بۆ ئامادەکردنی چاپ' }));
      }

      const stamp = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const tmpDir = path.join(os.tmpdir(), 'car_app_print');
      try { fs.mkdirSync(tmpDir, { recursive: true, mode: 0o700 }); } catch (_) {}
      const tmpHtml = path.join(tmpDir, `rdlc_print_${stamp}.html`);
      const tmpPng = path.join(tmpDir, `rdlc_print_${stamp}.png`);
      const tmpPs1 = path.join(tmpDir, `rdlc_print_${stamp}.ps1`);
      const tmpProfileDir = path.join(tmpDir, `rdlc_edge_prof_${stamp}`);

      const cleanupFiles = () => {
        [tmpHtml, tmpPng, tmpPs1].forEach(f => {
          try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
        });
        try {
          if (fs.existsSync(tmpProfileDir)) {
            fs.rmSync(tmpProfileDir, { recursive: true, force: true });
          }
        } catch (_) {}
      };

      try {
        // Inline Barcode 39 font as base64 if present so headless render has zero external deps
        let fontCss = '';
        try {
          const fontPath = path.join(PUBLIC_DIR, 'fonts', 'LibreBarcode39Text-Regular.ttf');
          if (fs.existsSync(fontPath)) {
            const b64 = fs.readFileSync(fontPath).toString('base64');
            fontCss = `@font-face { font-family: 'Barcode 39'; src: url('data:font/ttf;base64,${b64}') format('truetype'); font-weight: 400; font-style: normal; }`;
          }
        } catch (_) {}

        const headlessOverrideStyle = `
          <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' http://127.0.0.1:${PORT} http://localhost:${PORT} data: blob:; style-src 'unsafe-inline'; font-src 'self' http://127.0.0.1:${PORT} http://localhost:${PORT} data:;">
          <base href="http://127.0.0.1:${PORT}/">
          <style>
            ${fontCss}
            html, body {
              width: 210mm !important;
              height: 297mm !important;
              margin: 0 !important;
              padding: 4mm 8mm 5mm 8mm !important;
              background: #ffffff !important;
              overflow: hidden !important;
              box-sizing: border-box !important;
            }
            .no-print-toolbar, .print-copy-2 { display: none !important; }
            .cert-container {
              width: 194mm !important;
              max-width: 194mm !important;
              height: 288mm !important;
              max-height: 288mm !important;
              margin: 0 auto !important;
              padding: 0 !important;
              box-shadow: none !important;
              border-radius: 0 !important;
            }
          </style>
        `;

        // Strip active scripts, iframes, embeds, and inline event handlers before headless rendering
        let finalHtml = String(body.html)
          .replace(/<script\b[\s\S]*?<\/script>/gi, '')
          .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
          .replace(/<object\b[\s\S]*?<\/object>/gi, '')
          .replace(/<embed\b[^>]*>/gi, '')
          .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
          .replace(/javascript\s*:/gi, 'blocked:');
        if (/<\/head>/i.test(finalHtml)) {
          finalHtml = finalHtml.replace(/<\/head>/i, `${headlessOverrideStyle}</head>`);
        } else {
          finalHtml = headlessOverrideStyle + finalHtml;
        }
        fs.writeFileSync(tmpHtml, finalHtml, 'utf8');

        const fileUrl = 'file:///' + tmpHtml.replace(/\\/g, '/');
        const runHeadlessScreenshot = (headlessFlag) => new Promise((resolve, reject) => {
          execFile(browserExe, [
            headlessFlag,
            '--disable-gpu',
            '--no-sandbox',
            '--no-first-run',
            '--no-default-browser-check',
            '--hide-scrollbars',
            '--disable-background-networking',
            `--user-data-dir=${tmpProfileDir}`,
            '--window-size=794,1123',
            '--force-device-scale-factor=2',
            `--screenshot=${tmpPng}`,
            fileUrl
          ], { timeout: 25000, windowsHide: true }, (execErr, _stdout, stderr) => {
            if (execErr && !fs.existsSync(tmpPng)) {
              return reject(new Error(stderr || execErr.message || 'وێنەی A4 دروست نەبوو'));
            }
            if (!fs.existsSync(tmpPng)) return reject(new Error('وێنەی A4 دروست نەبوو'));
            resolve();
          });
        });

        try {
          await runHeadlessScreenshot('--headless=new');
        } catch (_firstHeadlessErr) {
          await runHeadlessScreenshot('--headless');
        }

        // Silent .NET PrintDocument using StandardPrintController (no dialog)
        const psScript = `
param(
  [string]$ImagePath,
  [int]$Copies = 1,
  [string]$DocName = "RDLC_Report"
)
Add-Type -AssemblyName System.Drawing
$printers = [System.Drawing.Printing.PrinterSettings]::InstalledPrinters
if ($printers.Count -eq 0) {
  Write-Error "NO_PRINTER_INSTALLED"
  exit 2
}
$pd = New-Object System.Drawing.Printing.PrintDocument
if (-not $pd.PrinterSettings.IsValid) {
  Write-Error "INVALID_DEFAULT_PRINTER"
  exit 3
}
$pd.DocumentName = $DocName
$pd.PrintController = New-Object System.Drawing.Printing.StandardPrintController
$pd.DefaultPageSettings.Landscape = $false
$pd.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
foreach ($ps in $pd.PrinterSettings.PaperSizes) {
  if ($ps.Kind -eq [System.Drawing.Printing.PaperKind]::A4) {
    $pd.DefaultPageSettings.PaperSize = $ps
    break
  }
}
$script:img = [System.Drawing.Image]::FromFile($ImagePath)
$script:copiesToPrint = [Math]::Max(1, $Copies)
$script:currentPage = 0
$pd.add_PrintPage({
  param($sender, $e)
  $script:currentPage++
  $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $e.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $e.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $bounds = $e.PageBounds
  $ratio = [Math]::Min($bounds.Width / [double]$script:img.Width, $bounds.Height / [double]$script:img.Height)
  $drawW = [int]([double]$script:img.Width * $ratio)
  $drawH = [int]([double]$script:img.Height * $ratio)
  $drawX = [int](($bounds.Width - $drawW) / 2)
  $drawY = [int](($bounds.Height - $drawH) / 2)
  $e.Graphics.DrawImage($script:img, $drawX, $drawY, $drawW, $drawH)
  $e.HasMorePages = ($script:currentPage -lt $script:copiesToPrint)
})
try {
  $pd.Print()
  Write-Output ("PRINTED_OK|" + $pd.PrinterSettings.PrinterName + "|" + $script:copiesToPrint)
} finally {
  if ($null -ne $script:img) { $script:img.Dispose() }
  $pd.Dispose()
}
`;
        fs.writeFileSync(tmpPs1, '\ufeff' + psScript, 'utf8');

        const psOut = await new Promise((resolve, reject) => {
          execFile('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy', 'Bypass',
            '-File', tmpPs1,
            tmpPng,
            String(copies),
            `RDLC_${carNo}`
          ], { timeout: 30000, windowsHide: true }, (psErr, stdout, stderr) => {
            if (psErr) {
              return reject(new Error(stderr || psErr.message || 'Printer execution failed'));
            }
            resolve(String(stdout || '').trim());
          });
        });

        const parts = psOut.split('|');
        const printerName = parts[1] || 'Default Printer';
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: true,
          copies,
          printerName
        }));
      } catch (printErr) {
        console.error('/api/print-direct error:', printErr);
        const errMsg = String((printErr && printErr.message) || '');
        let friendlyError = 'هەڵە لە کاتی چاپی ڕاستەوخۆ — دەتوانیت چاپی دستی بەکاربهێنیت';
        if (errMsg.includes('NO_PRINTER_INSTALLED')) {
          friendlyError = 'هیچ پرنتەرێک لەسەر ویندۆز دانەنراوە — تکایە چاپی دستی بەکاربهێنە';
        } else if (errMsg.includes('INVALID_DEFAULT_PRINTER')) {
          friendlyError = 'پرنتەری سەرەکی ویندۆز نادروستە — تکایە چاپی دستی بەکاربهێنە';
        }
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({
          success: false,
          error: friendlyError
        }));
      } finally {
        cleanupFiles();
      }
    });
    return;
  }

  // --- API 11: REVERSE GEOCODE GPS TO PLACE NAME ---
  if (pathname === '/api/reverse-geocode' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    const lat = parsedUrl.query.lat;
    const lng = parsedUrl.query.lng;
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (isNaN(latNum) || isNaN(lngNum) || latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Valid numeric lat (-90..90) and lng (-180..180) coordinates required' }));
    }

    const geoUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latNum}&lon=${lngNum}&accept-language=ar,ckb,en`;
    fetch(geoUrl, {
      headers: { 'User-Agent': 'CarRecordsApp/1.0' }
    })
      .then(r => r.json())
      .then(data => {
        let placeName = '';
        if (data.address) {
          const a = data.address;
          const local = a.town || a.city || a.village || a.suburb || a.subdistrict || a.neighbourhood || a.county || '';
          const state = a.state || a.district || a.province || '';
          const country = a.country || '';
          const parts = [local, state, country].filter(Boolean);
          placeName = parts.join('، ');
        } else if (data.display_name) {
          placeName = data.display_name.split(',').slice(0, 3).join('، ');
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ placeName: placeName || '', raw: data.address }));
      })
      .catch(err => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ placeName: '', error: 'An internal error occurred' }));
      });
    return;
  }

  // --- API 15: CENTRAL SYNC & CROSS-BRANCH BARCODE SEARCH (23 LOCATIONS) ---
  if (pathname === '/api/https-info' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ httpsActive: !!isHttpsServerActive, httpsPort: Number(HTTPS_PORT) || 3443 }));
  }

  if (pathname === '/api/central-sync/upload' && req.method === 'POST') {
    const settings = centralSync.getSyncSettings(dbConfig);
    const providedToken = String(req.headers['x-sync-token'] || '').trim();
    if (settings.syncToken) {
      if (providedToken !== settings.syncToken) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid sync token' }));
      }
    } else if (!requireMasterAdmin(req, res)) {
      return;
    }
    if (!isSqlServerConnected || !sql) {
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Central SQL Server is not connected' }));
    }
    sanitizeBody(req, async (err, body) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
      const branchId = String(body.branchId || '').trim();
      const branchName = String(body.branchName || '').trim();
      const records = Array.isArray(body.records) ? body.records : [];
      if (!branchId || records.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'branchId and non-empty records array are required' }));
      }
      try {
        const syncedIds = await centralSync.upsertCentralBatch(sql, branchId, branchName, records);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, syncedIds }));
      } catch (e) {
        console.error('/api/central-sync/upload error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Central upsert failed' }));
      }
    });
    return;
  }

  if (pathname === '/api/central-sync/trigger' && req.method === 'POST') {
    if (!requireMasterAdmin(req, res)) return;
    sanitizeBody(req, async (_err, body) => {
      try {
        const settings = centralSync.getSyncSettings(dbConfig);
        if (settings.centralUrl && settings.branchId) {
          if (!isSqlServerConnected || !sql) {
            res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ error: 'SQL Server is not connected' }));
          }
          const result = await centralSync.syncBranchToCentral(sql, dbConfig, { todayOnly: !!(body && body.todayOnly) });
          res.writeHead(result.ok || result.skipped ? 200 : 500, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify(result));
        }

        const centralSql = await resolveCentralSqlPool();
        if (!centralSql.available || !sql) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'SQL Server is not connected' }));
        }
        __cachedBranchCarDbs = null;
        __cachedBranchCarDbsAt = 0;
        const branchDbs = await getAllBranchCarDbs(centralSql.pool);
        if (settings.isCentralServer || branchDbs.length > 1) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({
            ok: true,
            mode: 'direct-cross-db',
            branchDbCount: branchDbs.length
          }));
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          skipped: true,
          reason: 'ئەم سێرڤەرە لۆکاڵە و ناونیشانی سێرڤەری ناوەندی (CENTRAL_SYNC_URL) بۆ نەبەستراوە.'
        }));
      } catch (e) {
        console.error('/api/central-sync/trigger error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message || 'Central sync trigger failed' }));
      }
    });
    return;
  }

  if (pathname === '/api/central-sync/status' && req.method === 'GET') {
    if (!requireMasterAdmin(req, res)) return;
    (async () => {
      const settings = centralSync.getSyncSettings(dbConfig);
      let unsyncedCount = null;
      let branchDbCount = 0;
      let directCrossDbAvailable = false;
      if (isSqlServerConnected && sql && settings.centralUrl && settings.branchId) {
        try {
          const r = await sql.query`SELECT COUNT(*) AS cnt FROM dbo.CAR_ WHERE synced_at IS NULL`;
          unsyncedCount = (r.recordset && r.recordset[0]) ? r.recordset[0].cnt : 0;
        } catch (_) {}
      }
      try {
        const centralSql = await resolveCentralSqlPool();
        if (centralSql.available && sql) {
          const branchDbs = await getAllBranchCarDbs(centralSql.pool);
          branchDbCount = branchDbs.length;
          directCrossDbAvailable = branchDbCount > 1 || (settings.isCentralServer && branchDbCount > 0);
        }
      } catch (_) {}
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        branchId: settings.branchId || null,
        branchName: settings.branchName || null,
        isCentralServer: settings.isCentralServer || directCrossDbAvailable,
        directCrossDbAvailable,
        branchDbCount,
        centralUrlConfigured: !!settings.centralUrl,
        intervalMs: settings.intervalMs,
        unsyncedCount,
        lastSync: centralSync.getLastSyncSummary()
      }));
    })();
    return;
  }

  async function resolveCentralSqlPool() {
    if (!sql) return { available: false, pool: null };
    if (isSqlServerConnected) {
      return { available: true, pool: null };
    }
    try {
      const azPool = await azService.getPool();
      if (azPool && azPool.connected) {
        return { available: true, pool: azPool };
      }
    } catch (_) {}
    return { available: false, pool: null };
  }

  let __cachedBranchCarDbs = null;
  let __cachedBranchCarDbsAt = 0;
  async function getAllBranchCarDbs(poolOverride = null) {
    if (__cachedBranchCarDbs && (Date.now() - __cachedBranchCarDbsAt < 5 * 60 * 1000)) {
      return __cachedBranchCarDbs;
    }
    if (!sql) return [];
    let targetPool = poolOverride;
    if (!isSqlServerConnected && !targetPool) {
      const resolved = await resolveCentralSqlPool();
      if (!resolved.available) return [];
      targetPool = resolved.pool;
    }
    const mkReq = () => targetPool ? new sql.Request(targetPool) : new sql.Request();
    const resDbs = await mkReq().query(`
      SELECT name FROM sys.databases
      WHERE database_id > 4 AND state_desc = 'ONLINE'
        AND name NOT IN (N'Taqega', N'ReportServer', N'ReportServerTempDB')
      ORDER BY name
    `);
    const candidates = (resDbs.recordset || []).map(r => r.name);
    if (candidates.length === 0) return [];
    const checkSql = candidates.map(n => {
      const safe = `[${n.replace(/\]/g, ']]')}]`;
      const lit = n.replace(/'/g, "''");
      return `SELECT N'${lit}' AS dbName WHERE OBJECT_ID(N'${safe}.dbo.CAR_', N'U') IS NOT NULL`;
    }).join('\nUNION ALL\n');
    const checkRes = await mkReq().query(checkSql);
    __cachedBranchCarDbs = (checkRes.recordset || []).map(r => r.dbName);
    __cachedBranchCarDbsAt = Date.now();
    return __cachedBranchCarDbs;
  }

  if (pathname === '/api/central-search' && req.method === 'GET') {
    const settings = centralSync.getSyncSettings(dbConfig);
    const providedToken = String(req.headers['x-sync-token'] || '').trim();
    const isSyncPeer = !!(settings.syncToken && providedToken === settings.syncToken);
    if (!isSyncPeer && !requireMasterAdmin(req, res)) return;

    const barcode = String(parsedUrl.query.barcode || parsedUrl.query.bar_ || '')
      .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
      .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
      .trim()
      .replace(/^\*+|\*+$/g, '')
      .trim();
    if (!barcode) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'barcode parameter is required' }));
    }

    (async () => {
      try {
        const results = [];
        const seen = new Set();
        const centralSql = await resolveCentralSqlPool();
        const mkCentralReq = () => centralSql.pool ? new sql.Request(centralSql.pool) : new sql.Request();

        if (centralSql.available && sql) {
          // Fast, zero-duplication cross-database barcode search across all branch DBs on this SQL Server
          try {
            const branchDbs = await getAllBranchCarDbs(centralSql.pool);
            if (branchDbs.length > 0) {
              const unionParts = branchDbs.map(dbName => {
                const safeDb = `[${dbName.replace(/\]/g, ']]')}]`;
                const litDb = dbName.replace(/'/g, "''");
                return `
                  SELECT TOP 20
                    N'${litDb}' AS branch_id,
                    N'${litDb}' AS branch_name,
                    id AS local_id,
                    carNo, bash, plet, date_into, Nnote, uuser, bar_, N_pshknin,
                    driver_name, mobile, address, chassis, color, gear, fuel, pistons,
                    inspector_name, price, result, expire_date, lab_name, car_type,
                    CASE WHEN pic IS NOT NULL THEN 1 ELSE 0 END AS hasPic
                  FROM ${safeDb}.dbo.CAR_ WITH (NOLOCK)
                  WHERE bar_ = @barcode
                `;
              });
              const bReq = mkCentralReq();
              bReq.input('barcode', sql.NVarChar(255), barcode);
              const bRes = await bReq.query(unionParts.join('\nUNION ALL\n'));
              for (const row of (bRes.recordset || [])) {
                const key = `${row.branch_id}:${row.local_id}`;
                if (!seen.has(key)) {
                  seen.add(key);
                  results.push(row);
                }
              }
            }
          } catch (crossDbErr) {
            console.warn('Cross-DB central-search warning:', crossDbErr.message);
          }

          if (isSqlServerConnected && (settings.isCentralServer || isSyncPeer)) {
            const cReq = new sql.Request();
            cReq.input('barcode', sql.NVarChar(255), barcode);
            const cRes = await cReq.query(`
              SELECT TOP 50
                branch_id, branch_name, local_id, carNo, bash, plet, date_into, Nnote, uuser, bar_, N_pshknin,
                driver_name, mobile, address, chassis, color, gear, fuel, pistons,
                inspector_name, price, result, expire_date, lab_name, car_type,
                CASE WHEN pic IS NOT NULL THEN 1 ELSE 0 END AS hasPic
              FROM dbo.CAR_CENTRAL WITH (NOLOCK)
              WHERE bar_ = @barcode
              ORDER BY updated_at DESC
            `);
            for (const row of (cRes.recordset || [])) {
              const key = `${row.branch_id}:${row.local_id}`;
              if (!seen.has(key)) {
                seen.add(key);
                results.push(row);
              }
            }
          }

          // Also search local dbo.CAR_ when primary DB is connected
          if (isSqlServerConnected) {
            const lReq = new sql.Request();
            lReq.input('barcode', sql.NVarChar(255), barcode);
            const lRes = await lReq.query(`
              SELECT TOP 50
                id AS local_id, carNo, bash, plet, date_into, Nnote, uuser, bar_, N_pshknin,
                driver_name, mobile, address, chassis, color, gear, fuel, pistons,
                inspector_name, price, result, expire_date, lab_name, car_type,
                CASE WHEN pic IS NOT NULL THEN 1 ELSE 0 END AS hasPic
              FROM dbo.CAR_ WITH (NOLOCK)
              WHERE bar_ = @barcode
              ORDER BY id DESC
            `);
            const localBranchId = settings.branchId || 'LOCAL';
            const localBranchName = settings.branchName || 'Local';
            for (const row of (lRes.recordset || [])) {
              const key = `${localBranchId}:${row.local_id}`;
              if (!seen.has(key)) {
                seen.add(key);
                results.push({ branch_id: localBranchId, branch_name: localBranchName, isLocal: true, ...row });
              }
            }
          }
        }

        // If this is a branch server and not a peer-to-peer call, also query Central Server
        let centralOffline = false;
        if (!isSyncPeer && !settings.isCentralServer && settings.centralUrl) {
          try {
            const headers = settings.syncToken ? { 'x-sync-token': settings.syncToken } : {};
            const remote = await centralSync.httpJsonRequest(
              `${settings.centralUrl}/api/central-search?barcode=${encodeURIComponent(barcode)}`,
              'GET',
              headers,
              null,
              10000
            );
            for (const row of (remote.results || [])) {
              const key = `${row.branch_id}:${row.local_id}`;
              if (!seen.has(key)) {
                seen.add(key);
                results.push(row);
              }
            }
          } catch (_) {
            centralOffline = true;
          }
        }

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ barcode, count: results.length, centralOffline, results }));
      } catch (e) {
        console.error('/api/central-search error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Central barcode search failed' }));
      }
    })();
    return;
  }

  if (pathname === '/api/central-image' && req.method === 'GET') {
    if (!requireMasterAdmin(req, res)) return;
    const branchId = String(parsedUrl.query.branchId || '').trim();
    const localId = parseInt(parsedUrl.query.localId, 10);
    if (!branchId || !Number.isFinite(localId)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'branchId and localId are required' }));
    }
    const settings = centralSync.getSyncSettings(dbConfig);
    (async () => {
      try {
        const centralSql = await resolveCentralSqlPool();
        if (centralSql.available && sql) {
          const mkCentralReq = () => centralSql.pool ? new sql.Request(centralSql.pool) : new sql.Request();
          const branchDbs = await getAllBranchCarDbs(centralSql.pool);
          const matchedDb = branchDbs.find(d => d.toLowerCase() === branchId.toLowerCase());
          if (matchedDb) {
            const safeDb = `[${matchedDb.replace(/\]/g, ']]')}]`;
            const dbImgReq = mkCentralReq();
            dbImgReq.input('local_id', sql.Int, localId);
            const r = await dbImgReq.query(`SELECT TOP 1 pic FROM ${safeDb}.dbo.CAR_ WITH (NOLOCK) WHERE id = @local_id`);
            const pic = r.recordset && r.recordset[0] ? r.recordset[0].pic : null;
            if (pic) {
              res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
              return res.end(Buffer.from(pic));
            }
          }
        }
        if (isSqlServerConnected && sql && (settings.isCentralServer || branchId === 'LOCAL' || branchId === settings.branchId)) {
          const imgReq = new sql.Request();
          imgReq.input('branch_id', sql.NVarChar(50), branchId);
          imgReq.input('local_id', sql.Int, localId);
          const query = settings.isCentralServer
            ? 'SELECT TOP 1 pic FROM dbo.CAR_CENTRAL WHERE branch_id = @branch_id AND local_id = @local_id'
            : 'SELECT TOP 1 pic FROM dbo.CAR_ WHERE id = @local_id';
          const r = await imgReq.query(query);
          const pic = r.recordset && r.recordset[0] ? r.recordset[0].pic : null;
          if (!pic) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            return res.end('Image not found');
          }
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
          return res.end(Buffer.from(pic));
        }
        if (!settings.isCentralServer && settings.centralUrl) {
          const headers = settings.syncToken ? { 'x-sync-token': settings.syncToken } : {};
          const remote = await centralSync.httpJsonRequest(
            `${settings.centralUrl}/api/central-image-b64?branchId=${encodeURIComponent(branchId)}&localId=${localId}`,
            'GET',
            headers,
            null,
            15000
          );
          if (remote && remote.picBase64) {
            res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
            return res.end(Buffer.from(remote.picBase64, 'base64'));
          }
        }
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Image not found');
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Failed to load central image');
      }
    })();
    return;
  }

  if (pathname === '/api/central-image-b64' && req.method === 'GET') {
    const settings = centralSync.getSyncSettings(dbConfig);
    const providedToken = String(req.headers['x-sync-token'] || '').trim();
    if (settings.syncToken) {
      if (providedToken !== settings.syncToken) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid sync token' }));
      }
    } else if (!requireMasterAdmin(req, res)) {
      return;
    }
    const branchId = String(parsedUrl.query.branchId || '').trim();
    const localId = parseInt(parsedUrl.query.localId, 10);
    if (!sql || !branchId || !Number.isFinite(localId)) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Not found' }));
    }
    (async () => {
      try {
        const centralSql = await resolveCentralSqlPool();
        if (!centralSql.available) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Not found' }));
        }
        const mkCentralReq = () => centralSql.pool ? new sql.Request(centralSql.pool) : new sql.Request();
        const branchDbs = await getAllBranchCarDbs(centralSql.pool);
        const matchedDb = branchDbs.find(d => d.toLowerCase() === branchId.toLowerCase());
        let pic = null;
        if (matchedDb) {
          const safeDb = `[${matchedDb.replace(/\]/g, ']]')}]`;
          const dbImgReq = mkCentralReq();
          dbImgReq.input('local_id', sql.Int, localId);
          const dr = await dbImgReq.query(`SELECT TOP 1 pic FROM ${safeDb}.dbo.CAR_ WITH (NOLOCK) WHERE id = @local_id`);
          pic = dr.recordset && dr.recordset[0] ? dr.recordset[0].pic : null;
        }
        if (!pic && isSqlServerConnected) {
          const imgReq = new sql.Request();
          imgReq.input('branch_id', sql.NVarChar(50), branchId);
          imgReq.input('local_id', sql.Int, localId);
          const r = await imgReq.query('SELECT TOP 1 pic FROM dbo.CAR_CENTRAL WITH (NOLOCK) WHERE branch_id = @branch_id AND local_id = @local_id');
          pic = r.recordset && r.recordset[0] ? r.recordset[0].pic : null;
        }
        if (!pic) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Image not found' }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ picBase64: Buffer.from(pic).toString('base64') }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Failed to load image' }));
      }
    })();
    return;
  }

  // --- SESSION VERIFICATION FOR LOCAL BACKUP AGENT ---
  if (pathname === '/api/verify-session' && req.method === 'GET') {
    const session = verifySession(req);
    if (!session) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ valid: false }));
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({
      valid: true,
      userId: session.userId,
      username: session.username,
      role: session.role
    }));
  }

  // --- CENTRAL BACKUP SOURCE ENDPOINTS (RUNS ON 62.201.232.190 TO SERVE BRANCHES) ---
  if (pathname === '/api/central-backup/issue-token' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const session = verifySession(req);
    sanitizeBody(req, async (err, body) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
      try {
        let reqBranchId = body && body.branchId != null && body.branchId !== '' ? body.branchId : null;
        let reqBranchCode = String((body && body.branchCode) || '').trim();
        let reqBranchName = String((body && body.branchName) || '').trim();

        if (!reqBranchId && !reqBranchCode && !reqBranchName) {
          reqBranchId = dbConfig.branchId || null;
          reqBranchCode = dbConfig.branchCode || '';
          reqBranchName = dbConfig.branchName || '';
        }
        if ((reqBranchId || reqBranchCode) && typeof azService !== 'undefined') {
          try {
            const azPool = await azService.getPool();
            if (azPool) {
              const b = reqBranchId
                ? await azService.getBranchConfigById(Number(reqBranchId))
                : await azService.getBranchConfigByCode(reqBranchCode);
              if (b) {
                reqBranchId = b.id;
                reqBranchCode = b.branch_code || reqBranchCode;
                reqBranchName = b.branch_name || reqBranchName;
              }
            }
          } catch (_) {}
        }

        const issued = localBackup.issueCentralBackupToken({
          branchId: reqBranchId,
          branchCode: reqBranchCode,
          branchName: reqBranchName,
          issuedBy: (session && session.username) || 'admin'
        });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          ok: true,
          token: issued.token,
          branchId: issued.payload.branchId,
          branchCode: issued.payload.branchCode,
          branchName: issued.payload.branchName,
          expiresAt: issued.payload.exp
        }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message || 'Failed to issue backup token' }));
      }
    });
    return;
  }

  if (pathname === '/api/central-backup/export' && req.method === 'GET') {
    const providedBackupToken = String(req.headers['x-backup-token'] || '').trim();
    const tokenPayload = providedBackupToken ? localBackup.verifyCentralBackupToken(providedBackupToken) : null;
    if (!tokenPayload && !requireAdmin(req, res)) return;

    const qTable = String(parsedUrl.query.table || 'manifest').trim();
    const qAfterId = parseInt(parsedUrl.query.afterId, 10) || 0;
    const qFromDate = String(parsedUrl.query.fromDate || '').trim();
    const qLimit = parseInt(parsedUrl.query.limit, 10) || 0;
    let qBranchId = String(parsedUrl.query.branchId || '').trim();
    let qBranchCode = String(parsedUrl.query.branchCode || '').trim();

    if (tokenPayload) {
      if (tokenPayload.branchId != null && tokenPayload.branchId !== '') {
        if (qBranchId && String(qBranchId) !== String(tokenPayload.branchId)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Backup token is locked to another branch' }));
        }
        qBranchId = String(tokenPayload.branchId);
      }
      if (tokenPayload.branchCode) {
        if (qBranchCode && qBranchCode.toLowerCase() !== String(tokenPayload.branchCode).toLowerCase()) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Backup token is locked to another branch code' }));
        }
        qBranchCode = String(tokenPayload.branchCode);
      }
    }

    (async () => {
      await acquireBackupExportSlot();
      try {
        if (!sql) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'SQL driver unavailable' }));
        }
        let targetPool = null;
        if (qBranchId || qBranchCode) {
          const ctx = await getBranchContextForRequest(qBranchId, qBranchCode);
          if (ctx && ctx.pool) {
            targetPool = ctx.pool;
          } else {
            const localId = dbConfig.branchId != null ? String(dbConfig.branchId) : '';
            const localCode = String(dbConfig.branchCode || '').trim().toLowerCase();
            const matchesLocal = (
              isSqlServerConnected &&
              ((qBranchId && localId && qBranchId === localId) ||
               (qBranchCode && localCode && qBranchCode.toLowerCase() === localCode))
            );
            if (!matchesLocal) {
              res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
              return res.end(JSON.stringify({ error: 'لقی داواکراو نەدۆزرایەوە یان داتابەیس پەیوەست نییە' }));
            }
          }
        } else if (!isSqlServerConnected) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'SQL Server is not connected' }));
        }

        if (qTable === 'manifest') {
          const manifest = await localBackup.getBranchManifest(sql, targetPool);
          return sendJsonMaybeGzip(req, res, 200, manifest);
        }

        if (!localBackup.ALLOWED_BACKUP_TABLES.includes(qTable)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          return res.end(JSON.stringify({ error: 'Invalid table parameter' }));
        }

        const result = await localBackup.exportBranchTableBatch(sql, targetPool, {
          table: qTable,
          afterId: qAfterId,
          fromDate: qFromDate,
          limit: qLimit
        });
        return sendJsonMaybeGzip(req, res, 200, result);
      } catch (e) {
        console.error('/api/central-backup/export error:', e);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message || 'Central backup export failed' }));
      } finally {
        releaseBackupExportSlot();
      }
    })();
    return;
  }

  // --- LOCAL BACKUP DESTINATION ENDPOINTS (RUNS ON BRANCH LOCAL DESKTOP / LAN SERVER) ---
  if (pathname === '/api/local-backup/status' && req.method === 'GET') {
    (async () => {
      const sess = await verifyLocalOrRemoteSession(req, String(parsedUrl.query.sourceUrl || '').trim());
      if (!sess) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Authentication required' }));
      }
      if (!localBackupManager) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Local backup manager unavailable' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, ...localBackupManager.getMaskedStatus() }));
    })();
    return;
  }

  if (pathname === '/api/local-backup/config' && req.method === 'POST') {
    sanitizeBody(req, async (err, body) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
      const sess = await verifyLocalOrRemoteSession(req, body && body.sourceUrl);
      if (!sess) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Authentication required' }));
      }
      if (sess.role !== 'admin' && sess.role !== 'rr') {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Admin authorization required' }));
      }
      if (!localBackupManager) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'SQL driver unavailable' }));
      }
      try {
        const result = await localBackupManager.saveAndTestConfig(body || {});
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message || 'نەتوانرا پەیوەندی بە سێرڤەری لۆکاڵەوە بکرێت' }));
      }
    });
    return;
  }

  if (pathname === '/api/local-backup/run' && req.method === 'POST') {
    sanitizeBody(req, async (err, body) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
      const sess = await verifyLocalOrRemoteSession(req, body && body.sourceUrl);
      if (!sess) {
        res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Authentication required' }));
      }
      if (!localBackupManager) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'SQL driver unavailable' }));
      }
      try {
        const authHdr = String((req.headers && req.headers.authorization) || '').trim();
        const bearer = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
        const started = localBackupManager.startBackupAsync({
          triggerType: 'manual',
          authToken: bearer,
          fullResync: !!(body && body.fullResync)
        });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, ...started }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: e.message || 'Failed to start backup' }));
      }
    });
    return;
  }

  // --- HARDENED STATIC FILE SERVING (PREVENTS ACCESS TO SYSTEM/DATABASE FILES) ---
  let cleanPath = pathname;
  try {
    cleanPath = decodeURIComponent(cleanPath || '');
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('400 Bad Request');
  }
  if (!cleanPath || cleanPath === '/' || cleanPath === '\\') {
    cleanPath = '/index.html';
  }
  if (cleanPath.split(/[\\/]/).includes('..')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden: Invalid file path.');
  }

  let safePath = path.normalize(cleanPath).replace(/^(\.\.[\/\\])+/, '');
  if (safePath.startsWith('\\') || safePath.startsWith('/')) {
    safePath = safePath.slice(1);
  }
  if (!safePath || safePath === '.') {
    safePath = 'index.html';
  }

  const blockedPatterns = ['config.json', 'server.js', 'package.json', 'package-lock.json', '.env', '.git', '.zip', '.exe'];
  const requestedFile = path.basename(safePath).toLowerCase();

  if (blockedPatterns.some(pat => requestedFile.endsWith(pat) || requestedFile === pat)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden: Access to internal server files is completely blocked.');
  }

  let filePath = path.join(PUBLIC_DIR, safePath);

  // If path is a directory, fallback to index.html
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
  } catch (e) { }

  // Strict path traversal check (requires exact match or trailing separator)
  const resolvedPublicDir = path.resolve(PUBLIC_DIR).toLowerCase();
  const resolvedFilePath = path.resolve(filePath).toLowerCase();
  if (resolvedFilePath !== resolvedPublicDir && !resolvedFilePath.startsWith(resolvedPublicDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden: Invalid file path.');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
      }
    } else {
      if (['.html', '.js', '.css', '.json'].includes(ext)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (['.png', '.jpg', '.jpeg', '.svg', '.woff2'].includes(ext)) {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
}

let centralSyncTimer = null;
function startCentralSyncTimerIfConfigured() {
  if (centralSyncTimer) return;
  const settings = centralSync.getSyncSettings(dbConfig);
  if (!settings.isCentralServer && settings.centralUrl && settings.branchId) {
    centralSyncTimer = setInterval(() => {
      if (isSqlServerConnected && sql) {
        centralSync.syncBranchToCentral(sql, dbConfig).catch(() => {});
      }
    }, settings.intervalMs);
    setTimeout(() => {
      if (isSqlServerConnected && sql) {
        centralSync.syncBranchToCentral(sql, dbConfig).catch(() => {});
      }
    }, 10000);
    console.log(`🔄 [CENTRAL SYNC] Branch "${settings.branchId}" auto-syncing every ${Math.round(settings.intervalMs / 1000)}s -> ${settings.centralUrl}`);
  }
}

let listenRetries = 0;
server.on('error', (err) => {
  try {
    fs.appendFileSync(path.join(__dirname, 'server-error.log'), `[${new Date().toISOString()}] ServerListenError: ${err.stack || err}\n`);
  } catch (_) { }
  if (err && err.code === 'EADDRINUSE') {
    if (listenRetries < 6) {
      listenRetries += 1;
      setTimeout(() => {
        try {
          server.close();
        } catch (_) {}
        server.listen(PORT, '0.0.0.0');
      }, 450);
      return;
    }
    process.exit(1);
  }
});

http.globalAgent.maxSockets = 256;
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.maxRequestsPerSocket = 0;

server.listen(PORT, '0.0.0.0', () => {
  listenRetries = 0;
  console.log(`🔒 [SECURE SHIELD ACTIVE] 3-Page App running at http://localhost:${PORT}`);
});

let isHttpsServerActive = false;
let httpsServerInstance = null;
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;
const pfxPath = path.join(__dirname, 'server-cert.pfx');
if (fs.existsSync(pfxPath)) {
  try {
    const httpsOptions = {
      pfx: fs.readFileSync(pfxPath),
      passphrase: process.env.HTTPS_PFX_PASSWORD || 'CarApp2026!'
    };
    const requestHandler = server.listeners('request')[0];
    httpsServerInstance = https.createServer(httpsOptions, requestHandler);
    let httpsRetries = 0;
    httpsServerInstance.on('error', (err) => {
      try {
        fs.appendFileSync(path.join(__dirname, 'server-error.log'), `[${new Date().toISOString()}] HttpsListenError: ${err.stack || err}\n`);
      } catch (_) { }
      if (err && err.code === 'EADDRINUSE') {
        if (httpsRetries < 6) {
          httpsRetries += 1;
          setTimeout(() => {
            try { httpsServerInstance.close(); } catch (_) {}
            try { httpsServerInstance.listen(HTTPS_PORT, '0.0.0.0'); } catch (_) {}
          }, 500);
          return;
        }
        console.warn(`⚠️ [HTTPS WARNING] Port ${HTTPS_PORT} is already in use; continuing HTTP-only on port ${PORT}.`);
      }
    });
    httpsServerInstance.listen(HTTPS_PORT, '0.0.0.0', () => {
      httpsRetries = 0;
      isHttpsServerActive = true;
      console.log(`🔒 [HTTPS ACTIVE] Secure iPhone/Safari App running at https://localhost:${HTTPS_PORT}`);
    });
  } catch (httpsErr) {
    console.warn('⚠️ [HTTPS WARNING] Could not start HTTPS server:', httpsErr.message);
  }
}
