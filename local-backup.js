const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALLOWED_BACKUP_TABLES = [
  'Group_',
  'CarGroup',
  'Address',
  'parz',
  'TYPE_',
  'color_',
  'Para_',
  'XXX',
  'image_user',
  'Tbl_User',
  'CAR_',
  'BB',
  'RR'
];

const INCREMENTAL_DATE_TABLES = {
  CAR_: 'date_into',
  BB: 'date_'
};

const SECRET_FILE_PATH = path.join(__dirname, '.central-backup-secret');

function getCentralBackupSecret() {
  const envSecret = String(process.env.CENTRAL_BACKUP_SECRET || process.env.CENTRAL_SYNC_TOKEN || '').trim();
  if (envSecret) return envSecret;
  try {
    if (fs.existsSync(SECRET_FILE_PATH)) {
      const existing = fs.readFileSync(SECRET_FILE_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const created = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE_PATH, created, 'utf8');
    return created;
  } catch (_) {
    return crypto.createHash('sha256').update(__dirname + '|car-backup-fallback').digest('hex');
  }
}

function issueCentralBackupToken({ branchId = null, branchCode = '', branchName = '', issuedBy = 'admin', ttlDays = 365 }) {
  const payload = {
    branchId: branchId != null && branchId !== '' ? Number(branchId) || String(branchId) : null,
    branchCode: String(branchCode || '').trim(),
    branchName: String(branchName || '').trim(),
    issuedBy: String(issuedBy || 'admin').trim(),
    iat: Date.now(),
    exp: Date.now() + Math.max(1, Number(ttlDays) || 365) * 24 * 60 * 60 * 1000
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getCentralBackupSecret()).update(b64).digest('hex');
  return { token: `v1.${b64}.${sig}`, payload };
}

function verifyCentralBackupToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const [, b64, sigHex] = parts;
  if (!b64 || !sigHex || !/^[0-9a-f]+$/i.test(sigHex)) return null;
  const expectedHex = crypto.createHmac('sha256', getCentralBackupSecret()).update(b64).digest('hex');
  const sigBuf = Buffer.from(sigHex, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function safeIdent(name) {
  return `[${String(name || '').replace(/\]/g, ']]')}]`;
}

function formatSqlColumnDef(col) {
  const typ = String(col.dataType || 'nvarchar').toLowerCase();
  const maxLen = Number(col.maxLength);
  if (typ === 'nvarchar' || typ === 'nchar') {
    if (maxLen === -1) return 'NVARCHAR(MAX)';
    const chars = Math.max(1, Math.floor((maxLen || 200) / 2));
    return `${typ.toUpperCase()}(${chars})`;
  }
  if (typ === 'varchar' || typ === 'char' || typ === 'varbinary' || typ === 'binary') {
    if (maxLen === -1) return `${typ.toUpperCase()}(MAX)`;
    return `${typ.toUpperCase()}(${Math.max(1, maxLen || 100)})`;
  }
  if (typ === 'decimal' || typ === 'numeric') {
    return `${typ.toUpperCase()}(${col.precision || 18},${col.scale || 0})`;
  }
  if (typ === 'datetime2' || typ === 'datetimeoffset' || typ === 'time') {
    return `${typ.toUpperCase()}(${col.scale != null ? col.scale : 7})`;
  }
  return typ.toUpperCase();
}

function chooseKeyColumn(columns, pkCols = []) {
  if (Array.isArray(pkCols) && pkCols.length === 1) return pkCols[0];
  const byName = (n) => columns.find(c => String(c.name).toLowerCase() === n);
  const idCol = byName('id');
  if (idCol) return idCol.name;
  const iddCol = byName('idd');
  if (iddCol) return iddCol.name;
  return null;
}

async function inspectSourceTableMeta(sql, pool, tableName) {
  if (!ALLOWED_BACKUP_TABLES.includes(tableName)) return null;
  const mkReq = () => pool ? new sql.Request(pool) : new sql.Request();
  const colRes = await mkReq().input('tbl', sql.NVarChar(128), tableName).query(`
    SELECT
      c.column_id,
      c.name AS name,
      ty.name AS dataType,
      c.max_length AS maxLength,
      c.precision AS [precision],
      c.scale AS scale,
      c.is_identity AS isIdentity,
      c.is_nullable AS isNullable
    FROM sys.tables t
    JOIN sys.schemas s ON t.schema_id = s.schema_id AND s.name = N'dbo'
    JOIN sys.columns c ON t.object_id = c.object_id
    JOIN sys.types ty ON c.user_type_id = ty.user_type_id
    WHERE t.name = @tbl
    ORDER BY c.column_id
  `);
  const columns = colRes.recordset || [];
  if (columns.length === 0) return null;

  const pkRes = await mkReq().input('tbl', sql.NVarChar(128), tableName).query(`
    SELECT c.name AS colName
    FROM sys.indexes i
    JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
    JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id
    JOIN sys.tables t ON i.object_id = t.object_id
    JOIN sys.schemas s ON t.schema_id = s.schema_id AND s.name = N'dbo'
    WHERE t.name = @tbl AND i.is_primary_key = 1
    ORDER BY ic.key_ordinal
  `);
  const pkCols = (pkRes.recordset || []).map(r => r.colName);
  const keyCol = chooseKeyColumn(columns, pkCols);
  const hasIdentity = columns.some(c => !!c.isIdentity);

  let rowCount = 0;
  let maxKey = 0;
  try {
    const cntRes = await mkReq().query(`SELECT COUNT(*) AS cnt FROM dbo.${safeIdent(tableName)} WITH (NOLOCK)`);
    rowCount = (cntRes.recordset && cntRes.recordset[0]) ? Number(cntRes.recordset[0].cnt || 0) : 0;
    if (keyCol) {
      const kColInfo = columns.find(c => c.name === keyCol);
      if (kColInfo && ['int', 'bigint', 'smallint', 'tinyint'].includes(String(kColInfo.dataType).toLowerCase())) {
        const mRes = await mkReq().query(`SELECT ISNULL(MAX(${safeIdent(keyCol)}), 0) AS mx FROM dbo.${safeIdent(tableName)} WITH (NOLOCK)`);
        maxKey = (mRes.recordset && mRes.recordset[0]) ? Number(mRes.recordset[0].mx || 0) : 0;
      }
    }
  } catch (_) {}

  return {
    table: tableName,
    columns,
    pkCols,
    keyCol,
    hasIdentity,
    rowCount,
    maxKey
  };
}

async function getBranchManifest(sql, pool) {
  const mkReq = () => pool ? new sql.Request(pool) : new sql.Request();
  const tblRes = await mkReq().query(`
    SELECT t.name AS name
    FROM sys.tables t
    JOIN sys.schemas s ON t.schema_id = s.schema_id AND s.name = N'dbo'
  `);
  const existing = new Set((tblRes.recordset || []).map(r => String(r.name)));
  const tables = [];
  for (const tbl of ALLOWED_BACKUP_TABLES) {
    if (!existing.has(tbl)) continue;
    const meta = await inspectSourceTableMeta(sql, pool, tbl);
    if (meta) tables.push(meta);
  }
  return { ok: true, tables };
}

function serializeRowValue(val, colType) {
  if (val === undefined || val === null) return null;
  if (Buffer.isBuffer(val)) {
    return { __b64: val.toString('base64') };
  }
  if (val instanceof Date) {
    return { __date: val.toISOString(), __sqlType: String(colType || '') };
  }
  return val;
}

async function exportBranchTableBatch(sql, pool, { table, afterId = 0, fromDate = '', limit = 100 }) {
  const meta = await inspectSourceTableMeta(sql, pool, table);
  if (!meta) return { ok: true, table, exists: false, rows: [], hasMore: false, nextAfterId: afterId };

  const mkReq = () => pool ? new sql.Request(pool) : new sql.Request();
  const safeTbl = safeIdent(table);
  const safeLimit = Math.max(1, Math.min(2000, parseInt(limit, 10) || (table === 'CAR_' ? 35 : 500)));
  const cursorId = Math.max(0, parseInt(afterId, 10) || 0);
  const cleanFromDate = String(fromDate || '').trim();
  const dateCol = INCREMENTAL_DATE_TABLES[table] && meta.columns.some(c => c.name === INCREMENTAL_DATE_TABLES[table])
    ? INCREMENTAL_DATE_TABLES[table]
    : null;

  let queryStr = '';
  const req = mkReq();
  req.input('lim', sql.Int, safeLimit);

  if (meta.keyCol) {
    const kIdent = safeIdent(meta.keyCol);
    req.input('afterId', sql.BigInt, cursorId);
    if (cleanFromDate && /^\d{4}-\d{2}-\d{2}$/.test(cleanFromDate) && dateCol) {
      req.input('fromDate', sql.Date, cleanFromDate);
      queryStr = `
        SELECT TOP (@lim) *
        FROM dbo.${safeTbl} WITH (NOLOCK)
        WHERE ${safeIdent(dateCol)} >= @fromDate AND ${kIdent} > @afterId
        ORDER BY ${kIdent} ASC
      `;
    } else {
      queryStr = `
        SELECT TOP (@lim) *
        FROM dbo.${safeTbl} WITH (NOLOCK)
        WHERE ${kIdent} > @afterId
        ORDER BY ${kIdent} ASC
      `;
    }
  } else {
    queryStr = `SELECT * FROM dbo.${safeTbl} WITH (NOLOCK)`;
  }

  const res = await req.query(queryStr);
  const rawRows = res.recordset || [];
  const colTypeMap = {};
  for (const c of meta.columns) colTypeMap[c.name] = c.dataType;

  const rows = rawRows.map(row => {
    const out = {};
    for (const c of meta.columns) {
      out[c.name] = serializeRowValue(row[c.name], c.dataType);
    }
    return out;
  });

  let nextAfterId = cursorId;
  if (meta.keyCol && rows.length > 0) {
    const lastKey = Number(rows[rows.length - 1][meta.keyCol]);
    if (Number.isFinite(lastKey)) nextAfterId = lastKey;
  }
  const hasMore = meta.keyCol ? rows.length >= safeLimit : false;

  return {
    ok: true,
    table,
    exists: true,
    keyCol: meta.keyCol,
    rows,
    nextAfterId,
    hasMore
  };
}

function buildLocalSqlConfig(lb, dbOverride = null) {
  let serverHost = String(lb.server || '').trim();
  let instanceName;
  if (serverHost.includes('\\')) {
    const parts = serverHost.split('\\');
    serverHost = parts[0];
    instanceName = parts[1];
  }
  const cfg = {
    server: serverHost,
    database: dbOverride != null ? dbOverride : String(lb.database || '').trim(),
    port: instanceName ? undefined : (parseInt(lb.port, 10) || 1433),
    connectionTimeout: 10000,
    requestTimeout: 60000,
    pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
      ...(instanceName ? { instanceName } : {})
    }
  };
  if (lb.windowsAuth) {
    cfg.authentication = { type: 'ntlm', options: { domain: '' } };
  } else {
    cfg.user = String(lb.user || '').trim();
    cfg.password = String(lb.password || '');
  }
  return cfg;
}

async function ensureLocalBackupLogTable(sql, pool) {
  await new sql.Request(pool).query(`
    IF OBJECT_ID(N'dbo.LocalBackupLog', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.LocalBackupLog (
        id INT IDENTITY(1,1) PRIMARY KEY,
        started_at DATETIME NOT NULL,
        finished_at DATETIME NULL,
        status NVARCHAR(30) NOT NULL,
        trigger_type NVARCHAR(40) NOT NULL,
        source_url NVARCHAR(255) NULL,
        source_branch NVARCHAR(120) NULL,
        car_rows INT NOT NULL DEFAULT 0,
        bb_rows INT NOT NULL DEFAULT 0,
        other_rows INT NOT NULL DEFAULT 0,
        error_message NVARCHAR(1000) NULL
      );
    END
  `);
}

async function connectAndEnsureLocalDatabase(sql, lb) {
  const dbName = String(lb.database || '').trim();
  if (!String(lb.server || '').trim() || !dbName) {
    throw new Error('ناونیشانی IP و ناوی داتابەیسی لۆکاڵ پێویستن');
  }
  let createdDb = false;
  let pool = null;
  try {
    pool = new sql.ConnectionPool(buildLocalSqlConfig(lb));
    await pool.connect();
  } catch (err) {
    try { if (pool) await pool.close(); } catch (_) {}
    pool = null;
    const msg = String((err && err.message) || '');
    if (/Cannot open database|does not exist|Login failed/i.test(msg)) {
      const masterPool = new sql.ConnectionPool(buildLocalSqlConfig(lb, 'master'));
      try {
        await masterPool.connect();
        const chk = await new sql.Request(masterPool)
          .input('db', sql.NVarChar(128), dbName)
          .query(`SELECT DB_ID(@db) AS dbid`);
        if (!chk.recordset || !chk.recordset[0] || !chk.recordset[0].dbid) {
          await new sql.Request(masterPool).query(`CREATE DATABASE ${safeIdent(dbName)}`);
          createdDb = true;
        }
      } finally {
        try { await masterPool.close(); } catch (_) {}
      }
      pool = new sql.ConnectionPool(buildLocalSqlConfig(lb));
      await pool.connect();
    } else {
      throw err;
    }
  }
  await ensureLocalBackupLogTable(sql, pool);
  return { pool, createdDb };
}

async function ensureLocalTableFromManifest(sql, pool, tableMeta) {
  const tableName = tableMeta.table;
  const safeTbl = safeIdent(tableName);
  const existingColsRes = await new sql.Request(pool)
    .input('tbl', sql.NVarChar(128), tableName)
    .query(`
      SELECT c.name AS name, c.is_identity AS isIdentity, ty.name AS dataType
      FROM sys.tables t
      JOIN sys.schemas s ON t.schema_id = s.schema_id AND s.name = N'dbo'
      JOIN sys.columns c ON t.object_id = c.object_id
      JOIN sys.types ty ON c.user_type_id = ty.user_type_id
      WHERE t.name = @tbl
    `);
  const existingRows = existingColsRes.recordset || [];

  if (existingRows.length === 0) {
    const colDefs = tableMeta.columns.map(c => {
      const typeSql = formatSqlColumnDef(c);
      const idSql = c.isIdentity ? ' IDENTITY(1,1)' : '';
      const nullSql = (c.isNullable === false || c.isIdentity || (tableMeta.pkCols && tableMeta.pkCols.includes(c.name)))
        ? ' NOT NULL'
        : ' NULL';
      return `  ${safeIdent(c.name)} ${typeSql}${idSql}${nullSql}`;
    });
    if (Array.isArray(tableMeta.pkCols) && tableMeta.pkCols.length > 0) {
      const pkList = tableMeta.pkCols.map(safeIdent).join(', ');
      colDefs.push(`  CONSTRAINT [PK_Local_${tableName}] PRIMARY KEY (${pkList})`);
    }
    await new sql.Request(pool).query(`CREATE TABLE dbo.${safeTbl} (\n${colDefs.join(',\n')}\n)`);
    return {
      created: true,
      hasIdentity: !!tableMeta.hasIdentity,
      localCols: tableMeta.columns.map(c => c.name)
    };
  }

  const existingSet = new Set(existingRows.map(r => String(r.name).toLowerCase()));
  for (const col of tableMeta.columns) {
    if (!existingSet.has(String(col.name).toLowerCase())) {
      const typeSql = formatSqlColumnDef(col);
      await new sql.Request(pool).query(`ALTER TABLE dbo.${safeTbl} ADD ${safeIdent(col.name)} ${typeSql} NULL`);
    }
  }
  const hasLocalIdentity = existingRows.some(r => !!r.isIdentity);
  return {
    created: false,
    hasIdentity: hasLocalIdentity,
    localCols: tableMeta.columns.map(c => c.name)
  };
}

function bindSqlColumnInput(sql, req, paramName, colMeta, rawVal) {
  const typ = String(colMeta.dataType || 'nvarchar').toLowerCase();
  let val = rawVal;
  if (val && typeof val === 'object') {
    if (Object.prototype.hasOwnProperty.call(val, '__b64')) {
      val = Buffer.from(String(val.__b64 || ''), 'base64');
    } else if (Object.prototype.hasOwnProperty.call(val, '__date')) {
      val = new Date(val.__date);
    }
  }
  if (val === undefined) val = null;

  if (typ === 'image' || typ === 'varbinary' || typ === 'binary') {
    req.input(paramName, sql.VarBinary(sql.MAX), Buffer.isBuffer(val) ? val : null);
  } else if (typ === 'int') {
    req.input(paramName, sql.Int, val != null ? parseInt(val, 10) : null);
  } else if (typ === 'bigint') {
    req.input(paramName, sql.BigInt, val != null ? val : null);
  } else if (typ === 'smallint') {
    req.input(paramName, sql.SmallInt, val != null ? parseInt(val, 10) : null);
  } else if (typ === 'tinyint') {
    req.input(paramName, sql.TinyInt, val != null ? parseInt(val, 10) : null);
  } else if (typ === 'bit') {
    req.input(paramName, sql.Bit, val != null ? (val ? 1 : 0) : null);
  } else if (typ === 'float') {
    req.input(paramName, sql.Float, val != null ? Number(val) : null);
  } else if (typ === 'real') {
    req.input(paramName, sql.Real, val != null ? Number(val) : null);
  } else if (typ === 'decimal' || typ === 'numeric') {
    req.input(paramName, sql.Decimal(colMeta.precision || 18, colMeta.scale || 0), val != null ? Number(val) : null);
  } else if (typ === 'date') {
    req.input(paramName, sql.Date, val instanceof Date ? val : (val ? new Date(val) : null));
  } else if (typ === 'datetime' || typ === 'datetime2' || typ === 'smalldatetime') {
    req.input(paramName, sql.DateTime, val instanceof Date ? val : (val ? new Date(val) : null));
  } else {
    req.input(paramName, sql.NVarChar(sql.MAX), val != null ? String(val) : null);
  }
}

async function upsertLocalBatch(sql, pool, tableMeta, rows, localTableInfo, isFirstBatchWithoutKey = false) {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  const safeTbl = safeIdent(tableMeta.table);
  const cols = tableMeta.columns;
  const keyCol = tableMeta.keyCol;
  const useIdentityInsert = !!(localTableInfo && localTableInfo.hasIdentity && cols.some(c => c.name === keyCol || c.isIdentity));

  const tx = new sql.Transaction(pool);
  await tx.begin();
  let identitySetOn = false;
  try {
    if (!keyCol && isFirstBatchWithoutKey) {
      await new sql.Request(tx).query(`DELETE FROM dbo.${safeTbl}`);
    }
    if (useIdentityInsert) {
      await new sql.Request(tx).query(`SET IDENTITY_INSERT dbo.${safeTbl} ON`);
      identitySetOn = true;
    }

    const colNamesAll = cols.map(c => safeIdent(c.name));
    const paramNamesAll = cols.map((_, idx) => `@c${idx}`);
    const nonIdentityCols = cols
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => !c.isIdentity && c.name !== keyCol);

    for (const row of rows) {
      const req = new sql.Request(tx);
      cols.forEach((c, idx) => {
        bindSqlColumnInput(sql, req, `c${idx}`, c, row[c.name]);
      });

      if (keyCol) {
        const keyIdx = cols.findIndex(c => c.name === keyCol);
        const keyParam = `@c${keyIdx}`;
        const keyIdent = safeIdent(keyCol);
        if (nonIdentityCols.length > 0) {
          const setClauses = nonIdentityCols.map(({ c, idx }) => `${safeIdent(c.name)} = @c${idx}`).join(', ');
          await req.query(`
            UPDATE dbo.${safeTbl} SET ${setClauses} WHERE ${keyIdent} = ${keyParam};
            IF @@ROWCOUNT = 0
            BEGIN
              INSERT INTO dbo.${safeTbl} (${colNamesAll.join(', ')}) VALUES (${paramNamesAll.join(', ')});
            END
          `);
        } else {
          await req.query(`
            IF NOT EXISTS (SELECT 1 FROM dbo.${safeTbl} WHERE ${keyIdent} = ${keyParam})
            BEGIN
              INSERT INTO dbo.${safeTbl} (${colNamesAll.join(', ')}) VALUES (${paramNamesAll.join(', ')});
            END
          `);
        }
      } else {
        await req.query(`INSERT INTO dbo.${safeTbl} (${colNamesAll.join(', ')}) VALUES (${paramNamesAll.join(', ')})`);
      }
    }

    if (identitySetOn) {
      await new sql.Request(tx).query(`SET IDENTITY_INSERT dbo.${safeTbl} OFF`);
      identitySetOn = false;
    }
    await tx.commit();
    return rows.length;
  } catch (err) {
    if (identitySetOn) {
      try { await new sql.Request(tx).query(`SET IDENTITY_INSERT dbo.${safeTbl} OFF`); } catch (_) {}
    }
    try { await tx.rollback(); } catch (_) {}
    throw err;
  }
}

