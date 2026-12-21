const http = require('http');
const https = require('https');
const { URL } = require('url');

/**
 * Central Sync & Cross-Branch Barcode Search Helper
 * - Idempotent MERGE on (branch_id, local_id) prevents duplicates across repeated runs.
 * - Batched upload (5 records/batch) handles [pic] images reliably over WAN.
 * - Central barcode index (dbo.CAR_CENTRAL) enables sub-second search across all 23 locations.
 */

function getSyncSettings(dbConfig) {
  const branchId = String(process.env.BRANCH_ID || dbConfig.branchId || '').trim();
  const branchName = String(process.env.BRANCH_NAME || dbConfig.branchName || (branchId ? `Branch ${branchId}` : '')).trim();
  const centralUrl = String(process.env.CENTRAL_SYNC_URL || dbConfig.centralSyncUrl || '').trim().replace(/\/+$/, '');
  const syncToken = String(process.env.CENTRAL_SYNC_TOKEN || dbConfig.centralSyncToken || '').trim();
  const isCentralServer = String(process.env.IS_CENTRAL_SERVER || '').toLowerCase() === 'true' || !!dbConfig.isCentralServer;
  const intervalMs = Math.max(30000, parseInt(process.env.CENTRAL_SYNC_INTERVAL_MS || dbConfig.centralSyncIntervalMs || '180000', 10) || 180000);

  return {
    branchId,
    branchName,
    centralUrl,
    syncToken,
    isCentralServer,
    intervalMs
  };
}

function httpJsonRequest(targetUrl, method, headers, bodyObj, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    try {
      const parsed = new URL(targetUrl);
      const isHttps = parsed.protocol === 'https:';
      const transport = isHttps ? https : http;
      const payload = bodyObj ? JSON.stringify(bodyObj) : null;

      const reqHeaders = { ...(headers || {}) };
      if (payload) {
        reqHeaders['Content-Type'] = 'application/json; charset=utf-8';
        reqHeaders['Content-Length'] = Buffer.byteLength(payload, 'utf8');
      }

      const req = transport.request({
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
        headers: reqHeaders,
        timeout: timeoutMs,
        rejectUnauthorized: false
      }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let data = null;
          try { data = JSON.parse(raw); } catch (_) { data = { raw }; }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error((data && data.error) ? data.error : `HTTP ${res.statusCode}`));
          }
        });
      });

      req.on('timeout', () => {
        req.destroy(new Error('Central server request timed out'));
      });
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function ensureCentralSyncSchema(sql) {
  if (!sql) return;

  // 1. Add sync tracking columns to local dbo.CAR_ in their own batch
  //    so subsequent UPDATE / INDEX batches can bind to sync_uuid & synced_at.
  await sql.query`
    IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'sync_uuid')
        ALTER TABLE dbo.CAR_ ADD [sync_uuid] [uniqueidentifier] NULL CONSTRAINT DF_CAR_sync_uuid DEFAULT NEWID();
    IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = 'synced_at')
        ALTER TABLE dbo.CAR_ ADD [synced_at] [datetime] NULL;
  `;

  // 2. Backfill any existing rows missing sync_uuid in bounded chunks
  await sql.query`
    IF EXISTS (SELECT TOP 1 1 FROM dbo.CAR_ WHERE sync_uuid IS NULL)
    BEGIN
        WHILE EXISTS (SELECT TOP 1 1 FROM dbo.CAR_ WHERE sync_uuid IS NULL)
        BEGIN
            UPDATE TOP (10000) dbo.CAR_ SET sync_uuid = NEWID() WHERE sync_uuid IS NULL;
        END
    END
  `;

  // 3. Fast barcode & unsynced indexes on local dbo.CAR_ + Central Barcode Index Table
  await sql.query`
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_bar_')
        CREATE NONCLUSTERED INDEX IX_CAR_bar_ ON dbo.CAR_ (bar_)
        INCLUDE (carNo, bash, plet, date_into, N_pshknin, result, driver_name, chassis, lab_name, expire_date);

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_') AND name = N'IX_CAR_synced_at')
        CREATE NONCLUSTERED INDEX IX_CAR_synced_at ON dbo.CAR_ (synced_at)
        INCLUDE (id, date_into);

    -- Central Barcode Index Table (used when this server acts as Central Server)
    IF OBJECT_ID(N'dbo.CAR_CENTRAL', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.CAR_CENTRAL (
            [central_id] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
            [branch_id] [nvarchar](50) NOT NULL,
            [branch_name] [nvarchar](100) NULL,
            [local_id] [int] NOT NULL,
            [sync_uuid] [uniqueidentifier] NULL,
            [carNo] [nvarchar](8) NULL,
            [bash] [nvarchar](30) NULL,
            [plet] [nvarchar](30) NULL,
            [pic] [image] NULL,
            [date_into] [date] NULL,
            [Nnote] [nvarchar](200) NULL,
            [uuser] [nvarchar](50) NULL,
            [bar_] [nvarchar](255) NULL,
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
            [lab_name] [nvarchar](100) NULL,
            [car_type] [nvarchar](100) NULL,
            [Car_group] [nvarchar](40) NULL,
            [Model] [nvarchar](4) NULL,
            [qamara] [nvarchar](17) NULL,
            [user_reg] [nvarchar](30) NULL,
            [time_reg] [nvarchar](20) NULL,
            [time_into] [nvarchar](20) NULL,
            [km] [nvarchar](7) NULL,
            [qurs] [nvarchar](10) NULL,
            [received_at] [datetime] NOT NULL DEFAULT GETDATE(),
            [updated_at] [datetime] NOT NULL DEFAULT GETDATE()
        );
    END

    -- Unique constraint on (branch_id, local_id) guarantees zero duplicates
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_CENTRAL') AND name = N'UX_CAR_CENTRAL_BRANCH_LOCAL')
        CREATE UNIQUE NONCLUSTERED INDEX UX_CAR_CENTRAL_BRANCH_LOCAL ON dbo.CAR_CENTRAL (branch_id, local_id);

    -- Fast Barcode Search Index across all 23 locations
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CAR_CENTRAL') AND name = N'IX_CAR_CENTRAL_BAR')
        CREATE NONCLUSTERED INDEX IX_CAR_CENTRAL_BAR ON dbo.CAR_CENTRAL (bar_)
        INCLUDE (branch_id, branch_name, local_id, carNo, bash, plet, date_into, N_pshknin, result, driver_name, chassis, lab_name, expire_date);
  `;
}

