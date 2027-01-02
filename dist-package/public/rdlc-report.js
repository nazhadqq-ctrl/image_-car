/* ═══════════════════════════════════════════════════════════════════════════════
   🖨️ INDEPENDENT RDLC REPORT ENGINE & DIRECT SILENT PRINT CONTROLLER
   - Renders RDLC certificates inside a dedicated in-app report form (NO window.open)
   - Automatically triggers silent direct printing (NO Print Dialog) via /api/print-direct
   - Prints 2 pages/copies when result = دەرچووە, and 1 page/copy when result = دەرنەچووە
   ═══════════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  function localEscapeHtml(str) {
    if (str === null || str === undefined) return '';
    if (typeof str === 'object') {
      if (typeof str.Xx_ === 'string') str = str.Xx_;
      else if (typeof str.name === 'string') str = str.name;
      else if (typeof str.text === 'string') str = str.text;
      else str = JSON.stringify(str);
    }
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localISODate(d) {
    const dateObj = d instanceof Date ? d : new Date(d || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  }

  function localISOTime(d) {
    const dateObj = d instanceof Date ? d : new Date(d || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
  }

  function resolveApiBase() {
    if (typeof global.__RDLC_GET_API_BASE === 'function') {
      return global.__RDLC_GET_API_BASE();
    }
    if (global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:')) {
      return '';
    }
    if (global.APP_CONFIG && global.APP_CONFIG.serverUrl) {
      return String(global.APP_CONFIG.serverUrl).trim().replace(/\/+$/, '');
    }
    return 'http://localhost:3002';
  }

  function generateCode128Svg(code) {
    const patterns = [
      '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
      '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
      '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
      '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
      '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
      '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
      '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
      '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
      '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
      '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
      '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
    ];
    const startCode = 104;
    const stopCode = 106;
    const values = [startCode];
    let checksum = startCode;
    const safeCode = String(code || '0000000000').trim();
    for (let i = 0; i < safeCode.length; i++) {
      const val = safeCode.charCodeAt(i) - 32;
      values.push(val);
      checksum += val * (i + 1);
    }
    values.push(checksum % 103);
    values.push(stopCode);

    let patternStr = '';
    for (const v of values) patternStr += patterns[v] || '';
    const quietZone = 20;
    let x = quietZone;
    const barWidth = 2;
    const height = 46;
    let rects = '';
    let isBar = true;
    for (let i = 0; i < patternStr.length; i++) {
      const width = parseInt(patternStr[i], 10) * barWidth;
      if (isBar) {
        rects += `<rect x="${x}" y="0" width="${width}" height="${height}" fill="#000000" />`;
      }
      x += width;
      isBar = !isBar;
    }
    const totalWidth = x + quietZone;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" style="width:100%; height:42px; display:block; background:#ffffff;">${rects}</svg>`;
  }

  function formatPhotoCaptureDateTime(r, dateInto, localTimeStr) {
    if (r && r.DD) {
      const iso = String(r.DD);
      if (iso.length >= 19) {
        return `${iso.slice(0, 10)}  ${iso.slice(11, 19)}`;
      }
    }
    const d = dateInto || localISODate();
    const t = (r && (r.time_into || r.time_reg)) || localTimeStr || localISOTime();
    return `${String(d).slice(0, 10)}  ${t}`;
  }

  function buildPhotoCaptionHtml(r, dateInto, localTimeStr) {
    const captureDT = formatPhotoCaptureDateTime(r, dateInto, localTimeStr);
    const camUser = (r && r.uuser) ? String(r.uuser).trim() : 'کارمەند';
    const labOrPlace = (() => {
      if (r && r.gps_info) return String(r.gps_info).trim();
      if (r && r.bar_ && !/^([A-Za-z0-9_-]{1,20}-)?\d{6,}$/.test(String(r.bar_).trim())) {
        return String(r.bar_).trim();
      }
      try {
        const cache = JSON.parse(localStorage.getItem('car_gps_meta_cache') || '{}');
        const key = `${String((r && r.carNo) || '').trim().toUpperCase()}|${String(dateInto || '').slice(0, 10)}`;
        if (cache[key]) return cache[key];
      } catch (_) {}
      const labName = (r && r.lab_name) ? String(r.lab_name).trim() : '';
      const activeLab = (global.__ACTIVE_BRANCH_PRINT_PROFILE && global.__ACTIVE_BRANCH_PRINT_PROFILE.branch_name)
        ? String(global.__ACTIVE_BRANCH_PRINT_PROFILE.branch_name).trim()
        : '';
      let storedLab = '';
      try {
        storedLab = String(localStorage.getItem('activeBranchName') || '').trim();
      } catch (_) {}
      return labName || activeLab || storedLab || 'Charmoo';
    })();

    return `
      <div class="car-photo-caption">
        <div><strong>📷 کاتی وێنەگرتن:</strong> <span dir="ltr" style="font-family:'Courier New',monospace;">${localEscapeHtml(captureDT)}</span> &nbsp;|&nbsp; <strong>وێنەگر:</strong> ${localEscapeHtml(camUser)}</div>
        <div><strong>📍 شوێن / لۆکەیشن:</strong> ${localEscapeHtml(labOrPlace)}</div>
      </div>
    `;
  }

  function resolveVariantAndCopies(result) {
    const r = String(result || '').trim();
    if (r === 'دەرچووە + تێبینی' || r === 'دەرچووە+ تێبینی' || (r.includes('دەرچووە') && r.includes('تێبینی'))) {
      return { variant: 'passed-notes', copies: 2 };
    }
    if (r.includes('دەرنەچوو') || r.includes('نەچوو')) {
      return { variant: 'failed', copies: 1 };
    }
    return { variant: 'passed', copies: 2 };
  }

  function sanitizeImageUri(uri) {
    if (!uri || typeof uri !== 'string') return '';
    const trimmed = uri.trim();
    if (/^data:image\/(jpeg|jpg|png|webp|gif|bmp);base64,/i.test(trimmed)) {
      const compact = trimmed.replace(/\s+/g, '');
      if (/^data:image\/(jpeg|jpg|png|webp|gif|bmp);base64,[A-Za-z0-9+/=]+$/i.test(compact)) {
        return compact;
      }
    }
    if (/^\/[a-zA-Z0-9_.\-/]+\.(png|jpe?g|webp|svg|bmp)$/i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function stripActiveHtmlVectors(html) {
    return String(html || '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
      .replace(/<object\b[\s\S]*?<\/object>/gi, '')
      .replace(/<embed\b[^>]*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript\s*:/gi, 'blocked:');
  }

  function buildRdlcCertificateHtml(r, forcedVariant) {
    const logo = sanitizeImageUri((global.CERT_ASSETS && global.CERT_ASSETS.logo) ? global.CERT_ASSETS.logo : '/logocharmoo1.jpg') || '/logocharmoo1.jpg';
    const watermark = sanitizeImageUri((global.CERT_ASSETS && global.CERT_ASSETS.watermark) ? global.CERT_ASSETS.watermark : '/Screenshot20240821070132.png') || '/Screenshot20240821070132.png';

    const defaultResult = forcedVariant === 'failed'
      ? 'دەرنەچووە'
      : (forcedVariant === 'passed-notes' ? 'دەرچووە + تێبینی' : 'دەرچووە');
    const result = r.result || defaultResult;
    const resolved = resolveVariantAndCopies(result);
    const variant = forcedVariant || resolved.variant;
    const copies = variant === 'failed' ? 1 : 2;

    const rawBar = r.bar_ ? String(r.bar_).trim() : '';
    const barcode = /^([A-Za-z0-9_-]{1,20}-)?\d{6,}$/.test(rawBar)
      ? rawBar
      : (r.chassis ? String(r.chassis).slice(0, 10) : '1795886490');
    const autoNo = r.carNo || '';
    const bash = r.bash || '';
    const plet = r.plet || '';
    const carGroup = r.Car_group || r.car_group || '';
    const carType = r.car_type || r.carType || '';

    const driverName = r.driver_name || r.driverName || '';
    const gear = r.gear || '';
    const color = r.color || '';
    const chassis = r.chassis || '';
    const mobile = r.mobile || '';
    const address = r.address || '';
    const bb = r.qurs || r.BB || r.bb || '';

    const dateInto = r.date_into ? String(r.date_into).slice(0, 10) : localISODate();
    const model = r.Model || r.model || '';
    const fuel = r.Feull || r.fuel || '';
    const celender = r.celender || r.pistons || '';
    const ff = r.km || r.FF || r.ff || '';
    const dateEx = r.expire_date ? String(r.expire_date).slice(0, 10) : (r.date_ex || (function () {
      const d = new Date(dateInto || Date.now());
      d.setFullYear(d.getFullYear() + 1);
      return d.toISOString().slice(0, 10);
    })());
    const ee = r.EE || r.ee || r.price || '';
    const nPshknin = r.N_pshknin || 'یەکەم';
    const cleanNPshknin = String(nPshknin || 'یەکەم').replace(/[\[\]]/g, '').trim();
    const cleanResult = String(result || defaultResult).replace(/[\[\]]/g, '').trim();
    const nNote = r.Nnote || r.notes || '';
    const ctxUser = global.__RDLC_GET_CURRENT_USER ? global.__RDLC_GET_CURRENT_USER() : '';
    const cdUserEl = document.getElementById('cd-username');
    const userReg = String(
      r.user_reg ||
      (cdUserEl && typeof cdUserEl.value === 'string' ? cdUserEl.value.trim() : '') ||
      ctxUser ||
      'کارمەند'
    ).trim();
    const localTimeStr = r.time_reg || r.time_into || localISOTime();

    const barcodeSvg = generateCode128Svg(barcode);
    const safePicUri = sanitizeImageUri(r.pic);
    const photoHtml = safePicUri
      ? `<img src="${localEscapeHtml(safePicUri)}" style="width:100%; height:100%; object-fit:contain; display:block;" alt="Car Photo" />`
      : `<div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:#9ca3af; font-size:12pt; background:#f9fafb;">وێنە بوونی نییە</div>`;
    const photoCaptionHtml = buildPhotoCaptionHtml(r, dateInto, localTimeStr);

    const queuedDefects = typeof global.__RDLC_GET_QUEUED_DEFECTS === 'function' ? global.__RDLC_GET_QUEUED_DEFECTS() : [];
    let itemsList = [];
    if (Array.isArray(r.defects) && r.defects.length > 0) {
      itemsList = r.defects.map((d, i) => {
        if (typeof d === 'string') return { seq: i + 1, text: d };
        return { seq: d.seq || (i + 1), text: d.text || d.Xx_ || '' };
      });
    } else if (Array.isArray(queuedDefects) && queuedDefects.length > 0) {
      itemsList = queuedDefects.map((d, i) => ({
        seq: i + 1,
        text: typeof d === 'string' ? d : (d.text || d.Xx_ || '')
      }));
    }

    let middleHtml = '';
    if (variant === 'passed') {
      middleHtml = `
        <div class="condition-box">
          <div class="condition-row1">
            مەرجەکانى توند و تۆڵی تەواوە ، ئەم پشکنینە کارى پێدەکرێت بۆ ماوەى یەک ساڵ لە بەروارى دەرچوونیەوە
          </div>
          ${nNote ? `<div class="condition-row2">${localEscapeHtml(nNote)}</div>` : ''}
        </div>
        <div class="lower-section">
          <div class="watermark-bg">
            <img src="${watermark}" alt="Traffic Shield" />
          </div>
          <div class="photo-col-passed">
            <div class="car-image-box">${photoHtml}</div>
            ${photoCaptionHtml}
          </div>
        </div>
      `;
    } else if (variant === 'failed') {
      const defectRowsHtml = itemsList.length > 0
        ? itemsList.map(item => `
            <tr>
              <td style="text-align:center; font-weight:bold; font-size:11.5pt; border:1px solid #000000; padding:2px 4px; width:14%; background:#ffffff;">${item.seq}</td>
              <td style="text-align:right; font-size:11.5pt; font-weight:500; border:1px solid #000000; padding:2.5px 6px; width:86%; word-break:break-word; background:#ffffff;">${localEscapeHtml(item.text)}</td>
            </tr>
          `).join('')
        : `
            <tr>
              <td style="text-align:center; font-weight:bold; font-size:11.5pt; border:1px solid #000000; padding:4px; width:14%; background:#ffffff;">1</td>
              <td style="text-align:right; font-size:11.5pt; border:1px solid #000000; padding:4px 6px; width:86%; color:#71717a; background:#ffffff;">(کەموکوڕییەکان لە سیستەمی پشکنین تۆمارکراون)</td>
            </tr>
          `;
      middleHtml = `
        <div class="failed-middle-section">
          <div class="watermark-bg">
            <img src="${watermark}" alt="Traffic Shield" />
          </div>
          <div class="defects-col">
            <table class="cert-table" style="margin-bottom:0;">
              <thead>
                <tr>
                  <th class="th-gray" style="width: 14%; text-align:center;">ژمارە</th>
                  <th class="th-gray" style="width: 86%; text-align:center;">کەم و کوڕییەکانی ئۆتۆمبێل</th>
                </tr>
              </thead>
              <tbody>${defectRowsHtml}</tbody>
            </table>
            <div class="defects-notes-box">
              ${nNote ? `<strong>تێبینی:</strong> ${localEscapeHtml(nNote)}` : '&nbsp;'}
            </div>
          </div>
          <div class="photo-col">
            <div class="car-image-box">${photoHtml}</div>
            ${photoCaptionHtml}
          </div>
        </div>
      `;
    } else {
      const remarkRowsHtml = itemsList.length > 0
        ? itemsList.map(item => `
            <tr>
              <td style="text-align:center; font-weight:bold; font-size:11.5pt; border:1px solid #000000; padding:2px 4px; width:14%; background:#cffafe;">${item.seq}</td>
              <td style="text-align:right; font-size:11.5pt; font-weight:500; border:1px solid #000000; padding:2.5px 6px; width:86%; word-break:break-word; background:#cffafe;">${localEscapeHtml(item.text)}</td>
            </tr>
          `).join('')
        : `
            <tr>
              <td style="text-align:center; font-weight:bold; font-size:11.5pt; border:1px solid #000000; padding:4px; width:14%; background:#cffafe;">1</td>
              <td style="text-align:right; font-size:11.5pt; border:1px solid #000000; padding:4px 6px; width:86%; color:#71717a; background:#cffafe;">(سەرنج و تێبینی لە سیستەمی پشکنین تۆمارکراون)</td>
            </tr>
          `;
      middleHtml = `
        <div class="full-note-box">
          ${nNote ? `<strong>تێبینی:</strong> ${localEscapeHtml(nNote)}` : '&nbsp;'}
        </div>
        <div class="middle-section-notes">
          <div class="watermark-bg">
            <img src="${watermark}" alt="Traffic Shield" />
          </div>
          <div class="remarks-col">
            <table class="cert-table" style="margin-bottom:0;">
              <thead>
                <tr>
                  <th style="background-color:#86efac !important; color:#000000; font-weight:bold; width:14%; text-align:center; border:1px solid #000000; padding:2.5px 4px; font-size:11.5pt;">زنجیرە</th>
                  <th style="background-color:#86efac !important; color:#000000; font-weight:bold; width:86%; text-align:center; border:1px solid #000000; padding:2.5px 4px; font-size:11.5pt;">سەرنج و تێبینی یەکان</th>
                </tr>
              </thead>
              <tbody>${remarkRowsHtml}</tbody>
            </table>
          </div>
          <div class="photo-col">
            <div class="car-image-box">${photoHtml}</div>
            ${photoCaptionHtml}
          </div>
        </div>
      `;
    }

    const resultColorStyle = variant === 'passed' ? 'color:#16a34a;' : 'color:#dc2626; font-weight:bold;';
    const bashCellClass = variant === 'passed-notes' ? 'td-red-bold' : 'td-value';
    const carTypeHeaderLabel = variant === 'passed-notes' ? 'جۆرى پاشگرى بارهەڵگر' : 'جۆرى ئوتومبێل';
    const titleSuffix = variant === 'failed' ? ' (دەرنەچووە)' : (variant === 'passed-notes' ? ' (دەرچووە + تێبینی)' : '');

    const activePrintProfile = (global.__ACTIVE_BRANCH_PRINT_PROFILE && typeof global.__ACTIVE_BRANCH_PRINT_PROFILE === 'object')
      ? global.__ACTIVE_BRANCH_PRINT_PROFILE
      : null;
    const customHeaderPic = activePrintProfile && activePrintProfile.header_pic ? sanitizeImageUri(activePrintProfile.header_pic) : '';
    const customFooterPic = activePrintProfile && activePrintProfile.footer_pic ? sanitizeImageUri(activePrintProfile.footer_pic) : '';
    const activeBranchName = (activePrintProfile && activePrintProfile.branch_name && String(activePrintProfile.branch_name).trim())
      ? String(activePrintProfile.branch_name).trim()
      : '';
    const isCharmooBranch = !activeBranchName || /charmoo|چەرمۆ|چه‌رمۆ/i.test(activeBranchName);
    const customManagerName = (activePrintProfile && activePrintProfile.manager_name && String(activePrintProfile.manager_name).trim())
      ? String(activePrintProfile.manager_name).trim()
      : (isCharmooBranch ? 'هێمن هۆشیار كریم' : '');

    const headerHtml = customHeaderPic
      ? `<div class="cert-header-banner" contenteditable="false" style="pointer-events:none; user-select:none; -webkit-user-select:none;"><img src="${customHeaderPic}" alt="Header" draggable="false" /></div>`
      : (isCharmooBranch
        ? `<div class="cert-header" contenteditable="false" style="pointer-events:none; user-select:none;">
      <div class="header-titles">
        <div class="title-blue">کۆمپانیاى چه‌رمۆی چه‌مچه‌ماڵ</div>
        <div class="title-tomato">بۆ خزمه‌تگوزاری و پشكنینی ئوتومبێل / بازرگانی گشتی / سنوردار</div>
      </div>
      <div class="header-logo">
        <img src="${logo}" alt="Logo" draggable="false" />
      </div>
    </div>

    <div class="header-divider"></div>`
        : `<div class="cert-header" contenteditable="false" style="pointer-events:none; user-select:none; justify-content:center;">
      <div class="header-titles" style="text-align:center;">
        <div class="title-blue">${localEscapeHtml(activeBranchName)}</div>
      </div>
    </div>

    <div class="header-divider"></div>`);

    const footerHtml = customFooterPic
      ? `<div class="cert-footer" contenteditable="false" style="pointer-events:none; user-select:none; -webkit-user-select:none;">
      <div class="footer-manager-row">
        <div class="manager-box">
          <div class="manager-title">بەڕێوەبەر</div>
          <div class="manager-name">${localEscapeHtml(customManagerName)}</div>
        </div>
      </div>
      <div class="cert-footer-banner"><img src="${customFooterPic}" alt="Footer" draggable="false" /></div>
    </div>`
      : (isCharmooBranch
        ? `<div class="cert-footer" contenteditable="false" style="pointer-events:none; user-select:none;">
      <div class="footer-manager-row">
        <div class="manager-box">
          <div class="manager-title">بەڕێوەبەر</div>
          <div class="manager-name">${localEscapeHtml(customManagerName)}</div>
        </div>
      </div>
      <div class="footer-divider-top"></div>
      <div class="legal-notice">
        تێبینى / خاوەنى ئەم ئوتومبێلە بەرپرسیارە بە پێی یاسای هاتووچۆى ژمارە (٨٦) ساڵى ٢٠٠٤ وە بە یاسای ژمارە (٣٦) ساڵى ٢٠٠٧ بۆ هەرێمى کوردستان بۆ مەرجی توند و تۆڵى ئەم پارچە لەکار کەوتووانەى کە لە سەرەوە دیارى کراون لە ماوەى (٤) هەفتەدا لە ڕۆژى پڕ کردنەوەى ئەم فۆڕمە چاک بکاتەوە ، بەڵام ئەگەر لە (٤ ) هەفتە تێپەڕی نەکرد ئەوا تەنها نیوەى نرخى پشکنینى یەکەم ئەدات
      </div>
      <div class="footer-divider-bottom"></div>
      <div class="contact-line">
        <span>ناونیشان / چەمچەماڵ - قادر کەرەمیەکان</span>
        <span>ژمارەی مۆبایل : 07727729292</span>
        <span>07727728282</span>
        <span>E - mail : charmooinspection@gmail.com</span>
      </div>
    </div>`
        : `<div class="cert-footer" contenteditable="false" style="pointer-events:none; user-select:none;">
      <div class="footer-manager-row">
        <div class="manager-box">
          <div class="manager-title">بەڕێوەبەر</div>
          <div class="manager-name">${localEscapeHtml(customManagerName)}</div>
        </div>
      </div>
    </div>`);

    const singlePageInnerHtml = `
    ${headerHtml}

    <div class="cert-subheader">
      <div class="attempt-box">
        <span>هەوڵى پشکنین</span>
        <span>:</span>
        <span style="color:#0284c7;">${localEscapeHtml(cleanNPshknin)}</span>
        <span>:</span>
        <span style="${resultColorStyle}">${localEscapeHtml(cleanResult)}</span>
      </div>

      <div class="barcode-section">
        <div class="barcode-box">
          <div class="barcode-svg">${barcodeSvg}</div>
          <div class="barcode-text">*${localEscapeHtml(barcode)}*</div>
        </div>
        <div class="barcode-meta">
          <span>${localEscapeHtml(dateInto)}</span>
          <span>${localEscapeHtml(localTimeStr)}</span>
          <span>${localEscapeHtml(userReg)}</span>
        </div>
      </div>
    </div>

    <table class="cert-table">
      <tr>
        <th class="th-gray" style="width: 17%;">ژمارەى ئوتومبێل</th>
        <td class="td-red-auto" style="width: 18%;">${localEscapeHtml(autoNo)}</td>
        <td class="${bashCellClass}" style="width: 15%;">${localEscapeHtml(bash)}</td>
        <td class="td-red-bold" style="width: 16%;">${localEscapeHtml(plet)}</td>
        <th class="th-gray" style="width: 16%;">گرووپی ئوتومبێل</th>
        <td class="td-value" style="width: 18%;">${localEscapeHtml(carGroup)}</td>
      </tr>
      <tr>
        <th class="th-gray" style="white-space:nowrap;">${carTypeHeaderLabel}</th>
        <td colspan="5" class="td-value" style="font-size:12pt; text-align:center;">${localEscapeHtml(carType)}</td>
      </tr>
    </table>

    <table class="cert-table">
      <tr>
        <th class="th-gray" style="width: 18%;">ناوى شۆفێر</th>
        <td class="td-value" style="width: 32%;">${localEscapeHtml(driverName)}</td>
        <th class="th-gray" style="width: 18%;">بەروارى پشکنین</th>
        <td class="td-value" style="width: 32%;">${localEscapeHtml(dateInto)}</td>
      </tr>
      <tr>
        <th class="th-gray">گێڕى ئوتومبێل</th>
        <td class="td-value">${localEscapeHtml(gear)}</td>
        <th class="th-gray">مۆدێلى ئوتومبێل</th>
        <td class="td-value">${localEscapeHtml(model)}</td>
      </tr>
      <tr>
        <th class="th-gray">ڕەنگی ئوتومبێل</th>
        <td class="td-value">${localEscapeHtml(color)}</td>
        <th class="th-gray">جۆرى سوتەمەنى</th>
        <td class="td-value">${localEscapeHtml(fuel)}</td>
      </tr>
      <tr>
        <th class="th-gray">ژمارەى شاسی</th>
        <td class="td-chassis">${localEscapeHtml(chassis)}</td>
        <th class="th-gray">ژمارەى سلندەر</th>
        <td class="td-value">${localEscapeHtml(celender)}</td>
      </tr>
      <tr>
        <th class="th-gray">ژمارەى مۆبایل</th>
        <td class="td-value">${localEscapeHtml(mobile)}</td>
        <th class="th-gray">کیلۆمەترى ئێستای</th>
        <td class="td-value">${localEscapeHtml(ff)}</td>
      </tr>
      <tr>
        <th class="th-gray">ناونیشان</th>
        <td class="td-value">${localEscapeHtml(address)}</td>
        <th class="th-gray">بەکاردێت تا بەروارى</th>
        <td class="td-value" style="color:#b91c1c;">${localEscapeHtml(dateEx)}</td>
      </tr>
      <tr>
        <th class="th-gray" style="font-size: 9pt; white-space: nowrap; padding: 1.5px 2px;">ژمارەى قورسی پشکنین</th>
        <td class="td-value">${localEscapeHtml(bb)}</td>
        <th class="th-gray">نرخى پشکنین</th>
        <td class="td-value">${localEscapeHtml(ee)}</td>
      </tr>
    </table>

    ${middleHtml}

    ${footerHtml}`;

    const fullHtml = `<!DOCTYPE html>
<html lang="ku" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>پسوولەی پشکنینی ئوتومبێل${titleSuffix} - ${localEscapeHtml(autoNo)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 4mm 8mm 5mm 8mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 100%;
      height: 100%;
      background: #ffffff;
      color: #000000;
      font-family: 'NRT Reg', 'nrt reg', Tahoma, 'Segoe UI', Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.2;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      direction: rtl;
      text-align: right;
    }
    .cert-container {
      width: 194mm;
      max-width: 194mm;
      height: 288mm;
      max-height: 288mm;
      margin: 0 auto;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      page-break-inside: avoid;
    }
    .print-copy-2 {
      display: none;
    }
    .cert-header {
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      gap: 10px;
      margin-top: 10mm;
      margin-bottom: 4px;
    }
    .cert-header-banner {
      width: 100%;
      margin-top: 10mm;
      margin-bottom: 4px;
      text-align: center;
    }
    .cert-header-banner img {
      width: 100%;
      max-height: 28mm;
      object-fit: contain;
      display: block;
    }
    .cert-footer-banner {
      width: 100%;
      margin-top: 2px;
      text-align: center;
    }
    .cert-footer-banner img {
      width: 100%;
      max-height: 26mm;
      object-fit: contain;
      display: block;
    }
    .header-titles {
      flex: 1;
      border: 1px solid #71717a;
      border-radius: 4px;
      padding: 4px 10px;
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: center;
      background: #ffffff;
    }
    .title-blue {
      font-size: 17pt;
      font-weight: bold;
      color: #004080;
      margin-bottom: 2px;
      letter-spacing: 0.5px;
    }
    .title-tomato {
      font-size: 12pt;
      font-weight: bold;
      color: #d9534f;
    }
    .header-logo {
      width: 44mm;
      height: 29mm;
      border: 1px solid #71717a;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2px;
      background: #ffffff;
      flex-shrink: 0;
    }
    .header-logo img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .header-divider {
      width: 100%;
      height: 1.5px;
      background: #000000;
      margin-bottom: 5px;
    }
    .cert-subheader {
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 5px;
    }
    .attempt-box {
      border: none;
      padding: 4px 0;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12pt;
      font-weight: bold;
      flex: 1;
      justify-content: flex-start;
      background: transparent;
    }
    .barcode-section {
      width: 48%;
      display: flex;
      flex-direction: column;
    }
    .barcode-box {
      border: 1px solid #000000;
      padding: 2px 4px;
      text-align: center;
      background: #ffffff;
    }
    .barcode-svg {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .barcode-text {
      font-size: 11.5pt;
      font-weight: bold;
      letter-spacing: 1.5px;
      font-family: 'Courier New', monospace;
      margin-top: 1px;
    }
    .barcode-meta {
      display: flex;
      justify-content: space-between;
      font-size: 9.5pt;
      color: #000000;
      margin-top: 1px;
      padding: 0 2px;
      font-family: 'Courier New', monospace;
    }
    table.cert-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4px;
      border: 1.5px solid #000000;
      table-layout: fixed;
    }
    table.cert-table td, table.cert-table th {
      border: 1px solid #000000;
      padding: 1.5px 3px;
      vertical-align: middle;
    }
    .th-gray {
      background-color: #d1d5db !important;
      font-weight: bold;
      color: #000000;
      text-align: center;
      font-size: 11.5pt;
    }
    .td-red-bold {
      color: #dc2626 !important;
      font-weight: bold;
      text-align: center;
      font-size: 12.5pt;
    }
    .td-red-auto {
      color: #dc2626 !important;
      font-weight: bold;
      font-size: 14pt;
      letter-spacing: 1px;
      font-family: 'Courier New', monospace;
      text-align: center;
    }
    .td-value {
      font-size: 11.5pt;
      font-weight: bold;
      text-align: center;
      color: #000000;
      word-break: break-word;
    }
    .td-chassis {
      font-size: 12pt;
      font-weight: bold;
      text-align: center;
      color: #000000;
      font-family: 'Courier New', monospace;
      letter-spacing: 0.5px;
    }
    .condition-box {
      border: none;
      margin-bottom: 4px;
    }
    .condition-row1 {
      border: 1.5px solid #000000;
      padding: 3px 6px;
      font-size: 11.5pt;
      font-weight: bold;
      text-align: right;
    }
    .condition-row2 {
      border: none !important;
      padding: 2px 6px;
      font-size: 11.5pt;
      text-align: right;
    }
    .lower-section {
      position: relative;
      display: flex;
      justify-content: flex-end;
      align-items: flex-start;
      margin-top: 16mm;
      margin-bottom: 2px;
      min-height: 42mm;
    }
    .photo-col-passed {
      width: 88mm;
      display: flex;
      flex-direction: column;
      position: relative;
      z-index: 1;
    }
    .full-note-box {
      border: 1.5px solid #000000;
      min-height: 24px;
      padding: 3px 6px;
      font-size: 11.5pt;
      text-align: right;
      background: #ffffff;
      margin-bottom: 4px;
    }
    .failed-middle-section, .middle-section-notes {
      position: relative;
      display: flex;
      gap: 10px;
      align-items: flex-start;
      justify-content: space-between;
      margin-top: 2px;
      margin-bottom: 2px;
      min-height: 44mm;
    }
    .defects-col, .remarks-col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      z-index: 1;
    }
    .defects-notes-box {
      border: 1.5px solid #000000;
      min-height: 20px;
      padding: 3px 6px;
      font-size: 11.5pt;
      text-align: right;
      background: #ffffff;
      margin-top: 2px;
    }
    .photo-col {
      width: 86mm;
      flex-shrink: 0;
      position: relative;
      z-index: 1;
      margin-top: 16mm;
    }
    .photo-col-passed .car-image-box {
      width: 88mm;
      height: 42mm;
    }
    .car-image-box {
      width: 86mm;
      height: 44mm;
      border: 1.5px solid #000000;
      background: #ffffff;
      padding: 2px;
      position: relative;
      z-index: 1;
    }
    .car-photo-caption {
      width: 100%;
      border: 1.5px solid #000000;
      border-top: none;
      background: #f8fafc;
      padding: 2.5px 4px;
      font-size: 8.4pt;
      line-height: 1.35;
      color: #000000;
      text-align: center;
      word-break: break-word;
    }
    .watermark-bg {
      position: absolute;
      top: 45%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 75mm;
      opacity: 0.16;
      pointer-events: none;
      z-index: 0;
    }
    .lower-section .watermark-bg {
      top: 50%;
    }
    .watermark-bg img {
      width: 100%;
      height: auto;
      display: block;
    }
    .cert-footer {
      width: 100%;
      margin-top: auto;
      page-break-inside: avoid;
    }
    .footer-manager-row {
      display: flex;
      justify-content: flex-end;
      width: 100%;
      margin-bottom: 2mm;
    }
    .manager-box {
      width: 80mm;
      border: none;
      text-align: center;
      padding: 2px 6px;
      background: transparent;
      position: relative;
    }
    .manager-title {
      font-size: 13.5pt;
      font-weight: bold;
      margin-bottom: 2px;
    }
    .manager-name {
      font-size: 13.5pt;
      font-weight: bold;
    }
    .footer-divider-top, .footer-divider-bottom {
      width: 100%;
      height: 1px;
      background: #000000;
      margin-top: 2px;
      margin-bottom: 2px;
    }
    .legal-notice {
      font-size: 10.5pt;
      font-weight: 600;
      color: #00008b;
      line-height: 1.3;
      text-align: justify;
      text-justify: inter-word;
      padding: 1px 2px;
      margin: 0;
      box-sizing: border-box;
      width: 100%;
    }
    .contact-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      font-size: 10pt;
      font-weight: bold;
      color: #000000;
      direction: rtl;
      padding: 1px 2px;
      line-height: 1.25;
      box-sizing: border-box;
      width: 100%;
      white-space: nowrap;
      overflow: hidden;
    }
    @media screen {
      body {
        background: #e2e8f0;
        padding: 14px;
      }
      .cert-container {
        background: #ffffff;
        padding: 16px 20px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.16);
        border-radius: 4px;
      }
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: 4mm 8mm 5mm 8mm;
      }
      html, body {
        width: 100% !important;
        height: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      body.single-page-print {
        height: 286mm !important;
        max-height: 286mm !important;
        overflow: hidden !important;
      }
      .cert-container {
        width: 194mm !important;
        max-width: 194mm !important;
        height: 286mm !important;
        max-height: 286mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        overflow: hidden !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        page-break-inside: avoid !important;
      }
      body.single-page-print .cert-container {
        page-break-after: avoid !important;
        break-after: avoid !important;
      }
      .print-copy-2 {
        display: none !important;
      }
    }
  </style>
</head>
<body class="single-page-print">
  <div class="cert-container">${singlePageInnerHtml}</div>
</body>
</html>`;

    return {
      html: fullHtml,
      copies,
      variant,
      autoNo,
      cleanResult
    };
  }

  let activePrintPayload = null;
  let isDirectPrinting = false;

  function setStatusPill(text, tone) {
    const statusEl = document.getElementById('rdlc-print-status-pill');
    if (!statusEl) return;
    statusEl.textContent = text;
    if (tone === 'loading') {
      statusEl.style.background = 'rgba(56, 189, 248, 0.16)';
      statusEl.style.borderColor = 'rgba(56, 189, 248, 0.45)';
      statusEl.style.color = '#38bdf8';
    } else if (tone === 'success') {
      statusEl.style.background = 'rgba(16, 185, 129, 0.16)';
      statusEl.style.borderColor = 'rgba(16, 185, 129, 0.45)';
      statusEl.style.color = '#34d399';
    } else {
      statusEl.style.background = 'rgba(245, 158, 11, 0.16)';
      statusEl.style.borderColor = 'rgba(245, 158, 11, 0.45)';
      statusEl.style.color = '#fbbf24';
    }
  }

  function triggerManualIframePrint() {
    const iframe = document.getElementById('rdlc-report-iframe');
    if (!iframe || !iframe.contentWindow) return;
    const doPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (e) {
        try { window.print(); } catch (_) {}
      }
    };
    try {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      if (doc && doc.readyState !== 'complete') {
        iframe.addEventListener('load', doPrint, { once: true });
        return;
      }
    } catch (_) {}
    doPrint();
  }

  async function executeDirectPrint(payload) {
    if (!payload || isDirectPrinting) return;
    isDirectPrinting = true;
    const directBtn = document.getElementById('rdlc-btn-direct-print');
    if (directBtn) directBtn.disabled = true;

    const copiesLabel = payload.copies === 2 ? '٢ پەڕە' : '١ پەڕە';
    setStatusPill(`⏳ خەریکی چاپی ڕاستەوخۆیە (${copiesLabel}) بێ دایالۆگ...`, 'loading');

    try {
      const authHeaders = (typeof global.__RDLC_GET_AUTH_HEADERS === 'function')
        ? (global.__RDLC_GET_AUTH_HEADERS() || {})
        : {};
      const res = await fetch(`${resolveApiBase()}/api/print-direct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          html: payload.html,
          copies: payload.copies,
          carNo: payload.autoNo,
          result: payload.cleanResult
        })
      });
      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch (_) {
        data = {};
      }
      if (res.ok && data.success) {
        const printedCopies = data.copies === 2 ? '٢ پەڕە' : '١ پەڕە';
        setStatusPill(`✅ ${printedCopies} بە سەرکەوتوویی ڕاستەوخۆ چاپ کرا (${data.printerName || 'Printer'})`, 'success');
      } else {
        setStatusPill(`⚠️ ${data.error || 'چاپی ڕاستەوخۆ بەردەست نییە — چاپی دستی کرایەوە'}`, 'warn');
        setTimeout(triggerManualIframePrint, 180);
      }
    } catch (err) {
      setStatusPill('⚠️ پەیوەندی پرنتەری ناوخۆیی نییە — چاپی دستی کرایەوە', 'warn');
      setTimeout(triggerManualIframePrint, 180);
    } finally {
      isDirectPrinting = false;
      if (directBtn) directBtn.disabled = false;
      const closeBtn = document.getElementById('rdlc-btn-close-modal');
      if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
    }
  }

  function closeRdlcReportModal() {
    const modal = document.getElementById('rdlc-report-modal');
    if (modal) {
      modal.style.display = 'none';
    }
    const iframe = document.getElementById('rdlc-report-iframe');
    if (iframe) {
      iframe.srcdoc = '';
    }
    activePrintPayload = null;
    const carNoInput = document.getElementById('cd-carNo');
    const cdView = document.getElementById('view-car-details');
    if (carNoInput && cdView && cdView.classList.contains('active')) {
      carNoInput.focus();
    }
  }

  function bindModalEventsOnce() {
    const modal = document.getElementById('rdlc-report-modal');
    if (!modal || modal.__rdlcBound) return;
    modal.__rdlcBound = true;

    const directBtn = document.getElementById('rdlc-btn-direct-print');
    if (directBtn) {
      directBtn.addEventListener('click', () => {
        if (activePrintPayload) executeDirectPrint(activePrintPayload);
      });
    }

    const manualBtn = document.getElementById('rdlc-btn-manual-print');
    if (manualBtn) {
      manualBtn.addEventListener('click', triggerManualIframePrint);
    }

    const closeBtn = document.getElementById('rdlc-btn-close-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeRdlcReportModal);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.style.display === 'flex') {
        e.preventDefault();
        closeRdlcReportModal();
      }
    });
  }

  async function ensureActivePrintProfileLoaded() {
    if (global.__ACTIVE_BRANCH_PRINT_PROFILE && typeof global.__ACTIVE_BRANCH_PRINT_PROFILE === 'object') {
      return;
    }
    try {
      const cached = localStorage.getItem('activeBranchPrintProfile');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          global.__ACTIVE_BRANCH_PRINT_PROFILE = Object.freeze(parsed);
          return;
        }
      }
    } catch (_) {}
    try {
      const res = await fetch(`${resolveApiBase()}/api/branch-print-profile?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.profile) {
          global.__ACTIVE_BRANCH_PRINT_PROFILE = Object.freeze(data.profile);
          try {
            localStorage.setItem('activeBranchPrintProfile', JSON.stringify(data.profile));
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  async function openRdlcReportForm(r, forcedVariant, options = {}) {
    if (!r) return;
    const modal = document.getElementById('rdlc-report-modal');
    const iframe = document.getElementById('rdlc-report-iframe');
    if (!modal || !iframe) return;

    bindModalEventsOnce();
    await ensureActivePrintProfileLoaded();

    const payload = buildRdlcCertificateHtml(r, forcedVariant);
    activePrintPayload = payload;

    const titleEl = document.getElementById('rdlc-modal-title');
    if (titleEl) {
      const kind = payload.variant === 'failed'
        ? 'دەرنەچووە'
        : (payload.variant === 'passed-notes' ? 'دەرچووە + تێبینی' : 'دەرچووە');
      titleEl.textContent = `🖨️ فۆرمی سەربەخۆی ڕاپۆرتی RDLC (${kind}) — ژمارە: ${payload.autoNo || '-'}`;
    }

    const copiesBadge = document.getElementById('rdlc-copies-badge');
    if (copiesBadge) {
      if (payload.copies === 2) {
        copiesBadge.textContent = '📄 ٢ پەڕە (دەرچووە)';
        copiesBadge.style.background = 'rgba(16, 185, 129, 0.18)';
        copiesBadge.style.borderColor = '#10b981';
        copiesBadge.style.color = '#34d399';
      } else {
        copiesBadge.textContent = '📄 ١ پەڕە (دەرنەچووە)';
        copiesBadge.style.background = 'rgba(239, 68, 68, 0.18)';
        copiesBadge.style.borderColor = '#ef4444';
        copiesBadge.style.color = '#f87171';
      }
    }

    iframe.srcdoc = stripActiveHtmlVectors(payload.html);
    modal.style.display = 'flex';

    if (options && options.autoPrint === false) {
      const pill = document.getElementById('rdlc-print-status-pill');
      if (pill) {
        pill.textContent = '👁️ بینین و وردبینی — بۆ چاپ دوگمەی چاپی دەستی دابگرە';
        pill.style.background = 'rgba(56, 189, 248, 0.16)';
        pill.style.color = '#38bdf8';
      }
      return Promise.resolve({ success: true, previewOnly: true });
    }

    // Direct silent print immediately without opening Print Dialog
    return executeDirectPrint(payload);
  }

  global.openRdlcReportForm = openRdlcReportForm;
  global.closeRdlcReportModal = closeRdlcReportModal;
  global.printPassedInspectionCertificate = function (r, options) {
    return openRdlcReportForm(r, 'passed', options);
  };
  global.printFailedInspectionCertificate = function (r, options) {
    return openRdlcReportForm(r, 'failed', options);
  };
  global.printPassedWithNotesInspectionCertificate = function (r, options) {
    return openRdlcReportForm(r, 'passed-notes', options);
  };
  global.getPrintCertificateFunction = function (result) {
    const { variant } = resolveVariantAndCopies(result);
    if (variant === 'passed-notes') return global.printPassedWithNotesInspectionCertificate;
    if (variant === 'failed') return global.printFailedInspectionCertificate;
    return global.printPassedInspectionCertificate;
  };
})(window);