async function fetchCentralJson(sourceUrl, relPath, { authToken = '', backupToken = '' }) {
  const base = String(sourceUrl || '').trim().replace(/\/+$/, '');
  const fullUrl = `${base}${relPath}`;
  const headers = { 'Accept': 'application/json' };
  if (backupToken) headers['X-Backup-Token'] = backupToken;
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(fullUrl, { headers, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status} لە سێرڤەری سەرەکی`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function createLocalBackupManager({ sql, getDbConfig, saveLocalConfig, getLocalISODate, getLocalISOTime }) {
  const progressState = {
    inProgress: false,
    currentTable: '',
    processedRows: 0,
    carRows: 0,
    bbRows: 0,
    otherRows: 0,
    startedAt: null,
    error: null
  };
  let activeJobPromise = null;
  let schedulerTimer = null;
  let lastAutoFailureAt = 0;

  function computeBranchStaggerSeconds(cfg) {
    const numId = parseInt(cfg.branchId, 10);
    let slotIdx = 0;
    if (Number.isFinite(numId) && numId > 0) {
      slotIdx = (numId - 1) % 24;
    } else {
      const seed = String(cfg.branchCode || cfg.database || cfg.server || '');
      let hash = 0;
      for (let i = 0; i < seed.length; i++) {
        hash = ((hash * 31) + seed.charCodeAt(i)) >>> 0;
      }
      slotIdx = hash % 24;
    }
    return slotIdx * 40; // 40s apart across 24 slots (~15 min total spread)
  }

  function hmToSeconds(hm) {
    const m = String(hm || '').trim().match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return 0;
    return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + (m[3] ? parseInt(m[3], 10) : 0);
  }

  function normalizeScheduleTimes(rawTimes, fallbackSingle = '') {
    const items = Array.isArray(rawTimes)
      ? rawTimes
      : String(rawTimes || '').split(/[\s,;،]+/);
    const normalized = new Set();
    for (const item of items) {
      const m = String(item || '').trim().match(/^(\d{1,2}):(\d{2})$/);
      if (!m) continue;
      const hh = parseInt(m[1], 10);
      const mm = parseInt(m[2], 10);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        normalized.add(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
      }
    }
    if (normalized.size === 0 && fallbackSingle) {
      const m = String(fallbackSingle).trim().match(/^(\d{1,2}):(\d{2})$/);
      if (m) {
        const hh = parseInt(m[1], 10);
        const mm = parseInt(m[2], 10);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
          normalized.add(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
        }
      }
    }
    if (normalized.size === 0) {
      return ['10:00', '12:00', '14:00', '15:30'];
    }
    return Array.from(normalized).sort();
  }

  function getConfig() {
    const dbConfig = getDbConfig();
    const lb = (dbConfig && dbConfig.localBackup) || {};
    const scheduleTimes = normalizeScheduleTimes(lb.scheduleTimes, lb.scheduleTime);
    return {
      enabled: !!lb.enabled,
      server: String(lb.server || '').trim(),
      database: String(lb.database || '').trim(),
      port: parseInt(lb.port, 10) || 1433,
      user: String(lb.user || '').trim(),
      password: String(lb.password || ''),
      windowsAuth: !!lb.windowsAuth,
      sourceUrl: String(lb.sourceUrl || 'http://62.201.232.190:3002').trim().replace(/\/+$/, ''),
      branchId: lb.branchId != null ? lb.branchId : (dbConfig && dbConfig.branchId ? dbConfig.branchId : null),
      branchCode: String(lb.branchCode || (dbConfig && dbConfig.branchCode) || '').trim(),
      branchName: String(lb.branchName || (dbConfig && dbConfig.branchName) || '').trim(),
      sourceBackupToken: String(lb.sourceBackupToken || '').trim(),
      autoDailyEnabled: lb.autoDailyEnabled !== false,
      scheduleTimes,
      scheduleTime: scheduleTimes[scheduleTimes.length - 1] || '15:30',
      completedSlotsDate: String(lb.completedSlotsDate || lb.lastAutoBackupDate || '').trim(),
      completedSlots: Array.isArray(lb.completedSlots) ? lb.completedSlots : [],
      lastAutoBackupDate: String(lb.lastAutoBackupDate || '').trim(),
      lastBackup: lb.lastBackup || null
    };
  }

  function getMaskedStatus() {
    const cfg = getConfig();
    return {
      config: {
        enabled: cfg.enabled,
        server: cfg.server,
        database: cfg.database,
        port: cfg.port,
        user: cfg.user,
        hasPassword: !!cfg.password,
        windowsAuth: cfg.windowsAuth,
        sourceUrl: cfg.sourceUrl,
        branchId: cfg.branchId,
        branchCode: cfg.branchCode,
        branchName: cfg.branchName,
        hasSourceToken: !!cfg.sourceBackupToken,
        autoDailyEnabled: cfg.autoDailyEnabled,
        scheduleTimes: cfg.scheduleTimes,
        scheduleTime: cfg.scheduleTime,
        completedSlotsToday: cfg.completedSlotsDate === getLocalISODate() ? cfg.completedSlots : []
      },
      lastBackup: cfg.lastBackup,
      progress: { ...progressState }
    };
  }

  async function saveAndTestConfig(payload = {}) {
    const dbConfig = getDbConfig();
    const prev = dbConfig.localBackup || {};
    const scheduleTimes = normalizeScheduleTimes(
      payload.scheduleTimes !== undefined ? payload.scheduleTimes : prev.scheduleTimes,
      payload.scheduleTime !== undefined ? payload.scheduleTime : prev.scheduleTime
    );
    const nextCfg = {
      enabled: true,
      server: String(payload.server != null ? payload.server : (prev.server || '')).trim(),
      database: String(payload.database != null ? payload.database : (prev.database || '')).trim(),
      port: parseInt(payload.port != null ? payload.port : (prev.port || 1433), 10) || 1433,
      user: String(payload.user != null ? payload.user : (prev.user || '')).trim(),
      password: (payload.password !== undefined && String(payload.password) !== '') ? String(payload.password) : String(prev.password || ''),
      windowsAuth: payload.windowsAuth !== undefined ? !!payload.windowsAuth : !!prev.windowsAuth,
      sourceUrl: String(payload.sourceUrl != null ? payload.sourceUrl : (prev.sourceUrl || 'http://62.201.232.190:3002')).trim().replace(/\/+$/, ''),
      branchId: payload.branchId !== undefined ? payload.branchId : (prev.branchId !== undefined ? prev.branchId : dbConfig.branchId || null),
      branchCode: String(payload.branchCode != null ? payload.branchCode : (prev.branchCode || dbConfig.branchCode || '')).trim(),
      branchName: String(payload.branchName != null ? payload.branchName : (prev.branchName || dbConfig.branchName || '')).trim(),
      sourceBackupToken: (payload.sourceBackupToken && String(payload.sourceBackupToken).trim())
        ? String(payload.sourceBackupToken).trim()
        : String(prev.sourceBackupToken || ''),
      autoDailyEnabled: payload.autoDailyEnabled !== undefined ? !!payload.autoDailyEnabled : (prev.autoDailyEnabled !== false),
      scheduleTimes,
      scheduleTime: scheduleTimes[scheduleTimes.length - 1] || '15:30',
      completedSlotsDate: String(prev.completedSlotsDate || ''),
      completedSlots: Array.isArray(prev.completedSlots) ? prev.completedSlots : [],
      lastAutoBackupDate: String(prev.lastAutoBackupDate || ''),
      lastBackup: prev.lastBackup || null
    };

    const { pool, createdDb } = await connectAndEnsureLocalDatabase(sql, nextCfg);
    try { await pool.close(); } catch (_) {}

    dbConfig.localBackup = nextCfg;
    saveLocalConfig();
    return {
      ok: true,
      createdDb,
      server: nextCfg.server,
      database: nextCfg.database,
      status: getMaskedStatus()
    };
  }

  async function executeBackupJob({ triggerType = 'manual', authToken = '', fullResync = false } = {}) {
    const cfg = getConfig();
    if (!cfg.server || !cfg.database) {
      throw new Error('تکایە سەرەتا لە فۆرمی SQL Server Configuration ئای‌پی و ناوی داتابەیسی لۆکاڵ دابنێ.');
    }
    const tokenArgs = {
      authToken: String(authToken || '').trim(),
      backupToken: cfg.sourceBackupToken
    };
    if (!tokenArgs.authToken && !tokenArgs.backupToken) {
      throw new Error('تکایە جارێکی تر لە فۆرمی Configuration دوگمەی پشکنین و پاشەکەوت دابگرە بۆ وەرگرتنی کلیل لە سێرڤەر.');
    }

    progressState.inProgress = true;
    progressState.currentTable = 'پەیوەندیکردن...';
    progressState.processedRows = 0;
    progressState.carRows = 0;
    progressState.bbRows = 0;
    progressState.otherRows = 0;
    progressState.startedAt = new Date().toISOString();
    progressState.error = null;

    const startedAtDate = new Date();
    let pool = null;
    try {
      const conn = await connectAndEnsureLocalDatabase(sql, cfg);
      pool = conn.pool;

      const branchParams = [];
      if (cfg.branchId != null && cfg.branchId !== '') branchParams.push(`branchId=${encodeURIComponent(cfg.branchId)}`);
      if (cfg.branchCode) branchParams.push(`branchCode=${encodeURIComponent(cfg.branchCode)}`);
      const branchQuery = branchParams.length ? `&${branchParams.join('&')}` : '';

      const manifest = await fetchCentralJson(cfg.sourceUrl, `/api/central-backup/export?table=manifest${branchQuery}`, tokenArgs);
      const sourceTables = Array.isArray(manifest.tables) ? manifest.tables : [];

      const recentWindowDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const yesterdayISO = getLocalISODate(recentWindowDate);

      let carSynced = 0;
      let bbSynced = 0;
      let otherSynced = 0;

      for (const tableMeta of sourceTables) {
        const tbl = tableMeta.table;
        progressState.currentTable = tbl;
        const localTableInfo = await ensureLocalTableFromManifest(sql, pool, tableMeta);
        const isIncrementalTbl = (tbl === 'CAR_' || tbl === 'BB' || tbl === 'RR');

        if (!isIncrementalTbl || fullResync) {
          let afterId = 0;
          let batchIndex = 0;
          while (true) {
            const batch = await fetchCentralJson(
              cfg.sourceUrl,
              `/api/central-backup/export?table=${encodeURIComponent(tbl)}&afterId=${afterId}&limit=${tbl === 'CAR_' ? 35 : 500}${branchQuery}`,
              tokenArgs
            );
            const rows = Array.isArray(batch.rows) ? batch.rows : [];
            if (rows.length > 0) {
              const cnt = await upsertLocalBatch(sql, pool, tableMeta, rows, localTableInfo, batchIndex === 0);
              if (tbl === 'CAR_') carSynced += cnt;
              else if (tbl === 'BB') bbSynced += cnt;
              else otherSynced += cnt;
              progressState.carRows = carSynced;
              progressState.bbRows = bbSynced;
              progressState.otherRows = otherSynced;
              progressState.processedRows += cnt;
            }
            batchIndex++;
            if (!batch.hasMore || rows.length === 0) break;
            afterId = batch.nextAfterId;
          }
          continue;
        }

        // Incremental mode:
        // 1) Determine local MAX(keyCol)
        let localMaxId = 0;
        if (tableMeta.keyCol) {
          const maxRes = await new sql.Request(pool).query(`SELECT ISNULL(MAX(${safeIdent(tableMeta.keyCol)}), 0) AS mx FROM dbo.${safeIdent(tbl)}`);
          localMaxId = (maxRes.recordset && maxRes.recordset[0]) ? Number(maxRes.recordset[0].mx || 0) : 0;
        }

        // 2) Re-sync yesterday+today rows up to localMaxId so any same-day edits are updated too
        if (localMaxId > 0 && INCREMENTAL_DATE_TABLES[tbl]) {
          let recentCursor = 0;
          while (true) {
            const batch = await fetchCentralJson(
              cfg.sourceUrl,
              `/api/central-backup/export?table=${encodeURIComponent(tbl)}&afterId=${recentCursor}&fromDate=${encodeURIComponent(yesterdayISO)}&limit=${tbl === 'CAR_' ? 35 : 500}${branchQuery}`,
              tokenArgs
            );
            const rows = (Array.isArray(batch.rows) ? batch.rows : []).filter(r => {
              const k = Number(r[tableMeta.keyCol]);
              return Number.isFinite(k) && k <= localMaxId;
            });
            if (rows.length > 0) {
              const cnt = await upsertLocalBatch(sql, pool, tableMeta, rows, localTableInfo, false);
              if (tbl === 'CAR_') carSynced += cnt;
              else if (tbl === 'BB') bbSynced += cnt;
              else otherSynced += cnt;
              progressState.carRows = carSynced;
              progressState.bbRows = bbSynced;
              progressState.otherRows = otherSynced;
              progressState.processedRows += cnt;
            }
            if (!batch.hasMore || !batch.rows || batch.rows.length === 0) break;
            if (Number(batch.nextAfterId) > localMaxId) break;
            recentCursor = batch.nextAfterId;
          }
        }

        // 3) Sync all brand-new rows with id > localMaxId
        let afterId = localMaxId;
        while (true) {
          const batch = await fetchCentralJson(
            cfg.sourceUrl,
            `/api/central-backup/export?table=${encodeURIComponent(tbl)}&afterId=${afterId}&limit=${tbl === 'CAR_' ? 35 : 500}${branchQuery}`,
            tokenArgs
          );
          const rows = Array.isArray(batch.rows) ? batch.rows : [];
          if (rows.length > 0) {
            const cnt = await upsertLocalBatch(sql, pool, tableMeta, rows, localTableInfo, false);
            if (tbl === 'CAR_') carSynced += cnt;
            else if (tbl === 'BB') bbSynced += cnt;
            else otherSynced += cnt;
            progressState.carRows = carSynced;
            progressState.bbRows = bbSynced;
            progressState.otherRows = otherSynced;
            progressState.processedRows += cnt;
          }
          if (!batch.hasMore || rows.length === 0) break;
          afterId = batch.nextAfterId;
        }
      }

      const finishedAtDate = new Date();
      try {
        await new sql.Request(pool)
          .input('s', sql.DateTime, startedAtDate)
          .input('f', sql.DateTime, finishedAtDate)
          .input('st', sql.NVarChar(30), 'success')
          .input('tr', sql.NVarChar(40), triggerType)
          .input('su', sql.NVarChar(255), cfg.sourceUrl)
          .input('sb', sql.NVarChar(120), cfg.branchName || cfg.branchCode || String(cfg.branchId || ''))
          .input('cr', sql.Int, carSynced)
          .input('br', sql.Int, bbSynced)
          .input('orw', sql.Int, otherSynced)
          .query(`
            INSERT INTO dbo.LocalBackupLog (started_at, finished_at, status, trigger_type, source_url, source_branch, car_rows, bb_rows, other_rows, error_message)
            VALUES (@s, @f, @st, @tr, @su, @sb, @cr, @br, @orw, NULL)
          `);
      } catch (_) {}

      const dbConfig = getDbConfig();
      const summary = {
        ok: true,
        at: `${getLocalISODate(finishedAtDate)} ${getLocalISOTime(finishedAtDate)}`,
        dateISO: getLocalISODate(finishedAtDate),
        triggerType,
        server: cfg.server,
        database: cfg.database,
        carRows: carSynced,
        bbRows: bbSynced,
        otherRows: otherSynced,
        totalRows: carSynced + bbSynced + otherSynced,
        error: null
      };
      const todayFinISO = getLocalISODate(finishedAtDate);
      const nowFinSec = hmToSeconds(getLocalISOTime(finishedAtDate));
      const staggerSec = computeBranchStaggerSeconds(cfg);
      if (!dbConfig.localBackup) dbConfig.localBackup = {};
      dbConfig.localBackup.lastBackup = summary;
      lastAutoFailureAt = 0;
      if (triggerType === 'daily-auto') {
        const prevCompleted = dbConfig.localBackup.completedSlotsDate === todayFinISO && Array.isArray(dbConfig.localBackup.completedSlots)
          ? dbConfig.localBackup.completedSlots
          : [];
        const dueSlots = cfg.scheduleTimes.filter(s => {
          const targetSec = Math.min(86100, hmToSeconds(s) + staggerSec);
          return nowFinSec >= targetSec;
        });
        dbConfig.localBackup.completedSlotsDate = todayFinISO;
        dbConfig.localBackup.completedSlots = Array.from(new Set([...prevCompleted, ...dueSlots])).sort();
        dbConfig.localBackup.lastAutoBackupDate = todayFinISO;
      }
      saveLocalConfig();
      return summary;
    } catch (err) {
      const errMsg = (err && err.message) ? err.message : String(err);
      progressState.error = errMsg;
      if (triggerType === 'daily-auto') lastAutoFailureAt = Date.now();
      const dbConfig = getDbConfig();
      const nowD = new Date();
      if (!dbConfig.localBackup) dbConfig.localBackup = {};
      dbConfig.localBackup.lastBackup = {
        ok: false,
        at: `${getLocalISODate(nowD)} ${getLocalISOTime(nowD)}`,
        dateISO: getLocalISODate(nowD),
        triggerType,
        server: cfg.server,
        database: cfg.database,
        carRows: progressState.carRows,
        bbRows: progressState.bbRows,
        otherRows: progressState.otherRows,
        totalRows: progressState.processedRows,
        error: errMsg
      };
      saveLocalConfig();
      if (pool) {
        try {
          await new sql.Request(pool)
            .input('s', sql.DateTime, startedAtDate)
            .input('f', sql.DateTime, nowD)
            .input('st', sql.NVarChar(30), 'failed')
            .input('tr', sql.NVarChar(40), triggerType)
            .input('su', sql.NVarChar(255), cfg.sourceUrl)
            .input('sb', sql.NVarChar(120), cfg.branchName || cfg.branchCode || String(cfg.branchId || ''))
            .input('em', sql.NVarChar(1000), errMsg.slice(0, 1000))
            .query(`
              INSERT INTO dbo.LocalBackupLog (started_at, finished_at, status, trigger_type, source_url, source_branch, car_rows, bb_rows, other_rows, error_message)
              VALUES (@s, @f, @st, @tr, @su, @sb, 0, 0, 0, @em)
            `);
        } catch (_) {}
      }
      throw err;
    } finally {
      progressState.inProgress = false;
      progressState.currentTable = '';
      if (pool) {
        try { await pool.close(); } catch (_) {}
      }
    }
  }

  function startBackupAsync(opts = {}) {
    if (activeJobPromise) {
      return { started: false, alreadyRunning: true, status: getMaskedStatus() };
    }
    const cfg = getConfig();
    if (!cfg.server || !cfg.database) {
      throw new Error('تکایە سەرەتا لە فۆرمی SQL Server Configuration ئای‌پی و ناوی داتابەیسی لۆکاڵ دابنێ.');
    }
    activeJobPromise = executeBackupJob(opts).catch(() => {}).finally(() => {
      activeJobPromise = null;
    });
    return { started: true, alreadyRunning: false, status: getMaskedStatus() };
  }

  function startDailyScheduler() {
    if (schedulerTimer) return;
    schedulerTimer = setInterval(() => {
      if (activeJobPromise) return;
      const cfg = getConfig();
      if (!cfg.enabled || !cfg.autoDailyEnabled || !cfg.server || !cfg.database || !cfg.sourceBackupToken) return;
      if (lastAutoFailureAt && (Date.now() - lastAutoFailureAt) < 5 * 60 * 1000) return;

      const todayISO = getLocalISODate();
      const nowSec = hmToSeconds(getLocalISOTime());
      const staggerSec = computeBranchStaggerSeconds(cfg);
      const completedToday = (cfg.completedSlotsDate === todayISO && Array.isArray(cfg.completedSlots))
        ? cfg.completedSlots
        : [];
      const duePendingSlots = cfg.scheduleTimes.filter(slot => {
        if (completedToday.includes(slot)) return false;
        const targetSec = Math.min(86100, hmToSeconds(slot) + staggerSec);
        return nowSec >= targetSec;
      });

      if (duePendingSlots.length > 0) {
        try {
          startBackupAsync({ triggerType: 'daily-auto' });
        } catch (_) {}
      }
    }, 30000);
    if (schedulerTimer.unref) schedulerTimer.unref();
  }

  return {
    getConfig,
    getMaskedStatus,
    saveAndTestConfig,
    startBackupAsync,
    startDailyScheduler
  };
}

module.exports = {
  ALLOWED_BACKUP_TABLES,
  issueCentralBackupToken,
  verifyCentralBackupToken,
  getBranchManifest,
  exportBranchTableBatch,
  createLocalBackupManager
};