function toNullStr(val, maxLen) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  if (!s) return null;
  return maxLen ? s.slice(0, maxLen) : s;
}

/**
 * Idempotent upsert of a batch of records into dbo.CAR_CENTRAL
 */
async function upsertCentralBatch(sql, branchId, branchName, records) {
  const syncedIds = [];
  for (const rec of records) {
    const localId = parseInt(rec.id, 10);
    if (!Number.isFinite(localId)) continue;

    const req = new sql.Request();
    req.input('branch_id', sql.NVarChar(50), toNullStr(branchId, 50));
    req.input('branch_name', sql.NVarChar(100), toNullStr(branchName, 100));
    req.input('local_id', sql.Int, localId);
    req.input('sync_uuid', sql.UniqueIdentifier, rec.sync_uuid || null);
    req.input('carNo', sql.NVarChar(8), toNullStr(rec.carNo, 8));
    req.input('bash', sql.NVarChar(30), toNullStr(rec.bash, 30));
    req.input('plet', sql.NVarChar(30), toNullStr(rec.plet, 30));
    req.input('pic', sql.Image, rec.picBase64 ? Buffer.from(rec.picBase64, 'base64') : null);
    req.input('date_into', sql.Date, rec.date_into ? new Date(rec.date_into) : null);
    req.input('Nnote', sql.NVarChar(200), toNullStr(rec.Nnote, 200));
    req.input('uuser', sql.NVarChar(50), toNullStr(rec.uuser, 50));
    req.input('bar_', sql.NVarChar(255), toNullStr(rec.bar_, 255));
    req.input('N_pshknin', sql.NVarChar(50), toNullStr(rec.N_pshknin, 50));
    req.input('driver_name', sql.NVarChar(100), toNullStr(rec.driver_name, 100));
    req.input('mobile', sql.NVarChar(20), toNullStr(rec.mobile, 20));
    req.input('address', sql.NVarChar(200), toNullStr(rec.address, 200));
    req.input('chassis', sql.NVarChar(50), toNullStr(rec.chassis, 50));
    req.input('color', sql.NVarChar(50), toNullStr(rec.color, 50));
    req.input('gear', sql.NVarChar(50), toNullStr(rec.gear, 50));
    req.input('fuel', sql.NVarChar(50), toNullStr(rec.fuel, 50));
    req.input('pistons', sql.NVarChar(50), toNullStr(rec.pistons, 50));
    req.input('inspector_name', sql.NVarChar(100), toNullStr(rec.inspector_name, 100));
    req.input('price', sql.NVarChar(50), toNullStr(rec.price, 50));
    req.input('result', sql.NVarChar(50), toNullStr(rec.result, 50));
    req.input('expire_date', sql.Date, rec.expire_date ? new Date(rec.expire_date) : null);
    req.input('lab_name', sql.NVarChar(100), toNullStr(rec.lab_name, 100));
    req.input('car_type', sql.NVarChar(100), toNullStr(rec.car_type, 100));
    req.input('Car_group', sql.NVarChar(40), toNullStr(rec.Car_group, 40));
    req.input('Model', sql.NVarChar(4), toNullStr(rec.Model, 4));
    req.input('qamara', sql.NVarChar(17), toNullStr(rec.qamara, 17));
    req.input('user_reg', sql.NVarChar(30), toNullStr(rec.user_reg, 30));
    req.input('time_reg', sql.NVarChar(20), toNullStr(rec.time_reg, 20));
    req.input('time_into', sql.NVarChar(20), toNullStr(rec.time_into, 20));
    req.input('km', sql.NVarChar(7), toNullStr(rec.km, 7));
    req.input('qurs', sql.NVarChar(10), toNullStr(rec.qurs, 10));

    await req.query(`
      MERGE dbo.CAR_CENTRAL WITH (HOLDLOCK) AS target
      USING (SELECT @branch_id AS branch_id, @local_id AS local_id) AS src
      ON (target.branch_id = src.branch_id AND target.local_id = src.local_id)
      WHEN MATCHED THEN
        UPDATE SET
          branch_name = COALESCE(@branch_name, target.branch_name),
          sync_uuid = COALESCE(@sync_uuid, target.sync_uuid),
          carNo = @carNo, bash = @bash, plet = @plet,
          pic = COALESCE(@pic, target.pic),
          date_into = @date_into, Nnote = @Nnote, uuser = @uuser,
          bar_ = @bar_, N_pshknin = @N_pshknin,
          driver_name = @driver_name, mobile = @mobile, address = @address,
          chassis = @chassis, color = @color, gear = @gear, fuel = @fuel,
          pistons = @pistons, inspector_name = @inspector_name, price = @price,
          result = @result, expire_date = @expire_date, lab_name = @lab_name,
          car_type = @car_type, Car_group = @Car_group, Model = @Model,
          qamara = @qamara, user_reg = @user_reg, time_reg = @time_reg,
          time_into = @time_into, km = @km, qurs = @qurs,
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          branch_id, branch_name, local_id, sync_uuid,
          carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
          driver_name, mobile, address, chassis, color, gear, fuel, pistons,
          inspector_name, price, result, expire_date, lab_name,
          car_type, Car_group, Model, qamara, user_reg, time_reg, time_into, km, qurs
        )
        VALUES (
          @branch_id, @branch_name, @local_id, @sync_uuid,
          @carNo, @bash, @plet, @pic, @date_into, @Nnote, @uuser, @bar_, @N_pshknin,
          @driver_name, @mobile, @address, @chassis, @color, @gear, @fuel, @pistons,
          @inspector_name, @price, @result, @expire_date, @lab_name,
          @car_type, @Car_group, @Model, @qamara, @user_reg, @time_reg, @time_into, @km, @qurs
        );
    `);
    syncedIds.push(localId);
  }
  return syncedIds;
}

let syncInProgress = false;
let lastSyncSummary = { lastRunAt: null, syncedCount: 0, error: null };

/**
 * Push unsynced records from this branch to the Central Server in small batches (5 at a time).
 */
async function syncBranchToCentral(sql, dbConfig, options = {}) {
  const settings = getSyncSettings(dbConfig);
  if (!settings.centralUrl || !settings.branchId) {
    return { skipped: true, reason: 'CENTRAL_SYNC_URL or BRANCH_ID not configured' };
  }
  if (syncInProgress) {
    return { skipped: true, reason: 'Sync already in progress' };
  }

  syncInProgress = true;
  let totalSynced = 0;

  try {
    const todayFilter = options.todayOnly ? 'AND date_into = CAST(GETDATE() AS DATE)' : '';
    const batchSize = 5;

    while (true) {
      const result = await sql.query(`
        SELECT TOP (${batchSize})
          id, sync_uuid, carNo, bash, plet, pic, date_into, Nnote, uuser, bar_, N_pshknin,
          driver_name, mobile, address, chassis, color, gear, fuel, pistons,
          inspector_name, price, result, expire_date, lab_name,
          car_type, Car_group, Model, qamara, user_reg, time_reg, time_into, km, qurs
        FROM dbo.CAR_
        WHERE synced_at IS NULL ${todayFilter}
        ORDER BY id ASC
      `);

      const rows = result.recordset || [];
      if (rows.length === 0) break;

      const payloadRows = rows.map((r) => ({
        id: r.id,
        sync_uuid: r.sync_uuid,
        carNo: r.carNo,
        bash: r.bash,
        plet: r.plet,
        picBase64: r.pic ? Buffer.from(r.pic).toString('base64') : null,
        date_into: r.date_into,
        Nnote: r.Nnote ? String(r.Nnote).trim() : null,
        uuser: r.uuser,
        bar_: r.bar_,
        N_pshknin: r.N_pshknin,
        driver_name: r.driver_name,
        mobile: r.mobile,
        address: r.address,
        chassis: r.chassis,
        color: r.color,
        gear: r.gear,
        fuel: r.fuel,
        pistons: r.pistons,
        inspector_name: r.inspector_name,
        price: r.price,
        result: r.result,
        expire_date: r.expire_date,
        lab_name: r.lab_name,
        car_type: r.car_type,
        Car_group: r.Car_group,
        Model: r.Model,
        qamara: r.qamara,
        user_reg: r.user_reg,
        time_reg: r.time_reg,
        time_into: r.time_into,
        km: r.km,
        qurs: r.qurs
      }));

      const headers = {};
      if (settings.syncToken) headers['x-sync-token'] = settings.syncToken;

      const resp = await httpJsonRequest(
        `${settings.centralUrl}/api/central-sync/upload`,
        'POST',
        headers,
        {
          branchId: settings.branchId,
          branchName: settings.branchName,
          records: payloadRows
        },
        45000
      );

      const confirmedIds = Array.isArray(resp.syncedIds) ? resp.syncedIds.map((x) => parseInt(x, 10)).filter(Number.isFinite) : [];
      if (confirmedIds.length === 0) break;

      await sql.query(`
        UPDATE dbo.CAR_
        SET synced_at = GETDATE()
        WHERE id IN (${confirmedIds.join(',')})
      `);

      totalSynced += confirmedIds.length;
      if (rows.length < batchSize) break;
    }

    lastSyncSummary = { lastRunAt: new Date().toISOString(), syncedCount: totalSynced, error: null };
    return { ok: true, syncedCount: totalSynced };
  } catch (err) {
    lastSyncSummary = { lastRunAt: new Date().toISOString(), syncedCount: totalSynced, error: err.message };
    return { ok: false, syncedCount: totalSynced, error: err.message };
  } finally {
    syncInProgress = false;
  }
}

module.exports = {
  getSyncSettings,
  httpJsonRequest,
  ensureCentralSyncSchema,
  upsertCentralBatch,
  syncBranchToCentral,
  getLastSyncSummary: () => lastSyncSummary
};
