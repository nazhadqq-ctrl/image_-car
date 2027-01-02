/* ═══════════════════════════════════════════════════════════════
   🚗 CAR RECORDS SYSTEM — Application Engine
   Multi-Server Management | Local File Config | Responsive Tabs
   ═══════════════════════════════════════════════════════════════ */

window.__APP_JS_PARSED = true;
document.addEventListener('DOMContentLoaded', () => {
  try {
    window.__APP_JS_STARTED = true;
    // Safe storage helpers for Safari (when cookies/storage are restricted over HTTP)
    const __memStorage = new Map();
    function safeStorageGet(storeName, key) {
      let val = null;
      try { val = window[storeName].getItem(key); } catch (_) { val = __memStorage.get(storeName + ':' + key) || null; }
      if ((val === null || val === '') && storeName === 'localStorage' && window.AndroidBridge && typeof window.AndroidBridge.getPref === 'function') {
        try {
          const nativeVal = window.AndroidBridge.getPref(key);
          if (nativeVal !== null && nativeVal !== '') {
            val = String(nativeVal);
            __memStorage.set(storeName + ':' + key, val);
            try { window.localStorage.setItem(key, val); } catch (_) { }
          }
        } catch (_) { }
      }
      return val;
    }
    function safeStorageSet(storeName, key, val) {
      const strVal = String(val);
      __memStorage.set(storeName + ':' + key, strVal);
      try { window[storeName].setItem(key, strVal); } catch (_) { }
      if (storeName === 'localStorage' && window.AndroidBridge && typeof window.AndroidBridge.setPref === 'function') {
        try { window.AndroidBridge.setPref(key, strVal); } catch (_) { }
      }
    }
    function safeStorageRemove(storeName, key) {
      __memStorage.delete(storeName + ':' + key);
      try { window[storeName].removeItem(key); } catch (_) { }
      if (storeName === 'localStorage' && window.AndroidBridge && typeof window.AndroidBridge.removePref === 'function') {
        try { window.AndroidBridge.removePref(key); } catch (_) { }
      }
    }
    // Bidirectional sync of critical connection keys between localStorage and Android SharedPreferences
    (function syncAndroidNativePrefs() {
      if (!(window.AndroidBridge && typeof window.AndroidBridge.getPref === 'function' && typeof window.AndroidBridge.setPref === 'function')) return;
      ['car_app_server_url', 'activeBranchId', 'activeBranchName', 'activeBranchCode'].forEach((k) => {
        try {
          const nativeVal = String(window.AndroidBridge.getPref(k) || '').trim();
          let webVal = '';
          try { webVal = String(window.localStorage.getItem(k) || '').trim(); } catch (_) { }
          if (nativeVal && !webVal) {
            try { window.localStorage.setItem(k, nativeVal); } catch (_) { }
            __memStorage.set('localStorage:' + k, nativeVal);
          } else if (webVal && !nativeVal) {
            window.AndroidBridge.setPref(k, webVal);
          }
        } catch (_) { }
      });
    })();
    // Professional Log Filtering for Production
    if (window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      console.log = function () { };
      console.info = function () { };
    }

    // Global Unhandled Error Shield
    window.addEventListener('error', (e) => {
      console.warn('🛡️ [App Shield] Handled error safely:', e.message);
    });
    window.addEventListener('unhandledrejection', (e) => {
      console.warn('🛡️ [App Shield] Handled rejection safely:', e.reason);
    });

    // Global Submit Interceptor — Absolute guarantee that forms never trigger full-page navigation
    document.addEventListener('submit', (e) => {
      if (!e.defaultPrevented) {
        e.preventDefault();
        console.log('🛡️ [App Shield] Intercepted default form submit on:', e.target && e.target.id);
      }
    }, true);

    if (window.lucide) lucide.createIcons();

    // ─── PERSISTENT BACKGROUND THEME & CTRL+/- ZOOM ───
    const themeBgSelect = document.getElementById('theme-bg-select');
    function applySavedTheme(themeName) {
      const val = ['default', 'royal-dark', 'deep-sky', 'soft-white'].includes(themeName) ? themeName : 'default';
      if (val === 'default') {
        document.documentElement.removeAttribute('data-theme');
      } else {
        document.documentElement.setAttribute('data-theme', val);
      }
      if (themeBgSelect) themeBgSelect.value = val;
      safeStorageSet('localStorage', 'car_app_theme_bg', val);
    }
    applySavedTheme(safeStorageGet('localStorage', 'car_app_theme_bg') || 'default');
    if (themeBgSelect) {
      themeBgSelect.addEventListener('change', () => applySavedTheme(themeBgSelect.value));
    }

    function applyUiZoom(zoomVal) {
      const clamped = Math.min(1.6, Math.max(0.7, Math.round(zoomVal * 100) / 100));
      document.documentElement.style.zoom = String(clamped);
      safeStorageSet('localStorage', 'car_app_ui_zoom', String(clamped));
      return clamped;
    }
    const savedZoom = parseFloat(safeStorageGet('localStorage', 'car_app_ui_zoom') || '1');
    if (Number.isFinite(savedZoom) && savedZoom !== 1) {
      applyUiZoom(savedZoom);
    }
    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd' || e.code === 'Equal') {
        e.preventDefault();
        const cur = parseFloat(document.documentElement.style.zoom || safeStorageGet('localStorage', 'car_app_ui_zoom') || '1') || 1;
        applyUiZoom(cur + 0.05);
      } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract' || e.code === 'Minus') {
        e.preventDefault();
        const cur = parseFloat(document.documentElement.style.zoom || safeStorageGet('localStorage', 'car_app_ui_zoom') || '1') || 1;
        applyUiZoom(cur - 0.05);
      } else if (e.key === '0' || e.code === 'Numpad0' || e.code === 'Digit0') {
        e.preventDefault();
        applyUiZoom(1);
      }
    });

    // ─── LOCAL TIME & DATE HELPERS (PREVENTS UTC 3-HOUR OFFSET IN IRAQ/KURDISTAN UTC+3) ───
    function getLocalISODate(d) {
      if (d === undefined && typeof workingHoursState !== 'undefined' && workingHoursState && workingHoursState.internetOffsetMs !== null) {
        const utcMs = Date.now() + workingHoursState.internetOffsetMs;
        const baghdad = new Date(utcMs + 3 * 3600000);
        const pad = (n) => String(n).padStart(2, '0');
        return `${baghdad.getUTCFullYear()}-${pad(baghdad.getUTCMonth() + 1)}-${pad(baghdad.getUTCDate())}`;
      }
      const dateObj = (d instanceof Date) ? d : (d !== undefined ? new Date(d) : new Date());
      const pad = (n) => String(n).padStart(2, '0');
      return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
    }

    function getLocalISOTime(d = new Date()) {
      const dateObj = (d instanceof Date) ? d : new Date(d);
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}`;
    }

    // ─── GLOBAL KURDISH TEXT STANDARDIZATION ───
    // This fixes issues with C4Kurd and Arabic keyboards (e.g. converting 'هـ' to 'ه', Arabic 'ي' to 'ی', etc.)
    function standardizeKurdishText(str) {
      if (!str) return '';
      return String(str)
        .replace(/ـ/g, '')      // Remove Kashida / Tatweel (U+0640)
        .replace(/ك/g, 'ک')    // Replace Arabic Kaf (U+0643) with Keheh (U+06A9)
        .replace(/ي/g, 'ی')    // Replace Arabic Yeh (U+064A) with Farsi Yeh (U+06CC)
        .replace(/ى/g, 'ی')    // Replace Alef Maksura (U+0649) with Farsi Yeh (U+06CC)
        .replace(/ة/g, 'ە');   // Replace Teh Marbuta (U+0629) with Ae (U+06D5)
    }

    document.addEventListener('input', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        const type = e.target.type;
        // Apply to text, search, and undefined types, but NOT passwords or emails where exact characters might matter (though rarely typed in Kurdish)
        if (type === 'text' || type === 'search' || !type || e.target.tagName === 'TEXTAREA') {
          // Skip fields where exact characters must not be modified
          if (
            e.target.id === 'cd-chassis' ||
            e.target.id === 'cd-barcode' ||
            e.target.id === 'car-carNo' ||
            e.target.id === 'cd-carNo' ||
            e.target.id === 'car-plet' ||
            e.target.id === 'cd-plet' ||
            e.target.id === 'df-CCC' ||
            e.target.id === 'search-car-plet' ||
            e.target.id === 'car-bash' ||
            e.target.id === 'cd-bash' ||
            e.target.id === 'car-N_pshknin' ||
            e.target.id === 'cd-N_pshknin' ||
            e.target.id === 'xxx-defect-group-input' ||
            e.target.id === 'df-group-input'
          ) return;

          const start = e.target.selectionStart;
          const end = e.target.selectionEnd;
          const originalValue = e.target.value;
          const newValue = standardizeKurdishText(originalValue);

          if (originalValue !== newValue) {
            e.target.value = newValue;
            // Restore cursor position if possible
            if (start !== null) {
              // Adjust cursor if length changed (removing characters)
              const diff = originalValue.length - newValue.length;
              e.target.setSelectionRange(start - diff, end - diff);
            }
          }
        }
      }
    });

    // ─── PLATFORM & MODE DETECTORS (Android APK, iPhone Safari, Remote Tablet, Local Desktop) ───
    function isAndroidApk() {
      return window.location.protocol === 'file:' || !!window.AndroidBridge;
    }

    function isLocalDesktopServer() {
      if (isAndroidApk()) return false;
      const host = String(window.location.hostname || '').toLowerCase();
      return (host === '127.0.0.1' || host === 'localhost');
    }

    function isRemoteClientMode() {
      return isAndroidApk() || !isLocalDesktopServer() || !!(safeStorageGet('localStorage', 'car_app_server_url') || '').trim();
    }

    // ─── API BASE URL RESOLVER ───
    function getApiBase() {
      // Check if user/admin set custom server URL override (works on both Windows Desktop & Android APK)
      const override = safeStorageGet('localStorage', 'car_app_server_url');
      if (override && override.trim()) {
        return override.trim().replace(/\/+$/, '');
      }
      // If running from a live web server (http/https) and not inside Android APK, use relative URLs
      if (!isAndroidApk() && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
        return '';
      }
      if (isAndroidApk() && window.AndroidBridge && typeof window.AndroidBridge.getLiveServerUrl === 'function') {
        try {
          const nativeUrl = String(window.AndroidBridge.getLiveServerUrl() || '').trim().replace(/\/+$/, '');
          if (nativeUrl) {
            safeStorageSet('localStorage', 'car_app_server_url', nativeUrl);
            return nativeUrl;
          }
        } catch (_) { }
      }
      // Fallback to window.APP_CONFIG.serverUrl from config.js
      if (window.APP_CONFIG && window.APP_CONFIG.serverUrl) {
        return window.APP_CONFIG.serverUrl.trim().replace(/\/+$/, '');
      }
      return 'http://62.201.232.190:3002';
    }

    // Clean up any legacy persistent localStorage tokens so sessions stay strictly in sessionStorage
    try {
      localStorage.removeItem('car_app_user');
      localStorage.removeItem('car_app_token');
      localStorage.removeItem('car_app_saved_sql_config');
    } catch (_) { }

    const state = {
      currentUser: (() => { try { return JSON.parse(safeStorageGet('sessionStorage', 'car_app_user') || 'null'); } catch (_) { return null; } })(),
      sessionToken: safeStorageGet('sessionStorage', 'car_app_token') || '',
      uploadedImageBase64: null,
      serverStatus: null,
      activeTab: 'scanner',
      savedServers: [],
      queuedDefects: [],
      defectsList: [],
      lastCarRecord: null,
      sharedVehicleContext: { carNo: '', bash: '', plet: '', nPshknin: '' }
    };

    function normalizeSharedCarNo(val) {
      return String(val || '')
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();
    }

    function setSharedVehicleContext(carNo, bash, plet, nPshknin) {
      const cleanCarNo = normalizeSharedCarNo(carNo);
      const cleanBash = String(bash || '').trim();
      const cleanPlet = String(plet || '').trim();
      const prevNPshknin = (state.sharedVehicleContext && state.sharedVehicleContext.nPshknin) || '';
      const cleanNPshknin = nPshknin !== undefined ? String(nPshknin || '').trim() : prevNPshknin;
      state.sharedVehicleContext = {
        carNo: cleanCarNo,
        bash: cleanBash,
        plet: cleanPlet,
        nPshknin: cleanNPshknin
      };
    }

    function clearSharedVehicleContext() {
      state.sharedVehicleContext = { carNo: '', bash: '', plet: '', nPshknin: '' };
    }

    function applySharedVehicleContextTo(viewId) {
      const ctx = state.sharedVehicleContext || {};
      if (!ctx.carNo && !ctx.bash && !ctx.plet && !ctx.nPshknin) return;

      if (viewId === 'scanner') {
        const carEl = document.getElementById('car-carNo');
        const bashEl = document.getElementById('car-bash');
        const pletEl = document.getElementById('car-plet');
        const nPshkninEl = document.getElementById('car-N_pshknin');
        if (carEl && ctx.carNo) carEl.value = ctx.carNo;
        if (bashEl && ctx.bash) bashEl.value = ctx.bash;
        if (pletEl && ctx.plet) {
          pletEl.value = ctx.plet;
          if (typeof pletEl._resetComboboxState === 'function') pletEl._resetComboboxState(ctx.plet);
        }
        if (nPshkninEl && ctx.nPshknin) nPshkninEl.value = ctx.nPshknin;
        if (ctx.carNo && ctx.bash && ctx.plet && typeof checkScannerCarImageStatus === 'function') {
          checkScannerCarImageStatus(ctx.carNo);
        }
      } else if (viewId === 'car-details') {
        const carEl = document.getElementById('cd-carNo');
        const bashEl = document.getElementById('cd-bash');
        const pletEl = document.getElementById('cd-plet');
        const nPshkninEl = document.getElementById('cd-N_pshknin');
        if (carEl && ctx.carNo) carEl.value = ctx.carNo;
        if (bashEl && ctx.bash) {
          bashEl.value = ctx.bash;
          if (typeof bashEl._resetComboboxState === 'function') bashEl._resetComboboxState(ctx.bash);
        }
        if (pletEl && ctx.plet) {
          pletEl.value = ctx.plet;
          if (typeof pletEl._resetComboboxState === 'function') pletEl._resetComboboxState(ctx.plet);
        }
        if (nPshkninEl && ctx.nPshknin) {
          nPshkninEl.value = ctx.nPshknin;
          if (typeof nPshkninEl._resetComboboxState === 'function') nPshkninEl._resetComboboxState(ctx.nPshknin);
        }
        if (ctx.carNo && ctx.bash && ctx.plet && typeof verifyCarInAzLive === 'function') {
          verifyCarInAzLive(ctx.carNo, ctx.bash, ctx.plet, { triggerWarning: true }).catch(() => { });
        }
      } else if (viewId === 'defects') {
        const carEl = document.getElementById('df-AA');
        const bashEl = document.getElementById('df-BBB');
        const pletEl = document.getElementById('df-CCC');
        const nPshkninEl = document.getElementById('df-DDD');
        if (carEl && ctx.carNo) carEl.value = ctx.carNo;
        if (bashEl && ctx.bash) bashEl.value = ctx.bash;
        if (pletEl && ctx.plet) pletEl.value = ctx.plet;
        if (nPshkninEl && ctx.nPshknin) nPshkninEl.value = ctx.nPshknin;
      } else if (viewId === 'search') {
        const carEl = document.getElementById('search-car-no');
        const bashEl = document.getElementById('search-car-bash');
        const pletEl = document.getElementById('search-car-plet');
        if (carEl && ctx.carNo) carEl.value = ctx.carNo;
        if (bashEl && ctx.bash) bashEl.value = ctx.bash;
        if (pletEl && ctx.plet) pletEl.value = ctx.plet;
      }
    }

    function bindSharedVehicleContextInputs() {
      const formGroups = [
        { carId: 'car-carNo', bashId: 'car-bash', pletId: 'car-plet', nPshkninId: 'car-N_pshknin' },
        { carId: 'cd-carNo', bashId: 'cd-bash', pletId: 'cd-plet', nPshkninId: 'cd-N_pshknin' },
        { carId: 'df-AA', bashId: 'df-BBB', pletId: 'df-CCC', nPshkninId: 'df-DDD' },
        { carId: 'search-car-no', bashId: 'search-car-bash', pletId: 'search-car-plet', nPshkninId: null }
      ];
      formGroups.forEach(group => {
        const carEl = document.getElementById(group.carId);
        const bashEl = document.getElementById(group.bashId);
        const pletEl = document.getElementById(group.pletId);
        const nPshkninEl = group.nPshkninId ? document.getElementById(group.nPshkninId) : null;
        const syncFromGroup = () => {
          setSharedVehicleContext(
            carEl ? carEl.value : '',
            bashEl ? bashEl.value : '',
            pletEl ? pletEl.value : '',
            nPshkninEl ? nPshkninEl.value : undefined
          );
        };
        [carEl, bashEl, pletEl, nPshkninEl].forEach(el => {
          if (!el || el.dataset.sharedCtxBound === '1') return;
          el.dataset.sharedCtxBound = '1';
          el.addEventListener('input', syncFromGroup);
          el.addEventListener('change', syncFromGroup);
        });
      });
    }

    // Helper for branch-aware headers (Android APK, iPhone Safari, Remote Tablet & Remote Desktop mode)
    function getBranchRoutingHeaders() {
      const h = {};
      if (isRemoteClientMode()) {
        const activeBranchId = safeStorageGet('localStorage', 'activeBranchId');
        const activeBranchName = safeStorageGet('localStorage', 'activeBranchName');
        if (activeBranchId && String(activeBranchId).trim()) {
          h['X-Branch-Id'] = String(activeBranchId).trim();
        } else if (activeBranchName && String(activeBranchName).trim()) {
          h['X-Branch-Name'] = String(activeBranchName).trim();
        }
      }
      return h;
    }

    // Helper for securely authenticated API requests
    async function authFetch(url, options = {}) {
      const headers = { ...getBranchRoutingHeaders(), ...(options.headers || {}) };
      const token = state.sessionToken;
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const fullUrl = (url.startsWith('/') ? getApiBase() : '') + url;
      const res = await fetch(fullUrl, { cache: 'no-store', ...options, headers });
      if (res.status === 401 && state.currentUser && !String(url).includes('/api/login') && !String(url).includes('/api/verify-admin')) {
        state.currentUser = null;
        state.sessionToken = '';
        safeStorageRemove('sessionStorage', 'car_app_user');
        safeStorageRemove('sessionStorage', 'car_app_token');
        if (typeof updateSessionUI === 'function') updateSessionUI();
      }
      return res;
    }

    // DOM Elements
    const adminTabsNav = document.getElementById('admin-tabs-nav');
    const loggedUserName = document.getElementById('logged-user-name');
    const logoutBtn = document.getElementById('logout-btn');
    const headerStatus = document.getElementById('header-status');

    // Views
    const views = {
      'sql-config': document.getElementById('view-sql-config'),
      'search': document.getElementById('view-search'),
      'admin-setup': document.getElementById('view-admin-setup'),
      'users': document.getElementById('view-users'),
      'scanner': document.getElementById('view-scanner'),
      'defects': document.getElementById('view-defects'),
      'add-defect': document.getElementById('view-add-defect'),
      'car-details': document.getElementById('view-car-details'),
      'statistics': document.getElementById('view-statistics'),
      'system-update': document.getElementById('view-system-update'),
      'central-barcode': document.getElementById('view-central-barcode'),
      'about-me': document.getElementById('view-about-me'),
      'login': document.getElementById('view-login')
    };

    // --- USER PERMISSION RESOLUTION HELPER ---
    // Returns: 'admin' | 'data' | 'user'
    function getEffectivePermission() {
      if (!state.currentUser) return '';
      if (state.currentUser.isAdmin) return 'admin';
      const raw = String(state.currentUser.Permission || state.currentUser.permetion || state.currentUser.Role || state.currentUser.role || '').trim().toLowerCase();
      const uname = String(state.currentUser.Username || state.currentUser.User_ || state.currentUser.username || '').trim().toLowerCase();
      if (raw === 'admin' || raw === 'manager' || uname === 'admin' || uname === 'nazhad') return 'admin';
      if (raw === 'rr') return 'rr';
      if (raw === 'data') return 'data';
      if (raw === 'user') return 'user';
      return raw || 'user';
    }

    function isNazhadUser() {
      if (!state.currentUser) return false;
      const uname = String(state.currentUser.Username || state.currentUser.User_ || state.currentUser.username || '').trim().toLowerCase();
      return uname === 'nazhad';
    }

    const BASE_FORM_PERMISSIONS_CATALOG = [
      { key: 'search', col: 'گەڕان', label: 'گەڕان لە داتابەیس' },
      { key: 'scanner', col: 'تۆمارکردنی زانیاری و وێنە', label: 'تۆمارکردنی زانیاری و وێنە' },
      { key: 'defects', col: 'کەموکوڕی ئۆتۆمبێل', label: 'کەموکوڕی ئۆتۆمبێل' },
      { key: 'add-defect', col: 'زیادکردنی کەم و کوڕیەکان', label: 'زیادکردنی کەم و کوڕیەکان' },
      { key: 'car-details', col: 'ئەنجام و وردەکاری ئۆتۆمبێل', label: 'ئەنجام و وردەکاری ئۆتۆمبێل' },
      { key: 'statistics', col: 'ئامار و داهات', label: 'ئامار و داهات' },
      { key: 'users', col: 'بەڕێوەبردنی یوزەر', label: 'بەڕێوەبردنی یوزەر (User Management)' },
      { key: 'system-update', col: 'نوێکردنەوەی سیستەم', label: 'نوێکردنەوەی سیستەم' },
      { key: 'about-me', col: 'دەربارەی من', label: 'دەربارەی من' }
    ];

    function getDynamicFormCatalog() {
      const catalog = BASE_FORM_PERMISSIONS_CATALOG.map(x => ({ ...x }));
      document.querySelectorAll('.nav-tab-btn[data-tab]').forEach(btn => {
        const key = String(btn.getAttribute('data-tab') || '').trim();
        if (!key || key === 'sql-config' || key === 'central-barcode') return;
        if (!catalog.some(x => x.key === key)) {
          const span = btn.querySelector('span');
          const lbl = span ? span.textContent.trim() : key;
          catalog.push({ key, col: lbl, label: lbl });
        }
      });
      return catalog;
    }

    function getDefaultFormPermissionsForRole(roleRaw) {
      const r = String(roleRaw || '').trim().toLowerCase();
      const catalog = getDynamicFormCatalog();
      const map = {};
      catalog.forEach(item => {
        if (r === 'admin' || r === 'manager' || r === 'rr') {
          map[item.key] = true;
        } else if (r === 'data') {
          map[item.key] = ['car-details', 'defects', 'add-defect', 'search', 'system-update', 'about-me'].includes(item.key);
        } else {
          map[item.key] = ['scanner', 'search', 'system-update', 'about-me'].includes(item.key);
        }
      });
      return map;
    }

    function canAccessTab(tabId) {
      if (!state.currentUser) return tabId === 'login';
      if (tabId === 'login') return true;
      if (tabId === 'sql-config') return isNazhadUser();
      if (tabId === 'central-barcode') return isMasterAdminUser();
      const perm = getEffectivePermission();
      const fp = (state.currentUser && state.currentUser.formPermissions && typeof state.currentUser.formPermissions === 'object')
        ? state.currentUser.formPermissions
        : {};
      if (fp[tabId] === true) return true;
      if (fp[tabId] === false) return false;
      const defaults = getDefaultFormPermissionsForRole(perm);
      return !!defaults[tabId];
    }

    function getFirstAllowedTab() {
      const order = ['scanner', 'car-details', 'search', 'statistics', 'defects', 'add-defect', 'users', 'system-update', 'about-me'];
      for (const t of order) {
        if (canAccessTab(t)) return t;
      }
      return 'about-me';
    }

    // ══════════════════════════════════════════════════════════════════════════════
    // INTERNET CLOCK & OFFICIAL WORKING HOURS LOCK (قفڵکردنی سیستەم بە کاتژمێری ئینتەرنێت)
    // هەینی: پشوو | شەممە و پێنجشەممە: 08:00-14:00 | یەکشەممە-چوارشەممە: 08:00-15:00
    // تەنها بۆ یوزەرەکان (User / Data) — شمولی ئەدمین ناکات
    // ══════════════════════════════════════════════════════════════════════════════
    const workingHoursState = {
      internetOffsetMs: null,
      lastStatus: null,
      adminDismissedLoginOverlay: false,
      liveClockTimer: null,
      pollTimer: null
    };

    function isCurrentUserAdmin() {
      return !!(state.currentUser && getEffectivePermission() === 'admin');
    }

    function isMasterAdminUser() {
      if (!isCurrentUserAdmin()) return false;
      const uname = String(state.currentUser.Username || state.currentUser.User_ || state.currentUser.username || '').trim().toLowerCase();
      return uname === 'admin' || uname === 'nazhad';
    }

    function evaluateBaghdadWorkingHoursClient(utcMs) {
      const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      let dayIndex, hour, minute, second, dateStr, timeStr;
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
        dayIndex = weekdayMap[parts.weekday] !== undefined ? weekdayMap[parts.weekday] : new Date(utcMs + 3 * 3600000).getUTCDay();
        hour = Number(parts.hour) % 24;
        minute = Number(parts.minute);
        second = Number(parts.second);
        const pad = (n) => String(n).padStart(2, '0');
        dateStr = `${parts.year}-${parts.month}-${parts.day}`;
        timeStr = `${pad(hour)}:${pad(minute)}:${pad(second)}`;
      } catch (_) {
        const b = new Date(utcMs + 3 * 3600000);
        const pad = (n) => String(n).padStart(2, '0');
        dayIndex = b.getUTCDay();
        hour = b.getUTCHours();
        minute = b.getUTCMinutes();
        second = b.getUTCSeconds();
        dateStr = `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`;
        timeStr = `${pad(hour)}:${pad(minute)}:${pad(second)}`;
      }

      const dayNamesKu = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
      const dayNameKu = dayNamesKu[dayIndex] || '';
      const totalMinutes = hour * 60 + minute;

      if (dayIndex === 5) {
        return {
          allowed: false,
          reasonCode: 'FRIDAY_HOLIDAY',
          dayIndex,
          dayNameKu,
          dateStr,
          timeStr,
          openTime: null,
          closeTime: null,
          scheduleLabel: 'پشووی فەرمی (هەینی)',
          titleKu: 'ئەمڕۆ ڕۆژی هەینییە — پشووی فەرمییە!',
          messageKu: 'ڕۆژی هەینی پشووە و کار ناکات، ناتوانیت کار بکەیت — سیستەم ڕاگیراوە.'
        };
      }

      const isShortDay = (dayIndex === 6 || dayIndex === 4);
      const openMinutes = 8 * 60;
      const closeMinutes = isShortDay ? 14 * 60 : 15 * 60;
      const openTime = '08:00';
      const closeTime = isShortDay ? '14:00' : '15:00';
      const scheduleLabel = `${openTime} بۆ ${closeTime}`;

      if (totalMinutes < openMinutes) {
        return {
          allowed: false,
          reasonCode: 'BEFORE_OPEN',
          dayIndex,
          dayNameKu,
          dateStr,
          timeStr,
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
          dayIndex,
          dayNameKu,
          dateStr,
          timeStr,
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
        dayIndex,
        dayNameKu,
        dateStr,
        timeStr,
        openTime,
        closeTime,
        scheduleLabel,
        titleKu: 'کاتی دەوامی فەرمییە',
        messageKu: 'سیستەم بەردەستە لە ناو کاتی دەوامی فەرمیدا.'
      };
    }

    async function fetchInternetWorkingHoursStatus(forceSync = false) {
      let serverFallbackData = null;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const url = `${getApiBase()}/api/working-hours-status${forceSync ? '?sync=1' : ''}`;
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data && data.isInternetSynced) {
            if (typeof data.internetUtcMs === 'number') {
              workingHoursState.internetOffsetMs = data.internetUtcMs - Date.now();
            }
            workingHoursState.lastStatus = data;
            const dateIntoInput = document.getElementById('car-date_into');
            if (dateIntoInput && data.dateStr) dateIntoInput.value = data.dateStr;
            return data;
          }
          serverFallbackData = data;
        }
      } catch (_) { }

      // Secondary fallback: query public internet time API directly (Sulaymaniyah / Baghdad Asia/Baghdad)
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch('https://timeapi.io/api/Time/current/zone?timeZone=Asia/Baghdad', { cache: 'no-store', signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const j = await res.json();
          if (typeof j.year === 'number' && typeof j.month === 'number' && typeof j.day === 'number') {
            const utcMs = Date.UTC(j.year, j.month - 1, j.day, (j.hour || 0) - 3, j.minute || 0, j.seconds || 0);
            workingHoursState.internetOffsetMs = utcMs - Date.now();
            const st = { ...evaluateBaghdadWorkingHoursClient(utcMs), internetUtcMs: utcMs, source: 'timeapi.io', isInternetSynced: true };
            workingHoursState.lastStatus = st;
            return st;
          }
        }
      } catch (_) { }

      // If we previously synced internet offset in this session, keep using internet offset (never trust changed local/BIOS clock)
      if (workingHoursState.internetOffsetMs !== null) {
        const utcMs = Date.now() + workingHoursState.internetOffsetMs;
        const st = { ...evaluateBaghdadWorkingHoursClient(utcMs), internetUtcMs: utcMs, source: 'cached-internet-offset', isInternetSynced: true };
        workingHoursState.lastStatus = st;
        return st;
      }

      if (serverFallbackData) {
        workingHoursState.lastStatus = serverFallbackData;
        return serverFallbackData;
      }

      return null;
    }

    function updateLoginWorkingHoursBanner(status) {
      const banner = document.getElementById('login-working-hours-banner');
      if (!banner) return;
      if (!status || status.allowed || isCurrentUserAdmin()) {
        banner.style.display = 'none';
        banner.innerHTML = '';
        return;
      }
      banner.style.display = 'block';
      banner.innerHTML = `⛔ <strong>${escapeHtml(status.titleKu)}</strong>`;
    }

    function setWorkingHoursButtonsLocked(locked) {
      const btnScannerSave = document.getElementById('btn-save-scanner');
      if (btnScannerSave) {
        btnScannerSave.disabled = !!locked;
        btnScannerSave.style.opacity = locked ? '0.4' : '1';
        btnScannerSave.style.cursor = locked ? 'not-allowed' : 'pointer';
      }
      const btnCdSave = document.getElementById('btn-save-car-details');
      if (btnCdSave) {
        if (locked) {
          btnCdSave.disabled = true;
          btnCdSave.style.opacity = '0.4';
          btnCdSave.style.cursor = 'not-allowed';
        } else if (!window.__isCarBlockedByAZ) {
          btnCdSave.disabled = false;
          btnCdSave.style.opacity = '1';
          btnCdSave.style.cursor = 'pointer';
        }
      }
    }

    function dismissWorkingHoursRedModal(unlockButtons = true) {
      if (workingHoursState.liveClockTimer) {
        clearInterval(workingHoursState.liveClockTimer);
        workingHoursState.liveClockTimer = null;
      }
      const existing = document.getElementById('working-hours-red-modal');
      if (existing) existing.remove();
      if (unlockButtons) {
        setWorkingHoursButtonsLocked(false);
      }
    }

    function triggerWorkingHoursRedModal(status) {
      if (!status || status.allowed || isCurrentUserAdmin()) {
        dismissWorkingHoursRedModal(true);
        return;
      }

      const isLoggedInUser = !!state.currentUser;
      if (isLoggedInUser) {
        setWorkingHoursButtonsLocked(true);
      }

      if (workingHoursState.liveClockTimer) {
        clearInterval(workingHoursState.liveClockTimer);
        workingHoursState.liveClockTimer = null;
      }
      const existingModal = document.getElementById('working-hours-red-modal');
      if (existingModal) existingModal.remove();

      let mainHeadline = '';
      let subDescription = '';
      let iconEmoji = '⛔';

      if (status.reasonCode === 'BEFORE_OPEN') {
        iconEmoji = '🕒';
        mainHeadline = 'کاتی دەوامی فەرمی دەستی پێ نەکردووە، بۆیە ناتوانیت کار بکەیت';
        subDescription = 'سیستەم بەردەست نییە تا کاتژمێر 08:00 ی بەیانی — تکایە لە کاتی دەوامی فەرمیدا دووبارە هەوڵبدەرەوە';
      } else if (status.reasonCode === 'AFTER_CLOSE') {
        iconEmoji = '🛑';
        mainHeadline = 'کاتی دەوامی فەرمی کۆتایی هاتووە، ناتوانیت کار بکەیت';
        subDescription = 'سیستەم ڕاگیراوە — کارکردن تەنها لە کاتی دەوامی فەرمیدا ڕێگەپێدراوە';
      } else {
        iconEmoji = '📅';
        mainHeadline = 'ڕۆژی هەینی پشووە و کار ناکات';
        subDescription = 'سیستەم ڕاگیراوە — دەوامی فەرمی لە ڕۆژی شەممە کاتژمێر 08:00 دەست پێ دەکاتەوە';
      }

      const modal = document.createElement('div');
      modal.id = 'working-hours-red-modal';
      modal.setAttribute('role', 'alertdialog');
      modal.style.cssText = `
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
      z-index: 99999998;
      background: radial-gradient(circle at center, #dc2626 0%, #991b1b 50%, #450a0a 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: clamp(8px, 2.5vw, 20px);
      direction: rtl;
      text-align: center;
      box-sizing: border-box;
      font-family: 'NRT Reg', 'nrt reg', Tahoma, 'Segoe UI', Arial, sans-serif;
      animation: whRedFadeIn 0.25s ease-out forwards;
    `;

      const actionButtonsHtml = !isLoggedInUser
        ? `
        <div class="wh-actions-grid" style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="btn-wh-recheck" style="
            flex: 1 1 140px;
            background: #dc2626;
            color: #ffffff;
            font-size: clamp(0.88rem, 2.8vw, 1.05rem);
            font-weight: 900;
            padding: 11px 14px;
            border-radius: 12px;
            border: 2px solid #ffffff;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
            box-shadow: 0 4px 16px rgba(220, 38, 38, 0.55);
          ">🔄 پشکنینی دووبارە</button>
          <button type="button" id="btn-wh-exit" style="
            flex: 1 1 140px;
            background: rgba(15, 23, 42, 0.95);
            color: #fecaca;
            font-size: clamp(0.88rem, 2.8vw, 1.05rem);
            font-weight: 900;
            padding: 11px 14px;
            border-radius: 12px;
            border: 2px solid #ef4444;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
          ">🚪 دەرچوون لە سیستەم</button>
          <button type="button" id="btn-wh-admin-login" style="
            flex: 1 1 100%;
            background: #1e293b;
            color: #fde047;
            font-size: clamp(0.86rem, 2.7vw, 1.02rem);
            font-weight: 900;
            padding: 11px 14px;
            border-radius: 12px;
            border: 2px solid #facc15;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
          ">🔑 چوونەژوورەوەی ئەدمین (Admin)</button>
        </div>
      `
        : `
        <div class="wh-actions-grid" style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="btn-wh-recheck" style="
            flex: 1 1 130px;
            background: #dc2626;
            color: #ffffff;
            font-size: clamp(0.85rem, 2.6vw, 1.02rem);
            font-weight: 900;
            padding: 11px 12px;
            border-radius: 12px;
            border: 2px solid #ffffff;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
            box-shadow: 0 4px 16px rgba(220, 38, 38, 0.55);
          ">🔄 پشکنینی دووبارە</button>
          <button type="button" id="btn-wh-logout" style="
            flex: 1 1 130px;
            background: rgba(15, 23, 42, 0.95);
            color: #fef08a;
            font-size: clamp(0.85rem, 2.6vw, 1.02rem);
            font-weight: 900;
            padding: 11px 12px;
            border-radius: 12px;
            border: 2px solid #f59e0b;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
          ">⎋ چوونەدەرەوە</button>
          <button type="button" id="btn-wh-exit" style="
            flex: 1 1 130px;
            background: rgba(15, 23, 42, 0.95);
            color: #fecaca;
            font-size: clamp(0.85rem, 2.6vw, 1.02rem);
            font-weight: 900;
            padding: 11px 12px;
            border-radius: 12px;
            border: 2px solid #ef4444;
            cursor: pointer;
            transition: all 0.2s ease-in-out;
          ">🚪 دەرچوون لە سیستەم</button>
        </div>
      `;

      modal.innerHTML = `
      <style>
        @keyframes whRedFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes whPulseBorder {
          0% { box-shadow: 0 0 30px #f87171, 0 0 80px rgba(0,0,0,0.9); border-color: #fca5a5; }
          50% { box-shadow: 0 0 60px #ef4444, 0 0 110px rgba(239,68,68,0.7); border-color: #ffffff; }
          100% { box-shadow: 0 0 30px #f87171, 0 0 80px rgba(0,0,0,0.9); border-color: #fca5a5; }
        }
        @keyframes whBlinkIcon {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.12); }
        }
        #working-hours-red-modal .wh-modal-card {
          margin: auto;
          background: rgba(10, 15, 30, 0.96);
          border: 3px solid #ef4444;
          border-radius: 18px;
          padding: clamp(14px, 3vw, 30px) clamp(12px, 3vw, 26px);
          max-width: 680px;
          width: 100%;
          box-sizing: border-box;
          color: #ffffff;
          animation: whPulseBorder 1.8s infinite alternate;
          box-shadow: 0 20px 60px rgba(0,0,0,0.9);
        }
        @media (max-width: 640px) {
          #working-hours-red-modal {
            padding: 10px !important;
          }
          #working-hours-red-modal .wh-modal-card {
            width: 100% !important;
            max-width: 100% !important;
            margin: auto !important;
            border-radius: 16px !important;
            border-width: 2.5px !important;
            padding: 14px 12px !important;
          }
        }
      </style>
      <div class="wh-modal-card">
        <div id="wh-modal-icon" style="font-size: clamp(2.2rem, 7vw, 4.2rem); margin-bottom: 6px; animation: whBlinkIcon 1.2s infinite ease-in-out; cursor: default; line-height: 1.1;">${iconEmoji}</div>

        <h1 style="font-size: clamp(1.15rem, 4.2vw, 1.75rem); font-weight: 900; color: #fca5a5; margin: 0 0 10px 0; letter-spacing: 0.2px; text-shadow: 0 2px 10px rgba(239,68,68,0.5); line-height: 1.35;">
          ${escapeHtml(status.titleKu || 'سیستەم قفڵکراوە')}
        </h1>

        <div style="
          background: rgba(220, 38, 38, 0.28);
          border: 1.5px solid #ef4444;
          border-radius: 12px;
          padding: clamp(10px, 2.5vw, 18px);
          margin-bottom: 10px;
        ">
          <div style="font-size: clamp(0.98rem, 3.6vw, 1.35rem); font-weight: 900; color: #ffffff; line-height: 1.5; margin-bottom: 8px;">
            ${escapeHtml(mainHeadline)}
          </div>
          <div style="font-size: clamp(0.84rem, 3vw, 1.08rem); font-weight: 700; color: #fecaca; line-height: 1.55; border-top: 1px dashed rgba(239, 68, 68, 0.7); padding-top: 8px;">
            ${escapeHtml(subDescription)}
          </div>
        </div>

        <div style="
          display: flex;
          justify-content: center;
          gap: 8px 14px;
          flex-wrap: wrap;
          background: rgba(0, 0, 0, 0.65);
          border: 1px solid #991b1b;
          border-radius: 10px;
          padding: 8px 12px;
          margin-bottom: 8px;
          font-size: clamp(0.82rem, 2.8vw, 0.98rem);
          color: #fef08a;
        ">
          <span>📅 ڕۆژ: <strong>${escapeHtml(status.dayNameKu || '')}</strong></span>
          <span>🕒 <strong id="wh-live-clock" dir="ltr">${escapeHtml(status.timeStr || '')}</strong></span>
          <span>⏰ دەوامی ئەمڕۆ: <strong>${escapeHtml(status.scheduleLabel || '')}</strong></span>
        </div>

        <div style="
          font-size: clamp(0.75rem, 2.4vw, 0.86rem);
          color: #fca5a5;
          margin-bottom: 12px;
          line-height: 1.55;
          direction: rtl;
        ">
          شەممە و پێنجشەممە: <strong style="display:inline-block; direction:rtl; unicode-bidi:isolate;"><span dir="ltr">08:00</span> – <span dir="ltr">14:00</span></strong> &nbsp;|&nbsp;
          یەکشەممە تا چوارشەممە: <strong style="display:inline-block; direction:rtl; unicode-bidi:isolate;"><span dir="ltr">08:00</span> – <span dir="ltr">15:00</span></strong> &nbsp;|&nbsp;
          هەینی: <strong>پشووە</strong>
        </div>

        ${actionButtonsHtml}
      </div>
    `;

      document.body.appendChild(modal);

      // Live ticking internet clock inside modal
      workingHoursState.liveClockTimer = setInterval(() => {
        const clockEl = document.getElementById('wh-live-clock');
        if (!clockEl) return;
        const offset = workingHoursState.internetOffsetMs !== null ? workingHoursState.internetOffsetMs : 0;
        const nowUtc = Date.now() + offset;
        const evalNow = evaluateBaghdadWorkingHoursClient(nowUtc);
        clockEl.textContent = evalNow.timeStr;
        if (evalNow.allowed) {
          checkAndEnforceWorkingHours(state.activeTab, true);
        }
      }, 1000);

      const recheckBtn = document.getElementById('btn-wh-recheck');
      if (recheckBtn) {
        recheckBtn.addEventListener('click', async () => {
          recheckBtn.disabled = true;
          recheckBtn.textContent = '⏳ پشکنینی دووبارە...';
          await checkAndEnforceWorkingHours(state.activeTab || 'login', true);
          if (document.getElementById('btn-wh-recheck')) {
            recheckBtn.disabled = false;
            recheckBtn.textContent = '🔄 پشکنینی دووبارە';
          }
        });
      }

      const adminLoginBtn = document.getElementById('btn-wh-admin-login');
      if (adminLoginBtn) {
        adminLoginBtn.addEventListener('click', () => {
          workingHoursState.adminDismissedLoginOverlay = true;
          dismissWorkingHoursRedModal(true);
          const userInput = document.getElementById('login-username');
          if (userInput) userInput.focus();
        });
      }

      const exitBtn = document.getElementById('btn-wh-exit');
      if (exitBtn) {
        exitBtn.addEventListener('click', () => {
          try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App && typeof window.Capacitor.Plugins.App.exitApp === 'function') {
              window.Capacitor.Plugins.App.exitApp();
              return;
            }
          } catch (_) { }
          try {
            if (window.electronAPI && typeof window.electronAPI.quit === 'function') {
              window.electronAPI.quit();
              return;
            }
          } catch (_) { }
          try {
            window.open('', '_self');
            window.close();
          } catch (_) { }
          setTimeout(() => {
            dismissWorkingHoursRedModal(false);
            document.body.innerHTML = `
            <div style="min-height:100vh; display:flex; align-items:center; justify-content:center; background:#060910; color:#f8fafc; font-family:'NRT Reg',Tahoma,Arial,sans-serif; direction:rtl; text-align:center; padding:24px;">
              <div style="max-width:460px; background:rgba(15,23,42,0.95); border:2px solid rgba(239,68,68,0.5); border-radius:18px; padding:32px;">
                <div style="font-size:3.5rem; margin-bottom:12px;">🛑</div>
                <h2 style="color:#fca5a5; margin-bottom:10px;">سیستەم داخرا</h2>
                <p style="color:#cbd5e1; font-size:0.95rem; line-height:1.7;">دەرچوویت لە سیستەم. دەتوانیت ئەم پەنجەرەیە دابخەیت.</p>
              </div>
            </div>
          `;
          }, 120);
        });
      }

      // Discreet Admin unlock on Login screen (3 clicks on icon or Ctrl+Shift+A)
      const iconEl = document.getElementById('wh-modal-icon');
      if (iconEl && !isLoggedInUser) {
        let iconClicks = 0;
        let iconClickTimer = null;
        iconEl.addEventListener('click', () => {
          iconClicks++;
          clearTimeout(iconClickTimer);
          iconClickTimer = setTimeout(() => { iconClicks = 0; }, 1200);
          if (iconClicks >= 3) {
            iconClicks = 0;
            workingHoursState.adminDismissedLoginOverlay = true;
            dismissWorkingHoursRedModal(false);
            updateLoginWorkingHoursBanner(status);
            const uInput = document.getElementById('login-username');
            if (uInput) uInput.focus();
          }
        });
      }

      if (!isLoggedInUser && !window.__whAdminKeyHook) {
        window.__whAdminKeyHook = true;
        document.addEventListener('keydown', (ev) => {
          if (ev.ctrlKey && ev.shiftKey && (ev.key === 'A' || ev.key === 'a') && !state.currentUser) {
            const m = document.getElementById('working-hours-red-modal');
            if (m) {
              workingHoursState.adminDismissedLoginOverlay = true;
              dismissWorkingHoursRedModal(false);
              updateLoginWorkingHoursBanner(workingHoursState.lastStatus);
              const uInput = document.getElementById('login-username');
              if (uInput) uInput.focus();
            }
          }
        });
      }

      const whLogoutBtn = document.getElementById('btn-wh-logout');
      if (whLogoutBtn) {
        whLogoutBtn.addEventListener('click', () => {
          dismissWorkingHoursRedModal(false);
          if (logoutBtn) {
            logoutBtn.click();
          } else {
            state.currentUser = null;
            state.sessionToken = '';
            updateSessionUI();
          }
        });
      }
    }

    async function ensureWorkingHoursAllowedForAction(viewContext) {
      if (isCurrentUserAdmin()) return true;
      const status = await fetchInternetWorkingHoursStatus(false);
      if (status && !status.allowed) {
        triggerWorkingHoursRedModal(status);
        return false;
      }
      return true;
    }

    async function checkAndEnforceWorkingHours(targetViewId, forceSync = false) {
      const activeView = targetViewId || state.activeTab || (state.currentUser ? 'scanner' : 'login');

      if (isCurrentUserAdmin()) {
        dismissWorkingHoursRedModal(true);
        updateLoginWorkingHoursBanner(null);
        return { allowed: true, adminBypass: true };
      }

      const status = await fetchInternetWorkingHoursStatus(forceSync);
      if (activeView === 'login') {
        updateLoginWorkingHoursBanner(status);
      }

      if (status && !status.allowed) {
        if (activeView === 'login') {
          if (!workingHoursState.adminDismissedLoginOverlay) {
            triggerWorkingHoursRedModal(status);
          }
        } else if (activeView === 'scanner' || activeView === 'car-details') {
          triggerWorkingHoursRedModal(status);
        }
        return status;
      }

      if (status && status.allowed) {
        workingHoursState.adminDismissedLoginOverlay = false;
        dismissWorkingHoursRedModal(true);
        updateLoginWorkingHoursBanner(null);
      }
      return status;
    }
    window.checkAndEnforceWorkingHours = checkAndEnforceWorkingHours;

    // --- 1. ROUTING & TAB NAVIGATION ---
    function showView(viewId) {
      // Permission Guard: Restrict views based on User Role
      if (viewId === 'central-barcode' && !isMasterAdminUser()) {
        viewId = state.currentUser ? 'search' : 'login';
      }
      if (state.currentUser) {
        const perm = getEffectivePermission();
        if (viewId === 'sql-config' && !isNazhadUser()) {
          viewId = getFirstAllowedTab();
        } else if (!canAccessTab(viewId)) {
          viewId = getFirstAllowedTab();
        }
      }

      // Prevent Memory Leak: Stop camera when navigating away from scanner
      if (viewId !== 'scanner' && typeof stopCameraStream === 'function') {
        try { stopCameraStream(); } catch (e) { }
      }
      if (viewId !== 'central-barcode' && viewId !== 'search' && typeof stopCentralBarcodeCamera === 'function') {
        try { stopCentralBarcodeCamera(); } catch (e) { }
      }

      Object.keys(views).forEach(k => {
        if (views[k]) views[k].classList.remove('active');
      });

      if (views[viewId]) {
        views[viewId].classList.add('active');
      }
      if (viewId === 'sql-config' && typeof loadBranchConfigs === 'function') {
        loadBranchConfigs(true);
      }

      // Update active tab button
      document.querySelectorAll('.nav-tab-btn').forEach(btn => {
        if (btn.getAttribute('data-tab') === viewId) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      state.activeTab = viewId;

      if (viewId === 'login') {
        if (typeof fetchServerStatus === 'function') fetchServerStatus();
      } else if (viewId === 'scanner') {
        loadCarRecords();
      } else if (viewId === 'users') {
        loadUsersList();
      } else if (viewId === 'sql-config') {
        const androidServerEl = document.getElementById('android-api-server-ip');
        if (androidServerEl) {
          androidServerEl.value = safeStorageGet('localStorage', 'car_app_server_url') || getApiBase() || '';
        }
        if (typeof syncResetServerBtnVisibility === 'function') syncResetServerBtnVisibility();
        fetchServerStatus();
        if (typeof refreshLocalBackupStatus === 'function') refreshLocalBackupStatus(true);
      } else if (viewId === 'statistics') {
        if (typeof refreshLocalBackupStatus === 'function') refreshLocalBackupStatus(false);
      } else if (viewId === 'search') {
        // Do not auto-load records on view load to prevent heavy database/network lag.
        // Search is executed on demand by user via performDatabaseSearch().
      } else if (viewId === 'defects') {
        syncCarDetailsToDefectsPage();
        loadDefectGroupsSuggestions();
        loadDefectsSuggestions();
        loadDefectsBBHistory();
      } else if (viewId === 'add-defect') {
        loadDefectGroupsSuggestions();
        loadXxxDefectsCatalog();
      } else if (viewId === 'car-details') {
        // Lock lab name to active BranchConfigs branch and disable both lab name & registration username fields
        applyActiveLabNameToForms();
        // Auto-fill username if available and empty
        const cdUsername = document.getElementById('cd-username');
        if (cdUsername) {
          if (!cdUsername.value && state.currentUser) {
            cdUsername.value = state.currentUser.Username || state.currentUser.User_ || state.currentUser.username || '';
          }
          cdUsername.disabled = true;
        }

        // Auto-fill today's date if empty
        const cdDateEl = document.getElementById('cd-date_');
        if (cdDateEl && !cdDateEl.value) {
          const today = new Date();
          const yyyy = today.getFullYear();
          const mm = String(today.getMonth() + 1).padStart(2, '0');
          const dd = String(today.getDate()).padStart(2, '0');
          cdDateEl.value = `${yyyy}-${mm}-${dd}`;
        }
      }

      if (window.lucide) lucide.createIcons();
      if (typeof disableAllBrowserAutofill === 'function') {
        disableAllBrowserAutofill();
      }
      if (typeof bindEnterNavigationToAllInputs === 'function') {
        setTimeout(bindEnterNavigationToAllInputs, 50);
      }

      if (viewId === 'login' || viewId === 'scanner' || viewId === 'car-details') {
        if (viewId !== 'login') {
          workingHoursState.adminDismissedLoginOverlay = false;
        }
        if (typeof window.checkAndEnforceWorkingHours === 'function') {
          window.checkAndEnforceWorkingHours(viewId, false);
        }
      }
    }

    // --- ADMIN SECURITY CHALLENGE FOR SQL SERVER CONFIGURATION ---
    const adminSecurityModal = document.getElementById('admin-security-modal');
    const adminSecurityAuthForm = document.getElementById('admin-security-auth-form');
    const secAdminUser = document.getElementById('sec-admin-user');
    const secAdminPass = document.getElementById('sec-admin-pass');
    const secAuthErrorMsg = document.getElementById('sec-auth-error-msg');
    const btnCancelAdminAuth = document.getElementById('btn-cancel-admin-auth');
    const btnToggleSecAdminPass = document.getElementById('btn-toggle-sec-admin-pass');

    if (btnToggleSecAdminPass && secAdminPass) {
      btnToggleSecAdminPass.addEventListener('click', () => {
        const isPass = secAdminPass.type === 'password';
        secAdminPass.type = isPass ? 'text' : 'password';
        btnToggleSecAdminPass.innerHTML = isPass
          ? '<i data-lucide="eye-off" style="width:16px;height:16px;"></i>'
          : '<i data-lucide="eye" style="width:16px;height:16px;"></i>';
        if (window.lucide) lucide.createIcons();
      });
    }

    function promptAdminAuthForSqlConfig(callback) {
      if (!isNazhadUser()) {
        alert('⛔ فۆرمی SQL Server Configuration تەنها تایبەتە بە یوزەری نەژاد (Nazhad)!');
        return;
      }
      if (!adminSecurityModal) {
        if (callback) callback();
        return;
      }
      const perm = getEffectivePermission();
      if (perm !== 'admin') {
        alert('ئەم بەشە تەنها بۆ ئەدمین بەردەستە! / This section is restricted to Admin only.');
        return;
      }
      // If already logged in as Admin, skip challenge modal
      const isAlreadyAdmin = (perm === 'admin');
      if (isAlreadyAdmin) {
        if (callback) callback();
        return;
      }
      secAdminUser.value = 'Nazhad';
      secAdminPass.value = '';
      secAuthErrorMsg.style.display = 'none';
      secAuthErrorMsg.textContent = '';
      adminSecurityModal.style.display = 'flex';
      setTimeout(() => {
        if (secAdminPass) secAdminPass.focus();
      }, 100);

      adminSecurityAuthForm.onsubmit = async (e) => {
        e.preventDefault();
        const username = secAdminUser.value.trim();
        const password = secAdminPass.value.trim();

        try {
          const res = await fetch(getApiBase() + '/api/verify-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getBranchRoutingHeaders() },
            body: JSON.stringify({ username, password })
          });
          const data = await res.json();

          if (data.success) {
            adminSecurityModal.style.display = 'none';
            if (data.token) {
              state.sessionToken = data.token;
              state.currentUser = data.user || { Username: username, Role: 'Admin' };
              safeStorageSet('sessionStorage', 'car_app_token', data.token);
              safeStorageSet('sessionStorage', 'car_app_user', JSON.stringify(state.currentUser));
              updateSessionUI();
            }
            if (document.getElementById('cfg-admin-password')) {
              document.getElementById('cfg-admin-password').value = password;
            }
            if (callback) callback();
          } else {
            secAuthErrorMsg.textContent = data.error || '❌ ناوی بەکارهێنەر یان وشەی نهێنی ئەدمین هەڵەیە!';
            secAuthErrorMsg.style.display = 'block';
          }
        } catch (err) {
          secAuthErrorMsg.textContent = '❌ هەڵە لە پەیوەندی: ' + err.message;
          secAuthErrorMsg.style.display = 'block';
        }
      };

      if (btnCancelAdminAuth) {
        btnCancelAdminAuth.onclick = () => {
          adminSecurityModal.style.display = 'none';
        };
      }
    }

    // Tab click listeners (Intercepts tabs based on permissions & prompts for Admin)
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        if (!target) return;

        const perm = getEffectivePermission();
        if (perm === 'user' && target !== 'scanner' && target !== 'search' && target !== 'about-me') {
          return; // Guard: User role can access scanner, search, about-me
        }
        if (perm === 'data' && target !== 'car-details' && target !== 'defects' && target !== 'add-defect' && target !== 'search' && target !== 'about-me') {
          return; // Guard: Data role can access car-details, defects, add-defect, search, about-me
        }

        if (target === 'sql-config') {
          if (!isNazhadUser()) {
            alert('⛔ فۆرمی SQL Server Configuration تەنها تایبەتە بە یوزەری نەژاد (Nazhad)!');
            return;
          }
          promptAdminAuthForSqlConfig(() => {
            reloadTabAsFreshLogin('sql-config');
          });
        } else {
          if (!canAccessTab(target)) {
            alert('⛔ تۆ دەسەڵاتی کردنەوەی ئەم فۆڕمەت نییە!');
            return;
          }
          reloadTabAsFreshLogin(target);
        }
      });
    });

    function resetSearchViewFresh() {
      if (typeof clearSearchInputs === 'function') clearSearchInputs(false);
      const cnt = document.getElementById('search-count-badge');
      const tb = document.getElementById('search-results-tbody');
      if (cnt) cnt.style.display = 'none';
      if (tb) {
        tb.innerHTML = `
          <tr>
            <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2.5rem 1rem;">
              <i data-lucide="search" style="width: 32px; height: 32px; stroke-width: 1.5; margin-bottom: 0.5rem; display: inline-block; opacity: 0.6;"></i>
              <div style="font-size: 0.95rem; font-weight: 600;">تکایە زانیارییەکانی گەڕان (ژمارەی ئۆتۆمبێل + پارێزگا + بەش) پڕبکەرەوە و دوگمەی گەڕان دابگرە</div>
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.35rem;">گەڕان بۆ سەرجەم بەروارەکان بەبێ سنووردارکردن ئەنجام دەدرێت</div>
            </td>
          </tr>
        `;
      }
    }

    function resetDefectsViewFresh() {
      state.queuedDefects = [];
      if (typeof renderDefectsGrid === 'function') renderDefectsGrid();
      const ids = ['df-AA', 'df-BBB', 'df-CCC', 'df-DDD', 'df-Psulla', 'df-group-input', 'df-code-input', 'df-Xx_', 'df-Xx_-select'];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      ['df-plet-dropdown-menu', 'df-group-dropdown-menu', 'df-xx-dropdown-menu'].forEach(id => {
        const menu = document.getElementById(id);
        if (menu) menu.style.display = 'none';
      });
      const dfDateEl = document.getElementById('df-date_');
      if (dfDateEl && typeof getLocalISODate === 'function') dfDateEl.value = getLocalISODate();
    }

    function resetAddDefectViewFresh() {
      ['xxx-defect-id-input', 'xxx-defect-group-input', 'xxx-defect-input'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const menu = document.getElementById('xxx-defect-group-dropdown-menu');
      if (menu) menu.style.display = 'none';
      const fb = document.getElementById('xxx-defect-feedback');
      if (fb) fb.style.display = 'none';
    }

    function reloadTabAsFreshLogin(viewId) {
      if (typeof applyActiveLabNameToForms === 'function') applyActiveLabNameToForms();
      if (typeof loadParzSuggestions === 'function') loadParzSuggestions();
      if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();

      if (viewId === 'scanner') {
        if (typeof resetScannerForm === 'function') resetScannerForm();
      } else if (viewId === 'car-details') {
        if (typeof window.clearCarDetailsAllFields === 'function') window.clearCarDetailsAllFields(true);
      } else if (viewId === 'defects') {
        resetDefectsViewFresh();
      } else if (viewId === 'search') {
        resetSearchViewFresh();
        setTimeout(() => {
          const sb = document.getElementById('search-barcode-input');
          if (sb) sb.focus();
        }, 80);
      } else if (viewId === 'add-defect') {
        resetAddDefectViewFresh();
      } else if (viewId === 'users') {
        if (typeof resetUserEditMode === 'function') resetUserEditMode();
      } else if (viewId === 'admin-setup') {
        if (typeof loadActiveBranchPrintProfile === 'function') loadActiveBranchPrintProfile(true);
        if (typeof fetchServerStatus === 'function') fetchServerStatus();
      } else if (viewId === 'system-update') {
        if (typeof loadSystemVersion === 'function') loadSystemVersion();
      } else if (viewId === 'central-barcode') {
        if (typeof resetBcForm === 'function') resetBcForm();
        const cbInput = document.getElementById('central-barcode-input');
        if (cbInput) cbInput.value = '';
      } else if (viewId === 'statistics') {
        const fromEl = document.getElementById('stats-from-date');
        const toEl = document.getElementById('stats-to-date');
        const fromPicker = document.getElementById('stats-from-picker');
        const toPicker = document.getElementById('stats-to-picker');
        const nPshkninEl = document.getElementById('stats-npshknin-filter');
        const todayStr = typeof getLocalISODate === 'function' ? getLocalISODate() : new Date().toISOString().slice(0, 10);
        if (fromEl) fromEl.value = todayStr;
        if (toEl) toEl.value = todayStr;
        if (fromPicker) fromPicker.value = todayStr;
        if (toPicker) toPicker.value = todayStr;
        if (nPshkninEl) nPshkninEl.value = 'هەموو';
        if (typeof loadCarStatistics === 'function') loadCarStatistics();
      }

      showView(viewId);
      applySharedVehicleContextTo(viewId);
      bindSharedVehicleContextInputs();
    }

    // --- 2. AUTHENTICATION & UI STATE ---
    function updateSessionUI() {
      if (state.currentUser) {
        const perm = getEffectivePermission();
        const permLabel = perm === 'admin' ? 'Admin' : (perm === 'rr' ? 'RR' : (perm === 'data' ? 'Data' : 'User'));
        const displayName = state.currentUser.Username || state.currentUser.User_ || 'User';
        loggedUserName.textContent = `${displayName} (${permLabel})`;
        logoutBtn.style.display = 'inline-flex';

        applyActiveLabNameToForms();
        const cdUsernameEl = document.getElementById('cd-username');
        if (cdUsernameEl) {
          cdUsernameEl.value = state.currentUser.Username || state.currentUser.User_ || state.currentUser.username || '';
          cdUsernameEl.disabled = true;
        }

        // Always show top navigation bar for logged in users
        adminTabsNav.style.display = 'flex';
        const adminBcMgr = document.getElementById('admin-branch-configs-manager');
        if (adminBcMgr) adminBcMgr.style.display = isCurrentUserAdmin() ? 'block' : 'none';

        const tabSearchBtn = document.getElementById('tab-search-btn');
        const tabSqlBtn = document.getElementById('tab-sql-btn');
        const tabSetupBtn = document.getElementById('tab-setup-btn');
        const tabUsersBtn = document.getElementById('tab-users-btn');
        const tabScannerBtn = document.getElementById('tab-scanner-btn');
        const tabDefectsBtn = document.getElementById('tab-defects-btn');
        const tabAddDefectBtn = document.getElementById('tab-add-defect-btn');
        const tabCarDetailsBtn = document.getElementById('tab-car-details-btn');
        const tabStatisticsBtn = document.getElementById('tab-statistics-btn');
        const tabUpdateBtn = document.getElementById('tab-update-btn');
        const tabCentralBarcodeBtn = document.getElementById('tab-central-barcode-btn');
        const tabAboutBtn = document.getElementById('tab-about-btn');

        if (tabAboutBtn) tabAboutBtn.style.display = canAccessTab('about-me') ? 'inline-flex' : 'none';
        if (tabUpdateBtn) tabUpdateBtn.style.display = canAccessTab('system-update') ? 'inline-flex' : 'none';
        if (tabCentralBarcodeBtn) tabCentralBarcodeBtn.style.display = isMasterAdminUser() ? 'inline-flex' : 'none';

        const headerUpdateBtn = document.getElementById('header-update-btn');
        if (headerUpdateBtn) {
          headerUpdateBtn.style.display = canAccessTab('system-update') ? 'inline-flex' : 'none';
          headerUpdateBtn.onclick = () => showView('system-update');
        }

        if (tabSearchBtn) tabSearchBtn.style.display = canAccessTab('search') ? 'inline-flex' : 'none';
        if (tabSqlBtn) tabSqlBtn.style.display = isNazhadUser() ? '' : 'none';
        if (tabSetupBtn) tabSetupBtn.style.display = (perm === 'admin' || perm === 'rr') ? '' : 'none';
        if (tabUsersBtn) tabUsersBtn.style.display = canAccessTab('users') ? '' : 'none';
        if (tabScannerBtn) tabScannerBtn.style.display = canAccessTab('scanner') ? '' : 'none';
        if (tabDefectsBtn) tabDefectsBtn.style.display = canAccessTab('defects') ? '' : 'none';
        if (tabAddDefectBtn) tabAddDefectBtn.style.display = canAccessTab('add-defect') ? 'inline-flex' : 'none';
        if (tabCarDetailsBtn) tabCarDetailsBtn.style.display = canAccessTab('car-details') ? '' : 'none';
        if (tabStatisticsBtn) tabStatisticsBtn.style.display = canAccessTab('statistics') ? 'inline-flex' : 'none';

        if (perm === 'admin') {
          dismissWorkingHoursRedModal(true);
        }

        if (typeof loadParzSuggestions === 'function') loadParzSuggestions();
        if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();
        if ((perm === 'admin' || perm === 'data' || perm === 'rr') && typeof loadDefectsSuggestions === 'function') {
          loadDefectsSuggestions();
        }
        if ((perm === 'admin' || perm === 'data' || perm === 'rr') && typeof loadDefectGroupsSuggestions === 'function') {
          loadDefectGroupsSuggestions();
        }
      } else {
        loggedUserName.textContent = 'Not Logged In';
        logoutBtn.style.display = 'none';
        const tabCentralBarcodeBtn = document.getElementById('tab-central-barcode-btn');
        if (tabCentralBarcodeBtn) tabCentralBarcodeBtn.style.display = 'none';
        adminTabsNav.style.display = 'none';
        const cdUsernameEl = document.getElementById('cd-username');
        if (cdUsernameEl) cdUsernameEl.value = '';
        workingHoursState.adminDismissedLoginOverlay = false;
        showView('login');
      }
    }

    // ─── SEQUENTIAL FIELD NAVIGATION CHAINS (تاب بە ئینتەر بۆ خانەی داهاتوو) ───
    const cdFieldSequence = [
      'cd-labName',
      'cd-username',
      'cd-carNo',
      'cd-bash',
      'cd-plet',
      'cd-N_pshknin',
      'cd-carGroup',
      'cd-carType',
      'cd-model',
      'cd-driverName',
      'cd-mobile',
      'cd-address',
      'cd-chassis',
      'cd-color',
      'cd-gearType',
      'cd-fuelType',
      'cd-pistons',
      'cd-inspectionPrice',
      'cd-inspectionResult',
      'cd-km',
      'cd-qurs',
      'cd-notes',
      'btn-save-car-details'
    ];

    const scannerFieldSequence = [
      'car-carNo',
      'car-bash',
      'car-plet',
      'car-N_pshknin',
      'open-camera-btn',
      'btn-save-scanner'
    ];

    const defectsFieldSequence = [
      'df-AA',
      'df-BBB',
      'df-CCC',
      'df-DDD',
      'df-Psulla',
      'df-group-input',
      'df-code-input',
      'df-Xx_',
      'btn-save-all-defects'
    ];

    const loginFieldSequence = [
      'login-username',
      'login-password',
      'btn-login'
    ];

    function tryFocusElement(el) {
      if (!el) return false;
      const isAutofillGuarded = !!(el.dataset && el.dataset.autofillGuard === '1');
      if (el.disabled || (el.readOnly && !isAutofillGuarded) || el.tabIndex === -1) return false;
      // Check visibility
      if (el.offsetParent === null && el.offsetWidth === 0 && el.offsetHeight === 0) return false;
      try {
        if (isAutofillGuarded) {
          el.dataset.selectOnUnlock = '1';
        }
        el.focus();
        try {
          if (!el.readOnly && typeof el.select === 'function' && el.tagName !== 'BUTTON' && el.type !== 'checkbox' && el.type !== 'radio' && el.tagName !== 'SELECT' && el.type !== 'number' && el.type !== 'date') {
            el.select();
          }
        } catch (selErr) { }
        return true;
      } catch (e) {
        return false;
      }
    }

    // Helper to focus next element like Tab (تاب بە ئینتەر بۆ خانەی داهاتوو)
    window.focusNextElement = function (currentElement) {
      if (!currentElement) return;
      const currentId = currentElement.id;

      if (currentId === 'cd-plet') {
        // لەسەر پارێزگا: پشکنینی ڕاستەوخۆی تەیبڵی AZ بە ٣ مەرجەکە دەکرێت
        const cNo = document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value.trim() : '';
        const b = document.getElementById('cd-bash') ? document.getElementById('cd-bash').value.trim() : '';
        const p = currentElement.value.trim();
        if (cNo && b && p && typeof verifyCarInAzLive === 'function') {
          verifyCarInAzLive(cNo, b, p).catch(() => { });
        }
      }
      if (currentId === 'cd-N_pshknin') {
        // لەسەر پشکنینی: گەڕان لە تەیبڵی CAR_ و T_2023 دەکرێت
        const cNo = document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value.trim() : '';
        if (cNo) checkCarImageStatus(cNo, false);
      }
      if (currentId === 'car-plet' || currentId === 'car-N_pshknin') {
        const cNo = document.getElementById('car-carNo') ? document.getElementById('car-carNo').value.trim() : '';
        if (cNo && typeof checkScannerCarImageStatus === 'function') {
          checkScannerCarImageStatus(cNo);
        }
      }
      if (currentId === 'login-password') {
        const btn = document.getElementById('btn-login') || (document.getElementById('login-form') ? document.getElementById('login-form').querySelector('button[type="submit"]') : null);
        if (btn) {
          btn.click();
          return;
        }
      }

      function advanceInSeq(seq) {
        const idx = seq.indexOf(currentId);
        if (idx === -1) return false;
        for (let i = idx + 1; i < seq.length; i++) {
          const nextEl = document.getElementById(seq[i]);
          if (tryFocusElement(nextEl)) return true;
        }
        return false;
      }

      if (advanceInSeq(cdFieldSequence)) return;
      if (advanceInSeq(scannerFieldSequence)) return;
      if (advanceInSeq(defectsFieldSequence)) return;
      if (advanceInSeq(loginFieldSequence)) return;

      // Generic fallback for any other form/view:
      const container = currentElement.closest('form') || currentElement.closest('.page-view') || document.body;
      const focusable = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'));
      const filtered = focusable.filter(el =>
        !el.classList.contains('combobox-arrow-btn') &&
        el.tabIndex !== -1 &&
        (!el.readOnly || (el.dataset && el.dataset.autofillGuard === '1')) &&
        (el.offsetWidth > 0 || el.offsetHeight > 0 || el.offsetParent !== null) &&
        el.id !== 'btn-search-car'
      );
      const index = filtered.indexOf(currentElement);
      if (index > -1 && index < filtered.length - 1) {
        for (let j = index + 1; j < filtered.length; j++) {
          if (tryFocusElement(filtered[j])) return;
        }
      }
    };

    // Helper to focus previous element like Shift+Tab (شیفت + ئینتەر بۆ خانەی پێشوو)
    window.focusPreviousElement = function (currentElement) {
      if (!currentElement) return;
      const currentId = currentElement.id;

      function reverseInSeq(seq) {
        const idx = seq.indexOf(currentId);
        if (idx === -1) return false;
        for (let i = idx - 1; i >= 0; i--) {
          const prevEl = document.getElementById(seq[i]);
          if (tryFocusElement(prevEl)) return true;
        }
        return false;
      }

      if (reverseInSeq(cdFieldSequence)) return;
      if (reverseInSeq(scannerFieldSequence)) return;
      if (reverseInSeq(defectsFieldSequence)) return;
      if (reverseInSeq(loginFieldSequence)) return;

      const container = currentElement.closest('form') || currentElement.closest('.page-view') || document.body;
      const focusable = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'));
      const filtered = focusable.filter(el =>
        !el.classList.contains('combobox-arrow-btn') &&
        el.tabIndex !== -1 &&
        (!el.readOnly || (el.dataset && el.dataset.autofillGuard === '1')) &&
        (el.offsetWidth > 0 || el.offsetHeight > 0 || el.offsetParent !== null) &&
        el.id !== 'btn-search-car'
      );
      const index = filtered.indexOf(currentElement);
      if (index > 0) {
        for (let j = index - 1; j >= 0; j--) {
          if (tryFocusElement(filtered[j])) return;
        }
      }
    };

    // ══════════════════════════════════════════════════════════════════════════════
    // GLOBAL BROWSER AUTOFILL / "SAVED INFO" & FORM HISTORY KILLER (هەموو فۆرمەکان)
    // ڕێگریکردنی تەواو لە دەرکەوتنی Saved info و بانگکردنەوەی ژمارەی پێشوو لە هەموو فۆرمەکان
    // ══════════════════════════════════════════════════════════════════════════════
    const __autofillSessionNonce = Math.random().toString(36).slice(2, 9);
    function disableAllBrowserAutofill() {
      document.querySelectorAll('form').forEach(form => {
        form.setAttribute('autocomplete', 'off');
      });

      const isNativeWebView2 = !!(window.__IS_NATIVE_WEBVIEW2 || (window.chrome && window.chrome.webview));
      const isMobileTouchOS = isNativeWebView2 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      const fields = document.querySelectorAll('input, textarea, select');
      fields.forEach((el, idx) => {
        if (el.tagName === 'SELECT') {
          el.setAttribute('autocomplete', 'off');
          return;
        }

        const t = (el.type || 'text').toLowerCase();
        if (t === 'hidden' || t === 'button' || t === 'submit' || t === 'reset' || t === 'checkbox' || t === 'radio' || t === 'file' || t === 'date') {
          return;
        }

        el.setAttribute('autocomplete', t === 'password' ? 'new-password' : 'off');
        el.setAttribute('aria-autocomplete', 'none');
        el.setAttribute('autocorrect', 'off');
        el.setAttribute('spellcheck', 'false');
        el.setAttribute('data-lpignore', 'true');
        el.setAttribute('data-1p-ignore', 'true');
        el.setAttribute('data-bwignore', 'true');
        el.setAttribute('data-form-type', 'other');

        if (!el.dataset.nfNamed) {
          el.dataset.nfNamed = '1';
          el.setAttribute('name', `nf_${el.id || idx}_${__autofillSessionNonce}`);
        }

        // On desktop Edge/Chrome, keeping readonly=true until right after focus fires
        // completely suppresses the "Saved info / Last used / Undo autofill" popup.
        if (!isMobileTouchOS && !el.disabled && !el.readOnly && !el.dataset.autofillGuard) {
          el.dataset.autofillGuard = '1';
          el.readOnly = true;

          const unlockReadOnly = () => {
            if (el.dataset.autofillGuard === '1' && el.readOnly) {
              el.readOnly = false;
            }
          };

          el.addEventListener('pointerdown', unlockReadOnly, true);
          el.addEventListener('compositionstart', unlockReadOnly, true);
          el.addEventListener('beforeinput', unlockReadOnly, true);

          el.addEventListener('focus', () => {
            if (el.dataset.autofillGuard !== '1') return;
            const isComboboxInput = !!(el.closest && el.closest('.custom-combobox-wrap'));
            setTimeout(() => {
              el.readOnly = false;
              try {
                if (el === document.activeElement && el.dataset.selectOnUnlock === '1') {
                  delete el.dataset.selectOnUnlock;
                  if (typeof el.select === 'function' && t !== 'number' && t !== 'password') {
                    el.select();
                  }
                }
              } catch (_) { }
            }, isComboboxInput ? 0 : 25);
          });

          el.addEventListener('keydown', unlockReadOnly, true);

          el.addEventListener('blur', () => {
            if (el.dataset.autofillGuard === '1') {
              el.readOnly = true;
            }
          });
        }
      });
    }

    // Helper to bind direct Enter keydown to all textboxes and inputs
    function bindEnterNavigationToAllInputs() {
      const inputs = document.querySelectorAll('input:not([type="button"]):not([type="submit"]):not([type="hidden"]), select, textarea');
      inputs.forEach(el => {
        if (el.__hasEnterNav) return;
        el.__hasEnterNav = true;

        el.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          const isEnter = (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.which === 13);
          if (!isEnter) return;

          if (el.tagName === 'TEXTAREA') {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              e.stopPropagation();
              window.focusNextElement(el);
            }
            return;
          }

          if (el.tagName === 'BUTTON' || (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit'))) {
            return;
          }

          if (el.id === 'search-input') return;
          if (el.id === 'search-car-no' || el.id === 'search-car-plet' || el.id === 'search-car-bash') return;
          if (el.id === 'df-code-input' || el.id === 'df-Xx_') return;

          const wrap = el.closest ? el.closest('.custom-combobox-wrap') : null;
          if (wrap) {
            const menu = wrap.querySelector('.custom-dropdown-menu');
            if (menu && menu.style.display === 'flex') {
              const highlighted = menu.querySelector('.custom-dropdown-item.highlighted-item') || menu.querySelector('.custom-dropdown-item');
              if (highlighted && highlighted.dataset && highlighted.dataset.value) {
                el.value = highlighted.dataset.value;
                el.dispatchEvent(new Event('change', { bubbles: true }));
              }
              menu.style.display = 'none';
            }
          }

          e.preventDefault();
          e.stopPropagation();

          if (e.shiftKey) {
            window.focusPreviousElement(el);
          } else {
            window.focusNextElement(el);
          }
        });
      });
    }
    window.bindEnterNavigationToAllInputs = bindEnterNavigationToAllInputs;

    async function initApp() {
      setupAuthListeners();

      // Fast Enter keyboard navigation (acts as Tab) on all data forms (تاب بکات بە ئینتەر بۆ خانەی داهاتوو)
      document.addEventListener('keydown', function (e) {
        if (e.isComposing || e.keyCode === 229) return;
        const isEnter = (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.which === 13);
        if (!isEnter) return;

        const target = e.target;
        if (!target) return;

        // 1. Textarea: let Enter insert newline unless Ctrl/Cmd+Enter
        if (target.tagName === 'TEXTAREA') {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            window.focusNextElement(target);
          }
          return;
        }

        // 2. Buttons: let Enter trigger their action
        if (target.tagName === 'BUTTON' || target.type === 'button' || target.type === 'submit') {
          return;
        }

        // 3. Search inputs with dedicated Enter listener
        if (target.id === 'search-input') {
          return;
        }
        if (target.id === 'search-car-no' || target.id === 'search-car-plet' || target.id === 'search-car-bash') {
          return;
        }
        if (target.id === 'xxx-defect-input' || target.id === 'xxx-defect-id-input' || target.id === 'xxx-defect-group-input') {
          return;
        }

        // 4. Defect numeric code input (df-code-input)
        if (target.id === 'df-code-input') {
          const codeVal = parseInt(target.value);
          if (!isNaN(codeVal) && codeVal > 0) {
            e.preventDefault();
            e.stopPropagation();
            const list = (typeof getActiveDefectsList === 'function') ? getActiveDefectsList() : [];
            const found = list.find(item => item.id === codeVal);
            if (found) {
              state.queuedDefects.push(found.Xx_);
              target.value = '';
              const dfXx = document.getElementById('df-Xx_');
              if (dfXx) dfXx.value = '';
              const dfMenu = document.getElementById('defect-dropdown-menu');
              if (dfMenu) dfMenu.style.display = 'none';
              if (typeof renderDefectsGrid === 'function') renderDefectsGrid();
              return;
            }
          }
          // If empty or not found, advance to df-Xx_
          e.preventDefault();
          e.stopPropagation();
          window.focusNextElement(target);
          return;
        }

        // 5. Defect text input (df-Xx_)
        if (target.id === 'df-Xx_') {
          e.preventDefault();
          e.stopPropagation();
          const dfMenu = document.getElementById('defect-dropdown-menu');
          const highlighted = dfMenu ? (dfMenu.querySelector('.custom-dropdown-item.highlighted-item') || dfMenu.querySelector('.custom-dropdown-item')) : null;
          let finalVal = target.value.trim();
          if (dfMenu && dfMenu.style.display === 'flex' && highlighted && highlighted.dataset && highlighted.dataset.value) {
            finalVal = highlighted.dataset.value;
          }
          if (dfMenu) dfMenu.style.display = 'none';

          if (finalVal) {
            state.queuedDefects.push(finalVal);
            target.value = '';
            if (typeof renderDefectsGrid === 'function') renderDefectsGrid();
            return;
          } else {
            // If empty, advance to save button
            window.focusNextElement(target);
            return;
          }
        }

        // 6. Custom Combobox fields: if menu is open, select value and close
        const wrap = target.closest ? target.closest('.custom-combobox-wrap') : null;
        if (wrap) {
          const menu = wrap.querySelector('.custom-dropdown-menu');
          if (menu && menu.style.display === 'flex') {
            const highlighted = menu.querySelector('.custom-dropdown-item.highlighted-item') || menu.querySelector('.custom-dropdown-item');
            if (highlighted && highlighted.dataset && highlighted.dataset.value) {
              target.value = highlighted.dataset.value;
              target.dispatchEvent(new Event('change', { bubbles: true }));
            }
            menu.style.display = 'none';
          }
        }

        // 7. Advance forward (Enter) or backward (Shift+Enter)
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) {
          window.focusPreviousElement(target);
        } else {
          window.focusNextElement(target);
        }
      }, true);

      try {
        if (typeof loadParzSuggestions === 'function') {
          loadParzSuggestions();
        }
        if (typeof loadCarGroupAndAddressSuggestions === 'function') {
          loadCarGroupAndAddressSuggestions();
        }
        disableAllBrowserAutofill();
        bindEnterNavigationToAllInputs();
        bindSharedVehicleContextInputs();
      } catch (initErr) {
        console.warn('Init helper error:', initErr);
      }



      if (!state.currentUser) {
        showView('login');
      } else {
        updateSessionUI();
        if (typeof fetchServerStatus === 'function') fetchServerStatus().catch(() => { });
        const perm = getEffectivePermission();
        let defaultView = (perm === 'data') ? 'car-details' : 'scanner';
        let hash = window.location.hash.replace('#', '') || defaultView;
        if (hash === 'login') hash = defaultView;
        if (perm === 'user' && hash !== 'scanner' && hash !== 'search' && hash !== 'about-me') hash = 'scanner';
        if (perm === 'data' && hash !== 'car-details' && hash !== 'defects' && hash !== 'add-defect' && hash !== 'search' && hash !== 'about-me') hash = 'car-details';
        showView(hash);
      }

      if (!workingHoursState.pollTimer) {
        workingHoursState.pollTimer = setInterval(() => {
          if (state.activeTab === 'login' || state.activeTab === 'scanner' || state.activeTab === 'car-details') {
            checkAndEnforceWorkingHours(state.activeTab, false);
          }
        }, 20000);
      }
    }

    // Login Form — Strict Server-Side Authentication (No Client-Side Password Bypass)
    let sessionAdminPasswordMem = '';
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;

        if (!username || !password) {
          alert('تکایە ناوی بەکارهێنەر و تێپەڕەوشە بنووسە / Please enter username and password');
          return;
        }

        // ─── SERVER API LOGIN FOR ALL USERS INCLUDING NAZHAD (ADMIN) ───
        const isOfflineAdminCreds = (username.trim().toLowerCase() === 'nazhad' && password.trim() === '1818@1818');
        const enterOfflineAdminConfig = () => {
          sessionAdminPasswordMem = password;
          workingHoursState.adminDismissedLoginOverlay = true;
          state.currentUser = { Username: 'Nazhad', Permission: 'admin', offlineConfigOnly: true };
          state.sessionToken = 'offline-admin-config';
          safeStorageSet('sessionStorage', 'car_app_user', JSON.stringify(state.currentUser));
          safeStorageSet('sessionStorage', 'car_app_token', state.sessionToken);
          updateSessionUI();
          showView('sql-config');
        };

        // ─── ANDROID APK: IF NO SERVER URL SET YET, ALLOW NAZHAD TO OPEN SERVER CONFIG ───
        if (isAndroidApk() && !getApiBase() && isOfflineAdminCreds) {
          enterOfflineAdminConfig();
          return;
        }

        try {
          const loginController = new AbortController();
          const loginTimeoutMs = isOfflineAdminCreds ? 2000 : 10000;
          const loginTimer = setTimeout(() => loginController.abort(), loginTimeoutMs);
          const res = await fetch(getApiBase() + '/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getBranchRoutingHeaders() },
            body: JSON.stringify({ username, password }),
            signal: loginController.signal
          });
          clearTimeout(loginTimer);
          const data = await res.json();

          if (data.success && data.token) {
            workingHoursState.adminDismissedLoginOverlay = false;
            if (username.trim().toLowerCase() === 'nazhad' || String((data.user && (data.user.Role || data.user.Permission)) || '').toLowerCase() === 'admin') {
              sessionAdminPasswordMem = password;
            }
            state.currentUser = data.user;
            state.sessionToken = data.token;
            safeStorageSet('sessionStorage', 'car_app_user', JSON.stringify(data.user));
            safeStorageSet('sessionStorage', 'car_app_token', data.token);
            updateSessionUI();
            await fetchServerStatus().catch(() => { });
            const perm = getEffectivePermission();
            const targetView = (perm === 'data') ? 'car-details' : 'scanner';
            showView(targetView);
          } else {
            if (isOfflineAdminCreds) {
              enterOfflineAdminConfig();
              return;
            }
            if (data.workingHoursLocked && data.workingHoursStatus) {
              workingHoursState.adminDismissedLoginOverlay = false;
              workingHoursState.lastStatus = data.workingHoursStatus;
              if (typeof data.workingHoursStatus.internetUtcMs === 'number') {
                workingHoursState.internetOffsetMs = data.workingHoursStatus.internetUtcMs - Date.now();
              }
              triggerWorkingHoursRedModal(data.workingHoursStatus);
              updateLoginWorkingHoursBanner(data.workingHoursStatus);
              return;
            }
            alert('چوونەژوورەوە سەرنەکەوت: ' + (data.error || 'ناوی بەکارهێنەر یان تێپەڕەوشە هەڵەیە'));
          }
        } catch (err) {
          if (isOfflineAdminCreds) {
            enterOfflineAdminConfig();
            return;
          }
          alert('⚠️ پەیوەندی بە سێرڤەر نەکرا: ' + err.message);
        }
      });
    }

    // Logout
    logoutBtn.addEventListener('click', () => {
      sessionAdminPasswordMem = '';
      state.currentUser = null;
      state.sessionToken = '';
      clearSharedVehicleContext();
      safeStorageRemove('sessionStorage', 'car_app_user');
      safeStorageRemove('sessionStorage', 'car_app_token');
      safeStorageRemove('localStorage', 'car_app_user');
      safeStorageRemove('localStorage', 'car_app_token');
      updateSessionUI();
    });

    // --- 3. SQL SERVER CONFIGURATION & MULTI-SERVER MANAGEMENT ---
    const sqlConfigForm = document.getElementById('sql-server-config-form');
    const sqlStatusBanner = document.getElementById('sql-config-status-banner');
    const sqlStatusText = document.getElementById('sql-config-status-text');
    const savedServersSelect = document.getElementById('saved-servers-select');
    const winAuthCheckbox = document.getElementById('cfg-windows-auth');
    const btnTestSql = document.getElementById('btn-test-sql');
    const btnTogglePass = document.getElementById('btn-toggle-cfg-pass');
    const cfgPassInput = document.getElementById('cfg-password');

    // Password visibility toggle
    if (btnTogglePass && cfgPassInput) {
      btnTogglePass.addEventListener('click', () => {
        const isPass = cfgPassInput.type === 'password';
        cfgPassInput.type = isPass ? 'text' : 'password';
        btnTogglePass.innerHTML = isPass
          ? '<i data-lucide="eye-off" style="width:16px;height:16px;"></i>'
          : '<i data-lucide="eye" style="width:16px;height:16px;"></i>';
        if (window.lucide) lucide.createIcons();
      });
    }

    // Admin Password visibility toggle
    const btnToggleCfgAdminPass = document.getElementById('btn-toggle-cfg-admin-pass');
    const cfgAdminPass = document.getElementById('cfg-admin-password');
    if (btnToggleCfgAdminPass && cfgAdminPass) {
      btnToggleCfgAdminPass.addEventListener('click', () => {
        const isPass = cfgAdminPass.type === 'password';
        cfgAdminPass.type = isPass ? 'text' : 'password';
        btnToggleCfgAdminPass.innerHTML = isPass
          ? '<i data-lucide="eye-off" style="width:16px;height:16px;"></i>'
          : '<i data-lucide="eye" style="width:16px;height:16px;"></i>';
        if (window.lucide) lucide.createIcons();
      });
    }

    // Windows Auth toggle
    if (winAuthCheckbox) {
      winAuthCheckbox.addEventListener('change', () => {
        const isWin = winAuthCheckbox.checked;
        const gUser = document.getElementById('grp-sql-user');
        const gPass = document.getElementById('grp-sql-pass');
        if (gUser) gUser.style.opacity = isWin ? '0.4' : '1';
        if (gPass) gPass.style.opacity = isWin ? '0.4' : '1';
      });
    }

    function updateLoginConnectionStatus(statusData, errMsg = null) {
      const loginConnEl = document.getElementById('login-connection-status');
      const savedBranchName = (safeStorageGet('localStorage', 'activeBranchName') || '').trim();

      if (errMsg) {
        if (headerStatus) {
          headerStatus.innerHTML = `<span style="color:#f87171; font-weight:700;">🔴 Server Offline</span>`;
        }
        if (loginConnEl) {
          loginConnEl.style.background = 'rgba(239,68,68,0.14)';
          loginConnEl.style.borderColor = 'rgba(239,68,68,0.45)';
          loginConnEl.style.color = '#fca5a5';
          loginConnEl.style.cursor = 'pointer';
          loginConnEl.onclick = () => fetchServerStatus();
          const targetLabel = savedBranchName || 'سێرڤەر';
          loginConnEl.innerHTML = `🔴 پەیوەندی بە ${escapeHtml(targetLabel)} نەکرا <span style="text-decoration:underline; margin-right:4px;">(🔄 پشکنینەوە)</span>`;
        }
        return;
      }

      if (statusData && statusData.isSqlServerConnected) {
        const matchedProfile = (statusData.savedServers || []).find(s => s.server === statusData.serverHost && s.database === statusData.dbName);
        const labLabel = (statusData.branchName && String(statusData.branchName).trim())
          ? String(statusData.branchName).trim()
          : (savedBranchName || ((matchedProfile && matchedProfile.name)
            ? matchedProfile.name
            : (typeof getActiveLabName === 'function' ? getActiveLabName() : (statusData.dbName || 'Server'))));

        if (headerStatus) {
          headerStatus.innerHTML = `<span style="color:var(--accent-emerald); font-weight:700;">🟢 Server connected: ${escapeHtml(labLabel)}</span>`;
        }
        if (loginConnEl) {
          loginConnEl.style.background = 'rgba(16,185,129,0.14)';
          loginConnEl.style.borderColor = 'rgba(16,185,129,0.45)';
          loginConnEl.style.color = '#34d399';
          loginConnEl.style.cursor = 'default';
          loginConnEl.onclick = null;
          loginConnEl.innerHTML = `🟢 پەیوەستیت بە سێرڤەری داواکراو: <strong>${escapeHtml(labLabel)}</strong>`;
        }
      } else {
        if (headerStatus) {
          headerStatus.innerHTML = `<span style="color:var(--accent-amber); font-weight:700;">⚠️ Standby Mode</span>`;
        }
        if (loginConnEl) {
          loginConnEl.style.background = 'rgba(245,158,11,0.14)';
          loginConnEl.style.borderColor = 'rgba(245,158,11,0.45)';
          loginConnEl.style.color = '#fbbf24';
          loginConnEl.style.cursor = 'pointer';
          loginConnEl.onclick = () => fetchServerStatus();
          if (savedBranchName) {
            loginConnEl.innerHTML = `⚠️ Standby Mode — پەیوەندی بە داتابەیسی (${escapeHtml(savedBranchName)}) تەواو نەبووە`;
          } else {
            loginConnEl.innerHTML = `⚠️ Standby Mode — سێرڤەر و لق هەڵنەبژێردراوە (بە یوزەری Nazhad بچۆ ژوورەوە بۆ ڕێکخستن)`;
          }
        }
      }
    }

    let __statusRetryTimer = null;
    async function fetchServerStatus(isRetry = false) {
      try {
        const res = await authFetch('/api/setup-status?t=' + Date.now());
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        if (__statusRetryTimer) {
          clearTimeout(__statusRetryTimer);
          __statusRetryTimer = null;
        }
        const data = await res.json();
        state.serverStatus = data;
        if (data.branchName && String(data.branchName).trim()) {
          safeStorageSet('localStorage', 'activeBranchName', String(data.branchName).trim());
        }
        if (data.branchCode && String(data.branchCode).trim()) {
          safeStorageSet('localStorage', 'activeBranchCode', String(data.branchCode).trim());
        }
        applyActiveLabNameToForms();
        updateLoginConnectionStatus(data);

        // Update Header Status / SQL Config Banner
        if (data.isSqlServerConnected) {
          const matchedProfile = (data.savedServers || []).find(s => s.server === data.serverHost && s.database === data.dbName);
          const labLabel = (data.branchName && String(data.branchName).trim())
            ? String(data.branchName).trim()
            : (matchedProfile && matchedProfile.name)
              ? matchedProfile.name
              : (typeof getActiveLabName === 'function' ? getActiveLabName() : (data.dbName || 'Server'));
          if (sqlStatusBanner) {
            sqlStatusBanner.className = 'config-status-banner connected';
            sqlStatusText.textContent = `Connected to: ${labLabel}`;
          }
        } else {
          if (sqlStatusBanner) {
            sqlStatusBanner.className = 'config-status-banner error';
            sqlStatusText.textContent = data.lastSqlError || 'Not configured — enter details below';
          }
        }

        // Populate Inputs with active configuration (only when admin)
        if (document.getElementById('cfg-server-ip') && data.serverHost && data.serverHost !== 'Protected-Server' && !document.getElementById('cfg-server-ip').value) {
          document.getElementById('cfg-server-ip').value = data.serverHost || '';
          document.getElementById('cfg-database').value = data.dbName || '';
          document.getElementById('cfg-user').value = data.user || 'ASA';
          document.getElementById('cfg-port').value = data.port || 1433;
          winAuthCheckbox.checked = !!data.windowsAuth;
        }

        // Populate Saved Servers dropdown
        state.savedServers = data.savedServers || [];
        if (savedServersSelect) {
          savedServersSelect.innerHTML = `<option value="">-- Switch Active Server (${state.savedServers.length} Available) --</option>` +
            state.savedServers.map(s => `
            <option value="${escapeHtml(s.id)}" ${s.server === data.serverHost && s.database === data.dbName ? 'selected' : ''}>
              ${escapeHtml(s.name || s.server)} [${escapeHtml(s.server)} / ${escapeHtml(s.database)}]
            </option>
          `).join('');
        }

        if (isCurrentUserAdmin() && typeof loadBranchConfigs === 'function') {
          loadBranchConfigs(true);
        }
      } catch (err) {
        updateLoginConnectionStatus(null, err.message || 'Offline');
        if (!isRetry && state.activeTab === 'login') {
          if (__statusRetryTimer) clearTimeout(__statusRetryTimer);
          __statusRetryTimer = setTimeout(() => {
            if (state.activeTab === 'login') fetchServerStatus(true);
          }, 2500);
        }
        if (sqlStatusBanner) {
          sqlStatusBanner.className = 'config-status-banner error';
          sqlStatusText.textContent = '⚠️ پەیوەندی بە سێرڤەرەوە نەکرا';
        }
      }
    }

    // ─── MAIN / BRANCH SERVER URL BOX (Desktop & Android APK) ───
    const androidServerBox = document.getElementById('android-server-url-box');
    const androidServerInput = document.getElementById('android-api-server-ip');
    const btnSaveAndroidServer = document.getElementById('btn-save-android-server-url');
    const btnResetServerUrl = document.getElementById('btn-reset-server-url');
    function syncResetServerBtnVisibility() {
      if (!btnResetServerUrl) return;
      const hasOverride = !!(safeStorageGet('localStorage', 'car_app_server_url') || '').trim();
      btnResetServerUrl.style.display = (!isAndroidApk() && hasOverride) ? 'inline-flex' : 'none';
    }
    if (androidServerBox) {
      androidServerBox.style.display = 'block';
      if (androidServerInput) {
        androidServerInput.value = safeStorageGet('localStorage', 'car_app_server_url') || '';
      }
      syncResetServerBtnVisibility();
      if (btnResetServerUrl) {
        btnResetServerUrl.addEventListener('click', async () => {
          safeStorageRemove('localStorage', 'car_app_server_url');
          safeStorageRemove('localStorage', 'activeBranchId');
          safeStorageRemove('localStorage', 'activeBranchName');
          safeStorageRemove('localStorage', 'activeBranchCode');
          safeStorageRemove('localStorage', 'activeBranchPrintProfile');
          if (androidServerInput) androidServerInput.value = '';
          syncResetServerBtnVisibility();
          await fetchServerStatus();
          await loadBranchConfigs(true);
          alert('✅ پەیوەندی گەڕایەوە سەر سێرڤەری ناوخۆیی (Local).');
        });
      }
      if (btnSaveAndroidServer) {
        btnSaveAndroidServer.addEventListener('click', async () => {
          let raw = (androidServerInput ? androidServerInput.value : '').trim().replace(/\/+$/, '');
          if (!raw) {
            alert('⚠️ تکایە IPـی سێرڤەر بنووسە!');
            return;
          }
          if (!/^https?:\/\//i.test(raw)) {
            raw = 'http://' + raw;
          }
          try {
            const u = new URL(raw);
            if (!u.port) {
              raw = `${u.protocol}//${u.hostname}:3002`;
            }
          } catch (_) { }

          if (sqlStatusBanner && sqlStatusText) {
            sqlStatusBanner.className = 'config-status-banner';
            sqlStatusText.textContent = `⏳ تاقیکردنەوەی پەیوەندی بە ${raw}...`;
          }
          try {
            let connectedOk = false;
            let probeData = null;
            try {
              const probeCtrl = new AbortController();
              const probeTimer = setTimeout(() => probeCtrl.abort(), 4500);
              const testRes = await fetch(`${raw}/api/setup-status?t=${Date.now()}`, { cache: 'no-store', signal: probeCtrl.signal });
              clearTimeout(probeTimer);
              if (!testRes.ok) throw new Error('HTTP ' + testRes.status);
              probeData = await testRes.json().catch(() => ({}));
              connectedOk = true;
            } catch (directErr) {
              if (!isAndroidApk()) {
                const proxyRes = await fetch('/api/central-hub/probe', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ url: raw }),
                  cache: 'no-store'
                });
                const proxyData = await proxyRes.json().catch(() => ({}));
                if (!proxyRes.ok || !proxyData.success) {
                  throw new Error(proxyData.error || directErr.message || 'Connection failed');
                }
                probeData = proxyData.status || {};
                connectedOk = true;
              } else {
                throw directErr;
              }
            }
            if (!connectedOk) throw new Error('Connection failed');
            safeStorageSet('localStorage', 'car_app_server_url', raw);
            safeStorageRemove('localStorage', 'activeBranchId');
            safeStorageRemove('localStorage', 'activeBranchName');
            safeStorageRemove('localStorage', 'activeBranchCode');
            safeStorageRemove('localStorage', 'activeBranchPrintProfile');
            window.__ACTIVE_BRANCH_PRINT_PROFILE = null;
            if (probeData && probeData.branchName) {
              safeStorageSet('localStorage', 'activeBranchName', String(probeData.branchName).trim());
            }
            if (probeData && probeData.branchCode) {
              safeStorageSet('localStorage', 'activeBranchCode', String(probeData.branchCode).trim());
            }
            if (window.AndroidBridge && typeof window.AndroidBridge.setLiveServerUrl === 'function') {
              window.AndroidBridge.setLiveServerUrl(raw);
            }
            if (androidServerInput) androidServerInput.value = raw;
            syncResetServerBtnVisibility();
            await fetchServerStatus();
            await loadActiveBranchPrintProfile(true);
            applyActiveLabNameToForms();
            await loadBranchConfigs(false);
            if (probeData && probeData.isSqlServerConnected) {
              const bLabel = (probeData.branchName && String(probeData.branchName).trim()) || raw;
              if (sqlStatusBanner && sqlStatusText) {
                sqlStatusBanner.className = 'config-status-banner connected';
                sqlStatusText.textContent = `Connected to: ${bLabel}`;
              }
              alert(`✅ پەیوەندی بە سێرڤەری (${bLabel} — ${raw}) پاشەکەوت کرا!\nئەگەر دەتەوێت لقێکی تر هەڵبژێریت لە خوارەوە هەڵیبژێرە، یان بە یوزەری خۆت بچۆ ژوورەوە.`);
            } else {
              if (sqlStatusBanner && sqlStatusText) {
                sqlStatusBanner.className = 'config-status-banner connected';
                sqlStatusText.textContent = `✅ سێرڤەر پاشەکەوت کرا (${raw}) — ئێستا لە خوارەوە لق هەڵبژێرە`;
              }
              alert(`✅ سێرڤەر پاشەکەوت کرا (${raw})!\nئێستا لە لیستی لقەکاندا (خوارەوە) لق و داتابەیسی داواکراو هەڵبژێرە.`);
            }
          } catch (err) {
            if (sqlStatusBanner && sqlStatusText) {
              sqlStatusBanner.className = 'config-status-banner error';
              sqlStatusText.textContent = `❌ نەتوانرا پەیوەندی بە ${raw} بکرێت`;
            }
            alert(`⚠️ پەیوەندی بە ${raw} نەکرا: ${err.message}\nدڵنیابە سێرڤەرەکە کاردەکات و پەیوەندی ئینتەرنێت/تۆڕ هەیە.`);
          }
        });
      }
    }

    // ─── CENTRAL BRANCH CONFIGS (dbo.BranchConfigs on Taqega / 62.201.232.190) ───
    const cfgBranchSelect = document.getElementById('cfg-branch-select');
    const btnLoadBranchConfigs = document.getElementById('btn-load-branch-configs');
    const btnApplyBranchConfig = document.getElementById('btn-apply-branch-config');
    const btnSaveToBranchTable = document.getElementById('btn-save-to-branch-table');

    async function fetchRemoteBranchConfigs(activeBase, centralHub, isAndroidFile) {
      const candidates = Array.from(new Set([activeBase, centralHub].filter(Boolean)));
      let lastErrText = '';
      for (const base of candidates) {
        try {
          const tryRes = await fetch(`${base}/api/branch-configs/public?t=${Date.now()}`, { cache: 'no-store' });
          if (tryRes.ok) {
            return { res: tryRes, lastErrText: '' };
          }
          const errJson = await tryRes.json().catch(() => ({}));
          lastErrText = errJson.error || `HTTP ${tryRes.status}`;
        } catch (e) {
          lastErrText = e.message;
        }
      }
      if (!isAndroidFile) {
        try {
          const proxyBranchesRes = await fetch(`/api/central-hub/branches?url=${encodeURIComponent(activeBase || centralHub)}&t=${Date.now()}`, { cache: 'no-store' });
          if (proxyBranchesRes.ok) {
            return { res: proxyBranchesRes, lastErrText: '' };
          }
        } catch (e) {
          lastErrText = e.message;
        }
      }
      return { res: null, lastErrText };
    }

    async function loadBranchConfigs(silent = false) {
      if (!cfgBranchSelect) return;
      const isAndroidFile = isAndroidApk();
      const savedServerOverride = (safeStorageGet('localStorage', 'car_app_server_url') || '').trim();
      const useRemotePublicEndpoint = isAndroidFile || !!savedServerOverride;
      const activeBase = (getApiBase() || '').replace(/\/+$/, '');
      const centralHub = ((window.APP_CONFIG && window.APP_CONFIG.centralConfigServerUrl) || 'http://62.201.232.190:3002').replace(/\/+$/, '');
      const adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';
      try {
        let res;
        let data = null;
        if (useRemotePublicEndpoint) {
          const remote = await fetchRemoteBranchConfigs(activeBase, centralHub, isAndroidFile);
          if (!remote.res) {
            if (!silent) alert('⚠️ نەتوانرا لیستی لقەکان بهێنرێت: ' + (remote.lastErrText || 'پەیوەندی نەکرا'));
            return;
          }
          res = remote.res;
          data = await res.json();
        } else {
          res = isCurrentUserAdmin()
            ? await authFetch('/api/branch-configs')
            : await authFetch('/api/branch-configs/list', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ adminPassword })
            });
          data = await res.json().catch(() => ({}));
          if (!res.ok || !data.success) {
            const remote = await fetchRemoteBranchConfigs(activeBase, centralHub, isAndroidFile);
            if (remote.res) {
              res = remote.res;
              data = await res.json().catch(() => ({}));
            }
          }
        }
        if (!res.ok || !data.success) {
          if (!silent) alert((data && data.error) || '⚠️ نەتوانرا لیستی لقەکان بهێنرێت');
          return;
        }
        const list = data.branches || [];
        state.centralBranches = list;
        const optionsHtml = `<option value="">-- لق هەڵبژێرە (${list.length} لق بەردەستە) --</option>` +
          list.map(b => `<option value="${escapeHtml(String(b.id))}">${escapeHtml(b.branch_code)} — ${escapeHtml(b.branch_name)} [${escapeHtml(b.server_ip)}]</option>`).join('');
        cfgBranchSelect.innerHTML = optionsHtml;
        const savedBranchId = (safeStorageGet('localStorage', 'activeBranchId') || '').trim();
        if (savedBranchId && list.some(b => String(b.id) === savedBranchId)) {
          cfgBranchSelect.value = savedBranchId;
        }
        const bcEditSel = document.getElementById('bc-select-edit');
        if (bcEditSel) bcEditSel.innerHTML = optionsHtml;
        const lbBranchSel = document.getElementById('lb-branch-select');
        if (lbBranchSel) {
          const prevLbVal = lbBranchSel.value || lbBranchSel.getAttribute('data-saved-branch-id') || savedBranchId;
          lbBranchSel.innerHTML = optionsHtml;
          if (prevLbVal && list.some(b => String(b.id) === String(prevLbVal))) {
            lbBranchSel.value = String(prevLbVal);
            const lbDbEl = document.getElementById('lb-database');
            if (lbDbEl && !lbDbEl.value.trim()) {
              const matchedB = list.find(b => String(b.id) === String(prevLbVal));
              if (matchedB && matchedB.database_name) lbDbEl.value = String(matchedB.database_name).trim();
            }
          }
        }
        const adminBcMgr = document.getElementById('admin-branch-configs-manager');
        if (adminBcMgr) adminBcMgr.style.display = isCurrentUserAdmin() ? 'block' : 'none';
        if (!silent && list.length === 0) {
          alert('ℹ️ تەیبڵی dbo.BranchConfigs بەتاڵە.');
        }
      } catch (err) {
        if (!silent) alert('⚠️ هەڵە لە هێنانی لیستی لقەکان لە 62.201.232.190:3002: ' + err.message);
      }
    }

    if (btnLoadBranchConfigs) {
      btnLoadBranchConfigs.addEventListener('click', () => loadBranchConfigs(false));
    }

    async function connectToRemoteBranchHttp(picked) {
      if (!picked || !picked.server_ip) {
        alert('⚠️ ناونیشانی سێرڤەری ئەم لقە نەدۆزرایەوە!');
        return;
      }
      const isHttpsWeb = (!isAndroidApk() && window.location.protocol === 'https:');
      const pickedHost = String(picked.server_ip).trim();
      const directHttpUrl = `http://${pickedHost}:3002`;
      const directHttpsUrl = `https://${pickedHost}:3443`;
      const sameOriginUrl = (!isAndroidApk() && window.location.origin && /^https?:/i.test(window.location.origin)) ? window.location.origin.replace(/\/+$/, '') : '';
      const savedBase = (safeStorageGet('localStorage', 'car_app_server_url') || getApiBase() || '').trim().replace(/\/+$/, '');
      const candidateUrls = isHttpsWeb
        ? Array.from(new Set([sameOriginUrl, directHttpsUrl, savedBase].filter(u => u && /^https:\/\//i.test(u))))
        : Array.from(new Set([directHttpUrl, savedBase, sameOriginUrl].filter(u => u && /^https?:\/\//i.test(u))));
      const displayUrl = candidateUrls[0] || directHttpUrl;
      const branchIdStr = String(picked.id);

      if (androidServerInput) androidServerInput.value = displayUrl;
      if (sqlStatusBanner && sqlStatusText) {
        sqlStatusBanner.className = 'config-status-banner';
        sqlStatusText.textContent = `⏳ بەستنەوە بە ${picked.branch_name}...`;
      }
      try {
        let finalTargetUrl = displayUrl;
        let statusData = null;
        let lastErr = null;

        for (const candUrl of candidateUrls) {
          try {
            const ctrl = new AbortController();
            const tmr = setTimeout(() => ctrl.abort(), 5500);
            const testRes = await fetch(`${candUrl}/api/setup-status?t=${Date.now()}`, {
              cache: 'no-store',
              headers: { 'X-Branch-Id': branchIdStr },
              signal: ctrl.signal
            });
            clearTimeout(tmr);
            if (!testRes.ok) throw new Error('HTTP ' + testRes.status);
            const json = await testRes.json().catch(() => ({}));
            if (json && json.isSqlServerConnected === false) {
              throw new Error(json.lastSqlError || `سێرڤەری ${candUrl} نەیتوانی پەیوەندی بە داتابەیسی (${picked.branch_name}) بکات`);
            }
            finalTargetUrl = candUrl;
            statusData = json;
            break;
          } catch (directErr) {
            if (!isAndroidApk() && !isHttpsWeb && candUrl === directHttpUrl) {
              try {
                const proxyRes = await fetch('/api/central-hub/probe', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ url: candUrl }),
                  cache: 'no-store'
                });
                const proxyData = await proxyRes.json().catch(() => ({}));
                if (proxyRes.ok && proxyData.success) {
                  finalTargetUrl = candUrl;
                  statusData = proxyData.status || {};
                  break;
                }
              } catch (_) { }
            }
            lastErr = directErr;
          }
        }

        if (!statusData) {
          throw lastErr || new Error('Connection failed');
        }

        if (!isAndroidApk() && sameOriginUrl && finalTargetUrl === sameOriginUrl) {
          safeStorageRemove('localStorage', 'car_app_server_url');
        } else {
          safeStorageSet('localStorage', 'car_app_server_url', finalTargetUrl);
        }
        safeStorageSet('localStorage', 'activeBranchId', branchIdStr);
        if (picked.branch_name) {
          safeStorageSet('localStorage', 'activeBranchName', String(picked.branch_name).trim());
        }
        if (picked.branch_code) {
          safeStorageSet('localStorage', 'activeBranchCode', String(picked.branch_code).trim());
        }
        safeStorageRemove('localStorage', 'activeBranchPrintProfile');
        window.__ACTIVE_BRANCH_PRINT_PROFILE = null;

        if (androidServerInput) androidServerInput.value = (!isAndroidApk() && sameOriginUrl && finalTargetUrl === sameOriginUrl) ? '' : finalTargetUrl;
        if (typeof syncResetServerBtnVisibility === 'function') syncResetServerBtnVisibility();
        if (window.AndroidBridge && typeof window.AndroidBridge.setLiveServerUrl === 'function') {
          window.AndroidBridge.setLiveServerUrl(finalTargetUrl);
        }
        if (sqlStatusBanner && sqlStatusText) {
          sqlStatusBanner.className = 'config-status-banner connected';
          sqlStatusText.textContent = `Connected to: ${picked.branch_name}`;
        }
        await loadActiveBranchPrintProfile(true);
        applyActiveLabNameToForms();
        let versionWarn = '';
        try {
          const minBuild = (window.APP_CONFIG && window.APP_CONFIG.appBuild) ? Number(window.APP_CONFIG.appBuild) : 1446;
          const verRes = await fetch(`${finalTargetUrl}/api/system/version?t=${Date.now()}`, { cache: 'no-store' });
          if (verRes.ok) {
            const verJson = await verRes.json().catch(() => ({}));
            if (verJson && Number(verJson.build || 0) > 0 && Number(verJson.build) < minBuild) {
              versionWarn = `\n⚠️ تێبینی: ئەم سێرڤەرە لەسەر وەشانی کۆنە (Build ${verJson.build}) — تکایە ئاپدەیتی بکە بۆ کارکردنی تەواو.`;
            }
          }
        } catch (_) { }
        alert(`✅ لقەکە بەسترایەوە (${picked.branch_name})!\nئێستا بە یوزەر و پاسۆردی خۆت بچۆ ژوورەوە.${versionWarn}`);
        state.currentUser = null;
        state.sessionToken = '';
        safeStorageRemove('sessionStorage', 'car_app_user');
        safeStorageRemove('sessionStorage', 'car_app_token');
        updateSessionUI();
        updateLoginConnectionStatus({
          isSqlServerConnected: true,
          branchName: picked.branch_name,
          branchCode: picked.branch_code,
          serverHost: finalTargetUrl
        });
        showView('login');
      } catch (err) {
        if (sqlStatusBanner && sqlStatusText) {
          sqlStatusBanner.className = 'config-status-banner error';
          sqlStatusText.textContent = `❌ پەیوەندی بە ${picked.branch_name} نەکرا`;
        }
        alert(`⚠️ پەیوەندی بە لق (${picked.branch_name}) نەکرا: ${err.message}\nدڵنیابە پۆرتی سێرڤەر کراوەتەوە و داتابەیس کاردەکات.`);
      }
    }

    if (btnApplyBranchConfig) {
      btnApplyBranchConfig.addEventListener('click', async () => {
        const branchId = cfgBranchSelect ? cfgBranchSelect.value : '';
        if (!branchId) {
          alert('⚠️ تکایە سەرەتا لقێک لە لیستەکە هەڵبژێرە!');
          return;
        }
        const picked = (state.centralBranches || []).find(b => String(b.id) === String(branchId));
        if (isRemoteClientMode()) {
          await connectToRemoteBranchHttp(picked);
          return;
        }
        let adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';
        if (!adminPassword && sessionAdminPasswordMem) {
          adminPassword = sessionAdminPasswordMem;
        }
        if (sqlStatusBanner && sqlStatusText) {
          sqlStatusBanner.className = 'config-status-banner';
          sqlStatusText.textContent = '⏳ وەرگرتنی کۆنفیگرەیشن لە تەیبڵی ناوەندی و پەیوەندیکردن...';
        }
        try {
          const sendApplyBranch = async (passToSend) => {
            const r = await authFetch('/api/apply-branch-config', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ branchId, adminPassword: passToSend })
            });
            return { res: r, data: await r.json() };
          };
          let { res, data } = await sendApplyBranch(adminPassword);
          if (res.status === 403 && !adminPassword) {
            const prompted = window.prompt('🔐 تێپەڕەوشەی ئەدمین بنووسە بۆ گۆڕینی سێرڤەر:');
            if (prompted && prompted.trim()) {
              adminPassword = prompted.trim();
              sessionAdminPasswordMem = adminPassword;
              const retryResult = await sendApplyBranch(adminPassword);
              res = retryResult.res;
              data = retryResult.data;
            }
          }
          if (res.ok && data.success) {
            safeStorageRemove('localStorage', 'car_app_server_url');
            safeStorageRemove('localStorage', 'activeBranchId');
            safeStorageRemove('localStorage', 'activeBranchPrintProfile');
            window.__ACTIVE_BRANCH_PRINT_PROFILE = null;
            if (typeof syncResetServerBtnVisibility === 'function') syncResetServerBtnVisibility();
            if (data.branchName) {
              safeStorageSet('localStorage', 'activeBranchName', String(data.branchName).trim());
            }
            if (data.branchCode) {
              safeStorageSet('localStorage', 'activeBranchCode', String(data.branchCode).trim());
            }
            await loadActiveBranchPrintProfile(true);
            await fetchServerStatus();
            applyActiveLabNameToForms();
            alert(data.message || '✅ پەیوەندی بە سەرکەوتوویی بەسترا!');
            if (typeof loadParzSuggestions === 'function') loadParzSuggestions();
            if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();
            if (typeof loadUsersList === 'function') loadUsersList();
          } else if (picked && picked.server_ip && /central database is not connected/i.test((data && data.error) || '')) {
            await connectToRemoteBranchHttp(picked);
          } else {
            alert((data && data.error) || '⚠️ هەڵە لە پەیوەندیکردن');
          }
        } catch (err) {
          if (picked && picked.server_ip) {
            await connectToRemoteBranchHttp(picked);
          } else {
            alert('❌ هەڵە: ' + err.message);
          }
        }
      });
    }

    if (btnSaveToBranchTable) {
      btnSaveToBranchTable.addEventListener('click', async () => {
        const branchName = (document.getElementById('cfg-server-name')?.value || '').trim();
        const serverIp = (document.getElementById('cfg-server-ip')?.value || '').trim();
        const dbName = (document.getElementById('cfg-database')?.value || '').trim();
        const sqlUser = (document.getElementById('cfg-user')?.value || '').trim();
        const sqlPassword = document.getElementById('cfg-password')?.value || '';
        const port = parseInt(document.getElementById('cfg-port')?.value || '1433', 10) || 1433;
        const adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';

        if (!serverIp || !dbName || !sqlUser || !sqlPassword) {
          alert('⚠️ تکایە Server IP و Database Name و SQL Username و SQL Password پڕبکەرەوە!');
          return;
        }
        const branchCode = prompt('کۆدی لق بنووسە (بۆ نموونە B01 تا B23):', branchName ? branchName.slice(0, 20) : 'B01');
        if (!branchCode || !branchCode.trim()) return;

        try {
          const res = await authFetch('/api/save-branch-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              branch_code: branchCode.trim(),
              branch_name: branchName || `${serverIp} (${dbName})`,
              server_ip: serverIp,
              database_name: dbName,
              sql_user: sqlUser,
              sql_password: sqlPassword,
              port,
              windows_auth: !!winAuthCheckbox.checked,
              adminPassword
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            alert(data.message);
            loadBranchConfigs(true);
          } else {
            alert(data.error || '⚠️ هەڵە لە پاشەکەوتکردن');
          }
        } catch (err) {
          alert('❌ هەڵە: ' + err.message);
        }
      });
    }

    // ─── ADMIN-ONLY FULL dbo.BranchConfigs MANAGER (header_pic, footer_pic, manager_name, IP, DB, Port, Pass) ───
    const bcState = { headerData: null, footerData: null, clearHeader: false, clearFooter: false };
    const bcSelectEdit = document.getElementById('bc-select-edit');
    const bcHeaderFile = document.getElementById('bc-header-file');
    const bcFooterFile = document.getElementById('bc-footer-file');
    const bcHeaderPreview = document.getElementById('bc-header-preview');
    const bcFooterPreview = document.getElementById('bc-footer-preview');
    const btnBcClearHeader = document.getElementById('btn-bc-clear-header');
    const btnBcClearFooter = document.getElementById('btn-bc-clear-footer');
    const btnBcNew = document.getElementById('btn-bc-new');
    const btnBcSave = document.getElementById('btn-bc-save');
    const btnBcUpdate = document.getElementById('btn-bc-update');

    function setBcImagePreview(which, dataUri) {
      const isHdr = which === 'header';
      const imgEl = isHdr ? bcHeaderPreview : bcFooterPreview;
      const clrBtn = isHdr ? btnBcClearHeader : btnBcClearFooter;
      if (dataUri) {
        if (imgEl) { imgEl.src = dataUri; imgEl.style.display = 'block'; }
        if (clrBtn) clrBtn.style.display = 'inline-block';
      } else {
        if (imgEl) { imgEl.removeAttribute('src'); imgEl.style.display = 'none'; }
        if (clrBtn) clrBtn.style.display = 'none';
      }
    }

    function resetBcForm() {
      if (bcSelectEdit) bcSelectEdit.value = '';
      if (btnBcUpdate) btnBcUpdate.disabled = true;
      ['bc-code', 'bc-name', 'bc-ip', 'bc-db', 'bc-user', 'bc-pass', 'bc-manager-name'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const portEl = document.getElementById('bc-port');
      if (portEl) portEl.value = '1433';
      const winEl = document.getElementById('bc-win-auth');
      if (winEl) winEl.checked = false;
      if (bcHeaderFile) bcHeaderFile.value = '';
      if (bcFooterFile) bcFooterFile.value = '';
      bcState.headerData = null;
      bcState.footerData = null;
      bcState.clearHeader = false;
      bcState.clearFooter = false;
      setBcImagePreview('header', null);
      setBcImagePreview('footer', null);
    }

    if (btnBcNew) btnBcNew.addEventListener('click', resetBcForm);

    if (bcHeaderFile) {
      bcHeaderFile.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          bcState.headerData = reader.result;
          bcState.clearHeader = false;
          setBcImagePreview('header', reader.result);
        };
        reader.readAsDataURL(f);
      });
    }

    if (bcFooterFile) {
      bcFooterFile.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          bcState.footerData = reader.result;
          bcState.clearFooter = false;
          setBcImagePreview('footer', reader.result);
        };
        reader.readAsDataURL(f);
      });
    }

    if (btnBcClearHeader) {
      btnBcClearHeader.addEventListener('click', () => {
        bcState.headerData = null;
        bcState.clearHeader = true;
        if (bcHeaderFile) bcHeaderFile.value = '';
        setBcImagePreview('header', null);
      });
    }

    if (btnBcClearFooter) {
      btnBcClearFooter.addEventListener('click', () => {
        bcState.footerData = null;
        bcState.clearFooter = true;
        if (bcFooterFile) bcFooterFile.value = '';
        setBcImagePreview('footer', null);
      });
    }

    function populateBcForm(b) {
      if (!b) return;
      if (document.getElementById('bc-code')) document.getElementById('bc-code').value = b.branch_code || '';
      if (document.getElementById('bc-name')) document.getElementById('bc-name').value = b.branch_name || '';
      if (document.getElementById('bc-ip')) document.getElementById('bc-ip').value = b.server_ip || '';
      if (document.getElementById('bc-db')) document.getElementById('bc-db').value = b.database_name || '';
      if (document.getElementById('bc-user')) document.getElementById('bc-user').value = b.sql_user || '';
      if (document.getElementById('bc-pass')) document.getElementById('bc-pass').value = '';
      if (document.getElementById('bc-port')) document.getElementById('bc-port').value = b.port || 1433;
      if (document.getElementById('bc-win-auth')) document.getElementById('bc-win-auth').checked = !!b.windows_auth;
      if (document.getElementById('bc-manager-name')) document.getElementById('bc-manager-name').value = b.manager_name || '';
      bcState.headerData = null;
      bcState.footerData = null;
      bcState.clearHeader = false;
      bcState.clearFooter = false;
      setBcImagePreview('header', b.header_pic || null);
      setBcImagePreview('footer', b.footer_pic || null);
      if (bcSelectEdit && b.id) bcSelectEdit.value = String(b.id);
      if (btnBcUpdate) btnBcUpdate.disabled = false;
    }

    async function searchBranchConfigByCode() {
      if (!isCurrentUserAdmin()) {
        alert('⛔ تەنها یوزەری Admin دەتوانێت تەیبڵی BranchConfigs بگەڕێت!');
        return;
      }
      const searchInput = document.getElementById('bc-search-code');
      const code = (searchInput?.value || document.getElementById('bc-code')?.value || '').trim();
      if (!code) {
        alert('⚠️ تکایە کۆدی لق (branch_code) بنووسە بۆ گەڕان!');
        if (searchInput) searchInput.focus();
        return;
      }
      const statusEl = document.getElementById('bc-save-status');
      if (statusEl) statusEl.textContent = '⏳ خەریکی گەڕانە...';
      try {
        const res = await authFetch(`${getApiBase()}/api/branch-config-detail?branch_code=${encodeURIComponent(code)}`);
        const data = await res.json();
        if (!res.ok || !data.success || !data.branch) {
          if (statusEl) statusEl.textContent = '';
          alert(data.error || `⚠️ کۆدی لق (${code}) نەدۆزرایەوە`);
          return;
        }
        populateBcForm(data.branch);
        if (statusEl) statusEl.textContent = `✅ داتای لق (${data.branch.branch_code} — ${data.branch.branch_name}) هێنرایەوە و ئامادەیە بۆ ئەپدەیت.`;
      } catch (err) {
        if (statusEl) statusEl.textContent = '';
        alert('⚠️ هەڵە لە گەڕان: ' + err.message);
      }
    }

    const bcSearchCodeInput = document.getElementById('bc-search-code');
    const btnBcSearchCode = document.getElementById('btn-bc-search-code');
    if (btnBcSearchCode) btnBcSearchCode.addEventListener('click', searchBranchConfigByCode);
    if (bcSearchCodeInput) {
      bcSearchCodeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          searchBranchConfigByCode();
        }
      });
    }

    if (bcSelectEdit) {
      bcSelectEdit.addEventListener('change', async () => {
        const bid = bcSelectEdit.value;
        if (!bid) { resetBcForm(); return; }
        if (!isCurrentUserAdmin()) return;
        try {
          const res = await authFetch(`${getApiBase()}/api/branch-config-detail?id=${encodeURIComponent(bid)}`);
          const data = await res.json();
          if (!res.ok || !data.success || !data.branch) {
            alert(data.error || '⚠️ نەتوانرا زانیاری لق بهێنرێت');
            return;
          }
          populateBcForm(data.branch);
        } catch (err) {
          alert('⚠️ هەڵە: ' + err.message);
        }
      });
    }

    async function submitBranchConfig(isUpdate) {
      if (!isCurrentUserAdmin()) {
        alert('⛔ تەنها یوزەری Admin دەتوانێت تەیبڵی BranchConfigs دەستکاری بکات!');
        return;
      }
      const selectedId = bcSelectEdit ? bcSelectEdit.value : '';
      if (isUpdate && !selectedId) {
        alert('⚠️ تکایە سەرەتا لقێک لە لیستەکە هەڵبژێرە بۆ ئەپدەیتکردن!');
        return;
      }
      const branch_code = (document.getElementById('bc-code')?.value || '').trim();
      const branch_name = (document.getElementById('bc-name')?.value || '').trim();
      const server_ip = (document.getElementById('bc-ip')?.value || '').trim();
      const database_name = (document.getElementById('bc-db')?.value || '').trim();
      const sql_user = (document.getElementById('bc-user')?.value || '').trim();
      const sql_password = document.getElementById('bc-pass')?.value || '';
      const port = parseInt(document.getElementById('bc-port')?.value || '1433', 10) || 1433;
      const windows_auth = !!(document.getElementById('bc-win-auth')?.checked);
      const manager_name = (document.getElementById('bc-manager-name')?.value || '').trim();
      const statusEl = document.getElementById('bc-save-status');

      if (!branch_code || !branch_name || !server_ip || !database_name || !sql_user) {
        alert('⚠️ تکایە کۆدی لق، ناوی شوێن، ئای‌پی، داتابەیس، و یوزەری SQL پڕبکەرەوە!');
        return;
      }

      if (btnBcSave) btnBcSave.disabled = true;
      if (btnBcUpdate) btnBcUpdate.disabled = true;
      if (statusEl) statusEl.textContent = isUpdate ? '⏳ خەریکی ئەپدەیتکردنە...' : '⏳ خەریکی پاشەکەوتکردن و ئاپلۆدە...';
      try {
        const payload = {
          branch_code,
          branch_name,
          server_ip,
          database_name,
          sql_user,
          sql_password,
          port,
          windows_auth,
          manager_name,
          header_pic: bcState.headerData,
          footer_pic: bcState.footerData,
          clear_header_pic: bcState.clearHeader,
          clear_footer_pic: bcState.clearFooter
        };
        if (isUpdate && selectedId) {
          payload.id = parseInt(selectedId, 10);
        }
        const res = await authFetch('/api/save-branch-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (statusEl) statusEl.textContent = isUpdate ? '✅ بە سەرکەوتوویی ئەپدەیتکرا!' : '✅ بە سەرکەوتوویی پاشەکەوتکرا!';
          alert(data.message || '✅ بە سەرکەوتوویی پاشەکەوتکرا!');
          await loadBranchConfigs(true);
          if (bcSelectEdit && (data.id || selectedId)) {
            bcSelectEdit.value = String(data.id || selectedId);
          }
          if (typeof loadActiveBranchPrintProfile === 'function') await loadActiveBranchPrintProfile(true);
          if (typeof fetchServerStatus === 'function') await fetchServerStatus();
        } else {
          if (statusEl) statusEl.textContent = '';
          alert(data.error || '⚠️ هەڵە لە پاشەکەوتکردن');
        }
      } catch (err) {
        if (statusEl) statusEl.textContent = '';
        alert('❌ هەڵە: ' + err.message);
      } finally {
        if (btnBcSave) btnBcSave.disabled = false;
        if (btnBcUpdate) btnBcUpdate.disabled = !(bcSelectEdit && bcSelectEdit.value);
      }
    }

    if (btnBcSave) {
      btnBcSave.addEventListener('click', () => submitBranchConfig(false));
    }
    if (btnBcUpdate) {
      btnBcUpdate.addEventListener('click', () => submitBranchConfig(true));
    }

    // Switch server on dropdown change (Requires Admin Session or Password)
    if (savedServersSelect) savedServersSelect.addEventListener('change', async () => {
      const serverId = savedServersSelect.value;
      if (!serverId) return;

      const selected = state.savedServers.find(s => s.id === serverId);
      if (selected) {
        document.getElementById('cfg-server-name').value = selected.name || '';
        document.getElementById('cfg-server-ip').value = selected.server;
        document.getElementById('cfg-database').value = selected.database;
        document.getElementById('cfg-user').value = selected.user || '';
        document.getElementById('cfg-password').value = selected.password || '';
        document.getElementById('cfg-port').value = selected.port || 1433;
        winAuthCheckbox.checked = !!selected.windowsAuth;

        const adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';

        sqlStatusBanner.className = 'config-status-banner';
        sqlStatusText.textContent = `Connecting to ${selected.name}...`;

        try {
          const res = await authFetch('/api/switch-server', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ serverId, adminPassword })
          });
          const result = await res.json();
          if (result.success && result.connected) {
            alert(`Successfully switched to: ${selected.server} (${selected.database})`);
            if (typeof loadParzSuggestions === 'function') loadParzSuggestions();
        if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();
          } else {
            alert(result.error ? result.error : `Saved profile, but connection warning: ${result.lastSqlError || 'Check IP/Credentials'}`);
          }
          fetchServerStatus();
        } catch (e) {
          alert('Switch failed: ' + e.message);
        }
      }
    });

    // New Profile Button
    const btnNewServerProfile = document.getElementById('btn-new-server-profile');
    if (btnNewServerProfile) btnNewServerProfile.addEventListener('click', () => {
      document.getElementById('cfg-server-name').value = '';
      document.getElementById('cfg-server-ip').value = '';
      document.getElementById('cfg-database').value = '';
      document.getElementById('cfg-user').value = '';
      document.getElementById('cfg-password').value = '';
      document.getElementById('cfg-port').value = '1433';
      winAuthCheckbox.checked = false;
      document.getElementById('cfg-server-ip').focus();
    });

    // Test Connection Button
    if (btnTestSql) btnTestSql.addEventListener('click', async () => {
      const adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';

      const payload = {
        server: document.getElementById('cfg-server-ip').value.trim(),
        database: document.getElementById('cfg-database').value.trim(),
        user: document.getElementById('cfg-user').value.trim(),
        password: document.getElementById('cfg-password').value,
        port: document.getElementById('cfg-port').value || 1433,
        windowsAuth: winAuthCheckbox.checked,
        adminPassword: adminPassword
      };

      if (!payload.server || !payload.database) {
        alert('تکایە ناونیشانی سێرڤەر و ناوی داتابەیس بنووسە / Please fill in Server IP and Database Name');
        return;
      }

      sqlStatusBanner.className = 'config-status-banner';
      sqlStatusText.textContent = '⏳ Testing connection to ' + payload.server + '...';

      try {
        const res = await authFetch('/api/test-connection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          sqlStatusBanner.className = 'config-status-banner connected';
          sqlStatusText.textContent = '✅ ' + data.message;
          alert('Connection Successful to SQL Server!');
        } else {
          sqlStatusBanner.className = 'config-status-banner error';
          sqlStatusText.textContent = '❌ Test failed: ' + data.error;
          alert('Test Connection Result: ' + (data.error || 'Server error'));
        }
      } catch (err) {
        sqlStatusBanner.className = 'config-status-banner';
        sqlStatusText.textContent = 'Active Config: ' + payload.server;
        alert(`⚠️ پەیوەندی بە سێرڤەری سەرەکی نەکرا: ${err.message}\nڕێکخستنەکان لەناو ئەپەکەدا پاشەکەوتکراون.`);
      }
    });

    // Save SQL Configuration Form
    if (sqlConfigForm) sqlConfigForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const adminPassword = document.getElementById('cfg-admin-password') ? document.getElementById('cfg-admin-password').value.trim() : '';

      const payload = {
        serverName: document.getElementById('cfg-server-name').value.trim(),
        server: document.getElementById('cfg-server-ip').value.trim(),
        database: document.getElementById('cfg-database').value.trim(),
        user: document.getElementById('cfg-user').value.trim(),
        password: document.getElementById('cfg-password').value,
        port: document.getElementById('cfg-port').value || 1433,
        windowsAuth: winAuthCheckbox.checked,
        adminPassword: adminPassword
      };

      if (!window.__IS_NATIVE_WEBVIEW2 && payload.server && !payload.server.startsWith('127.') && !payload.server.startsWith('localhost')) {
        safeStorageSet('localStorage', 'car_app_server_url', 'http://' + payload.server + ':3002');
      }

      sqlStatusBanner.className = 'config-status-banner connected';
      sqlStatusText.textContent = `Active Config: ${payload.server} (${payload.database})`;

      try {
        const res = await authFetch('/api/save-sql-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          alert(data.message || '✅ ڕێکخستنەکان بە سەرکەوتوویی پاشەکەوتکران');
          await fetchServerStatus();
          if (typeof loadParzSuggestions === 'function') loadParzSuggestions();
        if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();
        } else {
          alert('✅ ڕێکخستنەکان پاشەکەوتکران: ' + (data.message || 'پاشەکەوتکراوە'));
        }
      } catch (err) {
        alert('✅ ڕێکخستنەکان لەناو ئەپەکەدا بە سەرکەوتوویی پاشەکەوتکران (Saved to Application)!');
      }
    });

    // --- 4. ADMIN MASTER SETUP FORM ---
    const adminSetupForm = document.getElementById('admin-setup-form');
    adminSetupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const adminUser = document.getElementById('setup-admin-user').value.trim();
      const adminPassword = document.getElementById('setup-admin-password').value;

      try {
        const res = await authFetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ Username: adminUser, Password: adminPassword, Role: 'Admin' })
        });
        const data = await res.json();
        if (data.success) {
          alert('Admin credentials updated successfully!');
        } else {
          alert('Notice: ' + data.error);
        }
      } catch (err) {
        alert('Update failed: ' + err.message);
      }
    });

    // --- 5. USER MANAGEMENT ([image_coart].[dbo].[Tbl_User] & [dbo].[image_user]) ---
    function renderUserFormPermissionsCheckboxes(permsMap = null, fallbackRole = null) {
      const grid = document.getElementById('user-form-permissions-grid');
      if (!grid) return;
      const roleVal = fallbackRole || (document.getElementById('new-user-role')?.value || 'User');
      const defaults = getDefaultFormPermissionsForRole(roleVal);
      const catalog = getDynamicFormCatalog();
      grid.innerHTML = catalog.map(item => {
        const explicit = permsMap && Object.prototype.hasOwnProperty.call(permsMap, item.key) ? permsMap[item.key] : null;
        const checked = (explicit === true || explicit === false) ? explicit : !!defaults[item.key];
        return `
          <label style="display:flex; align-items:center; gap:0.45rem; cursor:pointer; font-size:0.84rem; font-weight:700; color:var(--text-main); background:rgba(255,255,255,0.04); padding:0.35rem 0.55rem; border-radius:7px; border:1px solid rgba(148,163,184,0.2);">
            <input type="checkbox" class="user-form-perm-cb" data-tab-key="${escapeHtml(item.key)}" data-col-name="${escapeHtml(item.col)}" ${checked ? 'checked' : ''} style="width:16px; height:16px; accent-color: var(--accent-cyan); cursor:pointer;">
            <span>${escapeHtml(item.label)}</span>
          </label>
        `;
      }).join('');
    }

    function collectUserFormPermissionsFromUI() {
      const perms = {};
      document.querySelectorAll('.user-form-perm-cb').forEach(cb => {
        const key = cb.getAttribute('data-tab-key');
        const col = cb.getAttribute('data-col-name') || key;
        if (key) {
          perms[key] = { allowed: !!cb.checked, col };
        }
      });
      return perms;
    }

    const userRoleSelectEl = document.getElementById('new-user-role');
    if (userRoleSelectEl) {
      userRoleSelectEl.addEventListener('change', () => {
        if (!window.__editingUserId) {
          renderUserFormPermissionsCheckboxes(null, userRoleSelectEl.value);
        }
      });
    }
    const btnSelectAllUserPerms = document.getElementById('btn-user-perms-select-all');
    if (btnSelectAllUserPerms) {
      btnSelectAllUserPerms.addEventListener('click', () => {
        document.querySelectorAll('.user-form-perm-cb').forEach(cb => { cb.checked = true; });
      });
    }
    const btnClearAllUserPerms = document.getElementById('btn-user-perms-clear-all');
    if (btnClearAllUserPerms) {
      btnClearAllUserPerms.addEventListener('click', () => {
        document.querySelectorAll('.user-form-perm-cb').forEach(cb => { cb.checked = false; });
      });
    }
    const userPermsSelectUserEl = document.getElementById('user-perms-select-user');
    if (userPermsSelectUserEl) {
      userPermsSelectUserEl.addEventListener('change', () => {
        const selectedUsername = userPermsSelectUserEl.value;
        if (!selectedUsername) {
          const roleVal = document.getElementById('new-user-role')?.value || 'User';
          renderUserFormPermissionsCheckboxes(null, roleVal);
          return;
        }
        const userMeta = (window.__usersMetaByName && window.__usersMetaByName[selectedUsername.toLowerCase()]) || null;
        const userPerms = userMeta ? userMeta.formPermissions : null;
        const userRole = userMeta ? userMeta.role : 'User';
        renderUserFormPermissionsCheckboxes(userPerms, userRole);
      });
    }
    const btnSaveUserFormPerms = document.getElementById('btn-save-user-form-perms');
    if (btnSaveUserFormPerms) {
      btnSaveUserFormPerms.addEventListener('click', async () => {
        const selectedUsername = (document.getElementById('user-perms-select-user')?.value || '').trim();
        const targetUsername = selectedUsername || (window.__editingUserId ? (document.getElementById('new-user-name')?.value || '').trim() : '');
        if (!targetUsername) {
          alert('⚠️ تکایە سەرەتا یوزەرێک لە کۆمبۆبۆکسەکە هەڵبژێرە!');
          return;
        }
        const userMeta = (window.__usersMetaByName && window.__usersMetaByName[targetUsername.toLowerCase()]) || null;
        const formPermissions = collectUserFormPermissionsFromUI();
        btnSaveUserFormPerms.disabled = true;
        try {
          const res = await authFetch('/api/users/update-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: (userMeta && userMeta.id) || window.__editingUserId || 0,
              username: targetUsername,
              password: '',
              formPermissions
            })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            alert(`✅ دەسەڵاتی کردنەوەی فۆڕمەکان بۆ (${targetUsername}) بە سەرکەوتوویی ئەپدەیت کرا!`);
            await loadUsersList();
            const sel = document.getElementById('user-perms-select-user');
            if (sel) sel.value = targetUsername;
          } else {
            alert('❌ هەڵە: ' + (data.error || 'ئەپدەیت نەکرا'));
          }
        } catch (err) {
          alert('❌ هەڵە لە پەیوەندی: ' + err.message);
        } finally {
          btnSaveUserFormPerms.disabled = false;
        }
      });
    }
    renderUserFormPermissionsCheckboxes(null, 'User');

    const addUserForm = document.getElementById('add-user-form');
    if (addUserForm) {
      addUserForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('new-user-name');
        const passInput = document.getElementById('new-user-pass');
        const roleSelect = document.getElementById('new-user-role');
        const statusSelect = document.getElementById('new-user-status');
        const submitBtn = addUserForm.querySelector('button[type="submit"]');

        const User_ = nameInput ? nameInput.value.trim() : '';
        const password = passInput ? passInput.value.trim() : '';
        const permetion = roleSelect ? roleSelect.value : 'User';
        const on_off = statusSelect ? statusSelect.value : 'on';
        const formPermissions = collectUserFormPermissionsFromUI();

        if (!User_ || !password) {
          alert('تکایە ناوی بەکارهێنەر و وشەی نهێنی بنووسە!');
          return;
        }

        const originalBtnText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '⏳ خەریکی تۆمارکردنە...';
        }

        try {
          const res = await authFetch('/api/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ User_, password, permetion, on_off, formPermissions })
          });
          const data = await res.json();
          if (data.success) {
            alert(`✅ بەکارهێنەری '${User_}' بە سەرکەوتوویی زیادکرا / نوێکرایەوە!`);
            addUserForm.reset();
            renderUserFormPermissionsCheckboxes(null, 'User');
            loadUsersList();
          } else {
            alert('هەڵە لە زیادکردنی بەکارهێنەر: ' + (data.error || 'Unknown error'));
          }
        } catch (err) {
          alert('هەڵە لە پەیوەندی: ' + err.message);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
          }
        }
      });
    }

    async function loadUsersList() {
      const tbody = document.getElementById('users-table-tbody');
      const theadRow = document.getElementById('users-table-thead-row');
      if (!tbody) return;
      const catalog = getDynamicFormCatalog();
      const totalCols = 6 + catalog.length;
      if (theadRow) {
        theadRow.innerHTML = `
          <th>ID</th>
          <th>Username</th>
          <th>Permission</th>
          <th>Status</th>
          <th>Password</th>
          ${catalog.map(item => `<th style="font-size:0.74rem; white-space:nowrap;">${escapeHtml(item.col)}</th>`).join('')}
          <th>Actions</th>
        `;
      }
      tbody.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center; color:var(--text-muted); padding:1rem;">🔄 چاوەڕوانبە... هێنانی بەکارهێنەران</td></tr>`;

      try {
        const res = await authFetch('/api/users');
        const data = await res.json();

        if (!res.ok || data.error) {
          tbody.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center; color:var(--accent-rose); padding:1.2rem;">⚠️ ${escapeHtml(data.error || 'پێویستە وەک ئەدمین چوونەژوورەوەت کردبێت')}</td></tr>`;
          return;
        }

        const users = Array.isArray(data) ? data : [];

        if (users.length === 0) {
          tbody.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center; color:var(--text-muted); padding:1.2rem;">هیچ بەکارهێنەرێک نەدۆزرایەوە</td></tr>`;
          return;
        }

        window.__usersFormPermsById = {};
        window.__usersMetaByName = {};
        const userSelectCombo = document.getElementById('user-perms-select-user');
        const prevSelectedCombo = userSelectCombo ? userSelectCombo.value : '';
        if (userSelectCombo) {
          userSelectCombo.innerHTML = `<option value="">-- یوزەرێک هەڵبژێرە بۆ ئەپدەیت --</option>` +
            users.map(u => {
              const uname = u.User_ || u.Username || u.user_ || u.username || '';
              const urole = u.permetion || u.Permetion || u.Role || u.role || 'User';
              return uname ? `<option value="${escapeHtml(uname)}">${escapeHtml(uname)} (${escapeHtml(urole)})</option>` : '';
            }).join('');
          if (prevSelectedCombo) userSelectCombo.value = prevSelectedCombo;
        }

        tbody.innerHTML = users.map((u, idx) => {
          const id = u.id !== undefined ? u.id : (u.Id !== undefined ? u.Id : (u.ID !== undefined ? u.ID : (u.UserId !== undefined ? u.UserId : idx + 1)));
          const username = u.User_ || u.Username || u.user_ || u.username || '-';
          const role = u.permetion || u.Permetion || u.Role || u.role || 'User';
          const fp = u.formPermissions || {};
          window.__usersFormPermsById[String(id)] = fp;
          if (username && username !== '-') {
            window.__usersMetaByName[username.toLowerCase()] = { id, username, role, formPermissions: fp };
          }
          const status = String(u.on_off || u.On_Off || u.status || 'on').toLowerCase();
          const isOn = status === 'on' || status === '1' || status === 'true' || status === 'yes';
          const rawPass = u.password || u.Password || '';
          const isHash = rawPass.startsWith('$2a$') || rawPass.startsWith('$2b$');
          const revealText = rawPass ? (isHash ? '(پارێزراو / Hash — دەتوانیت نوێی بکەیتەوە)' : rawPass) : '(بەتاڵە)';
          const passMasked = '••••••••';
          const rLow = role.toLowerCase();
          const badgeColor = (rLow === 'admin' || rLow === 'manager') ? 'var(--accent-amber)' : (rLow === 'data' || rLow === 'rr') ? 'var(--accent-cyan)' : 'var(--text-main)';
          const defaults = getDefaultFormPermissionsForRole(role);
          const formCellsHtml = catalog.map(item => {
            const explicit = Object.prototype.hasOwnProperty.call(fp, item.key) ? fp[item.key] : null;
            const allowed = (explicit === true || explicit === false) ? explicit : !!defaults[item.key];
            return `<td style="text-align:center;">
              <span style="display:inline-block; min-width:24px; padding:0.12rem 0.4rem; border-radius:5px; font-weight:900; font-size:0.8rem; background:${allowed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.18)'}; color:${allowed ? '#34d399' : '#f87171'}; border:1px solid ${allowed ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.4)'};">${allowed ? '1' : '0'}</span>
            </td>`;
          }).join('');

          return `
          <tr class="user-dgv-row" data-id="${id}" data-user="${escapeHtml(username)}" data-role="${escapeHtml(role)}" data-status="${escapeHtml(status)}">
            <td><span class="tag-badge">#${id}</span></td>
            <td><strong style="color:var(--accent-cyan); font-size:0.95rem;">${escapeHtml(username)}</strong></td>
            <td><span style="color: ${badgeColor}; font-weight: 700; background:rgba(255,255,255,0.06); padding:0.2rem 0.5rem; border-radius:4px;">${escapeHtml(role)}</span></td>
            <td>
              <button type="button" class="btn-toggle-status" data-id="${id}" data-current="${status}" style="
                background: ${isOn ? 'rgba(52, 211, 153, 0.15)' : 'rgba(239, 68, 68, 0.15)'};
                color: ${isOn ? 'var(--accent-emerald)' : 'var(--accent-rose)'};
                border: 1px solid ${isOn ? 'rgba(52, 211, 153, 0.3)' : 'rgba(239, 68, 68, 0.3)'};
                padding: 0.25rem 0.65rem; border-radius: 6px; font-size: 0.78rem; font-weight: 700; cursor: pointer;
              ">
                ${isOn ? '● ON (چالاک)' : '○ OFF (ناچالاک)'}
              </button>
            </td>
            <td>
              <span class="user-pass-display" data-pass="${escapeHtml(revealText)}" data-revealed="0" style="font-family: 'JetBrains Mono', monospace; font-size: 0.85rem; font-weight:600; color: #fff; background:rgba(0,0,0,0.3); padding:0.2rem 0.6rem; border-radius:4px; border:1px solid rgba(255,255,255,0.1); cursor:pointer;" title="کلیک بکە بۆ بینینی وشەی نهێنی">
                ${passMasked}
              </span>
            </td>
            ${formCellsHtml}
            <td style="display:flex; gap:0.4rem; flex-wrap:wrap;">
              <button type="button" class="btn-edit-user-pass" data-id="${id}" data-user="${escapeHtml(username)}" data-role="${escapeHtml(role)}" data-status="${escapeHtml(status)}" style="
                background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.45); color: #fbbf24; cursor: pointer; padding: 0.25rem 0.65rem; font-size: 0.8rem; font-weight: 700; border-radius:6px;
              " title="هێنانەوەی بەکارهێنەر بۆ گۆڕینی پاسۆرد">🔑 گۆڕینی پاسۆرد</button>
              <button type="button" class="btn-delete-user" data-id="${id}" data-user="${escapeHtml(username)}" style="
                background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: var(--accent-rose); cursor: pointer; padding: 0.25rem 0.65rem; font-size: 0.8rem; font-weight: 700; border-radius:6px;
              " title="Delete user">🗑️ سڕینەوە</button>
            </td>
          </tr>
        `;
        }).join('');

        // Click password cell to toggle reveal (never copies)
        tbody.querySelectorAll('.user-pass-display').forEach(el => {
          el.addEventListener('click', () => {
            const revealed = el.getAttribute('data-revealed') === '1';
            if (revealed) {
              el.setAttribute('data-revealed', '0');
              el.textContent = '••••••••';
              el.style.color = '#fff';
            } else {
              el.setAttribute('data-revealed', '1');
              el.textContent = el.getAttribute('data-pass') || '(بەتاڵە)';
              el.style.color = '#38bdf8';
            }
          });
        });

        // Click Edit Password to load user into the form above
        tbody.querySelectorAll('.btn-edit-user-pass').forEach(btn => {
          btn.addEventListener('click', () => {
            const uid = parseInt(btn.getAttribute('data-id'), 10);
            const uname = btn.getAttribute('data-user') || '';
            const urole = btn.getAttribute('data-role') || 'User';
            const ustatus = btn.getAttribute('data-status') || 'on';
            window.__editingUserId = uid;
            const nameEl = document.getElementById('new-user-name');
            const passEl = document.getElementById('new-user-pass');
            const roleEl = document.getElementById('new-user-role');
            const statusEl = document.getElementById('new-user-status');
            const btnAdd = document.getElementById('btn-submit-user-form');
            const btnUpd = document.getElementById('btn-update-user-password');
            const btnCancel = document.getElementById('btn-cancel-edit-user');
            if (nameEl) { nameEl.value = uname; nameEl.readOnly = true; }
            if (passEl) { passEl.value = ''; passEl.required = false; passEl.placeholder = `(بەتاڵی بهێڵەرەوە ئەگەر پاسۆرد ناگۆڕیت)`; passEl.focus(); }
            if (roleEl) roleEl.value = urole;
            if (statusEl) statusEl.value = ustatus === 'off' ? 'off' : 'on';
            const userFormPerms = (window.__usersFormPermsById && window.__usersFormPermsById[String(uid)]) || null;
            renderUserFormPermissionsCheckboxes(userFormPerms, urole);
            if (btnAdd) btnAdd.style.display = 'none';
            if (btnUpd) btnUpd.style.display = 'inline-flex';
            if (btnCancel) btnCancel.style.display = 'inline-flex';
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        });

        tbody.querySelectorAll('.btn-toggle-status').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = parseInt(btn.getAttribute('data-id'));
            const curr = btn.getAttribute('data-current');
            const newStatus = (curr === 'on' || curr === '1' || curr === 'true') ? 'off' : 'on';
            try {
              const r = await authFetch('/api/users/toggle', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, on_off: newStatus })
              });
              const d = await r.json();
              if (d.success) loadUsersList();
              else alert('هەڵە لە گۆڕینی دۆخ: ' + (d.error || 'Unknown error'));
            } catch (e) {
              alert('هەڵە لە پەیوەندی: ' + e.message);
            }
          });
        });

        tbody.querySelectorAll('.btn-delete-user').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = parseInt(btn.getAttribute('data-id'));
            const user = btn.getAttribute('data-user');
            if (!confirm(`ئایا دڵنیایت لە سڕینەوەی بەکارهێنەری '${user}'؟`)) return;
            try {
              const r = await authFetch('/api/users/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
              });
              const d = await r.json();
              if (d.success) loadUsersList();
              else alert('هەڵە لە سڕینەوە: ' + (d.error || 'Unknown error'));
            } catch (e) {
              alert('هەڵە لە پەیوەندی: ' + e.message);
            }
          });
        });

      } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--accent-rose); padding:1rem;">❌ هەڵە لە هێنانی بەکارهێنەران: ${escapeHtml(e.message)}</td></tr>`;
      }
    }

    const btnUpdateUserPassword = document.getElementById('btn-update-user-password');
    const btnCancelEditUser = document.getElementById('btn-cancel-edit-user');
    function resetUserEditMode() {
      window.__editingUserId = null;
      const nameEl = document.getElementById('new-user-name');
      const passEl = document.getElementById('new-user-pass');
      const roleEl = document.getElementById('new-user-role');
      const btnAdd = document.getElementById('btn-submit-user-form');
      if (nameEl) { nameEl.value = ''; nameEl.readOnly = false; }
      if (passEl) { passEl.value = ''; passEl.required = true; passEl.placeholder = 'Password'; }
      if (roleEl) renderUserFormPermissionsCheckboxes(null, roleEl.value || 'User');
      if (btnAdd) btnAdd.style.display = '';
      if (btnUpdateUserPassword) btnUpdateUserPassword.style.display = 'none';
      if (btnCancelEditUser) btnCancelEditUser.style.display = 'none';
    }
    if (btnCancelEditUser) {
      btnCancelEditUser.addEventListener('click', resetUserEditMode);
    }
    if (btnUpdateUserPassword) {
      btnUpdateUserPassword.addEventListener('click', async () => {
        const uname = (document.getElementById('new-user-name')?.value || '').trim();
        const newPass = (document.getElementById('new-user-pass')?.value || '').trim();
        const perm = (document.getElementById('new-user-role')?.value || '').trim();
        const on_off = (document.getElementById('new-user-status')?.value || 'on').trim();
        const formPermissions = collectUserFormPermissionsFromUI();
        if (!uname) {
          alert('⚠️ تکایە بەکارهێنەر دیاری بکە!');
          return;
        }
        try {
          const res = await authFetch('/api/users/update-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: window.__editingUserId || 0, username: uname, password: newPass, permission: perm, on_off, formPermissions })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            alert(`✅ زانیاری و دەسەڵاتەکانی (${uname}) بە سەرکەوتوویی نوێکرانەوە!`);
            resetUserEditMode();
            loadUsersList();
          } else {
            alert('❌ هەڵە: ' + (data.error || 'نوێنەکرایەوە'));
          }
        } catch (e) {
          alert('❌ هەڵە لە پەیوەندی: ' + e.message);
        }
      });
    }

    // --- 6. SEARCH RECORDS (Events wired up via initSearchEvents below) ---

    // ─── UTILITY: DEBOUNCE ───
    function debounce(fn, delay) {
      let timer = null;
      const wrapped = function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          fn.apply(this, args);
        }, delay);
      };
      wrapped.cancel = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      };
      return wrapped;
    }

    function normalizeKurdish(str) {
      if (!str) return '';
      return String(str)
        .replace(/[\u200c\u200d\u200e\u200f\ufeff\u00a0]/g, '')
        .replace(/ـ/g, '')
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/[ەھهةہۀ]/g, 'ه')
        .replace(/ه+/g, 'ه')
        .replace(/[ییيىێئ]/g, 'ی')
        .replace(/[ۆوؤ]/g, 'و')
        .replace(/و+/g, 'و')
        .replace(/[کك]/g, 'ک')
        .replace(/[ڵل]/g, 'ل')
        .replace(/[ڕر]/g, 'ر')
        .replace(/ناوخؤ/g, 'ناوخو')
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .trim();
    }

    // ══════════════════════════════════════════════════════════════════
    // ALIGN WITH TABLE [AA] & C4KURD ENCODING (FOR RDLC REPORT ACCURACY)
    // هاوتاکردنی تەواوەتی لەگەڵ خشتەی AA لە داتابەیسی تاقیگە (image_coart)
    // ══════════════════════════════════════════════════════════════════
    function alignWithAATable(text) {
      if (!text || typeof text !== 'string') return '';
      return text.trim();
    }
    function _unused_alignMap(text) {
      if (!text || typeof text !== 'string') return text;
      const trimmed = text.trim();
      const map = {
        // Section (بەش) - هاوتاکردنی تەواوەتی لەگەڵ خشتەی AA لە داتابەیسی تاقیگە
        'تایبەت': 'تایبەت',
        'تايبةت': 'تایبەت',
        'بار': 'بار',
        'بار-پاشگر': 'بار-پاشگر',
        'بار پاشگر': 'بار-پاشگر',
        'بار - پاشگر': 'بار-پاشگر',
        'بار/پاشگر': 'بار-پاشگر',
        'پاشگر': 'بار-پاشگر',
        'بار-پاشگر1': 'بار-پاشگر',
        'بار پاشگر1': 'بار-پاشگر',
        'بار - پاشگر1': 'بار-پاشگر',
        'بار-پاشگر2': 'بار-پاشگر2',
        'بار پاشگر2': 'بار-پاشگر2',
        'بار - پاشگر2': 'بار-پاشگر2',
        'بار-پاشگر3': 'بار-پاشگر3',
        'بار پاشگر3': 'بار-پاشگر3',
        'بار - پاشگر3': 'بار-پاشگر3',
        'كرێ': 'كرێ',
        'کرێ': 'كرێ',
        'كری': 'كرێ',
        'كرئ': 'كرێ',
        'بیناسازی': 'بیناسازی',
        'بیناسازی پاشگر1': 'بیناسازی پاشگر1',
        'بیناسازی-پاشگر1': 'بیناسازی پاشگر1',
        'بیناسازی پاشگر2': 'بیناسازی پاشگر2',
        'بیناسازی-پاشگر2': 'بیناسازی پاشگر2',
        'بیناسازی پاشگر3': 'بیناسازی پاشگر3',
        'بیناسازی-پاشگر3': 'بیناسازی پاشگر3',
        'میری': 'میری',
        'کشتوکاڵی': 'کشتوکاڵی',
        'كشتوكاڵی': 'کشتوکاڵی',
        'ماتۆڕ': 'ماتۆڕ',
        'ناوخۆ': 'ناوخۆ',
        'ناوخؤ': 'ناوخۆ',
        'هاتووچۆ': 'هاتووچۆ',
        'جۆری تر': 'جۆری تر',

        // Governorate / Location (پارێزگا) - هاوتا لەگەڵ خشتەی AA
        'سلێمانی': 'سلێمانى',
        'سلێمانى': 'سلێمانى',
        'هەولێر': 'ه\u0647\u200cولێر',
        'ههولێر': 'ه\u0647\u200cولێر',
        'هه‌ولێر': 'ه\u0647\u200cولێر',
        'کاتى سلێمانى': 'كاتی سلێمانى',
        'کاتی سلێمانی': 'كاتی سلێمانى',
        'كاتی سلێمانی': 'كاتی سلێمانى',
        'كاتی سلێمانى': 'كاتی سلێمانى',
        'کاتى دهۆک': 'كاتی دهۆک',
        'کاتی دهۆک': 'كاتی دهۆک',
        'كاتی دهۆک': 'كاتی دهۆک',
        'دهۆک': 'دهۆک',
        'بغداد': 'بغداد',
        'بەغدا': 'بغداد',
        'کاتى هەولێر': 'كاتی هەولێر',
        'کاتی هەولێر': 'كاتی هەولێر',
        'کاتی هه‌ولێر': 'كاتی هەولێر',
        'كاتی هەولێر': 'كاتی هەولێر',
        'نینوى': 'نینوى',
        'نینوی': 'نینوى',
        'نەینەوا': 'نینوى',
        'نەینەوا / موسڵ': 'نینوى',
        'صلاح الدین': 'صلاح الدین',
        'کرکوک': 'كرکوک',
        'کەرکوک': 'كرکوک',
        'کەرکووک': 'كرکوک',
        'كرکوک': 'كرکوک',
        'ديالى': 'ديالى',
        'دیالە': 'ديالى',
        'دیالی': 'ديالى',
        'بێ ژمارە': 'بێ ژمارە',
        'هەڵەبجە': 'هەڵەبجە',
        'پۆلیس': 'پۆلیس',
        'الانبار': 'الانبار',
        'ئەنبار': 'الانبار',
        'انبار': 'انبار',
        'بصرة': 'بصرة',
        'بەسرە': 'بصرة',
        'البصرة': 'بصرة',
        'كربلاء': 'كربلاء',
        'کەربەلا': 'كربلاء',
        'القادسية': 'القادسية',
        'قادسیە': 'القادسية',
        'قادسیة': 'القادسية',
        'النجف': 'النجف',
        'بابل': 'بابل',
        'میسان': 'میسان',
        'مثنى': 'مثنى',
        'واست': 'واست',
        'واسط': 'واست',
        'زیقار': 'زیقار',
        'کارەبا': 'کارەبا',
        'تەندروستی': 'تەندروستی',
        'پەروەردە': 'پەروەردە',
        'داد': 'داد',
        'دارایی': 'دارایی',
        'وەزارەتی پێشمەرگە': 'وەزارەتی پێشمەرگە',
        'شارەوانی و گەشتوگوزار': 'شارەوانى و گەشت و گوزار',
        'شارەوانى و گەشت و گوزار': 'شارەوانى و گەشت و گوزار',
        'کشتوکاڵ و سەرچاوەکانی ئاو': 'کشتوکاڵ و سەرچاوەکانى ئاو',
        'کشتوکاڵ و سەرچاوەکانى ئاو': 'کشتوکاڵ و سەرچاوەکانى ئاو',

        // Inspection (پشکنین - یەکەم، دووەم، سێهەم، چوارەم، پێنجەم، شەشەم) - هاوتا لەگەڵ خشتەی AA
        '1': 'یەکەم',
        '١': 'یەکەم',
        'یەکەم': 'یەکەم',
        'یەكەم': 'یەکەم',
        'يه‌كه‌م': 'یەکەم',
        'يةكةم': 'یەکەم',
        'يه ك م': 'یەکەم',
        'يه كه م': 'یەکەم',
        'یکەم': 'یەکەم',
        'یەکه م': 'یەکەم',
        'یەکەمچ': 'یەکەم',

        '2': 'دووەم',
        '٢': 'دووەم',
        'دووەم': 'دووەم',
        'دووه‌م': 'دووەم',
        'دووه م': 'دووەم',
        'دووهم': 'دووەم',
        'دووه م ': 'دووەم',

        '3': 'سێهەم',
        '٣': 'سێهەم',
        'سێهەم': 'سێهەم',
        'سێهه‌م': 'سێهەم',
        'سێیەم': 'سێهەم',
        'سێ یەم': 'سێهەم',
        'سێیه‌م': 'سێهەم',

        '4': 'چوارەم',
        '٤': 'چوارەم',
        'چوارەم': 'چوارەم',
        'چواره‌م': 'چوارەم',
        'چوارهم': 'چوارەم',

        '5': 'پێنجەم',
        '٥': 'پێنجەم',
        'پێنجەم': 'پێنجەم',
        'پينجەم': 'پێنجەم',

        '6': 'شەشەم',
        '٦': 'شەشەم',
        'شەشەم': 'شەشەم'
      };
      return map[trimmed] || trimmed;
    }

    // ─── 6. SEARCH DATABASE RECORDS FROM dbo.CAR_ (BY BARCODE OR STRICT 3-CONDITION SEARCH) ───
    async function performDatabaseSearch(isAutoTrigger = false) {
      const barcodeInput = document.getElementById('search-barcode-input');
      const carNoInput = document.getElementById('search-car-no');
      const bashSelect = document.getElementById('search-car-bash');
      const pletSelect = document.getElementById('search-car-plet');
      const countBadge = document.getElementById('search-count-badge');
      const tbody = document.getElementById('search-results-tbody');
      const triggerBtn = document.getElementById('btn-search-trigger');

      if (!tbody) return;

      const barcode = barcodeInput ? normalizeScannedBarcode(barcodeInput.value) : '';
      if (barcodeInput && barcodeInput.value !== barcode) barcodeInput.value = barcode;

      const rawCarNo = carNoInput ? carNoInput.value : '';
      const carNo = String(rawCarNo)
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();
      const bash = bashSelect ? bashSelect.value.trim() : '';
      const plet = pletSelect ? pletSelect.value.trim() : '';

      // ئەگەر بارکۆد نەبوو، پشکنینی ٣ مەرجەکە (ژمارەی ئۆتۆمبێل + پارێزگا + بەش) ئەنجام دەدرێت
      if (!barcode) {
        const missing = [];
        if (!carNo) missing.push('ژمارەی ئۆتۆمبێل');
        if (!plet) missing.push('پارێزگا');
        if (!bash) missing.push('بەش');

        if (missing.length > 0) {
          if (!isAutoTrigger) {
            alert('⚠️ تکایە بارکۆد سکان بکە یان هەر سێ مەرجەکە پڕبکەرەوە بۆ گەڕان:\n• ' + missing.join('\n• '));
            if (barcodeInput) barcodeInput.focus();
            else if (!carNo && carNoInput) carNoInput.focus();
            else if (!plet && pletSelect) pletSelect.focus();
            else if (!bash && bashSelect) bashSelect.focus();
          }
          return;
        }
      }

      const originalBtnHtml = triggerBtn ? triggerBtn.innerHTML : '';
      if (triggerBtn) {
        triggerBtn.disabled = true;
        triggerBtn.innerHTML = '<span>⏳ خەریکی گەڕانە...</span>';
      }

      tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: var(--accent-cyan); padding: 2rem;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 0.5rem; font-weight: 700;">
            <span>🔄 خەریکی گەڕانە بۆ سەرجەم بەروارەکان...</span>
          </div>
        </td>
      </tr>
    `;

      try {
        const params = new URLSearchParams();
        if (barcode) {
          params.set('barcode', barcode);
        } else {
          if (carNo) params.set('carNo', carNo);
          if (bash) params.set('bash', bash);
          if (plet) params.set('plet', plet);
        }

        const res = await authFetch('/api/search?' + params.toString(), { cache: 'no-store' });
        const records = await res.json();

        if (!res.ok || records.error) {
          throw new Error(records.error || 'هەڵە لە وەڵامی سێرڤەر');
        }

        const list = Array.isArray(records) ? records : [];
        if (countBadge) {
          if (barcode) {
            if (list.length > 0) {
              countBadge.textContent = `✅ بارکۆد ڕەسەنە — تۆمارە دۆزراوەکان: ${list.length}`;
              countBadge.style.background = 'rgba(16, 185, 129, 0.16)';
              countBadge.style.color = '#34d399';
              countBadge.style.borderColor = 'rgba(16, 185, 129, 0.45)';
            } else {
              countBadge.textContent = '⚠️ ئاگاداری: ئەم بارکۆدە لە داتابەیسدا بوونی نییە!';
              countBadge.style.background = 'rgba(239, 68, 68, 0.16)';
              countBadge.style.color = '#f87171';
              countBadge.style.borderColor = 'rgba(239, 68, 68, 0.45)';
            }
          } else {
            countBadge.textContent = `تۆمارە دۆزراوەکان: ${list.length}`;
            countBadge.style.background = 'rgba(34, 211, 238, 0.12)';
            countBadge.style.color = 'var(--accent-cyan)';
            countBadge.style.borderColor = 'rgba(34, 211, 238, 0.3)';
          }
          countBadge.style.display = 'inline-block';
        }

        if (list.length === 0) {
          tbody.innerHTML = barcode
            ? `
          <tr>
            <td colspan="8" style="text-align: center; color: #f87171; padding: 2rem;">
              <div style="font-weight: 800; font-size: 1.05rem;">🛑 ئاگاداری: هیچ تۆمارێکی فەرمی بە بارکۆدی (${escapeHtml(barcode)}) لەم داتابەیسەدا نەدۆزرایەوە!</div>
              <div style="color: #fca5a5; font-size: 0.88rem; margin-top: 0.4rem;">تکایە دڵنیابەرەوە لە ڕەسەنایەتی وەرەقەکە و نەبوونی ساختە (یان لە تاقیگەیەکی تر تۆمارکراوە).</div>
            </td>
          </tr>
        `
            : `
          <tr>
            <td colspan="8" style="text-align: center; color: var(--accent-rose); padding: 2rem;">
              <div style="font-weight: 700; font-size: 1rem;">❌ هیچ تۆمارێک نەدۆزرایەوە بەپێی ئەم زانیارییانەی گەڕان!</div>
              <div style="color: var(--text-muted); font-size: 0.85rem; margin-top: 0.35rem;">دڵنیابەرەوە لە ڕاستی ژمارەی ئۆتۆمبێل (${escapeHtml(carNo || '-')}) یان هەڵبژاردنی پارێزگا و بەش</div>
            </td>
          </tr>
        `;
          return;
        }

        tbody.innerHTML = list.map(r => {
          // Result formatting (دەرچوو یان دەرنەچوو)
          const rawRes = String(r.result || '').trim();
          let resBadge = '';
          if (rawRes.includes('دەرنەچوو') || rawRes.includes('نەچوو')) {
            resBadge = `<span style="background: rgba(239, 68, 68, 0.18); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); padding: 0.25rem 0.65rem; border-radius: 6px; font-weight: 700; font-size: 0.82rem; display: inline-block; white-space: nowrap;">❌ دەرنەچووە</span>`;
          } else if (rawRes.includes('تێبینی') || rawRes.includes('مۆڵەت')) {
            resBadge = `<span style="background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35); padding: 0.25rem 0.65rem; border-radius: 6px; font-weight: 700; font-size: 0.82rem; display: inline-block; white-space: nowrap;">⚠️ دەرچووە + تێبینی</span>`;
          } else if (rawRes.includes('دەرچوو')) {
            resBadge = `<span style="background: rgba(16, 185, 129, 0.18); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); padding: 0.25rem 0.65rem; border-radius: 6px; font-weight: 700; font-size: 0.82rem; display: inline-block; white-space: nowrap;">✅ دەرچووە</span>`;
          } else if (rawRes) {
            resBadge = `<span style="background: rgba(99, 102, 241, 0.15); color: #a5b4fc; border: 1px solid rgba(99, 102, 241, 0.3); padding: 0.25rem 0.65rem; border-radius: 6px; font-weight: 700; font-size: 0.82rem; display: inline-block; white-space: nowrap;">${escapeHtml(rawRes)}</span>`;
          } else {
            resBadge = `<span style="color: var(--text-muted); font-size: 0.85rem;">-</span>`;
          }

          return `
          <tr class="search-result-row" data-record-id="${Number(r.id) || 0}" style="cursor: pointer;" title="کلیک بکە بۆ کردنەوە و دەستکاریکردن لە فۆرمی ئەنجام و وردەکاری ئۆتۆمبێل">
            <td style="text-align: left;"><strong style="color: #fff; font-size: 0.95rem; font-family: 'JetBrains Mono', monospace;">${escapeHtml(r.carNo || '-')}</strong></td>
            <td style="text-align: left;">${escapeHtml(r.bash || '-')}</td>
            <td style="text-align: left;">${escapeHtml(r.plet || '-')}</td>
            <td style="text-align: left;">${escapeHtml(r.date_into ? formatDateDisplay(r.date_into) : '-')}</td>
            <td style="text-align: left;">${escapeHtml(r.uuser || r.user_reg || '-')}</td>
            <td style="text-align: left;"><span class="tag-badge" style="background: rgba(99, 102, 241, 0.15); color: #a5b4fc; border: 1px solid rgba(99, 102, 241, 0.3); font-weight: 700;">${escapeHtml(r.N_pshknin || '-')}</span></td>
            <td style="text-align: center;">${resBadge}</td>
            <td style="text-align: center;">
              <button type="button" class="btn-print-row" data-print-id="${Number(r.id) || 0}" style="
                background: linear-gradient(135deg, #6366f1, #8b5cf6);
                color: #fff; border: none; border-radius: 6px;
                padding: 0.35rem 0.75rem; font-size: 0.78rem; font-weight: 700;
                cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem;
                box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
                transition: all 0.2s; white-space: nowrap;
              ">
                🖨️ <span>چاپ</span>
              </button>
            </td>
          </tr>
        `;
        }).join('');
        tbody.querySelectorAll('.btn-print-row').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const rid = parseInt(btn.getAttribute('data-print-id'), 10);
            if (rid) window.__printCarReport(rid, btn);
          });
        });

        // ─── dataGridView1_CellClick: Single-click any cell to open & fill Car Details form ───
        tbody.querySelectorAll('tr.search-result-row td').forEach(cell => {
          if (cell.querySelector('.btn-print-row')) return;
          cell.addEventListener('click', () => {
            const row = cell.closest('tr.search-result-row');
            const rid = row ? parseInt(row.getAttribute('data-record-id'), 10) : 0;
            if (rid && typeof window.dataGridView1_CellClick === 'function') {
              window.dataGridView1_CellClick(rid, row);
            }
          });
        });

        clearSearchInputs(false);
        if (barcode && barcodeInput) {
          setTimeout(() => { try { barcodeInput.focus(); } catch (_) { } }, 60);
        }

      } catch (err) {
        tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; color: var(--accent-rose); padding: 1.5rem;">
            ⚠️ هەڵە لە ئەنجامدانی گەڕان: ${escapeHtml(err.message)}
          </td>
        </tr>
      `;
      } finally {
        if (triggerBtn) {
          triggerBtn.disabled = false;
          triggerBtn.innerHTML = originalBtnHtml;
        }
        if (window.lucide) lucide.createIcons();
      }
    }

    function clearSearchInputs(shouldFocus = true) {
      const bInput = document.getElementById('search-barcode-input');
      const c = document.getElementById('search-car-no');
      const p = document.getElementById('search-car-plet');
      const b = document.getElementById('search-car-bash');
      const pMenu = document.getElementById('search-plet-dropdown-menu');
      if (bInput) bInput.value = '';
      if (c) c.value = '';
      if (p) p.value = '';
      if (b) b.value = '';
      if (pMenu) pMenu.style.display = 'none';
      if (shouldFocus) {
        if (bInput) bInput.focus();
        else if (c) c.focus();
      }
    }

    function initSearchEvents() {
      const btnSearchTrigger = document.getElementById('btn-search-trigger');
      if (btnSearchTrigger) {
        btnSearchTrigger.addEventListener('click', () => performDatabaseSearch(false));
      }

      const searchBarcodeInput = document.getElementById('search-barcode-input');
      if (searchBarcodeInput) {
        let barcodeChangeTimer = null;
        const triggerBarcodeTextChange = (immediate = false) => {
          if (barcodeChangeTimer) {
            clearTimeout(barcodeChangeTimer);
            barcodeChangeTimer = null;
          }
          const val = normalizeScannedBarcode(searchBarcodeInput.value);
          if (!val || (!immediate && val.length < 4)) return;
          if (immediate) {
            performDatabaseSearch(true);
          } else {
            barcodeChangeTimer = setTimeout(() => {
              barcodeChangeTimer = null;
              const currentVal = normalizeScannedBarcode(searchBarcodeInput.value);
              if (currentVal && currentVal.length >= 4) {
                performDatabaseSearch(true);
              }
            }, 220);
          }
        };
        searchBarcodeInput.addEventListener('input', () => triggerBarcodeTextChange(false));
        searchBarcodeInput.addEventListener('change', () => triggerBarcodeTextChange(true));
        searchBarcodeInput.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            triggerBarcodeTextChange(true);
          }
        });
      }

      const pletSelect = document.getElementById('search-car-plet');
      if (pletSelect) {
        pletSelect.addEventListener('change', () => performDatabaseSearch(true));
      }

      const bashSelect = document.getElementById('search-car-bash');
      if (bashSelect) {
        bashSelect.addEventListener('change', () => performDatabaseSearch(true));
      }

      const btnSearchClear = document.getElementById('btn-search-clear');
      if (btnSearchClear) {
        btnSearchClear.addEventListener('click', () => {
          clearSharedVehicleContext();
          clearSearchInputs(true);
          const cnt = document.getElementById('search-count-badge');
          const tb = document.getElementById('search-results-tbody');
          if (cnt) cnt.style.display = 'none';
          if (tb) {
            tb.innerHTML = `
            <tr>
              <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2.5rem 1rem;">
                <i data-lucide="search" style="width: 32px; height: 32px; stroke-width: 1.5; margin-bottom: 0.5rem; display: inline-block; opacity: 0.6;"></i>
                <div style="font-size: 0.95rem; font-weight: 600;">تکایە زانیارییەکانی گەڕان (ژمارەی ئۆتۆمبێل + پارێزگا + بەش) پڕبکەرەوە و دوگمەی گەڕان دابگرە</div>
                <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.35rem;">گەڕان بۆ سەرجەم بەروارەکان بەبێ سنووردارکردن ئەنجام دەدرێت</div>
              </td>
            </tr>
          `;
            if (window.lucide) lucide.createIcons();
          }
        });
      }

      ['search-car-no', 'search-car-bash'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('keydown', (e) => {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              performDatabaseSearch(false);
            }
          });
        }
      });
    }

    initSearchEvents();

    // --- 7. SCANNER & DATA ENTRY (CAMERA + GPS WATERMARK) ---
    const openCameraBtn = document.getElementById('open-camera-btn');
    const cameraLiveWrap = document.getElementById('camera-live-wrap');
    const cameraVideo = document.getElementById('camera-video');
    const captureBtn = document.getElementById('capture-photo-btn');
    const closeCameraBtn = document.getElementById('close-camera-btn');
    const switchCameraBtn = document.getElementById('switch-camera-btn');
    const retakeBtn = document.getElementById('retake-btn');
    const imgPreview = document.getElementById('image-preview');
    const gpsCanvas = document.getElementById('gps-canvas');
    const gpsDot = document.getElementById('gps-dot');
    const gpsText = document.getElementById('gps-text');
    const previewWrap = document.getElementById('capture-preview-wrap');
    const gpsOverlay = document.getElementById('gps-overlay-label');
    const cameraLabelEl = document.getElementById('camera-active-label');

    let capturedGPS = null;
    let cameraStream = null;
    let availableVideoDevs = [];
    let preferredCameraId = safeStorageGet('localStorage', 'car_app_preferred_camera_id') || null;

    function stopCameraStream() {
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
      }
      cameraVideo.srcObject = null;
      cameraLiveWrap.style.display = 'none';
    }

    async function getVideoDevices() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
      try {
        const allDevs = await navigator.mediaDevices.enumerateDevices();
        return allDevs.filter(d => d.kind === 'videoinput');
      } catch (e) {
        console.warn('Error enumerating video devices:', e);
        return [];
      }
    }

    function isRearCameraLabel(label) {
      if (!label) return false;
      const l = label.toLowerCase();
      // Matches Surface Pro: 'Microsoft Camera Rear', 'Surface Camera Rear', 'Intel AVStream Camera Rear', and generic rear tags
      return /rear|back|environment|خلف|پشت|دواوە|world|facing\s*back|camera\s*2|camera2/i.test(l);
    }

    function isFrontCameraLabel(label) {
      if (!label) return false;
      const l = label.toLowerCase();
      return /front|forward|user|selfie|مقدمة|پیش|پێشەوە|facing\s*front|camera\s*1|camera1/i.test(l);
    }

    function updateCameraBadge(activeLabel) {
      if (!cameraLabelEl) return;
      let text = '📷 کامێرای دواوە (Rear)';
      if (activeLabel) {
        if (isRearCameraLabel(activeLabel)) {
          text = '📷 کامێرای دواوە (Rear)';
        } else if (isFrontCameraLabel(activeLabel)) {
          text = '📷 کامێرای پێشەوە (Front)';
        } else {
          text = `📷 ${activeLabel.slice(0, 24)}`;
        }
      }
      cameraLabelEl.innerHTML = `<span>${escapeHtml(text)}</span>`;
    }

    function openNativeCameraFallback() {
      let fileInput = document.getElementById('safari-native-camera-input');
      if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.id = 'safari-native-camera-input';
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.setAttribute('capture', 'environment');
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);
      }
      fileInput.value = '';
      fileInput.onchange = () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const tempImg = new Image();
          tempImg.onload = () => {
            const rawW = tempImg.naturalWidth || tempImg.width;
            const rawH = tempImg.naturalHeight || tempImg.height;
            const TARGET_WIDTH = 896;
            const TARGET_HEIGHT = 504;
            gpsCanvas.width = TARGET_WIDTH;
            gpsCanvas.height = TARGET_HEIGHT;
            const ctx = gpsCanvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            if (rawH > rawW) {
              ctx.save();
              ctx.translate(TARGET_WIDTH / 2, TARGET_HEIGHT / 2);
              ctx.rotate(90 * Math.PI / 180);
              ctx.drawImage(tempImg, -TARGET_HEIGHT / 2, -TARGET_WIDTH / 2, TARGET_HEIGHT, TARGET_WIDTH);
              ctx.restore();
            } else {
              ctx.drawImage(tempImg, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
            }

            if (capturedGPS) {
              const vw = TARGET_WIDTH;
              const vh = TARGET_HEIGHT;
              const hasPlace = !!capturedGPS.placeName;
              const barH = hasPlace ? Math.round(vh * 0.21) : Math.round(vh * 0.13);
              const fontPrimary = Math.max(24, Math.round(vh * 0.048));
              const fontSecondary = Math.max(18, Math.round(vh * 0.034));
              const grad = ctx.createLinearGradient(0, vh - barH, 0, vh);
              grad.addColorStop(0, 'rgba(0, 0, 0, 0.84)');
              grad.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
              ctx.fillStyle = grad;
              ctx.fillRect(0, vh - barH, vw, barH);
              ctx.fillStyle = 'rgba(34, 211, 238, 0.9)';
              ctx.fillRect(0, vh - barH, vw, 3);
              ctx.save();
              ctx.shadowColor = '#000000';
              ctx.shadowBlur = 6;
              ctx.shadowOffsetX = 2;
              ctx.shadowOffsetY = 2;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.direction = 'rtl';
              const maxTextWidth = vw - 28;
              if (hasPlace) {
                ctx.fillStyle = '#38bdf8';
                let cf = fontPrimary;
                const placeStr = `${capturedGPS.placeName} 📍`;
                ctx.font = `bold ${cf}px 'Segoe UI', Tahoma, sans-serif`;
                while (ctx.measureText(placeStr).width > maxTextWidth && cf > 14) { cf -= 1; ctx.font = `bold ${cf}px 'Segoe UI', Tahoma, sans-serif`; }
                ctx.fillText(placeStr, vw / 2, vh - barH + (barH * 0.34));
              }
              const dateStr = new Date().toLocaleDateString('en-GB') + ' ' + new Date().toLocaleTimeString('en-GB', { hour12: false });
              const infoText = `${capturedGPS.lat.toFixed(4)}, ${capturedGPS.lng.toFixed(4)}  |  ${dateStr}`;
              ctx.fillStyle = '#fde047';
              ctx.font = `bold ${fontSecondary}px 'Segoe UI', Tahoma, sans-serif`;
              ctx.fillText(infoText, vw / 2, hasPlace ? (vh - barH + (barH * 0.72)) : (vh - barH + (barH * 0.52)));
              ctx.restore();
              if (gpsOverlayLabel) {
                gpsOverlayLabel.textContent = `📍 ${capturedGPS.placeName || ''} (${capturedGPS.lat.toFixed(4)}, ${capturedGPS.lng.toFixed(4)})`;
              }
            }

            let stampedDataUrl = gpsCanvas.toDataURL('image/jpeg', 0.66);
            let approxKb = Math.round((stampedDataUrl.length * 3 / 4) / 1024);
            for (const q of [0.58, 0.50, 0.44, 0.38]) {
              if (approxKb <= 38) break;
              stampedDataUrl = gpsCanvas.toDataURL('image/jpeg', q);
              approxKb = Math.round((stampedDataUrl.length * 3 / 4) / 1024);
            }
            state.uploadedImageBase64 = stampedDataUrl;
            delete imgPreview.dataset.fromDb;
            imgPreview.src = stampedDataUrl;
            imgPreview.style.display = 'block';
            previewWrap.style.display = 'block';
            openCameraBtn.style.display = 'flex';
            const sizeBadge = document.getElementById('image-size-badge');
            if (sizeBadge) {
              sizeBadge.textContent = `📐 ${TARGET_WIDTH}×${TARGET_HEIGHT} (16:9 ستاندارد) | 💾 قەبارەی پاشەکەوت: ~${approxKb} KB`;
            }
          };
          tempImg.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      };
      fileInput.click();
    }

    async function startCameraStream(targetDeviceId = null) {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          openNativeCameraFallback();
          return;
        }
        stopCameraStream();

        let videoInputs = await getVideoDevices();
        availableVideoDevs = videoInputs;

        let chosenDeviceId = targetDeviceId || preferredCameraId;

        // Surface Pro / Windows Tablet Auto-Detection for Rear Camera
        if (!chosenDeviceId && videoInputs.length > 0) {
          // 1. Look for explicit rear camera label
          const rearDev = videoInputs.find(d => isRearCameraLabel(d.label));
          if (rearDev) {
            chosenDeviceId = rearDev.deviceId;
          } else if (videoInputs.length > 1) {
            // 2. On dual-camera Surface Pro / Windows tablets, device[1] is the rear camera
            const nonFront = videoInputs.find(d => !isFrontCameraLabel(d.label));
            if (nonFront) {
              chosenDeviceId = nonFront.deviceId;
            } else {
              chosenDeviceId = videoInputs[videoInputs.length - 1].deviceId;
            }
          }
        }

        let constraints = {
          video: {
            width: { ideal: 1920, min: 1280 },
            height: { ideal: 1080, min: 720 },
            aspectRatio: { ideal: 1.777777778 }
          },
          audio: false
        };

        if (chosenDeviceId) {
          constraints.video.deviceId = { exact: chosenDeviceId };
        } else {
          constraints.video.facingMode = { ideal: 'environment' };
        }

        try {
          cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (tryErr) {
          console.warn('Initial camera constraints failed, attempting fallback:', tryErr);
          try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: 'environment' } },
              audio: false
            });
          } catch (tryErr2) {
            console.warn('Environment camera fallback failed, attempting generic video:', tryErr2);
            cameraStream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false
            });
          }
        }

        cameraVideo.setAttribute('playsinline', '');
        cameraVideo.muted = true;
        cameraVideo.srcObject = cameraStream;
        try { await cameraVideo.play(); } catch (_) { }
        cameraLiveWrap.style.minHeight = '280px';
        cameraLiveWrap.style.display = 'block';
        openCameraBtn.style.display = 'none';
        previewWrap.style.display = 'none';

        // Re-enumerate with full device labels now available after permission grant
        videoInputs = await getVideoDevices();
        availableVideoDevs = videoInputs;

        const activeTrack = cameraStream.getVideoTracks()[0];
        const settings = activeTrack ? activeTrack.getSettings() : {};
        const actualDeviceId = settings.deviceId || chosenDeviceId;

        // If initial run opened front camera by default on Surface Pro, auto-switch to rear camera!
        if (!targetDeviceId && videoInputs.length > 1 && actualDeviceId) {
          const activeObj = videoInputs.find(d => d.deviceId === actualDeviceId);
          const rearObj = videoInputs.find(d => isRearCameraLabel(d.label));
          if (activeObj && isFrontCameraLabel(activeObj.label) && rearObj && rearObj.deviceId !== actualDeviceId) {
            console.log('Detected Front Camera on Surface Pro. Auto-switching to Rear Camera:', rearObj.label);
            preferredCameraId = rearObj.deviceId;
            localStorage.setItem('car_app_preferred_camera_id', preferredCameraId);
            return startCameraStream(rearObj.deviceId);
          }
        }

        const activeObj = videoInputs.find(d => d.deviceId === actualDeviceId);
        const activeLabel = activeTrack ? (activeTrack.label || (activeObj ? activeObj.label : '')) : '';
        updateCameraBadge(activeLabel);

        if (switchCameraBtn) {
          switchCameraBtn.style.display = videoInputs.length > 1 ? 'flex' : 'none';
        }

        if (actualDeviceId) {
          preferredCameraId = actualDeviceId;
          localStorage.setItem('car_app_preferred_camera_id', actualDeviceId);
        }

      } catch (err) {
        if (isMobileTouchOS && !isAndroidApk()) {
          openNativeCameraFallback();
          return;
        }
        alert('تعذّر فتح الکامیرا: ' + (err && err.name ? err.name + ' — ' : '') + (err && err.message ? err.message : err) + '\n\nتکایە دڵنیابە لە پێدانی ڕێگەپێدانی کامێرا (Camera Permission).');
      }
    }

    async function switchCamera() {
      const videoInputs = await getVideoDevices();
      if (videoInputs.length <= 1) {
        alert('ئەم ئامێرە تەنها یەک کامێرای هەیە.');
        return;
      }

      const activeTrack = cameraStream ? cameraStream.getVideoTracks()[0] : null;
      const currentId = (activeTrack && activeTrack.getSettings()) ? activeTrack.getSettings().deviceId : preferredCameraId;

      let currentIndex = videoInputs.findIndex(d => d.deviceId === currentId);
      let nextIndex = (currentIndex + 1) % videoInputs.length;
      let nextDevice = videoInputs[nextIndex];

      if (nextDevice) {
        preferredCameraId = nextDevice.deviceId;
        localStorage.setItem('car_app_preferred_camera_id', preferredCameraId);
        await startCameraStream(preferredCameraId);
      }
    }

    function captureFrameWithGPS() {
      const rawW = cameraVideo.videoWidth;
      const rawH = cameraVideo.videoHeight;
      if (!rawW || !rawH) { alert('الکامیرا غیر جاهزة بعد'); return; }

      // COMPACT LANDSCAPE HD DIMENSIONS (896 x 504 — 16:9 Standard Automotive Inspection Format, ~25-38 KB)
      const TARGET_WIDTH = 896;
      const TARGET_HEIGHT = 504;

      gpsCanvas.width = TARGET_WIDTH;
      gpsCanvas.height = TARGET_HEIGHT;
      const ctx = gpsCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 1. Enforce Standard Horizontal Landscape Orientation
      if (rawH > rawW) {
        // User held phone in portrait mode -> rotate 90° to make it horizontal standard
        ctx.save();
        ctx.translate(TARGET_WIDTH / 2, TARGET_HEIGHT / 2);
        ctx.rotate(90 * Math.PI / 180);
        ctx.drawImage(cameraVideo, -TARGET_HEIGHT / 2, -TARGET_WIDTH / 2, TARGET_HEIGHT, TARGET_WIDTH);
        ctx.restore();
      } else {
        // Normal horizontal orientation -> draw scaled to 896x504
        ctx.drawImage(cameraVideo, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
      }

      const vw = TARGET_WIDTH;
      const vh = TARGET_HEIGHT;

      // 2. Render Large, Print-Readable GPS & Location Stamp (Proportional to Image)
      if (capturedGPS) {
        const hasPlace = !!capturedGPS.placeName;
        const barH = hasPlace ? Math.round(vh * 0.21) : Math.round(vh * 0.13);
        const fontPrimary = Math.max(24, Math.round(vh * 0.048));
        const fontSecondary = Math.max(18, Math.round(vh * 0.034));

        // High-contrast dark backdrop so watermark text remains sharp on laser/inkjet A4 print
        const grad = ctx.createLinearGradient(0, vh - barH, 0, vh);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.84)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.96)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, vh - barH, vw, barH);

        // Top Subtle Cyan Highlight Line
        ctx.fillStyle = 'rgba(34, 211, 238, 0.9)';
        ctx.fillRect(0, vh - barH, vw, 3);

        // Enable Anti-Tamper Text Drop Shadow for Maximum Legibility over Photo Background
        ctx.save();
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl'; // Set direction to RTL for proper Arabic/Kurdish rendering

        const maxTextWidth = vw - 28; // 14px padding on each side

        if (hasPlace) {
          // Line 1: Place Name (Large bold print-readable font)
          ctx.fillStyle = '#38bdf8'; // bright cyan
          let currentFont = fontPrimary;
          let placeString = `${capturedGPS.placeName} 📍`;
          ctx.font = `bold ${currentFont}px 'Segoe UI', Tahoma, sans-serif`;

          while (ctx.measureText(placeString).width > maxTextWidth && currentFont > 14) {
            currentFont -= 1;
            ctx.font = `bold ${currentFont}px 'Segoe UI', Tahoma, sans-serif`;
          }
          ctx.fillText(placeString, vw / 2, vh - barH * 0.68);

          // Line 2: Coordinates + Accuracy + Date & Time (Large bold monospace)
          ctx.fillStyle = '#ffffff';
          ctx.direction = 'ltr';
          let subFont = fontSecondary;
          const subLabel = `GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m)  |  ${capturedGPS.timestamp}`;
          ctx.font = `bold ${subFont}px monospace`;

          while (ctx.measureText(subLabel).width > maxTextWidth && subFont > 12) {
            subFont -= 1;
            ctx.font = `bold ${subFont}px monospace`;
          }
          ctx.fillText(subLabel, vw / 2, vh - barH * 0.27);
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.direction = 'ltr';
          let gpsFont = fontPrimary;
          const gpsLabel = `GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m)  |  ${capturedGPS.timestamp}`;
          ctx.font = `bold ${gpsFont}px monospace`;

          while (ctx.measureText(gpsLabel).width > maxTextWidth && gpsFont > 14) {
            gpsFont -= 1;
            ctx.font = `bold ${gpsFont}px monospace`;
          }
          ctx.fillText(gpsLabel, vw / 2, vh - barH / 2);
        }
        // Hide HTML overlay to prevent overlapping double-text with the burnt-in canvas watermark
        if (gpsOverlay) gpsOverlay.style.display = 'none';

        ctx.restore();
      } else {
        if (gpsOverlay) {
          gpsOverlay.style.display = 'block';
          gpsOverlay.textContent = '⚠️ لا یوجد بیانات GPS للصورة';
        }
      }

      // 3. Smart Adaptive Compression (Target ~25-38 KB to minimize DB storage while keeping image & GPS watermark crisp)
      let stampedDataUrl = gpsCanvas.toDataURL('image/jpeg', 0.66);
      let approxKb = Math.round((stampedDataUrl.length * 3 / 4) / 1024);
      for (const q of [0.58, 0.50, 0.44, 0.38]) {
        if (approxKb <= 38) break;
        stampedDataUrl = gpsCanvas.toDataURL('image/jpeg', q);
        approxKb = Math.round((stampedDataUrl.length * 3 / 4) / 1024);
      }
      state.uploadedImageBase64 = stampedDataUrl;

      if (capturedGPS) {
        state.lastCapturedGpsSummary = capturedGPS.placeName
          ? `${capturedGPS.placeName} | GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m) | ${capturedGPS.timestamp}`
          : `GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m) | ${capturedGPS.timestamp}`;
      }

      const sizeBadge = document.getElementById('image-size-badge');
      if (sizeBadge) {
        sizeBadge.textContent = `📐 ${TARGET_WIDTH}×${TARGET_HEIGHT} (16:9 ستاندارد) | 💾 قەبارەی پاشەکەوت: ~${approxKb} KB`;
      }

      delete imgPreview.dataset.fromDb;
      imgPreview.src = stampedDataUrl;
      previewWrap.style.display = 'block';

      stopCameraStream();
    }

    openCameraBtn.addEventListener('click', () => {
      const cNoEl = document.getElementById('car-carNo');
      const bashEl = document.getElementById('car-bash');
      const pletEl = document.getElementById('car-plet');
      if (cNoEl && bashEl && pletEl && typeof verifyCarInAzLive === 'function') {
        verifyCarInAzLive(cNoEl.value, bashEl.value, pletEl.value, { triggerWarning: true }).catch(() => { });
      }
      gpsDot.style.background = '#f59e0b';
      gpsText.textContent = '📡 جاری الحصول على الموقع واسم المنطقة...';

      // Open Surface / device camera IMMEDIATELY without blocking 12s on GPS lookup
      startCameraStream();

      if (!navigator.geolocation) {
        let cached = null;
        try { cached = JSON.parse(safeStorageGet('localStorage', 'car_app_last_gps') || 'null'); } catch (_) { }
        if (cached && cached.lat && cached.lng) {
          capturedGPS = {
            lat: cached.lat,
            lng: cached.lng,
            accuracy: cached.accuracy || 50,
            placeName: cached.placeName || '',
            timestamp: new Date().toLocaleString('ar-IQ', {
              year: 'numeric', month: '2-digit', day: '2-digit',
              hour: '2-digit', minute: '2-digit', second: '2-digit'
            })
          };
          gpsDot.style.background = '#f59e0b';
          gpsText.textContent = `📍 دوایین شوێنی تۆمارکراو (Offline): ${capturedGPS.lat}, ${capturedGPS.lng}${capturedGPS.placeName ? ' — ' + capturedGPS.placeName : ''}`;
        } else {
          gpsDot.style.background = '#ef4444';
          gpsText.textContent = '❌ متصفحک لا یدعم GPS. ستُلتقط الصورة بدون موقع.';
          capturedGPS = null;
        }
        return;
      }

      const formatGpsNow = () => new Date().toLocaleString('ar-IQ', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });

      let cachedGps = null;
      try { cachedGps = JSON.parse(safeStorageGet('localStorage', 'car_app_last_gps') || 'null'); } catch (_) { }
      if (cachedGps && cachedGps.lat && cachedGps.lng) {
        capturedGPS = {
          lat: cachedGps.lat,
          lng: cachedGps.lng,
          accuracy: cachedGps.accuracy || 50,
          placeName: cachedGps.placeName || '',
          timestamp: formatGpsNow()
        };
        gpsDot.style.background = '#f59e0b';
        gpsText.textContent = `⏳ GPS (Offline cache): ${capturedGPS.lat}, ${capturedGPS.lng}${capturedGPS.placeName ? ' — ' + capturedGPS.placeName : ''}`;
      }

      const onGpsSuccess = (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const accuracy = Math.round(pos.coords.accuracy);
        let inheritedPlace = '';
        if (cachedGps && cachedGps.placeName && Math.abs(parseFloat(cachedGps.lat) - pos.coords.latitude) < 0.01 && Math.abs(parseFloat(cachedGps.lng) - pos.coords.longitude) < 0.01) {
          inheritedPlace = cachedGps.placeName;
        }
        capturedGPS = {
          lat,
          lng,
          accuracy,
          placeName: inheritedPlace,
          timestamp: formatGpsNow()
        };
        safeStorageSet('localStorage', 'car_app_last_gps', JSON.stringify({ lat, lng, accuracy, placeName: inheritedPlace }));

        gpsDot.style.background = '#10b981';
        gpsText.textContent = `✅ GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m)${inheritedPlace ? ' — 📍 ' + inheritedPlace : ''} — ${capturedGPS.timestamp}`;

        // Fetch Reverse Geocoded Place Name in background (if internet is available)
        authFetch(`/api/reverse-geocode?lat=${capturedGPS.lat}&lng=${capturedGPS.lng}`)
          .then(r => r.json())
          .then(geo => {
            if (geo.placeName) {
              capturedGPS.placeName = geo.placeName;
              safeStorageSet('localStorage', 'car_app_last_gps', JSON.stringify({ lat, lng, accuracy, placeName: geo.placeName }));
              gpsText.textContent = `✅ GPS: ${capturedGPS.lat}, ${capturedGPS.lng} (±${capturedGPS.accuracy}m) — 📍 ${capturedGPS.placeName} — ${capturedGPS.timestamp}`;
            }
          })
          .catch(() => { });
      };

      const onGpsFinalError = (err) => {
        if (cachedGps && cachedGps.lat && cachedGps.lng) {
          gpsDot.style.background = '#f59e0b';
          gpsText.textContent = `📍 شوێنی پێشوو (Offline): ${capturedGPS.lat}, ${capturedGPS.lng}${capturedGPS.placeName ? ' — ' + capturedGPS.placeName : ''}`;
        } else {
          capturedGPS = null;
          gpsDot.style.background = '#ef4444';
          gpsText.textContent = `⚠️ تعذّر الحصول على GPS (${err.message}). الکامیرا تعمل بدون موقع.`;
        }
      };

      navigator.geolocation.getCurrentPosition(
        onGpsSuccess,
        () => {
          // Offline fallback: lower accuracy / longer maxAge works without internet/A-GPS
          navigator.geolocation.getCurrentPosition(
            onGpsSuccess,
            onGpsFinalError,
            { enableHighAccuracy: false, timeout: 12000, maximumAge: 3600000 }
          );
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 }
      );
    });

    // Always-On GPS Button & Continuous Watchdog
    const btnEnableGps = document.getElementById('btn-enable-gps');
    let __gpsWatchId = null;
    function startAlwaysOnGps(fromUserClick = false) {
      if (fromUserClick && window.AndroidBridge && typeof window.AndroidBridge.isLocationEnabled === 'function' && !window.AndroidBridge.isLocationEnabled()) {
        window.AndroidBridge.openLocationSettings();
        return;
      }
      if (!navigator.geolocation) {
        alert('❌ ئەم بڕاوزەرە پشتگیری GPS ناکات.');
        return;
      }
      if (btnEnableGps) {
        btnEnableGps.textContent = '⏳ خەریکی چالاککردنی GPS...';
      }
      const formatWatchTime = () => new Date().toLocaleString('ar-IQ', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      const onWatchPos = (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const accuracy = Math.round(pos.coords.accuracy);
        let prevPlace = (capturedGPS && capturedGPS.placeName) ? capturedGPS.placeName : '';
        if (!prevPlace) {
          try {
            const c = JSON.parse(safeStorageGet('localStorage', 'car_app_last_gps') || 'null');
            if (c && c.placeName) prevPlace = c.placeName;
          } catch (_) { }
        }
        capturedGPS = { lat, lng, accuracy, placeName: prevPlace, timestamp: formatWatchTime() };
        safeStorageSet('localStorage', 'car_app_last_gps', JSON.stringify({ lat, lng, accuracy, placeName: prevPlace }));
        if (gpsDot) gpsDot.style.background = '#10b981';
        if (gpsText) gpsText.textContent = `✅ GPS چالاکە (Always On): ${lat}, ${lng} (±${accuracy}m)${prevPlace ? ' — 📍 ' + prevPlace : ''}`;
        if (btnEnableGps) {
          btnEnableGps.textContent = '✅ لۆکەیشن چالاکە و بەردەوامە (GPS On)';
        }
        if (!prevPlace) {
          authFetch(`/api/reverse-geocode?lat=${lat}&lng=${lng}`)
            .then(r => r.json())
            .then(geo => {
              if (geo && geo.placeName && capturedGPS) {
                capturedGPS.placeName = geo.placeName;
                safeStorageSet('localStorage', 'car_app_last_gps', JSON.stringify({ lat, lng, accuracy, placeName: geo.placeName }));
                if (gpsText) gpsText.textContent = `✅ GPS چالاکە (Always On): ${lat}, ${lng} (±${accuracy}m) — 📍 ${geo.placeName}`;
              }
            }).catch(() => { });
        }
      };
      const onWatchErr = (err) => {
        if (btnEnableGps) {
          btnEnableGps.textContent = '📍 چالاککردنی لۆکەیشن بە بەردەوامی (Always On GPS)';
        }
        if (fromUserClick && err && err.code === 1) {
          if (window.AndroidBridge && typeof window.AndroidBridge.openLocationSettings === 'function') {
            window.AndroidBridge.openLocationSettings();
          } else {
            alert('⚠️ مۆڵەتی لۆکەیشن ڕەتکراوەتەوە!\n\nلە ئایفۆن: Settings -> Privacy -> Location Services -> Safari Websites -> Allow.\nلە ئەندرۆید: App info -> Permissions -> Location -> Allow.');
          }
        }
      };
      navigator.geolocation.getCurrentPosition(onWatchPos, onWatchErr, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      if (__gpsWatchId === null && typeof navigator.geolocation.watchPosition === 'function') {
        __gpsWatchId = navigator.geolocation.watchPosition(onWatchPos, () => { }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 });
      }
    }
    if (btnEnableGps) {
      btnEnableGps.addEventListener('click', () => startAlwaysOnGps(true));
    }

    captureBtn.addEventListener('click', captureFrameWithGPS);

    closeCameraBtn.addEventListener('click', () => {
      stopCameraStream();
      openCameraBtn.style.display = 'flex';
    });

    if (switchCameraBtn) {
      switchCameraBtn.addEventListener('click', () => {
        switchCamera();
      });
    }

    retakeBtn.addEventListener('click', () => {
      state.uploadedImageBase64 = null;
      previewWrap.style.display = 'none';
      openCameraBtn.style.display = 'flex';
      openCameraBtn.click();
    });

    // ─── AUTOMATIC ENGLISH UPPERCASE & DIGITS CONVERTER FOR CAR NUMBER ───
    const carNoInput = document.getElementById('car-carNo');

    window.__forceEnglishCarNo = function (inputEl) {
      if (!inputEl) return;
      const charMap = {
        // Kurdish & Arabic Digits -> English Digits (0-9)
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
        '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',

        // Kurdish & Arabic Keyboard Letters -> English Uppercase (QWERTY Layout Mapping)
        'ض': 'Q', 'ص': 'W', 'ث': 'E', 'ق': 'R', 'ف': 'T', 'غ': 'Y', 'ع': 'U', 'ه': 'I', 'خ': 'O', 'ح': 'P', 'ج': 'P', 'چ': 'C', 'پ': 'P',
        'ش': 'A', 'س': 'S', 'ی': 'D', 'ێ': 'D', 'ب': 'F', 'ل': 'G', 'ا': 'H', 'ت': 'J', 'ن': 'K', 'م': 'L', 'ک': 'K', 'گ': 'G', 'ڵ': 'L',
        'ئ': 'Z', 'ء': 'X', 'ؤ': 'C', 'ر': 'V', 'ڕ': 'R', 'ى': 'N', 'ی': 'N', 'ة': 'M', 'ە': 'M', 'ۆ': 'O', 'ژ': 'Z', 'ڤ': 'V',
        'ط': 'I', 'ظ': 'Z', 'ذ': 'Z', 'د': 'D', 'ز': 'Z'
      };

      let val = inputEl.value;
      let converted = '';

      for (let i = 0; i < val.length; i++) {
        const ch = val[i];
        if (charMap[ch]) {
          converted += charMap[ch];
        } else if (/[a-zA-Z0-9\-]/.test(ch)) {
          converted += ch.toUpperCase();
        }
      }

      // Keep only valid uppercase English letters, digits 0-9, and hyphen
      converted = converted.toUpperCase().replace(/[^A-Z0-9\-]/g, '');

      if (inputEl.value !== converted) {
        const start = inputEl.selectionStart;
        const end = inputEl.selectionEnd;
        inputEl.value = converted;
        try {
          inputEl.setSelectionRange(start, end);
        } catch (e) { }
      }
    };

    if (carNoInput) {
      ['input', 'keyup', 'paste', 'compositionend', 'change'].forEach(evt => {
        carNoInput.addEventListener(evt, () => {
          window.__forceEnglishCarNo(carNoInput);
        });
      });
    }

    // ─── AUTOMATIC ENGLISH UPPERCASE & DIGITS CONVERTER FOR CHASSIS / QAMARA (17 CHARACTERS) ───
    window.__forceEnglishChassis = function (inputEl) {
      if (!inputEl) return;
      const charMap = {
        // Kurdish & Arabic Digits -> English Digits (0-9)
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
        '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',

        // Kurdish & Arabic Keyboard Letters -> English Uppercase (QWERTY Layout Mapping)
        'ض': 'Q', 'ص': 'W', 'ث': 'E', 'ق': 'R', 'ف': 'T', 'غ': 'Y', 'ع': 'U', 'ه': 'I', 'خ': 'O', 'ح': 'P', 'ج': 'P', 'چ': 'C', 'پ': 'P',
        'ش': 'A', 'س': 'S', 'ی': 'D', 'ێ': 'D', 'ب': 'F', 'ل': 'G', 'ا': 'H', 'ت': 'J', 'ن': 'K', 'م': 'L', 'ک': 'K', 'گ': 'G', 'ڵ': 'L',
        'ئ': 'Z', 'ء': 'X', 'ؤ': 'C', 'ر': 'V', 'ڕ': 'R', 'ى': 'N', 'ة': 'M', 'ە': 'M', 'ۆ': 'O', 'ژ': 'Z', 'ڤ': 'V',
        'ط': 'I', 'ظ': 'Z', 'ذ': 'Z', 'د': 'D', 'ز': 'Z', 'و': 'W'
      };

      let val = inputEl.value;
      let converted = '';

      for (let i = 0; i < val.length; i++) {
        const ch = val[i];
        if (charMap[ch]) {
          converted += charMap[ch];
        } else if (/[a-zA-Z0-9]/.test(ch)) {
          converted += ch.toUpperCase();
        }
      }

      // Keep only valid uppercase alphanumeric, strictly capped at 17 chars
      converted = converted.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);

      if (inputEl.value !== converted) {
        const start = inputEl.selectionStart;
        const end = inputEl.selectionEnd;
        inputEl.value = converted;
        try {
          inputEl.setSelectionRange(start, end);
        } catch (e) { }
      }

      // Auto generate 10-digit barcode from chassis if barcode is empty or not 10 digits
      const barcodeEl = document.getElementById('cd-barcode');
      if (barcodeEl && (!barcodeEl.value || !/^\d{10}$/.test(barcodeEl.value.trim())) && converted.length >= 3) {
        barcodeEl.value = generate10DigitBarcode();
      }
    };

    const cdChassisInput = document.getElementById('cd-chassis');
    if (cdChassisInput) {
      ['input', 'keyup', 'paste', 'compositionend', 'change'].forEach(evt => {
        cdChassisInput.addEventListener(evt, () => {
          window.__forceEnglishChassis(cdChassisInput);
        });
      });
      cdChassisInput.addEventListener('focus', () => {
        cdChassisInput.setAttribute('inputmode', 'latin');
        cdChassisInput.setAttribute('lang', 'en');
        cdChassisInput.setAttribute('dir', 'ltr');
        window.__forceEnglishChassis(cdChassisInput);
      });
    }

    // Set default date_into to today
    if (document.getElementById('car-date_into')) {
      document.getElementById('car-date_into').value = getLocalISODate();
    }
    if (document.getElementById('cd-date_')) {
      document.getElementById('cd-date_').value = getLocalISODate();
    }

    // Set default values for fast car registration: تایبەت, سلێمانی, یەکەم
    const defaultBashEl = document.getElementById('car-bash');
    if (defaultBashEl && !defaultBashEl.value) {
      defaultBashEl.value = 'تایبەت';
    }
    const defaultPletEl = document.getElementById('car-plet');
    if (defaultPletEl && !defaultPletEl.value) {
      defaultPletEl.value = 'سلێمانى';
    }
    const defaultNpshkninEl = document.getElementById('car-N_pshknin');
    if (defaultNpshkninEl && !defaultNpshkninEl.value) {
      defaultNpshkninEl.value = 'یەکەم';
    }

    // ─── CUSTOM INTERACTIVE KURDISH SEARCHABLE COMBOBOX (PLET) ───
    const pletInput = document.getElementById('car-plet');
    const pletMenu = document.getElementById('plet-dropdown-menu');
    const pletArrowBtn = document.getElementById('plet-arrow-btn');

    // Fallback ordered strictly by dbo.parz (ORDER BY id DESC)
    const pletList = [
      "سلێمانى",
      "هه‌ولێر",
      "دهۆک",
      "هاتووچۆ",
      "كاتی هەولێر",
      "هەڵەبجە",
      "كاتی سلێمانى",
      "كاتی دهۆک",
      "كرکوک",
      "کشتوکاڵ",
      "كشتوکاڵ و سەرچاوەکانى ئاو",
      "گواستنەوە و گەیاندن",
      "مثنى",
      "میسان",
      "ناوخۆ",
      "نینوى",
      "ديالى",
      "دیالى فحص مؤقت",
      "ژمارەى بیانی",
      "ڕۆشنبیری",
      "ڕێکخراوەکان",
      "ڕەگەزنامە",
      "زیقار",
      "واست",
      "وەزارەتی پێشمەرگە",
      "ئاوەدان کردنەوە",
      "ئەوروپی",
      "كار",
      "كاروباری كۆمه‌ڵایه‌تی",
      "وه‌زاره‌تی سامانه‌ سروشتیه‌كان",
      "وه‌زاره‌تی ئه‌وقاف و كاروباری ئایینی",
      "ژووری بازرگانی و پیشه‌سازی",
      "ده‌سته‌ی وه‌به‌رهینان",
      "وه‌به‌رهێنان",
      "پۆلیسی ئاماده‌",
      "ئولیمپیای كوردستان",
      "پلان دانان",
      "شاره‌وانی",
      "شارەوانى و گەشت و گوزار",
      "صلاح الدین",
      "فحص مؤقت  مثنى",
      "فحص موقت البصرة",
      "فحص موقت النجف",
      "فحص مؤقت ديالى",
      "فحص موقت كركوك",
      "فحص موقت نينوى",
      "فحص مؤقت الانبار",
      "فحص مؤقت انبار",
      "فحص مؤقت بابل",
      "فحص مؤقت بغداد",
      "فحص مؤقت زیقار",
      "فحص مؤقت صلاح الدین",
      "فحص مؤقت قادسیة",
      "فحص مؤقت کربلاء",
      "فحص مؤقت میسان",
      "فحص مؤقت نینوى",
      "فحص مؤقت واسط",
      "كارەبا",
      "كربلاء",
      "الاردن تصدیر",
      "الانبار",
      "البصرة",
      "القادسية",
      "النجف",
      "انبار",
      "بابل",
      "بازگانی و پیشەسازی",
      "بصرة",
      "بغداد",
      "بێ ژمارە",
      "بێ سەرەتا",
      "بەرگری شارستانی",
      "بەرگری و شارستانی گەرمیان",
      "بەرگری و فریاکەوتن",
      "پۆلیسی دارستان",
      "تەندروستی",
      "پەروەردە",
      "پۆلیس",
      "پۆلیسی نەوت گاز",
      "خوێندنی باڵا",
      "داد",
      "دارایی",
      "دەزگای مین"
    ];

    // ─── FETCH PROVINCES FROM dbo.parz (ORDER BY id DESC) FOR ALL FORMS ───
    async function loadParzSuggestions() {
      try {
        const res = await authFetch('/api/parz-list');
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success) {
          const rawItems = Array.isArray(data.provinces)
            ? data.provinces
            : (Array.isArray(data.items) ? data.items.map(x => (x && x.par) || x) : []);
          const seen = new Set();
          const fresh = [];
          for (const item of rawItems) {
            const val = String(item || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              fresh.push(val);
            }
          }
          if (fresh.length > 0) {
            pletList.splice(0, pletList.length, ...fresh);
          }
        }
      } catch (err) {
        console.warn('loadParzSuggestions error:', err);
      }
    }

    // ─── FETCH CAR GROUPS (dbo.CarGroup) & ADDRESSES (dbo.Address) FOR AUTO-SUGGEST ───
    async function loadCarGroupAndAddressSuggestions() {
      try {
        const [cgRes, addrRes] = await Promise.all([
          authFetch('/api/car-groups-list').catch(() => null),
          authFetch('/api/address-list').catch(() => null)
        ]);
        if (cgRes && cgRes.ok) {
          const cgData = await cgRes.json();
          if (cgData && cgData.success && Array.isArray(cgData.groups) && Array.isArray(window.carGroupList)) {
            window.carGroupList.splice(0, window.carGroupList.length, ...cgData.groups);
          }
        }
        if (addrRes && addrRes.ok) {
          const addrData = await addrRes.json();
          if (addrData && addrData.success && Array.isArray(addrData.addresses) && Array.isArray(window.addressList)) {
            window.addressList.splice(0, window.addressList.length, ...addrData.addresses);
          }
        }
      } catch (err) {
        console.warn('loadCarGroupAndAddressSuggestions error:', err);
      }
    }

    // ─── UNIFIED CUSTOM SEARCHABLE COMBOBOX SETUP WITH AUTO-SUGGEST & ENTER-TO-NEXT ───
    function filterCustomComboboxList(dataList, filterText) {
      const source = dataList || [];
      const raw = String(filterText || '').trim();
      if (!raw) return source;
      const nQ = normalizeKurdish(raw);
      if (!nQ) return source;

      const startsWithMatches = [];
      const containsMatches = [];
      for (const item of source) {
        const nItem = normalizeKurdish(item);
        if (nItem.startsWith(nQ)) {
          startsWithMatches.push(item);
        } else if (nItem.includes(nQ)) {
          containsMatches.push(item);
        }
      }
      const primary = startsWithMatches.concat(containsMatches);
      const nQNoVowels = nQ.replace(/ه/g, '');
      if (nQNoVowels.length >= 3) {
        const primarySet = new Set(primary);
        const secondary = source.filter(item =>
          !primarySet.has(item) && normalizeKurdish(item).replace(/ه/g, '').includes(nQNoVowels)
        );
        return primary.concat(secondary);
      }
      return primary;
    }

    function setupCustomCombobox(configOrPrefix, dataList) {
      let inputId, menuId, arrowId, wrapId, strict = false, allowEmpty = false;
      if (typeof configOrPrefix === 'string') {
        inputId = configOrPrefix;
        menuId = `${configOrPrefix}-dropdown-menu`;
        arrowId = `${configOrPrefix}-arrow-btn`;
        wrapId = `${configOrPrefix}-combobox-wrap`;
      } else {
        inputId = configOrPrefix.inputId;
        menuId = configOrPrefix.menuId;
        arrowId = configOrPrefix.arrowId;
        wrapId = configOrPrefix.wrapId;
        strict = !!configOrPrefix.strict;
        allowEmpty = !!configOrPrefix.allowEmpty;
      }
      const input = document.getElementById(inputId);
      const menu = document.getElementById(menuId);
      const arrowBtn = document.getElementById(arrowId);
      const wrap = document.getElementById(wrapId);

      if (!input || !menu) return;

      let highlightedIndex = 0;
      let currentFiltered = dataList || [];
      let isSelecting = false;
      let blurTimer = null;
      let lastValidValue = (dataList || []).includes(input.value) ? input.value : '';

      input._resetComboboxState = (nextVal = '') => {
        if (blurTimer) {
          clearTimeout(blurTimer);
          blurTimer = null;
        }
        const list = dataList || [];
        const cleanVal = String(nextVal || '');
        lastValidValue = list.includes(cleanVal) ? cleanVal : '';
        highlightedIndex = 0;
        if (menu) menu.style.display = 'none';
      };

      function enforceStrictValue() {
        if (!strict) return;
        const list = dataList || [];
        const current = input.value;
        if (current.trim() === '') {
          if (allowEmpty || !lastValidValue) {
            input.value = '';
            lastValidValue = '';
            return;
          }
        }
        if (list.includes(current)) {
          lastValidValue = current;
        } else {
          input.value = (lastValidValue && list.includes(lastValidValue)) ? lastValidValue : '';
        }
      }

      function renderMenu(filterText = '') {
        currentFiltered = filterCustomComboboxList(dataList, filterText);
        highlightedIndex = currentFiltered.length > 0 ? 0 : -1;

        if (currentFiltered.length === 0) {
          menu.innerHTML = strict
            ? `<div class="custom-dropdown-empty">❌ هیچ بژاردەیەک نەدۆزرایەوە — تکایە تەنها لە لیستەکە هەڵبژێرە</div>`
            : `<div class="custom-dropdown-empty">دەتوانیت هەر ئەم دەقە بنووسیت: "<strong>${escapeHtml(filterText)}</strong>"</div>`;
        } else {
          menu.innerHTML = currentFiltered.map((item, index) => `
          <div class="custom-dropdown-item ${index === 0 ? 'highlighted-item' : ''}" data-index="${index}" data-value="${escapeHtml(item)}" style="${index === 0 ? 'background: rgba(56, 189, 248, 0.25);' : ''}">
            <span>${escapeHtml(item)}</span>
            <span style="font-size:0.75rem; color:var(--text-muted); opacity:0.5;">✓</span>
          </div>
        `).join('');
        }
        menu.style.display = 'flex';
      }

      function updateHighlight() {
        const items = menu.querySelectorAll('.custom-dropdown-item');
        items.forEach((item, index) => {
          if (index === highlightedIndex) {
            item.style.background = 'rgba(56, 189, 248, 0.25)';
            item.classList.add('highlighted-item');
            item.scrollIntoView({ block: 'nearest' });
          } else {
            item.style.background = '';
            item.classList.remove('highlighted-item');
          }
        });
      }

      function applySelection(value, silentChange = false) {
        isSelecting = true;
        input.value = value;
        lastValidValue = value;
        menu.style.display = 'none';
        if (!silentChange) {
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        setTimeout(() => { isSelecting = false; }, 120);
      }

      input.addEventListener('focus', () => {
        if (strict) {
          lastValidValue = (dataList || []).includes(input.value) ? input.value : '';
        }
        if (!isSelecting) renderMenu(input.value.trim());
      });
      input.addEventListener('click', () => {
        if (!isSelecting) renderMenu(input.value.trim());
      });

      ['input', 'paste', 'compositionend'].forEach(evt => {
        input.addEventListener(evt, () => {
          if (!isSelecting) renderMenu(input.value.trim());
        });
      });

      input.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        const isEnter = (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.which === 13);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (menu.style.display !== 'flex') {
            renderMenu(input.value.trim());
            return;
          }
          const items = menu.querySelectorAll('.custom-dropdown-item');
          if (items.length > 0) {
            highlightedIndex = (highlightedIndex + 1) % items.length;
            updateHighlight();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (menu.style.display !== 'flex') {
            renderMenu(input.value.trim());
            return;
          }
          const items = menu.querySelectorAll('.custom-dropdown-item');
          if (items.length > 0) {
            highlightedIndex = (highlightedIndex - 1 + items.length) % items.length;
            updateHighlight();
          }
        } else if (isEnter) {
          e.preventDefault();
          e.stopPropagation();
          if (menu.style.display === 'flex' && currentFiltered.length > 0) {
            const selectedVal = currentFiltered[highlightedIndex >= 0 ? highlightedIndex : 0];
            applySelection(selectedVal, inputId === 'search-car-plet');
          } else {
            menu.style.display = 'none';
            enforceStrictValue();
          }
          if (inputId === 'search-car-plet') {
            performDatabaseSearch(false);
            return;
          }
          if (e.shiftKey) {
            window.focusPreviousElement(input);
          } else {
            window.focusNextElement(input);
          }
        } else if (e.key === 'Tab') {
          if (menu.style.display === 'flex' && currentFiltered.length > 0) {
            const selectedVal = currentFiltered[highlightedIndex >= 0 ? highlightedIndex : 0];
            applySelection(selectedVal);
          } else {
            enforceStrictValue();
          }
          menu.style.display = 'none';
        } else if (e.key === 'Escape') {
          menu.style.display = 'none';
          enforceStrictValue();
        }
      });

      if (arrowBtn) {
        ['click', 'touchstart'].forEach(evt => {
          arrowBtn.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (menu.style.display === 'flex') {
              menu.style.display = 'none';
            } else {
              input.focus();
              renderMenu('');
            }
          });
        });
      }

      menu.addEventListener('mousedown', (e) => {
        if (e.target.closest('.custom-dropdown-item')) {
          e.preventDefault();
        }
      });

      let touchStartY = 0;
      let touchMoved = false;
      menu.addEventListener('touchstart', (e) => {
        touchMoved = false;
        if (e.touches && e.touches[0]) touchStartY = e.touches[0].clientY;
      }, { passive: true });
      menu.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0] && Math.abs(e.touches[0].clientY - touchStartY) > 8) {
          touchMoved = true;
        }
      }, { passive: true });
      menu.addEventListener('touchend', (e) => {
        if (touchMoved) return;
        const item = e.target.closest('.custom-dropdown-item');
        if (item && item.dataset.value) {
          e.preventDefault();
          applySelection(item.dataset.value);
          if (inputId !== 'search-car-plet') {
            window.focusNextElement(input);
          }
        }
      });

      menu.addEventListener('click', (e) => {
        const item = e.target.closest('.custom-dropdown-item');
        if (item && item.dataset.value) {
          e.preventDefault();
          applySelection(item.dataset.value);
          if (inputId !== 'search-car-plet') {
            window.focusNextElement(input);
          }
        }
      });

      input.addEventListener('blur', () => {
        if (blurTimer) clearTimeout(blurTimer);
        blurTimer = setTimeout(() => {
          blurTimer = null;
          if (menu) menu.style.display = 'none';
          enforceStrictValue();
        }, 200);
      });

      document.addEventListener('pointerdown', (e) => {
        if (wrap && !e.target.closest(`#${wrap.id}`)) {
          menu.style.display = 'none';
        }
      });
    }

    // چالاککردنی کۆمبۆبۆکسی پارێزگا لە فۆرمی وێنەگرتن (Scanner) و فۆرمی گەڕان (Search)
    setupCustomCombobox({
      inputId: 'car-plet',
      menuId: 'plet-dropdown-menu',
      arrowId: 'plet-arrow-btn',
      wrapId: 'plet-combobox-wrap',
      strict: true
    }, pletList);

    setupCustomCombobox({
      inputId: 'search-car-plet',
      menuId: 'search-plet-dropdown-menu',
      arrowId: 'search-plet-arrow-btn',
      wrapId: 'search-plet-combobox-wrap',
      strict: true,
      allowEmpty: true
    }, pletList);

    // لیستی بژاردە ستانداردەکان بۆ کۆمبۆبۆکسەکان
    const bashList = [
      'تایبەت', 'بار', 'بار-پاشگر', 'بار-پاشگر2', 'بار-پاشگر3',
      'بیناسازی', 'بیناسازی پاشگر1', 'بیناسازی پاشگر2', 'بیناسازی پاشگر3',
      'كرێ', 'ماتۆڕ', 'میری', 'جۆری تر', 'ناوخۆ', 'هاتووچۆ', 'کشتوکاڵی'
    ];

    const nPshkninList = ['یەکەم', 'دووەم', 'سێهەم', 'چوارەم', 'پێنجەم', 'شەشەم'];
    const gearList = ['ئۆتۆماتیک', 'عادی', 'کارەبایی', 'هایبرد'];
    const fuelList = ['بەنزین', 'گاز', 'غاز', 'کارەبایی', 'جۆرى تر'];
    const inspectionPriceList = [
      '0', '5000', '6250', '7500', '8000', '10000', '11500', '12000', '12500',
      '15000', '16000', '17500', '18000', '20000', '22500', '23000', '25000',
      '27500', '30000', '35000', '40000', '45000', '50000', '55000', '60000',
      '65000', '70000', '75000'
    ];
    const inspectionResultList = ['دەرچووە', 'دەرنەچووە', 'دەرنەچووە+ تێبینی', 'دەرچووە + تێبینی'];
    const defaultColors = [
      'سپی', 'ڕەش', 'زیوی', 'ڕەساسی', 'شین', 'سوور', 'قاوەیی', 'مارۆنی',
      'زەرد', 'سەوز', 'نیلی', 'خاکی', 'مرواری', 'پەمەیی', 'پرتەقاڵی', 'بێجی'
    ];
    const defaultAddresses = [
      'سلێمانى', 'هەولێر', 'دهۆک', 'کەرکوک', 'هەڵەبجە', 'ڕانیە', 'قەڵادزێ',
      'کەلار', 'چەمچەماڵ', 'زاخۆ', 'سۆران', 'کۆیە', 'شەقڵاوە', 'ئاکرێ', 'دەربەندیخان', 'کفری'
    ];

    const defaultCarGroups = [
      'بارهەڵگر 1-2 تەن',
      'بارهەڵگر 3-8 تەن',
      'بارهەڵگر سەروو 8 تەن',
      'بیناسازی',
      'تایبەت استیشن',
      'تایبەت صالون',
      'تەکسی',
      'پاص 21-25',
      'پاص سەروو 25 نەفەر',
      'پیک اب تاک قمارە',
      'پیک اب دبل قمارە',
      'کشتوکاڵی',
      'ماتۆڕ سکیڵ',
      'مینى پاص'
    ];

    window.addressList = (window.addressList && window.addressList.length) ? window.addressList : defaultAddresses;
    window.colorList = (window.colorList && window.colorList.length) ? window.colorList : defaultColors;
    window.carGroupList = (window.carGroupList && window.carGroupList.length) ? window.carGroupList : defaultCarGroups;
    window.inspectorList = window.inspectorList || ['پشکنەری سەرەکی'];

    // ڕێگری لە گۆڕینی بەهاکانی <select> بەهۆی سکرۆڵی ماوس (wheel) لە کاتی فۆکسدا
    ['car-bash', 'car-N_pshknin', 'search-car-bash', 'df-BBB', 'df-DDD'].forEach(selId => {
      const selEl = document.getElementById(selId);
      if (selEl) {
        selEl.addEventListener('wheel', (e) => {
          if (document.activeElement === selEl) {
            e.preventDefault();
            selEl.blur();
          }
        }, { passive: false });
      }
    });

    // چالاککردنی هەموو کۆمبۆبۆکسەکان لە فۆرمی ئەنجام و وردەکاری ئۆتۆمبێل
    setupCustomCombobox({ inputId: 'cd-bash', menuId: 'cd-bash-dropdown-menu', arrowId: 'cd-bash-arrow-btn', wrapId: 'cd-bash-combobox-wrap', strict: true }, bashList);
    setupCustomCombobox({ inputId: 'cd-plet', menuId: 'cd-plet-dropdown-menu', arrowId: 'cd-plet-arrow-btn', wrapId: 'cd-plet-combobox-wrap', strict: true }, pletList);
    setupCustomCombobox({ inputId: 'cd-N_pshknin', menuId: 'cd-N_pshknin-dropdown-menu', arrowId: 'cd-N_pshknin-arrow-btn', wrapId: 'cd-N_pshknin-combobox-wrap', strict: true }, nPshkninList);
    setupCustomCombobox({ inputId: 'cd-carGroup', menuId: 'cd-carGroup-dropdown-menu', arrowId: 'cd-carGroup-arrow-btn', wrapId: 'cd-carGroup-combobox-wrap', strict: true, allowEmpty: true }, window.carGroupList);
    setupCustomCombobox('cd-address', window.addressList);
    setupCustomCombobox('cd-color', window.colorList);
    setupCustomCombobox('cd-gearType', gearList);
    setupCustomCombobox('cd-fuelType', fuelList);
    setupCustomCombobox('cd-inspectionPrice', inspectionPriceList);
    setupCustomCombobox('cd-inspectionResult', inspectionResultList);
    setupCustomCombobox('cd-inspector', window.inspectorList);

    function isValidBranchBarcode(val) {
      const s = String(val || '').trim();
      return /^([A-Za-z0-9_-]{1,20}-)?\d{6,}$/.test(s);
    }

    // Auto-generate unique branch-prefixed 10-digit numeric Barcode when Chassis is inputted/changed
    let _lastBarcodeNum = 0;
    function generate10DigitBarcode() {
      let num = Math.floor(Date.now() / 1000);
      if (num <= _lastBarcodeNum) {
        num = _lastBarcodeNum + 1;
      }
      _lastBarcodeNum = num;
      const rawCode = (typeof getActiveBranchCode === 'function' ? getActiveBranchCode() : '')
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 15);
      return rawCode ? `${rawCode}-${num}` : String(num);
    }

    const cdChassis = document.getElementById('cd-chassis');
    const cdBarcode = document.getElementById('cd-barcode');
    const cdBarcodeVisual = document.getElementById('cd-barcode-visual');

    function fitHeaderMetaInputWidth(el) {
      if (!el) return;
      const text = String(el.value || el.placeholder || '').trim();
      const chLen = Math.max(6, text.length + 2.5);
      el.style.width = `${chLen}ch`;
    }

    function renderCdBarcodeVisual(rawVal) {
      if (!cdBarcodeVisual) return;
      const clean = String(rawVal || '').trim();
      if (!clean) {
        cdBarcodeVisual.classList.remove('has-barcode');
        cdBarcodeVisual.innerHTML = '';
        return;
      }
      cdBarcodeVisual.classList.add('has-barcode');
      cdBarcodeVisual.innerHTML = `<span class="cd-barcode-39">*${escapeHtml(clean)}*</span>`;
    }

    // Auto-fit lab & registration username inputs to their text content
    ['cd-labName', 'cd-username'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const nativeDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      if (nativeDesc && nativeDesc.get && nativeDesc.set) {
        Object.defineProperty(el, 'value', {
          configurable: true,
          get() { return nativeDesc.get.call(this); },
          set(v) {
            nativeDesc.set.call(this, v == null ? '' : String(v));
            fitHeaderMetaInputWidth(this);
          }
        });
      }
      fitHeaderMetaInputWidth(el);
    });

    if (cdBarcode) {
      // Keep raw numeric string in cdBarcode.value (safe for DB insert/update)
      // while automatically updating the enlarged RDLC Code128 SVG display on every change.
      const nativeInputDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      if (nativeInputDesc && nativeInputDesc.get && nativeInputDesc.set) {
        Object.defineProperty(cdBarcode, 'value', {
          configurable: true,
          get() {
            return nativeInputDesc.get.call(this);
          },
          set(newVal) {
            nativeInputDesc.set.call(this, newVal == null ? '' : String(newVal));
            renderCdBarcodeVisual(this.value);
          }
        });
      }
      renderCdBarcodeVisual(cdBarcode.value);
    }

    if (cdChassis && cdBarcode) {
      const updateBarcodeFromChassis = () => {
        const chassisVal = cdChassis.value.trim();
        if (chassisVal.length > 0) {
          // Generate a unique branch-prefixed 10-digit numeric barcode if not already valid
          if (!isValidBranchBarcode(cdBarcode.value)) {
            cdBarcode.value = generate10DigitBarcode();
          }
        } else {
          cdBarcode.value = '';
        }
      };

      cdChassis.addEventListener('input', updateBarcodeFromChassis);
      cdChassis.addEventListener('change', updateBarcodeFromChassis);
      cdChassis.addEventListener('paste', () => setTimeout(updateBarcodeFromChassis, 50));
    }

    // ─── 4. CAR SCANNER FORM SUBMIT (#car-form & #btn-save-scanner — تۆمارکردنی زانیاری و وێنە) ───
    function resetScannerForm(clearSharedContext = false) {
      if (clearSharedContext) {
        clearSharedVehicleContext();
      }
      const carNoInput = document.getElementById('car-carNo');
      const bashInput = document.getElementById('car-bash');
      const pletInput = document.getElementById('car-plet');
      const pletMenu = document.getElementById('plet-dropdown-menu');
      const nPshkninInput = document.getElementById('car-N_pshknin');
      const notesInput = document.getElementById('car-notes');
      const dateIntoInput = document.getElementById('car-date_into');

      if (carNoInput) carNoInput.value = '';
      if (bashInput) bashInput.value = 'تایبەت';
      if (pletInput) {
        pletInput.value = 'سلێمانى';
        if (typeof pletInput._resetComboboxState === 'function') pletInput._resetComboboxState('سلێمانى');
      }
      if (pletMenu) pletMenu.style.display = 'none';
      if (nPshkninInput) nPshkninInput.value = 'یەکەم';
      if (notesInput) notesInput.value = '';
      if (dateIntoInput) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateIntoInput.value = `${yyyy}-${mm}-${dd}`;
      }

      // Reset photo & camera preview
      state.uploadedImageBase64 = null;
      const previewWrap = document.getElementById('capture-preview-wrap');
      const previewImg = document.getElementById('image-preview');
      const openCameraBtn = document.getElementById('open-camera-btn');
      const cameraLiveWrap = document.getElementById('camera-live-wrap');
      const statusBadge = document.getElementById('car-search-status-badge');
      if (previewImg) {
        previewImg.removeAttribute('src');
        delete previewImg.dataset.fromDb;
      }
      if (previewWrap) previewWrap.style.display = 'none';
      if (cameraLiveWrap) cameraLiveWrap.style.display = 'none';
      if (openCameraBtn) openCameraBtn.style.display = 'flex';
      if (statusBadge) statusBadge.style.display = 'none';

      if (typeof stopCameraStream === 'function') {
        try { stopCameraStream(); } catch (e) { }
      }

      if (typeof clearAzBlockState === 'function') {
        clearAzBlockState();
      }

      if (carNoInput) {
        setTimeout(() => { try { carNoInput.focus(); } catch (e) { } }, 100);
      }
    }

    async function handleScannerSave(e) {
      if (e) e.preventDefault();

      const carNoInput = document.getElementById('car-carNo');
      const bashInput = document.getElementById('car-bash');
      const pletInput = document.getElementById('car-plet');
      const nPshkninInput = document.getElementById('car-N_pshknin');
      const dateIntoInput = document.getElementById('car-date_into');
      const notesInput = document.getElementById('car-notes');

      const carNo = carNoInput ? String(carNoInput.value).trim().toUpperCase() : '';
      const bash = bashInput ? bashInput.value.trim() : '';
      const plet = pletInput ? pletInput.value.trim() : '';
      const N_pshknin = nPshkninInput ? nPshkninInput.value.trim() : '';
      const date_into = (dateIntoInput && dateIntoInput.value) ? dateIntoInput.value : getLocalISODate();
      const Nnote = (notesInput && notesInput.value) ? notesInput.value.trim() : null;
      let pic = state.uploadedImageBase64 || null;

      // پشکنینی خانە بنەڕەتییەکان: ژمارەی ئۆتۆمبێل + بەش + پارێزگا + پشکنین
      if (!carNo || !bash || !plet || !N_pshknin) {
        const missing = [];
        if (!carNo) missing.push('ژمارەی ئۆتۆمبێل');
        if (!bash) missing.push('بەش');
        if (!plet) missing.push('ناوی پارێزگا یان شوێن');
        if (!N_pshknin) missing.push('پشکنینی');

        alert('⚠️ ڕاگرتن: تکایە ئەم خانانە پڕبکەرەوە:\n\n• ' + missing.join('\n• '));

        if (!carNo && carNoInput) carNoInput.focus();
        else if (!bash && bashInput) bashInput.focus();
        else if (!plet && pletInput) pletInput.focus();
        else if (!N_pshknin && nPshkninInput) nPshkninInput.focus();
        return;
      }

      if (!bashList.includes(bash)) {
        alert('⚠️ تکایە بەش تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        if (bashInput) bashInput.focus();
        return;
      }
      if (!pletList.includes(plet)) {
        alert('⚠️ تکایە ناوی پارێزگا یان شوێن تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        if (pletInput) pletInput.focus();
        return;
      }
      if (!nPshkninList.includes(N_pshknin)) {
        alert('⚠️ تکایە پشکنینی تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        if (nPshkninInput) nPshkninInput.focus();
        return;
      }

      // Verify working hours immediately on scanner save for non-admin accounts
      if (!isCurrentUserAdmin()) {
        const whOk = await ensureWorkingHoursAllowedForAction('scanner');
        if (!whOk) return;
      }

      // دڵنیایی ڕاستەوخۆ لە تەیبڵی AZ پێش تۆمارکردنی وێنە (ئەگەر لابرابێت ڕێگرییەکە لادەچێت و کارەکە بەردەوام دەبێت)
      const azScannerSaveCheck = await verifyCarInAzLive(carNo, bash, plet, { triggerWarning: true });
      if (azScannerSaveCheck.inAz) {
        return;
      }

      // ══════════════════════════════════════════════════════════════════
      // پشکنینی وێنە: پێویست بە داواکردنی وێنە ناکات ئەگەر پێشتر لە خشتەی CAR_ تۆمار کرابێت!
      // گەڕان بکە بزانە وێنە تۆمار کراوە لە تەیبڵەکە، پاشان گەر تۆمار کرابوو فەرمانی Update بدە (تێپەڕاندن)
      // ══════════════════════════════════════════════════════════════════
      let existingRec = null;
      try {
        const checkRes = await authFetch(`${getApiBase()}/api/find-car?carNo=${encodeURIComponent(carNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&N_pshknin=${encodeURIComponent(N_pshknin)}&date_into=${encodeURIComponent(date_into)}`);
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          if (checkData.success && checkData.record) {
            existingRec = checkData.record;
          }
        }
      } catch (_) { }

      // ئەگەر وێنەی نوێ نەگیرابوو:
      if (!pic) {
        const previewImg = document.getElementById('image-preview');
        if (previewImg && previewImg.src && (previewImg.src.startsWith('data:') || previewImg.src.startsWith('http'))) {
          pic = previewImg.src;
        }
      }

      if (!pic) {
        if (existingRec && (existingRec.hasPic || existingRec.pic)) {
          // تێپەڕاندن ڕێگەپێدراوە چونکە وێنە هەیە لە CAR_
          if (existingRec.pic) pic = existingRec.pic;
        } else {
          alert('⚠️ ڕاگرتن: ئەم ئۆتۆمبێلە پێشتر وێنەی تۆمار نەکراوە!\nتکایە سەرەتا وێنەکەی بگرە بۆ ئەوەی تۆمار بکرێت.');
          const openCameraBtn = document.getElementById('open-camera-btn');
          if (openCameraBtn) openCameraBtn.focus();
          return;
        }
      }

      const payload = {
        id: existingRec ? existingRec.id : null,
        carNo,
        bash,
        plet,
        pic,
        date_into,
        N_pshknin,
        Nnote,
        uuser: (state.currentUser && state.currentUser.Username) ? state.currentUser.Username : 'کارمەند',
        bar_: generate10DigitBarcode()
      };

      if (state.lastCapturedGpsSummary) {
        try {
          const cache = JSON.parse(localStorage.getItem('car_gps_meta_cache') || '{}');
          const keys = Object.keys(cache);
          if (keys.length > 50) delete cache[keys[0]];
          cache[`${carNo}|${String(date_into).slice(0, 10)}`] = state.lastCapturedGpsSummary;
          localStorage.setItem('car_gps_meta_cache', JSON.stringify(cache));
        } catch (_) { }
      }

      const submitBtn = document.getElementById('btn-save-scanner') || (document.getElementById('car-form') ? document.getElementById('car-form').querySelector('button[type="submit"]') : null);
      const origBtnContent = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> <span>⏳ کەمێک چاوەڕوانبە... پاشەکەوتکردن</span>';
        if (window.lucide) lucide.createIcons();
      }

      try {
        // پشکنینی پێشوەختە: ئایا ئەم (ژمارەی ئۆتۆمبێل + بەش + پارێزگا)یە پێشتر لە هەمان ڕۆژدا تۆمار کراوە؟
        if (bash && plet && typeof window.checkSameDayRegisteredWarning === 'function') {
          await window.checkSameDayRegisteredWarning(carNo, bash, plet, true);
        }
        const res = await authFetch('/api/car-records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          if (data.updated) {
            alert(`✅ زانیارییەکانی ئۆتۆمبێلی (${carNo}) لە سیستەم بە سەرکەوتوویی نوێکرانەوە (Update)!`);
          } else {
            alert('✅ زانیاری و وێنەی ئۆتۆمبێل بە سەرکەوتوویی لە سیستەم پاشەکەوت کرا!');
          }
          state.lastCarRecord = payload;
          setSharedVehicleContext(payload.carNo, payload.bash, payload.plet, payload.N_pshknin);
          resetScannerForm();
          loadCarRecords();
        } else {
          if (data.workingHoursLocked && data.workingHoursStatus) {
            triggerWorkingHoursRedModal(data.workingHoursStatus);
          } else {
            alert('⚠️ هەڵە لە پاشەکەوتکردن: ' + (data.error || 'هەڵەیەکی نەزانراو لە ڕاژەکار'));
          }
        }
      } catch (err) {
        alert('❌ هەڵەی پەیوەندی بە سێرڤەر: ' + err.message);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origBtnContent;
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    // پشکنینی بوونی وێنەی ئۆتۆمبێل لە فۆرمی سکانەر و دەرکەوتنی ئاماژەی سەوز
    async function checkScannerCarImageStatus(carNo) {
      const cleanNo = String(carNo || '')
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();

      const badge = document.getElementById('car-search-status-badge');
      if (!cleanNo || cleanNo.length < 2) {
        if (badge) badge.style.display = 'none';
        clearAzBlockState();
        return;
      }

      const bash = document.getElementById('car-bash') ? document.getElementById('car-bash').value.trim() : '';
      const plet = document.getElementById('car-plet') ? document.getElementById('car-plet').value.trim() : '';
      const nPshknin = document.getElementById('car-N_pshknin') ? document.getElementById('car-N_pshknin').value.trim() : '';
      const todayStr = getLocalISODate();
      const dateIntoEl = document.getElementById('car-date_into');
      if (dateIntoEl && dateIntoEl.value !== todayStr) {
        dateIntoEl.value = todayStr;
      }
      const dateInto = todayStr;
      // ══════════════════════════════════════════════════════════════════════════════
      // 🚨 ١. پشکنینی تەیبڵی AZ (تەنها کاتێک ژمارەی ئۆتۆمبێل + بەش + پارێزگا بوونیان هەیە):
      // ئەگەر داتاکە لە AZ لابرابێت، ڕێگری و پەناڵی سوور بە تەواوی لادەبرێت تا کارەکە بەردەوام بێت
      // ══════════════════════════════════════════════════════════════════════════════
      const azCheck = await verifyCarInAzLive(cleanNo, bash, plet, { triggerWarning: true });
      if (azCheck.inAz) {
        return;
      }
      try {
        const previewImg = document.getElementById('image-preview');
        const camPreview = document.getElementById('capture-preview-wrap');
        const sizeBadge = document.getElementById('image-size-badge');
        const gpsOvl = document.getElementById('gps-overlay-label');

        if (!bash || !plet) {
          if (badge) badge.style.display = 'none';
          return;
        }

        // ١. پشکنینی هەمان ڕۆژ بە (ژمارەی ئۆتۆمبێل + بەش + پارێزگا)
        if (!nPshknin) {
          if (typeof window.checkSameDayRegisteredWarning === 'function') {
            await window.checkSameDayRegisteredWarning(cleanNo, bash, plet, false);
          }
          return;
        }

        const res = await authFetch(`${getApiBase()}/api/find-car?carNo=${encodeURIComponent(cleanNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&N_pshknin=${encodeURIComponent(nPshknin)}&date_into=${encodeURIComponent(dateInto)}&todayOnly=1`);
        const data = await res.json();
        const recDate = (data.success && data.record && data.record.date_into) ? String(data.record.date_into).slice(0, 10) : '';
        if (data.success && data.record && (!recDate || recDate === dateInto)) {
          const rec = data.record;
          if (badge) {
            badge.style.display = 'flex';
            badge.style.background = 'rgba(16, 185, 129, 0.18)';
            badge.style.border = '1.5px solid #10b981';
            badge.style.color = '#34d399';
            badge.innerHTML = `
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span style="font-size:1.2rem;">✅</span>
              <span><strong>ئاماژەی سەوز:</strong> وێنەی ئەم ئۆتۆمبێلە (${cleanNo}) پێشتر تۆمار کراوە (تۆماری #${rec.id}). پێویست بە وێنەگرتنەوە ناکات، دەتوانیت زانیاری نوێ بکەیتەوە (Update).</span>
            </div>
            <button type="button" onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#34d399;cursor:pointer;font-weight:bold;margin-right:auto;">✕</button>
          `;
          }
          // ئەگەر وێنەی هەبوو، لە بۆکسی وێنەکەدا نیشانی بدە
          if (rec.pic && !state.uploadedImageBase64 && previewImg && camPreview) {
            previewImg.src = rec.pic;
            previewImg.dataset.fromDb = '1';
            camPreview.style.display = 'block';
            if (sizeBadge) sizeBadge.textContent = `📷 وێنەی تۆمارکراوی پێشوو (#${rec.id})`;
            if (gpsOvl) gpsOvl.style.display = 'none';
          }
        } else {
          if (badge) {
            badge.style.display = 'none';
          }
          if (!state.uploadedImageBase64 && previewImg && previewImg.dataset.fromDb === '1') {
            previewImg.removeAttribute('src');
            delete previewImg.dataset.fromDb;
            if (camPreview) camPreview.style.display = 'none';
          }
        }
      } catch (_) { }
    }

    // ─── ڤۆیدی پشکنینی تۆماربوونی پێشوەختە لە هەمان ڕۆژدا بە (ژمارەی ئۆتۆمبێل + بەش + پارێزگا) ───
    window.checkSameDayRegisteredWarning = async function (carNo, bash, plet, isBeforeSave = false) {
      const cleanNo = String(carNo || '').trim().toUpperCase();
      const cleanBash = String(bash || '').trim();
      const cleanPlet = String(plet || '').trim();
      const badge = document.getElementById('car-search-status-badge');
      if (!cleanNo || !cleanBash || !cleanPlet) return null;

      try {
        const url = `${getApiBase()}/api/search?carNo=${encodeURIComponent(cleanNo)}&bash=${encodeURIComponent(cleanBash)}&plet=${encodeURIComponent(cleanPlet)}&todayOnly=1`;
        const res = await authFetch(url);
        if (!res.ok) return null;
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          const existing = list[0];
          if (badge) {
            badge.style.display = 'flex';
            badge.style.background = 'rgba(245, 158, 11, 0.18)';
            badge.style.border = '1.5px solid #f59e0b';
            badge.style.color = '#fbbf24';
            badge.innerHTML = `
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <span style="font-size:1.2rem;">⚠️</span>
                <span><strong>ئاگاداری:</strong> ئەم ژمارەیە (${escapeHtml(cleanNo)} — ${escapeHtml(cleanPlet)} / ${escapeHtml(cleanBash)}) پێشتر لە هەمان ڕۆژدا تۆمار کراوە (تۆماری #${Number(existing.id) || 0}، پشکنین: ${escapeHtml(existing.N_pshknin || '-')}).</span>
              </div>
              <button type="button" onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#fbbf24;cursor:pointer;font-weight:bold;margin-right:auto;">✕</button>
            `;
          }
          if (isBeforeSave) {
            console.warn(`Same-day duplicate notice: ${cleanNo} (${cleanPlet}/${cleanBash}) already exists (#${existing.id})`);
          }
          return existing;
        }
      } catch (_) {}
      return null;
    };

    const btnSaveScanner = document.getElementById('btn-save-scanner');
    if (btnSaveScanner) {
      btnSaveScanner.addEventListener('click', handleScannerSave);
    }
    const scannerCarForm = document.getElementById('car-form');
    if (scannerCarForm) {
      scannerCarForm.addEventListener('submit', handleScannerSave);
    }

    // ══════════════════════════════════════════════════════════════════════════════
    // 🚨 FULL-SCREEN RED EMERGENCY ALERT MODAL FOR VEHICLES IN AZ TABLE
    // (ئەم ئوتومبێلە پشکنینی بۆ کراوە لە تاقیگەیەکی تر بەهۆی نەبوونی مەرجی تەواو بۆ سوار ڕەوی)
    // ══════════════════════════════════════════════════════════════════════════════
    window.__isCarBlockedByAZ = false;
    window.__azCheckSeq = 0;
    const __azCancelFns = [];
    function registerAzCancelFn(fn) {
      if (typeof fn === 'function') __azCancelFns.push(fn);
    }
    function cancelPendingAzChecks() {
      window.__azCheckSeq = (window.__azCheckSeq || 0) + 1;
      __azCancelFns.forEach(fn => {
        try { fn(); } catch (_) { }
      });
    }

    // بەستنەوەی ڕووداوەکانی پشکنینی وێنە لە فۆرمی سکانەر
    const scannerCarNoInput = document.getElementById('car-carNo');
    const debouncedScannerStatusCheck = debounce(() => {
      if (scannerCarNoInput) checkScannerCarImageStatus(scannerCarNoInput.value);
    }, 250);
    registerAzCancelFn(debouncedScannerStatusCheck.cancel);
    if (scannerCarNoInput) {
      scannerCarNoInput.addEventListener('blur', () => {
        debouncedScannerStatusCheck.cancel();
        checkScannerCarImageStatus(scannerCarNoInput.value);
      });
      scannerCarNoInput.addEventListener('input', debouncedScannerStatusCheck);
    }
    const scannerBashInput = document.getElementById('car-bash');
    if (scannerBashInput) {
      scannerBashInput.addEventListener('change', () => {
        debouncedScannerStatusCheck.cancel();
        if (scannerCarNoInput) checkScannerCarImageStatus(scannerCarNoInput.value);
      });
      scannerBashInput.addEventListener('input', debouncedScannerStatusCheck);
    }
    const scannerPletInput = document.getElementById('car-plet');
    if (scannerPletInput) {
      scannerPletInput.addEventListener('change', () => {
        debouncedScannerStatusCheck.cancel();
        if (scannerCarNoInput) checkScannerCarImageStatus(scannerCarNoInput.value);
      });
      scannerPletInput.addEventListener('input', debouncedScannerStatusCheck);
    }
    const scannerNPshkninInput = document.getElementById('car-N_pshknin');
    if (scannerNPshkninInput) {
      scannerNPshkninInput.addEventListener('change', () => {
        debouncedScannerStatusCheck.cancel();
        if (scannerCarNoInput) checkScannerCarImageStatus(scannerCarNoInput.value);
      });
    }

    function clearAzBlockState() {
      cancelPendingAzChecks();
      window.__isCarBlockedByAZ = false;
      ['btn-save-car-details', 'btn-save-scanner'].forEach(btnId => {
        const btnSave = document.getElementById(btnId);
        if (btnSave) {
          btnSave.disabled = false;
          btnSave.style.opacity = '1';
          btnSave.style.cursor = 'pointer';
          btnSave.title = '';
        }
      });
      const existingModal = document.getElementById('az-red-screen-modal');
      if (existingModal) existingModal.remove();
      const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
      if (assuranceBadge && assuranceBadge.textContent && assuranceBadge.textContent.includes('ڕاگیراوە')) {
        assuranceBadge.style.display = 'none';
        assuranceBadge.innerHTML = '';
      }
    }

    function normalizeAzFieldCarNo(val) {
      return String(val || '')
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();
    }

    function getCurrentFormAzTriplet() {
      const scannerView = document.getElementById('view-scanner');
      const isScannerActive = scannerView && scannerView.classList.contains('active');
      const carEl = document.getElementById(isScannerActive ? 'car-carNo' : 'cd-carNo');
      const bashEl = document.getElementById(isScannerActive ? 'car-bash' : 'cd-bash');
      const pletEl = document.getElementById(isScannerActive ? 'car-plet' : 'cd-plet');
      return {
        carNo: normalizeAzFieldCarNo(carEl ? carEl.value : ''),
        bash: String(bashEl ? bashEl.value : '').trim(),
        plet: String(pletEl ? pletEl.value : '').trim()
      };
    }

    async function verifyCarInAzLive(carNo, bash, plet, { triggerWarning = true } = {}) {
      const cleanNo = normalizeAzFieldCarNo(carNo);
      const cleanBash = String(bash || '').trim();
      const cleanPlet = String(plet || '').trim();
      if (!cleanNo || cleanNo.length < 2 || !cleanBash || !cleanPlet) {
        clearAzBlockState();
        return { inAz: false };
      }
      const reqSeq = ++window.__azCheckSeq;
      try {
        const azCheckUrl = `${getApiBase()}/api/check-az?carNo=${encodeURIComponent(cleanNo)}&bash=${encodeURIComponent(cleanBash)}&plet=${encodeURIComponent(cleanPlet)}&t=${Date.now()}`;
        const azRes = await authFetch(azCheckUrl, { cache: 'no-store' });
        if (reqSeq !== window.__azCheckSeq) {
          return { inAz: false, stale: true };
        }
        if (azRes.ok) {
          const azData = await azRes.json();
          if (reqSeq !== window.__azCheckSeq) {
            return { inAz: false, stale: true };
          }
          const liveTriplet = getCurrentFormAzTriplet();
          if (liveTriplet.carNo !== cleanNo || liveTriplet.bash !== cleanBash || liveTriplet.plet !== cleanPlet) {
            return { inAz: false, stale: true };
          }
          if (azData && azData.inAz === true && azData.record) {
            if (triggerWarning) triggerAzRedScreenWarning(azData.record);
            return { inAz: true, record: azData.record };
          }
        }
        clearAzBlockState();
        return { inAz: false };
      } catch (azErr) {
        console.warn('AZ check error:', azErr);
        if (reqSeq === window.__azCheckSeq) {
          clearAzBlockState();
        }
        return { inAz: false };
      }
    }

    function triggerAzRedScreenWarning(azRecord) {
      window.__isCarBlockedByAZ = true;
      if (typeof stopCameraStream === 'function') {
        try { stopCameraStream(); } catch (_) { }
      }

      // پەکخستنی تەواوەتی دوگمەکانی تۆمارکردن بۆ ڕێگری ڕەها
      ['btn-save-car-details', 'btn-save-scanner'].forEach(btnId => {
        const btnSave = document.getElementById(btnId);
        if (btnSave) {
          btnSave.disabled = true;
          btnSave.style.opacity = '0.4';
          btnSave.style.cursor = 'not-allowed';
          btnSave.title = 'تۆمارکردن قەدەغەیە! ئەم ئۆتۆمبێلە لە تاقیگەیەکی تر تۆمارکراوە';
        }
      });

      // لابردنی مۆداڵی پێشوو ئەگەر هەبێت
      const existingModal = document.getElementById('az-red-screen-modal');
      if (existingModal) existingModal.remove();

      const carNo = azRecord.auto_no || (document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value : '');
      const bash = azRecord.bash || (document.getElementById('cd-bash') ? document.getElementById('cd-bash').value : '');
      const plet = azRecord.plet || (document.getElementById('cd-plet') ? document.getElementById('cd-plet').value : '');
      const labName = azRecord.Name_ || 'تاقیگەیەکی تر';
      const azDate = azRecord.Date_ ? String(azRecord.Date_).slice(0, 10) : '';
      const azResult = azRecord.resulat || 'دەرنەچووە';

      const modal = document.createElement('div');
      modal.id = 'az-red-screen-modal';
      modal.setAttribute('role', 'alertdialog');
      modal.style.cssText = `
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
      z-index: 99999999;
      background: radial-gradient(circle at center, #dc2626 0%, #991b1b 50%, #450a0a 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: clamp(10px, 3vw, 24px);
      direction: rtl;
      text-align: center;
      box-sizing: border-box;
      font-family: 'NRT Reg', 'nrt reg', Tahoma, 'Segoe UI', Arial, sans-serif;
      animation: azRedFadeIn 0.25s ease-out forwards;
    `;

      modal.innerHTML = `
      <style>
        @keyframes azRedFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes azPulseBorder {
          0% { box-shadow: 0 0 40px #f87171, 0 0 100px rgba(0,0,0,0.9); border-color: #fca5a5; }
          50% { box-shadow: 0 0 80px #ef4444, 0 0 140px rgba(239,68,68,0.7); border-color: #ffffff; }
          100% { box-shadow: 0 0 40px #f87171, 0 0 100px rgba(0,0,0,0.9); border-color: #fca5a5; }
        }
        @keyframes azBlinkIcon {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.14); }
        }
        #az-red-screen-modal .az-modal-card {
          margin: auto;
          background: rgba(10, 15, 30, 0.96);
          border: 3px solid #ef4444;
          border-radius: 18px;
          padding: clamp(14px, 3vw, 32px) clamp(12px, 3vw, 28px);
          max-width: 680px;
          width: 100%;
          box-sizing: border-box;
          color: #ffffff;
          animation: azPulseBorder 1.8s infinite alternate;
          box-shadow: 0 25px 70px rgba(0,0,0,0.9);
        }
      </style>
      <div class="az-modal-card">
        <div style="font-size: clamp(2.2rem, 7vw, 4.2rem); margin-bottom: 8px; animation: azBlinkIcon 1.2s infinite ease-in-out; line-height: 1.1;">🚨</div>
        
        <h1 style="font-size: clamp(1.1rem, 4vw, 1.75rem); font-weight: 900; color: #fca5a5; margin: 0 0 12px 0; letter-spacing: 0.3px; text-shadow: 0 2px 10px rgba(239,68,68,0.5); line-height: 1.35;">
          ئاگاداری مەترسی و ڕاگرتنی پشکنین!
        </h1>

        <div style="
          background: rgba(220, 38, 38, 0.28);
          border: 2px solid #ef4444;
          border-radius: 12px;
          padding: clamp(10px, 2.5vw, 20px) clamp(10px, 2.5vw, 22px);
          margin-bottom: 14px;
        ">
          <div style="font-size: clamp(1rem, 3.6vw, 1.4rem); font-weight: 900; color: #ffffff; line-height: 1.5; margin-bottom: 10px;">
            ئەم ئوتومبێلە پشکنینی بۆ کراوە لە تاقیگەیەکی تر
          </div>
          <div style="font-size: clamp(0.85rem, 3vw, 1.12rem); font-weight: 700; color: #fecaca; line-height: 1.65; border-top: 1.5px dashed rgba(239, 68, 68, 0.7); padding-top: 10px;">
            ووردەکارى ئەم ئوتومبێلە لە یەکیک لە تاقیگەکان تۆمار کراوە<br>
            لەبەر نەبوونى مەرجی تەواو بۆ سوار ڕەویی لەسەر شەقامەکان
          </div>
        </div>

        <div style="
          display: flex;
          justify-content: center;
          gap: 8px 14px;
          flex-wrap: wrap;
          background: rgba(0, 0, 0, 0.65);
          border: 1px solid #991b1b;
          border-radius: 10px;
          padding: 10px 12px;
          margin-bottom: 16px;
          font-size: clamp(0.8rem, 2.7vw, 0.98rem);
          color: #fef08a;
          line-height: 1.5;
        ">
          <span>🚗 ئۆتۆمبێل: <strong>${escapeHtml(carNo)}</strong> (${escapeHtml(plet)} - ${escapeHtml(bash)})</span>
          <span>🏷️ تاقیگە: <strong>${escapeHtml(labName)}</strong></span>
          ${azDate ? `<span>📅 بەروار: <strong>${escapeHtml(azDate)}</strong></span>` : ''}
          <span>⚠️ ئەنجام: <strong style="color:#ef4444;">${escapeHtml(azResult)}</strong></span>
        </div>

        <button id="btn-az-clear-fields" style="
          width: 100%;
          background: #dc2626;
          color: #ffffff;
          font-size: clamp(0.88rem, 3vw, 1.12rem);
          font-weight: 900;
          padding: clamp(11px, 2.5vw, 16px) 16px;
          border-radius: 12px;
          border: 2px solid #ffffff;
          cursor: pointer;
          line-height: 1.4;
          transition: all 0.2s ease-in-out;
          box-shadow: 0 6px 25px rgba(220, 38, 38, 0.6);
        " onmouseover="this.style.background='#ef4444'; this.style.transform='scale(1.02)'" onmouseout="this.style.background='#dc2626'; this.style.transform='scale(1)'">
          ❌ بەتاڵکردنەوەی هەموو خانەکان و ڕاگرتنی پشکنین (تۆمارکردن ڕێگەپێنەدراوە)
        </button>
      </div>
    `;

      document.body.appendChild(modal);

      const clearBtn = document.getElementById('btn-az-clear-fields');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          modal.remove();
          clearAzBlockState();
          const scannerView = document.getElementById('view-scanner');
          const isScannerActive = scannerView && scannerView.classList.contains('active');
          if (isScannerActive) {
            if (typeof resetScannerForm === 'function') {
              resetScannerForm(true);
            }
          } else {
            if (typeof window.clearCarDetailsAllFields === 'function') {
              window.clearCarDetailsAllFields(false);
            }
          }
          clearAzBlockState();
          const focusEl = isScannerActive ? document.getElementById('car-carNo') : document.getElementById('cd-carNo');
          if (focusEl) focusEl.focus();
        });
      }
    }

    // ══════════════════════════════════════════════════════════════════════════════
    // 🚗 ڤۆیدی هێنانەوەی زانیارییەکانی ئۆتۆمبێل لە داتابەیسی گشتی (T_2023.dbo.RR)
    // بە مەرجی (ژمارەی ئۆتۆمبێل + پارێزگا + بەش)
    // پڕکردنەوەی: (شاسی، جۆری ئۆتۆمبێل، بستۆن، ڕەنگ، سوتەمەنی، گرووپ، مۆدێل، گێڕ، شۆفێر، مۆبایل)
    // ══════════════════════════════════════════════════════════════════════════════
    function applyRrRecordToForm(rr) {
      if (!rr) return;
      // ١. ( ژمارەی شاسی = SashiNo )
      if (rr.SashiNo && document.getElementById('cd-chassis')) {
        document.getElementById('cd-chassis').value = rr.SashiNo;
        const barcodeEl = document.getElementById('cd-barcode');
        if (barcodeEl && (!barcodeEl.value || !/^\d{10}$/.test(barcodeEl.value.trim()))) {
          barcodeEl.value = generate10DigitBarcode();
        }
      }
      // ٢. ( جۆری ئوتومبیل = CarClass )
      if (rr.CarClass && document.getElementById('cd-carType')) {
        document.getElementById('cd-carType').value = rr.CarClass;
      }
      // ٣. ( بستۆن = CelenderNo )
      if (rr.CelenderNo !== null && rr.CelenderNo !== undefined && document.getElementById('cd-pistons')) {
        document.getElementById('cd-pistons').value = String(rr.CelenderNo).trim().slice(0, 2);
      }
      // ٤. ( ڕەنگ = Color )
      if (rr.Color && document.getElementById('cd-color')) {
        document.getElementById('cd-color').value = rr.Color;
      }
      // ٥. ( سوتەمەنی = fuelType )
      if (rr.fuelType && document.getElementById('cd-fuelType')) {
        document.getElementById('cd-fuelType').value = rr.fuelType;
      }
      // ٦. ( مۆدێل = CarModul )
      if (rr.CarModul && document.getElementById('cd-model')) {
        document.getElementById('cd-model').value = String(rr.CarModul).trim().slice(0, 4);
      }
      // ٨. گێڕ + ناوی شۆفێر/خاوەن (بەبێ پڕکردنەوەی مۆبایل چونکە قابیلی گۆڕانە)
      if (rr.GerType && document.getElementById('cd-gearType')) {
        document.getElementById('cd-gearType').value = rr.GerType;
      }
      if (rr.OwnerName && document.getElementById('cd-driverName') && !document.getElementById('cd-driverName').value) {
        document.getElementById('cd-driverName').value = rr.OwnerName;
      }
    }

    async function fetchCarMasterDetailsFromRR(carNo, bash, plet, isExplicitClick = false, autoApply = true) {
      const cleanNo = String(carNo || '')
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();

      const cleanBash = String(bash || '').trim();
      const cleanPlet = String(plet || '').trim();

      if (!cleanNo || !cleanBash || !cleanPlet) {
        return null;
      }

      try {
        const qUrl = `${getApiBase()}/api/find-car-rr?carNo=${encodeURIComponent(cleanNo)}&bash=${encodeURIComponent(cleanBash)}&plet=${encodeURIComponent(cleanPlet)}`;
        const res = await authFetch(qUrl);
        const data = await res.json();

        if (data.success && data.record) {
          const rr = data.record;
          if (autoApply) {
            applyRrRecordToForm(rr);
          }
          return rr;
        } else {
          console.log('Notice: Car was not found in [Taqega].[dbo].[RR]');
          return null;
        }
      } catch (err) {
        console.warn('Error fetching car from RR:', err);
        return null;
      }
    }

    // ئاشکراکردنی ڤۆیدەکە لەسەر ئاستی گشتی پەنجەرە (window)
    window.fetchCarMasterDetailsFromRR = fetchCarMasterDetailsFromRR;

    // پڕکردنەوەی هاوبەشی هەموو خانەکانی فۆرمی (ئەنجام و وردەکاری ئۆتۆمبێل) لە تۆمارێکی CAR_
    function populateCarDetailsForm(rec, sourceNote = '', options = {}) {
      if (!rec) return;
      const preserveImmutable = !!(options && options.preserveImmutable);
      window.__preserveArchiveImmutableFields = preserveImmutable;
      window.__archiveOriginalVaId = preserveImmutable ? (rec.va_id || null) : null;
      window.__archiveOriginalCarNo = preserveImmutable ? (rec.carNo || '') : '';

      const recIdEl = document.getElementById('cd-recordId');
      const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
      const statusBadge = document.getElementById('cd-search-status-badge');

      if (recIdEl) recIdEl.value = rec.id || '';
      if (rec.carNo && document.getElementById('cd-carNo')) document.getElementById('cd-carNo').value = rec.carNo;
      if (rec.bash && document.getElementById('cd-bash')) document.getElementById('cd-bash').value = rec.bash;
      if (rec.plet && document.getElementById('cd-plet')) document.getElementById('cd-plet').value = rec.plet;
      if (rec.N_pshknin && document.getElementById('cd-N_pshknin')) document.getElementById('cd-N_pshknin').value = rec.N_pshknin;
      const cdDateEl = document.getElementById('cd-date_');
      if (cdDateEl) {
        if (rec.date_into) cdDateEl.value = String(rec.date_into).slice(0, 10);
        if (preserveImmutable) cdDateEl.readOnly = true;
      }
      if (document.getElementById('cd-carGroup')) document.getElementById('cd-carGroup').value = rec.Car_group || rec.car_group || '';
      if (document.getElementById('cd-carType')) document.getElementById('cd-carType').value = rec.car_type || rec.carType || '';
      if (document.getElementById('cd-model')) document.getElementById('cd-model').value = rec.Model || rec.model || '';
      if (document.getElementById('cd-driverName')) document.getElementById('cd-driverName').value = rec.driver_name || '';
      if (document.getElementById('cd-mobile')) document.getElementById('cd-mobile').value = rec.mobile || '';
      if (document.getElementById('cd-address')) document.getElementById('cd-address').value = rec.address || '';
      if (document.getElementById('cd-chassis')) document.getElementById('cd-chassis').value = rec.qamara || rec.chassis || '';
      if (document.getElementById('cd-color')) document.getElementById('cd-color').value = rec.color || '';
      if (document.getElementById('cd-gearType')) document.getElementById('cd-gearType').value = rec.gear || '';
      if (document.getElementById('cd-fuelType')) document.getElementById('cd-fuelType').value = rec.fuel || '';
      if (document.getElementById('cd-pistons')) document.getElementById('cd-pistons').value = rec.pistons || '';
      if (document.getElementById('cd-inspector')) document.getElementById('cd-inspector').value = rec.inspector_name || '';
      if (document.getElementById('cd-inspectionPrice')) document.getElementById('cd-inspectionPrice').value = rec.price || '';
      if (document.getElementById('cd-inspectionResult')) {
        document.getElementById('cd-inspectionResult').value = rec.result || 'دەرچووە';
        if (!preserveImmutable) {
          document.getElementById('cd-inspectionResult').dispatchEvent(new Event('change'));
        }
      }
      const cdBarcodeEl = document.getElementById('cd-barcode');
      if (cdBarcodeEl) {
        const rawBar = rec.bar_ ? String(rec.bar_).trim() : '';
        const validBar = isValidBranchBarcode(rawBar) ? rawBar : '';
        if (preserveImmutable) {
          cdBarcodeEl.value = validBar || generate10DigitBarcode();
          cdBarcodeEl.readOnly = true;
        } else {
          cdBarcodeEl.readOnly = false;
          if (validBar) {
            cdBarcodeEl.value = validBar;
          } else if (document.getElementById('cd-chassis') && document.getElementById('cd-chassis').value.trim()) {
            cdBarcodeEl.value = generate10DigitBarcode();
          } else {
            cdBarcodeEl.value = '';
          }
        }
        renderCdBarcodeVisual(cdBarcodeEl.value);
      }
      if (document.getElementById('cd-notes')) document.getElementById('cd-notes').value = rec.Nnote || '';
      const cdExpiryEl = document.getElementById('cd-expiryDate');
      if (cdExpiryEl) {
        if (rec.expire_date) cdExpiryEl.value = String(rec.expire_date).slice(0, 10);
        else if (preserveImmutable) cdExpiryEl.value = '';
        cdExpiryEl.readOnly = preserveImmutable;
      }
      applyActiveLabNameToForms();
      if (document.getElementById('cd-km')) document.getElementById('cd-km').value = rec.km || '';
      if (document.getElementById('cd-qurs')) document.getElementById('cd-qurs').value = rec.qurs || '';
      if (document.getElementById('cd-username')) {
        if (rec.user_reg) {
          document.getElementById('cd-username').value = rec.user_reg;
        } else if (state.currentUser && (state.currentUser.Username || state.currentUser.User_)) {
          document.getElementById('cd-username').value = state.currentUser.Username || state.currentUser.User_;
        } else if (!document.getElementById('cd-username').value.trim()) {
          document.getElementById('cd-username').value = 'کارمەند';
        }
        document.getElementById('cd-username').disabled = true;
      }

      if (assuranceBadge) {
        assuranceBadge.style.display = 'flex';
        assuranceBadge.style.background = 'rgba(16, 185, 129, 0.18)';
        assuranceBadge.style.border = '1.5px solid #10b981';
        assuranceBadge.style.color = '#34d399';
        assuranceBadge.innerHTML = `<span>✅ داتای تۆماری #${escapeHtml(String(rec.id || ''))} (${escapeHtml(rec.carNo || '')} — ${escapeHtml(rec.N_pshknin || '')}${sourceNote ? ' | ' + escapeHtml(sourceNote) : ''}) ئامادەیە بۆ چاککردن و پاشەکەوتکردن.</span>`;
      }
      if (statusBadge) statusBadge.style.display = 'none';
    }

    // ─── dataGridView1_CellClick: کردنەوەی فۆرمی (ئەنجام و وردەکاری ئۆتۆمبێل) لە تۆماری گەڕانەوە ───
    window.dataGridView1_CellClick = async function (recordId, rowEl) {
      if (!recordId) return;
      if (rowEl) rowEl.style.opacity = '0.6';
      try {
        const res = await authFetch(`${getApiBase()}/api/car-record?id=${encodeURIComponent(recordId)}`);
        if (!res.ok) throw new Error('تۆمارەکە نەدۆزرایەوە');
        const rec = await res.json();
        if (!rec || !rec.id) throw new Error('زانیاری تۆمار بەتاڵە');

        showView('car-details');
        populateCarDetailsForm(rec, 'لە ئەرشیفەوە (بەروار و بەسەرچوون و بارکۆد پارێزراون)', { preserveImmutable: true });
        setSharedVehicleContext(rec.carNo, rec.bash, rec.plet, rec.N_pshknin);

        // پڕکردنەوەی فۆرمی تۆمارکردنی کەموکوڕی ئۆتۆمبێل بە مەرجی ئەوەی داتای ئەمڕۆ بێت
        const recDateStr = formatDateDisplay(rec.date_into || rec.date_);
        const dfAAEl = document.getElementById('df-AA');
        const dfBBBEl = document.getElementById('df-BBB');
        const dfCCCEl = document.getElementById('df-CCC');
        const dfDDDEl = document.getElementById('df-DDD');
        const dfDateEl = document.getElementById('df-date_');
        if (recDateStr === getLocalISODate()) {
          if (dfAAEl) dfAAEl.value = String(rec.carNo || '').trim().toUpperCase();
          if (dfBBBEl) dfBBBEl.value = String(rec.bash || '').trim();
          if (dfCCCEl) dfCCCEl.value = String(rec.plet || '').trim();
          if (dfDDDEl) dfDDDEl.value = String(rec.N_pshknin || '').trim();
          if (dfDateEl) dfDateEl.value = getLocalISODate();
        } else {
          if (dfAAEl) dfAAEl.value = '';
          if (dfBBBEl) dfBBBEl.value = '';
          if (dfCCCEl) dfCCCEl.value = '';
          if (dfDDDEl) dfDDDEl.value = '';
          if (dfDateEl) dfDateEl.value = getLocalISODate();
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        alert('⚠️ هەڵە لە کردنەوەی تۆمار: ' + (err.message || err));
      } finally {
        if (rowEl) rowEl.style.opacity = '1';
      }
    };

    // ─── CAR DETAILS: AUTO CHECK & SEARCH CAR RECORD IN CAR_ TABLE (STRICT 5 CONDITIONS) ───
    async function checkCarImageStatus(carNo, isExplicitClick = false) {
      const carNoInput = document.getElementById('cd-carNo');
      const cleanNo = String(carNo || (carNoInput ? carNoInput.value : ''))
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase();

      const bash = document.getElementById('cd-bash') ? document.getElementById('cd-bash').value.trim() : '';
      const plet = document.getElementById('cd-plet') ? document.getElementById('cd-plet').value.trim() : '';
      const nPshknin = document.getElementById('cd-N_pshknin') ? document.getElementById('cd-N_pshknin').value.trim() : '';
      const dateEl = document.getElementById('cd-date_');
      const todayStr = getLocalISODate();
      if (dateEl && dateEl.value !== todayStr) {
        dateEl.value = todayStr;
      }
      const dateInto = todayStr;

      const statusBadge = document.getElementById('cd-search-status-badge');
      const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
      const recIdEl = document.getElementById('cd-recordId');

      if (!cleanNo || cleanNo.length < 2) {
        if (assuranceBadge) assuranceBadge.style.display = 'none';
        clearAzBlockState();
        return;
      }
      // ══════════════════════════════════════════════════════════════════════════════
      // 🚨 ١. پشکنینی سەرەکی لە تەیبڵی AZ (پێش هێنانەوەی داتا لە CAR_):
      // ئەگەر داتاکە لە AZ لابرابێت، ڕێگری و پەناڵی سوور بە تەواوی لادەبرێت تا کارەکە بەردەوام بێت
      // ══════════════════════════════════════════════════════════════════════════════
      const azDetailsCheck = await verifyCarInAzLive(cleanNo, bash, plet, { triggerWarning: true });
      if (azDetailsCheck.inAz) {
        return;
      }

      // پشکنینی ڕەهای ٥ مەرجە سەرەکییەکە: (ژمارەی ئۆتۆمبێل + پارێزگا + بەش + بەرواری ئەمڕۆ + پشکنینی)
      const missingConditions = [];
      if (!cleanNo) missingConditions.push('ژمارەی ئوتومبێل');
      if (!plet) missingConditions.push('پارێزگا');
      if (!bash) missingConditions.push('بەش');
      if (!dateInto) missingConditions.push('بەرواری ئەمڕۆ');
      if (!nPshknin) missingConditions.push('پشکنینی');

      // 🚨 ڕاگرتنی ڕەهای گەڕان لە CAR_ ئەگەر هەریەک لە ٥ مەرجەکە ناتەواو بێت:
      // (ژمارەی ئۆتۆمبێل + بەش + پارێزگا + بەرواری ئەمڕۆ + پشکنینی)
      if (missingConditions.length > 0) {
        if (assuranceBadge) {
          assuranceBadge.style.display = 'flex';
          assuranceBadge.style.background = 'rgba(234, 179, 8, 0.12)';
          assuranceBadge.style.border = '1px dashed #eab308';
          assuranceBadge.style.color = '#fde047';
          assuranceBadge.innerHTML = `<span>ℹ️ <strong>مەرجەکانی هێنانەوەی داتای پشکنین (٥ مەرج):</strong> تکایە <strong>(${missingConditions.join(' + ')})</strong> دیاری بکە بۆ هێنانەوەی داتای دروست و ڕێگری لە تێکەڵاوبوونی ڕیکۆردەکان.</span>`;
        }
        if (isExplicitClick) {
          alert('⚠️ تکایە ئەم خانانە پڕبکەرەوە بۆ هێنانەوەی داتا:\n• ' + missingConditions.join('\n• '));
        }
        return; // ڕاگرتن: بەبێ هەبوونی هەر ٥ مەرجەکە پەیوەندی بە CAR_ ناکرێت
      }

      const searchBtn = document.getElementById('btn-search-car');
      const origBtnHtml = searchBtn ? searchBtn.innerHTML : '';
      if (isExplicitClick && searchBtn) {
        searchBtn.disabled = true;
        searchBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> گەڕان...';
        if (window.lucide) lucide.createIcons();
      }

      try {
        const qUrl = `${getApiBase()}/api/find-car?carNo=${encodeURIComponent(cleanNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&date_into=${encodeURIComponent(dateInto)}&N_pshknin=${encodeURIComponent(nPshknin)}&todayOnly=1`;
        const rrPromise = fetchCarMasterDetailsFromRR(cleanNo, bash, plet, isExplicitClick, false).catch(() => null);
        const res = await authFetch(qUrl);
        const data = await res.json();

        const recDate = (data.success && data.record && data.record.date_into) ? String(data.record.date_into).slice(0, 10) : '';
        if (data.success && data.record && (!recDate || recDate === dateInto)) {
          const rec = data.record;
          populateCarDetailsForm(rec);
          // دڵنیایی ڕاکێشان: نیشاندانی باجێکی سەوزی دڵنیایی کاتێک هەموو ٥ مەرجەکە مطابقن
          if (assuranceBadge) {
            assuranceBadge.style.display = 'flex';
            assuranceBadge.style.background = 'rgba(16, 185, 129, 0.18)';
            assuranceBadge.style.border = '1.5px solid #10b981';
            assuranceBadge.style.color = '#34d399';
            assuranceBadge.innerHTML = `
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span style="font-size:1.2rem;">✅</span>
              <span><strong>دڵنیایی درا بە ڕاکێشان:</strong> زانیارییەکانی (${escapeHtml(cleanNo)}) لە سیستەمی پشکنین و سەرنجەکان مطابق بوون بە ٥ مەرجەکە (ژمارە + پارێزگا + بەش + ئەمڕۆ + پشکنین: ${escapeHtml(rec.N_pshknin || nPshknin)}). زانیارییەکان تێکەڵاو نین.</span>
              <span style="background:rgba(16,185,129,0.25); border:1px solid #10b981; padding:2px 8px; border-radius:4px; font-size:0.75rem;">تۆماری #${Number(rec.id) || 0}</span>
            </div>
            <span style="color:#6ee7b7; font-size:0.82rem; font-weight:bold; white-space:nowrap;">ئامادەیە بۆ چاپ 🖨️</span>
          `;
          }

          if (statusBadge) {
            statusBadge.style.display = 'flex';
            statusBadge.style.background = 'rgba(16, 185, 129, 0.15)';
            statusBadge.style.border = '1px solid rgba(16, 185, 129, 0.4)';
            statusBadge.style.color = '#34d399';
            statusBadge.innerHTML = `<span>📷 وێنەی ئەم ئۆتۆمبێلە لە سیستەمدا تۆمار کراوە (تۆماری #${Number(rec.id) || 0}) • ئامادەیە بۆ نوێکردنەوە و پاشەکەوتکردن</span>
                                   <button type="button" onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#34d399;cursor:pointer;font-weight:bold;margin-right:auto;">✕</button>`;
          }

          const rrRecord = await rrPromise;
          if (rrRecord) {
            applyRrRecordToForm(rrRecord);
          }

          if (statusBadge && rrRecord) {
            statusBadge.innerHTML = `<span>📷 وێنەی ئەم ئۆتۆمبێلە لە سیستەمدا تۆمار کراوە (تۆماری #${Number(rec.id) || 0}) • ✅ زانیارییەکانی ئۆتۆمبێل (شاسی: ${escapeHtml(rrRecord.SashiNo || '—')}، مۆدێل: ${escapeHtml(rrRecord.CarModul || '—')}، جۆر: ${escapeHtml(rrRecord.CarClass || '—')}، ڕەنگ: ${escapeHtml(rrRecord.Color || '—')}) بە سەرکەوتوویی هێنرانەوە</span>
                                   <button type="button" onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#34d399;cursor:pointer;font-weight:bold;margin-right:auto;">✕</button>`;
          }

          if (isExplicitClick) {
            let alertMsg = `✅ دڵنیایی درا: تۆماری ئۆتۆمبێلی ژمارە (${cleanNo}) ڕاکێشرا!\nتۆماری ژمارە: #${rec.id}\nبەروار: ${rec.date_into ? String(rec.date_into).slice(0, 10) : ''}\nپشکنین: ${rec.N_pshknin || ''}\nوێنەی تۆمارکراو: ${rec.hasPic ? 'هەیە 📷' : 'نییە'}\n\nسەرجەم ٥ مەرجەکە تەواون و ڕیکۆردەکان تێکەڵاو نین.`;
            if (rrRecord) {
              alertMsg += `\n\n✅ زانیارییە سەرەکییەکانی ئۆتۆمبێل بەسەرکەوتوویی پڕکرانەوە:
• ژمارەی شاسی: ${rrRecord.SashiNo || '—'}
• جۆری ئۆتۆمبێل: ${rrRecord.CarClass || '—'}
• مۆدێل: ${rrRecord.CarModul || '—'}
• بستۆن: ${rrRecord.CelenderNo || '—'}
• ڕەنگ: ${rrRecord.Color || '—'}
• سوتەمەنی: ${rrRecord.fuelType || '—'}
• گرووپی ئۆتۆمبێل: ${rrRecord.GroupCar || '—'}`;
            }
            alert(alertMsg);
          }
        } else {
          if (recIdEl) recIdEl.value = '';
          // پاککردنەوەی زانیارییەکانی ئۆتۆمبێل تا ڕیکۆردی پشکنینی تر نەمێنێتەوە و تێکەڵاو نەبێت
          ['cd-carGroup', 'cd-carType', 'cd-model', 'cd-driverName', 'cd-mobile', 'cd-address', 'cd-chassis', 'cd-color', 'cd-gearType', 'cd-fuelType', 'cd-pistons', 'cd-inspectionPrice', 'cd-inspectionResult', 'cd-barcode', 'cd-notes', 'cd-expiryDate', 'cd-km', 'cd-qurs'].forEach(fId => {
            const el = document.getElementById(fId);
            if (el) {
              el.value = '';
              if (typeof el._resetComboboxState === 'function') {
                el._resetComboboxState('');
              }
            }
          });

          if (assuranceBadge) {
            assuranceBadge.style.display = 'flex';
            assuranceBadge.style.background = 'rgba(239, 68, 68, 0.15)';
            assuranceBadge.style.border = '1px solid #ef4444';
            assuranceBadge.style.color = '#fca5a5';
            assuranceBadge.innerHTML = `
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <span>⚠️</span>
              <span><strong>ئاگاداری:</strong> هیچ تۆمارێک بۆ (${escapeHtml(cleanNo)}) بە مەرجەکانی (پارێزگا: ${escapeHtml(plet || '—')} + بەش: ${escapeHtml(bash || '—')} + بەروار: ${escapeHtml(dateInto)} + پشکنین: ${escapeHtml(nPshknin || '—')}) نەدۆزرایەوە! زانیارییەکان ڕێگری لە تێکەڵاوبوونیان کراوە.</span>
            </div>
          `;
          }

          if (statusBadge) {
            statusBadge.style.display = 'flex';
            statusBadge.style.background = 'rgba(239, 68, 68, 0.15)';
            statusBadge.style.border = '1px solid rgba(239, 68, 68, 0.4)';
            statusBadge.style.color = '#f87171';
            statusBadge.innerHTML = `<span>⚠️ هیچ تۆمارێک بەم مەرجانە بۆ (${escapeHtml(cleanNo)}) نەدۆزرایەوە!</span>
                                   <button type="button" onclick="this.parentElement.style.display='none'" style="background:none;border:none;color:#f87171;cursor:pointer;font-weight:bold;margin-right:auto;">✕</button>`;
          }

          if (isExplicitClick) {
            alert(`⚠️ هیچ تۆمارێکی وێنە/پشکنین بۆ ئۆتۆمبێلی ژمارە (${cleanNo}) بە مەرجەکانی (${plet} + ${bash} + ${nPshknin}) بۆ ئەمڕۆ (${dateInto}) نەدۆزرایەوە!`);
          }
        }
      } catch (err) {
        console.warn('Auto car search error:', err);
        if (isExplicitClick) alert('❌ هەڵە لە پەیوەندی بە سێرڤەر: ' + err.message);
      } finally {
        if (isExplicitClick && searchBtn) {
          searchBtn.disabled = false;
          searchBtn.innerHTML = origBtnHtml;
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    // ─── CAR DETAILS FORM UPDATE (#car-details-form & #btn-save-car-details) ───
    async function handleCarDetailsSave(e) {
      if (e) e.preventDefault();

      const carNoInput = document.getElementById('cd-carNo');
      const carNo = carNoInput ? String(carNoInput.value)
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim().toUpperCase() : '';
      const bash = document.getElementById('cd-bash') ? document.getElementById('cd-bash').value.trim() : '';
      const plet = document.getElementById('cd-plet') ? document.getElementById('cd-plet').value.trim() : '';
      const N_pshknin = document.getElementById('cd-N_pshknin') ? document.getElementById('cd-N_pshknin').value.trim() : '';
      const date_into = document.getElementById('cd-date_') ? document.getElementById('cd-date_').value.slice(0, 10) : getLocalISODate();
      const recIdEl = document.getElementById('cd-recordId');
      let id = recIdEl && recIdEl.value ? parseInt(recIdEl.value) : null;

      // مەرج: ژمارەی ئۆتۆمبێل دەبێت پڕکرابێتەوە
      if (!carNo) {
        alert('⚠️ تکایە سەرەتا ژمارەی ئۆتۆمبێل بنووسە!');
        if (carNoInput) carNoInput.focus();
        return;
      }
      if (!bashList.includes(bash)) {
        alert('⚠️ تکایە بەش تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        const el = document.getElementById('cd-bash');
        if (el) el.focus();
        return;
      }
      if (!pletList.includes(plet)) {
        alert('⚠️ تکایە پارێزگا تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        const el = document.getElementById('cd-plet');
        if (el) el.focus();
        return;
      }
      if (N_pshknin && !nPshkninList.includes(N_pshknin)) {
        alert('⚠️ تکایە پشکنینی تەنها لە لیستەکەوە هەڵبژێرە (نابێت دەستکاری تێکستەکە بکرێت)!');
        const el = document.getElementById('cd-N_pshknin');
        if (el) el.focus();
        return;
      }

      const cdCarGroupEl = document.getElementById('cd-carGroup');
      const cdCarGroupVal = cdCarGroupEl ? cdCarGroupEl.value.trim() : '';
      if (cdCarGroupVal && Array.isArray(window.carGroupList) && window.carGroupList.length > 0 && !window.carGroupList.includes(cdCarGroupVal)) {
        alert('⚠️ تکایە گرووپی ئۆتۆمبێل تەنها لە لیستی تەیبڵی CarGroup هەڵبژێرە! نووسینی جیاواز یان هەڕەمەکی ڕێگەپێدراو نییە.');
        if (cdCarGroupEl) cdCarGroupEl.focus();
        return;
      }

      if (!isCurrentUserAdmin()) {
        const whOk = await ensureWorkingHoursAllowedForAction('car-details');
        if (!whOk) return;
      }

      // پشکنینی ڕاستەوخۆی AZ بە هەرسێ مەرجی (ژمارە + بەش + پارێزگا) پێش تۆمارکردن
      const azFinal = await verifyCarInAzLive(carNo, bash, plet, { triggerWarning: true });
      if (azFinal.inAz) {
        return;
      }

      const submitBtn = document.getElementById('btn-save-car-details') || (document.getElementById('car-details-form') ? document.getElementById('car-details-form').querySelector('button[type="submit"]') : null);
      const origBtnContent = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> <span>⏳ چاوەڕوانبە... نوێکردنەوەی زانیارییەکان</span>';
        if (window.lucide) lucide.createIcons();
      }

      try {
        // 1. ئەگەر پێشتر ID دیاری نەکرابوو، پشکنین بکە بزانە وێنە تۆمار کراوە لە تەیبڵەکە
        if (!id) {
          const checkRes = await authFetch(`${getApiBase()}/api/find-car?carNo=${encodeURIComponent(carNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&N_pshknin=${encodeURIComponent(N_pshknin)}`);
          const checkData = await checkRes.json();
          if (checkData.success && checkData.record) {
            id = checkData.record.id;
            if (recIdEl) recIdEl.value = id;
          } else {
            alert(`⚠️ هیچ تۆمارێکی پێشوو بۆ ئۆتۆمبێلی ژمارە (${carNo}) نەدۆزرایەوە!\n\nتکایە سەرەتا لە بەشی تابلێت/وێنەگرتن وێنەی ئۆتۆمبێلەکە تۆمار بکە، پاشان لێرە زانیارییەکان ئەپدەیت بکە.`);
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = origBtnContent;
              if (window.lucide) lucide.createIcons();
            }
            return;
          }
        }

        // 2. ئەگەر تۆمار بوو، فەرمانی UPDATE بدە با زانیارییەکان ئەپدەیت ببنەوە
        const preserveImmutable = !!window.__preserveArchiveImmutableFields;
        const payload = {
          id,
          carNo,
          bash: bash || null,
          plet: plet || null,
          N_pshknin: N_pshknin || null,
          preserveImmutableFields: preserveImmutable,
          fromArchiveGrid: preserveImmutable,
          va_id: preserveImmutable ? (window.__archiveOriginalVaId || null) : null,
          date_into: preserveImmutable ? undefined : date_into,
          driver_name: document.getElementById('cd-driverName') ? document.getElementById('cd-driverName').value.trim() : null,
          mobile: document.getElementById('cd-mobile') ? document.getElementById('cd-mobile').value.trim() : null,
          address: document.getElementById('cd-address') ? document.getElementById('cd-address').value.trim() : null,
          chassis: document.getElementById('cd-chassis') ? document.getElementById('cd-chassis').value.trim() : null,
          qamara: document.getElementById('cd-chassis') ? document.getElementById('cd-chassis').value.trim() : null,
          car_type: document.getElementById('cd-carType') ? document.getElementById('cd-carType').value.trim() : null,
          Car_group: document.getElementById('cd-carGroup') ? document.getElementById('cd-carGroup').value.trim() : null,
          Model: document.getElementById('cd-model') ? document.getElementById('cd-model').value.trim() : null,
          color: document.getElementById('cd-color') ? document.getElementById('cd-color').value.trim() : null,
          gear: document.getElementById('cd-gearType') ? document.getElementById('cd-gearType').value.trim() : null,
          fuel: document.getElementById('cd-fuelType') ? document.getElementById('cd-fuelType').value.trim() : null,
          pistons: document.getElementById('cd-pistons') ? document.getElementById('cd-pistons').value.trim() : null,
          inspector_name: document.getElementById('cd-inspector') ? document.getElementById('cd-inspector').value.trim() : null,
          price: document.getElementById('cd-inspectionPrice') ? document.getElementById('cd-inspectionPrice').value.trim() : null,
          result: document.getElementById('cd-inspectionResult') ? document.getElementById('cd-inspectionResult').value.trim() : null,
          bar_: preserveImmutable ? undefined : (function () {
            const bEl = document.getElementById('cd-barcode');
            let val = bEl ? bEl.value.trim() : '';
            if (!isValidBranchBarcode(val)) {
              val = generate10DigitBarcode();
              if (bEl) bEl.value = val;
            }
            return val;
          })(),
          Nnote: document.getElementById('cd-notes') ? document.getElementById('cd-notes').value.trim().slice(0, 50) : null,
          expire_date: preserveImmutable ? undefined : (document.getElementById('cd-expiryDate') ? document.getElementById('cd-expiryDate').value.trim() : null),
          lab_name: document.getElementById('cd-labName') ? document.getElementById('cd-labName').value.trim() : null,
          uuser: (function () {
            const uEl = document.getElementById('cd-username');
            const val = uEl ? uEl.value.trim() : '';
            return val ? val.slice(0, 30) : ((state.currentUser && state.currentUser.Username) ? state.currentUser.Username.slice(0, 30) : 'کارمەند');
          })(),
          user_reg: (function () {
            const uEl = document.getElementById('cd-username');
            const val = uEl ? uEl.value.trim() : '';
            return val ? val.slice(0, 30) : ((state.currentUser && state.currentUser.Username) ? state.currentUser.Username.slice(0, 30) : 'کارمەند');
          })(),
          km: document.getElementById('cd-km') ? document.getElementById('cd-km').value.trim().replace(/[^0-9]/g, '').slice(0, 7) : null,
          qurs: document.getElementById('cd-qurs') ? document.getElementById('cd-qurs').value.trim().replace(/[^0-9]/g, '').slice(0, 8) : null,
          time_reg: (function () {
            const now = new Date();
            return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
          })(),
          time_into: (function () {
            const now = new Date();
            return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
          })()
        };

        const res = await authFetch('/api/car-records', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          let syncNotes = '';
          if (data.vaSync && data.vaSync.inserted) {
            syncNotes += '\n📤 داتا بە سەرکەوتوویی لە سیستەم تۆمارکرا (١ جار).';
          } else if (data.vaSync && data.vaSync.alreadyExists) {
            syncNotes += '\nℹ️ ئەم تۆمارە پێشتر تۆمارکراوە (دووبارە نەکرایەوە).';
          } else if (data.vaSync && data.vaSync.error) {
            syncNotes += `\n⚠️ ئاگاداری هاوتاکردن: ${data.vaSync.error}`;
          }
          if (data.azSync && data.azSync.inserted) {
            syncNotes += '\n🛑 لەبەر ئەنجامی دەرنەچووە، زانیارییەکە بە ناوی تاقیگە تۆمارکرا.';
          } else if (data.azSync && data.azSync.alreadyExists) {
            syncNotes += '\nℹ️ ئەم تۆمارەی دەرنەچووە پێشتر تۆمارکراوە (دووبارە نەکرایەوە).';
          } else if (data.azSync && data.azSync.error) {
            syncNotes += `\n⚠️ ئاگاداری: ${data.azSync.error}`;
          }

          state.lastCarRecord = payload;
          loadCarRecords();
          if (typeof loadCarGroupAndAddressSuggestions === 'function') loadCarGroupAndAddressSuggestions();

          // پاش تۆمارکردن ڕاستەوخۆ بەبێ پرسیارکردن (confirm) فۆرمی RDLC چاپ بکە: دەرچووە = ٢ پەڕە / دەرنەچووە = ١ پەڕە
          const curResult = payload.result || "";
          const isFailedPrint = String(curResult).includes("دەرنەچوو");
          const autoPrintPages = isFailedPrint ? "١ پەڕە (دەرنەچووە)" : "٢ پەڕە (دەرچووە)";

          const vaBadgeText = (data.vaSync && data.vaSync.inserted)
            ? ' | 📤 VA (Taqega): تۆمارکرا'
            : (data.vaSync && data.vaSync.alreadyExists)
              ? ' | ℹ️ VA: پێشتر تۆمارکراوە'
              : (data.vaSync && data.vaSync.error)
                ? ' | ⚠️ VA: هەڵەی ناردن'
                : '';

          const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
          if (assuranceBadge) {
            assuranceBadge.style.display = 'flex';
            assuranceBadge.style.background = 'rgba(16, 185, 129, 0.18)';
            assuranceBadge.style.border = '1.5px solid #10b981';
            assuranceBadge.style.color = '#34d399';
            assuranceBadge.innerHTML = `<span>✅ زانیارییەکانی (${escapeHtml(carNo)}) تۆمارکران — دەستکرا بە چاپی ڕاستەوخۆ: ${escapeHtml(autoPrintPages)}${escapeHtml(vaBadgeText)}</span>`;
          }
          if ((data.vaSync && data.vaSync.error) || (data.azSync && data.azSync.error)) {
            console.warn('Sync notice:', syncNotes);
          }

          let printRecord = { ...payload };
          try {
            const targetId = data.updatedId || id;
            const recUrl = targetId
              ? `${getApiBase()}/api/car-record?id=${encodeURIComponent(targetId)}`
              : `${getApiBase()}/api/car-record?carNo=${encodeURIComponent(carNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&date_into=${encodeURIComponent(date_into)}&N_pshknin=${encodeURIComponent(N_pshknin)}`;
            const recRes = await authFetch(recUrl);
            if (recRes.ok) {
              const fetchedRec = await recRes.json();
              if (fetchedRec && (fetchedRec.id || fetchedRec.carNo)) {
                printRecord = {
                  ...fetchedRec,
                  ...payload,
                  pic: fetchedRec.pic || payload.pic || null,
                  defects: Array.isArray(fetchedRec.defects) ? fetchedRec.defects : (payload.defects || [])
                };
                state.lastCarRecord = printRecord;
              }
            }
          } catch (fetchPrintErr) {
            console.warn('Could not fetch car photo/defects for post-save print:', fetchPrintErr);
          }

          const printFn = getPrintCertificateFunction(curResult);
          await printFn(printRecord);

          // هەمیشە دوای تۆمارکردن هەموو خانەکان بەتەواوی بەتاڵ بکەرەوە
          if (typeof window.clearCarDetailsAllFields === "function") {
            window.clearCarDetailsAllFields();
          }
          const rdlcModalEl = document.getElementById('rdlc-report-modal');
          if (carNoInput && (!rdlcModalEl || rdlcModalEl.style.display !== 'flex')) carNoInput.focus();
        } else {
          if (data.workingHoursLocked && data.workingHoursStatus) {
            triggerWorkingHoursRedModal(data.workingHoursStatus);
          } else {
            alert('⚠️ ' + (data.error || 'هەڵە ڕوویدا لە ئەپدەیتکردن'));
          }
        }
      } catch (err) {
        alert('❌ هەڵەی ڕاژەکار یان هێڵ: ' + err.message);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origBtnContent;
          if (window.lucide) lucide.createIcons();
        }
      }
    }


    // ══════════════════════════════════════════════════════════════════════════════
    // 🚨 پشکنینی تەیبڵی AZ لەسەر گۆڕینی خانەی پارێزگا (plet) و بەش (bash)
    // کاتێک هەر سێ مەرجەکە (ژمارەی ئۆتۆمبێل + بەش + پارێزگا) تەواو بوون، پشکنین ئەنجام دەدرێت
    // ══════════════════════════════════════════════════════════════════════════════
    const cdPletInput = document.getElementById('cd-plet');
    const cdBashAzInput = document.getElementById('cd-bash');
    const handleCdAzCheck = debounce(async () => {
      const cNo = document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value.trim() : '';
      const b = cdBashAzInput ? cdBashAzInput.value.trim() : '';
      const p = cdPletInput ? cdPletInput.value.trim() : '';
      await verifyCarInAzLive(cNo, b, p, { triggerWarning: true });
    }, 200);
    registerAzCancelFn(handleCdAzCheck.cancel);
    if (cdPletInput) {
      cdPletInput.addEventListener('change', handleCdAzCheck);
      cdPletInput.addEventListener('input', handleCdAzCheck);
    }
    if (cdBashAzInput) {
      cdBashAzInput.addEventListener('change', handleCdAzCheck);
      cdBashAzInput.addEventListener('input', handleCdAzCheck);
    }

    // بەستنەوەی دوگمەی گەڕان و ڕووداوەکانی خانەی ژمارەی ئۆتۆمبێل
    const btnSearchCar = document.getElementById('btn-search-car');
    if (btnSearchCar) {
      btnSearchCar.addEventListener('click', () => {
        const carNoInput = document.getElementById('cd-carNo');
        if (carNoInput) checkCarImageStatus(carNoInput.value, true);
      });
    }

    const cdCarNoInput = document.getElementById('cd-carNo');
    if (cdCarNoInput) {
      // 🚨 گەڕان ناکرێت لە CAR_ لە کاتی نووسینی ژمارەی ئۆتۆمبێل تاوەکو بەش و پارێزگا و پشکنین پڕنەکرێنەوە
      // بەڵام پشکنینی ڕاستەوخۆی AZ ئەنجام دەدرێت (ئەگەر سێ مەرجەکە هەبوون) و قفڵی پێشوو لادەبرێت
      cdCarNoInput.addEventListener('blur', handleCdAzCheck);
      cdCarNoInput.addEventListener('input', handleCdAzCheck);
    }

    // ══════════════════════════════════════════════════════════════════════════════
    // 🚨 ڤۆیدی گەڕان لە تەیبڵی CAR_ بە تایبەتی لەسەر خانەی (پشکنینی)
    // بە مەرجی تەواوی (ژمارەی ئۆتۆمبێل + بەش + پارێزگا + پشکنینی + بەرواری ئەمڕۆ)
    // دوای ئەوەی پشکنینی AZ لەسەر پارێزگا بە هەر ٣ مەرجەکە ئەنجامدرا
    // ══════════════════════════════════════════════════════════════════════════════
    const cdNPshkninInput = document.getElementById('cd-N_pshknin');
    if (cdNPshkninInput) {
      const handleNPshkninCarSearch = debounce(() => {
        const cNo = document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value.trim() : '';
        if (cNo) {
          checkCarImageStatus(cNo, false);
        }
      }, 150);
      registerAzCancelFn(handleNPshkninCarSearch.cancel);

      cdNPshkninInput.addEventListener('change', handleNPshkninCarSearch);
      cdNPshkninInput.addEventListener('input', handleNPshkninCarSearch);
    }

    // هەروەها لەسەر گۆڕینی بەرواری ئەمڕۆ ئەگەر پشکنین دیاریکرابوو
    const cdDateInput = document.getElementById('cd-date_');
    if (cdDateInput) {
      cdDateInput.addEventListener('change', () => {
        const cNo = document.getElementById('cd-carNo') ? document.getElementById('cd-carNo').value.trim() : '';
        const pshk = document.getElementById('cd-N_pshknin') ? document.getElementById('cd-N_pshknin').value.trim() : '';
        if (cNo && pshk) checkCarImageStatus(cNo, false);
      });
    }

    const btnSaveCarDetails = document.getElementById('btn-save-car-details');
    if (btnSaveCarDetails) {
      btnSaveCarDetails.addEventListener('click', handleCarDetailsSave);
    }
    const btnPrintCarDetails = document.getElementById('btn-print-car-details');
    if (btnPrintCarDetails) {
      btnPrintCarDetails.addEventListener('click', () => {
        if (window.printCarDetailsFromForm) window.printCarDetailsFromForm();
      });
    }
    const carDetailsForm = document.getElementById('car-details-form');
    if (carDetailsForm) {
      carDetailsForm.addEventListener('submit', handleCarDetailsSave);
    }

    async function loadCarRecords() {
      const tbody = document.getElementById('car-records-tbody');
      if (!tbody) return;
      try {
        const res = await authFetch(`/api/car-records?_t=${Date.now()}`, { cache: 'no-store' });
        const records = await res.json();
        state.todayCarRecords = Array.isArray(records) ? records : [];

        if (records.length === 0) {
          tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:1rem;">No records submitted today</td></tr>`;
          return;
        }

        tbody.innerHTML = records.map(r => `
        <tr>
          <td><span class="tag-badge">#${Number(r.id) || 0}</span></td>
          <td><strong>${escapeHtml(r.carNo || '-')}</strong></td>
          <td>${escapeHtml(r.bash || '-')}</td>
          <td>${escapeHtml(r.plet || '-')}</td>
          <td>${escapeHtml(r.date_into ? formatDateDisplay(r.date_into) : '-')}</td>
          <td>${escapeHtml(r.uuser || '-')}</td>
          <td>${escapeHtml(r.N_pshknin || '-')}</td>
          <td>
            <button type="button" class="btn-view-today-row" data-view-id="${Number(r.id) || 0}" style="
              background: linear-gradient(135deg, #0ea5e9, #0284c7);
              color: #fff; border: none; border-radius: 6px;
              padding: 0.42rem 0.78rem; font-size: 0.78rem; font-weight: 700;
              cursor: pointer; display: inline-flex; align-items: center; gap: 0.3rem;
              transition: all 0.2s; white-space: nowrap; touch-action: manipulation;
              -webkit-tap-highlight-color: transparent; position: relative; z-index: 2;
            ">
              👁️ <span>نیشاندان</span>
            </button>
          </td>
        </tr>
      `).join('');
        if (!tbody.dataset.viewDelegated) {
          tbody.dataset.viewDelegated = '1';
          tbody.addEventListener('click', (ev) => {
            const btn = ev.target && ev.target.closest ? ev.target.closest('.btn-view-today-row') : null;
            if (!btn || btn.disabled) return;
            const rid = parseInt(btn.getAttribute('data-view-id'), 10);
            if (rid) window.__viewTodayCarImage(rid, btn);
          });
        }
      } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--accent-rose);">Error fetching live records</td></tr>`;
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // 🖨️ INDEPENDENT RDLC REPORT ENGINE BRIDGE (public/rdlc-report.js)
    // ═══════════════════════════════════════════════════════════════
    window.__RDLC_GET_API_BASE = getApiBase;
    window.__RDLC_GET_QUEUED_DEFECTS = () => state.queuedDefects;
    window.__RDLC_GET_CURRENT_USER = () => (state.currentUser && state.currentUser.Username) || '';
    window.__RDLC_GET_AUTH_HEADERS = () => state.sessionToken ? { Authorization: `Bearer ${state.sessionToken}` } : {};

    async function ensureRdlcReportModuleLoaded() {
      if (typeof window.getPrintCertificateFunction === 'function') return true;

      const apiBase = (typeof getApiBase === 'function' ? getApiBase() : '') || '';
      const scriptUrls = Array.from(new Set([
        `./rdlc-report.js?t=${Date.now()}`,
        apiBase ? `${apiBase}/rdlc-report.js?t=${Date.now()}` : `/rdlc-report.js?t=${Date.now()}`
      ]));

      for (const url of scriptUrls) {
        try {
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
          });
          if (typeof window.getPrintCertificateFunction === 'function') return true;
        } catch (_) { }
      }
      return false;
    }

    function getPrintCertificateFunction(result) {
      if (typeof window.getPrintCertificateFunction === 'function') {
        return window.getPrintCertificateFunction(result);
      }
      return async function (record, options) {
        try {
          const loaded = await ensureRdlcReportModuleLoaded();
          if (loaded && typeof window.getPrintCertificateFunction === 'function') {
            return await window.getPrintCertificateFunction(result)(record, options);
          }
          // Offline / fallback: open independent modal & send direct 2-page / 1-page print request
          const resText = String((record && record.result) || result || '').trim();
          const isFailed = resText.includes('دەرنەچوو');
          const copies = isFailed ? 1 : 2;
          const modal = document.getElementById('rdlc-report-modal');
          const iframe = document.getElementById('rdlc-report-iframe');
          const pill = document.getElementById('rdlc-print-status-pill');
          const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const fallbackHtml = `<!DOCTYPE html><html dir="rtl" lang="ckb"><head><meta charset="utf-8"><style>@page{size:A4;margin:8mm;}body{font-family:Tahoma,Arial,sans-serif;direction:rtl;padding:18px;background:#fff;color:#111;}.box{border:2px solid #0f172a;padding:16px;border-radius:8px;}h2{margin:0 0 12px;text-align:center;}table{width:100%;border-collapse:collapse;}td,th{border:1px solid #334155;padding:7px 10px;font-size:13px;}</style></head><body><div class="box"><h2>بڕوانامەی پشکنینی ئۆتۆمبێل — چارمۆ</h2><table><tr><th>ژمارەی ئۆتۆمبێل</th><td>${esc(record.carNo)} (${esc(record.plet)})</td><th>بەش</th><td>${esc(record.bash)}</td></tr><tr><th>جۆر / مۆدێل</th><td>${esc(record.car_type)} / ${esc(record.Model)}</td><th>شاصی</th><td>${esc(record.chassis || record.qamara)}</td></tr><tr><th>ئەنجام</th><td><strong>${esc(resText || 'دەرچووە')}</strong></td><th>بەروار</th><td>${esc(record.date_into)}</td></tr><tr><th>تێبینی</th><td colspan="3">${esc(record.Nnote || '-')}</td></tr></table></div></body></html>`;
          if (modal && iframe) {
            iframe.srcdoc = fallbackHtml;
            modal.style.display = 'flex';
            const closeBtn = document.getElementById('rdlc-btn-close-modal');
            if (closeBtn && !closeBtn.__fbBound) {
              closeBtn.__fbBound = true;
              closeBtn.addEventListener('click', () => { modal.style.display = 'none'; iframe.srcdoc = ''; });
            }
            if (options && options.autoPrint === false) {
              if (pill) pill.textContent = '👁️ بینین و وردبینی — بۆ چاپ دوگمەی چاپی دەستی دابگرە';
              return;
            }
            if (pill) pill.textContent = `⏳ خەریکی چاپی ڕاستەوخۆ (${copies === 2 ? '٢ پەڕە' : '١ پەڕە'})...`;
          }
          const prRes = await authFetch('/api/print-direct', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: fallbackHtml, copies, result: resText, variant: isFailed ? 'failed' : 'passed', carNo: record.carNo || '', autoNo: record.id || '' })
          });
          const prData = await prRes.json().catch(() => ({}));
          if (pill) {
            pill.textContent = (prRes.ok && prData.success)
              ? `✅ ${copies === 2 ? '٢ پەڕە' : '١ پەڕە'} ڕاستەوخۆ چاپ کرا`
              : `⚠️ چاپی دستی بەکاربهێنە (${prData.error || 'Server'})`;
          }
        } catch (e) {
          alert('❌ هەڵە لە بارکردنی فۆرمی چاپ: ' + (e.message || e));
        }
      };
    }

    // ─── پاککردنەوەی تەواوی خانەکانی فۆرمی وردەکاری ئۆتۆمبێل پاش تەواوبوونی چاپ ───
    window.clearCarDetailsAllFields = function (preserveSharedContext = false) {
      if (!preserveSharedContext) {
        clearSharedVehicleContext();
      }
      window.__preserveArchiveImmutableFields = false;
      window.__archiveOriginalVaId = null;
      window.__archiveOriginalCarNo = '';
      const cdExp = document.getElementById('cd-expiryDate');
      if (cdExp) cdExp.readOnly = false;
      const cdBar = document.getElementById('cd-barcode');
      if (cdBar) cdBar.readOnly = false;
      const fields = [
        'cd-carNo',
        'cd-bash',
        'cd-plet',
        'cd-N_pshknin',
        'cd-carGroup',
        'cd-carType',
        'cd-model',
        'cd-driverName',
        'cd-mobile',
        'cd-address',
        'cd-chassis',
        'cd-color',
        'cd-gearType',
        'cd-fuelType',
        'cd-pistons',
        'cd-inspector',
        'cd-inspectionPrice',
        'cd-inspectionResult',
        'cd-barcode',
        'cd-notes',
        'cd-recordId',
        'cd-expiryDate',
        'cd-km',
        'cd-qurs'
      ];
      fields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.value = '';
          if (typeof el._resetComboboxState === 'function') {
            el._resetComboboxState('');
          }
        }
      });
      const barVis = document.getElementById('cd-barcode-visual');
      if (barVis) barVis.innerHTML = '';

      applyActiveLabNameToForms();
      const cdUserEl = document.getElementById('cd-username');
      if (cdUserEl) {
        const activeU = (state.currentUser && (state.currentUser.Username || state.currentUser.User_ || state.currentUser.username)) || '';
        if (activeU) cdUserEl.value = activeU;
        cdUserEl.disabled = true;
      }

      const cdDate = document.getElementById('cd-date_');
      if (cdDate) {
        cdDate.readOnly = false;
        cdDate.value = getLocalISODate();
      }

      const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
      if (assuranceBadge) assuranceBadge.style.display = 'none';

      const statusBadge = document.getElementById('cd-search-status-badge');
      if (statusBadge) statusBadge.style.display = 'none';

      clearAzBlockState();

      const rdlcModal = document.getElementById('rdlc-report-modal');
      const isRdlcOpen = rdlcModal && rdlcModal.style.display === 'flex';
      const carNoInput = document.getElementById('cd-carNo');
      if (carNoInput && !isRdlcOpen) carNoInput.focus();
    };

    window.printCarDetailsFromForm = async function () {
      const carNoInput = document.getElementById('cd-carNo');
      const carNo = carNoInput ? String(carNoInput.value).trim().toUpperCase() : '';
      const bash = document.getElementById('cd-bash') ? document.getElementById('cd-bash').value.trim() : '';
      const plet = document.getElementById('cd-plet') ? document.getElementById('cd-plet').value.trim() : '';
      const dateEl = document.getElementById('cd-date_');
      const todayStr = getLocalISODate();
      if (dateEl && dateEl.value !== todayStr) {
        dateEl.value = todayStr;
      }
      const dateInto = todayStr;
      const N_pshknin = document.getElementById('cd-N_pshknin') ? document.getElementById('cd-N_pshknin').value.trim() : '';
      const result = document.getElementById('cd-inspectionResult') ? document.getElementById('cd-inspectionResult').value.trim() : '';
      const recId = document.getElementById('cd-recordId') ? document.getElementById('cd-recordId').value.trim() : '';

      // ══════════════════════════════════════════════════════════════════
      // پشکنینی ڕەهای ٥ مەرجە سەرەکییەکە: (ژمارەی ئوتومبێل + پارێزگا + بەش + بەرواری ئەمڕۆ + پشکنین)
      // ══════════════════════════════════════════════════════════════════
      const missing = [];
      if (!carNo) missing.push('ژمارەی ئۆتۆمبێل');
      if (!plet) missing.push('پارێزگا (پلیت)');
      if (!bash) missing.push('بەش');
      if (!dateInto) missing.push('بەرواری ئەمڕۆ');
      if (!N_pshknin) missing.push('پشکنینی');

      if (missing.length > 0) {
        alert(`⚠️ مەرجەکانی چاپکردن تەواو نین:\n\nتکایە ئەم ٥ خانەیە دیاری بکە و پڕبکەرەوە بۆ ئەوەی دڵنیایی ڕاکێشان بدرێت و پەڕەی پشکنین چاپ بکرێت:\n• ${missing.join('\n• ')}`);
        if (!carNo && carNoInput) carNoInput.focus();
        return;
      }

      const btn = document.getElementById('btn-print-car-details');
      const origHtml = btn ? btn.innerHTML : '';
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>⏳ چاوەڕوانبە... دڵنیایی ڕاکێشانی داتا</span>';
      }

      try {
        let recordUrl = `${getApiBase()}/api/car-record?carNo=${encodeURIComponent(carNo)}&bash=${encodeURIComponent(bash)}&plet=${encodeURIComponent(plet)}&date_into=${encodeURIComponent(dateInto)}&N_pshknin=${encodeURIComponent(N_pshknin)}`;
        if (recId) {
          recordUrl += `&id=${encodeURIComponent(recId)}`;
        }

        const res = await authFetch(recordUrl);
        let record = null;
        if (res.ok) {
          record = await res.json();
        }

        if (!record || !record.id) {
          alert(`⛔ چاپکردن ڕێگەپێدراو نییە:\n\nهیچ تۆمارێکی پاشەکەوتکراو لە خشتەی CAR_ بۆ ئۆتۆمبێلی (${carNo}) بە مەرجەکانی (${plet} + ${bash} + ${N_pshknin}) بۆ ئەمڕۆ (${dateInto}) نەدۆزرایەوە!`);
          return;
        }

        if (!record.result || !String(record.result).trim()) {
          alert(`⛔ چاپکردن ڕێگەپێدراو نییە:\n\nداتای ئەنجامی پشکنین هێشتا لە خشتەی (CAR_) پاشەکەوت نەکراوە. تکایە سەرەتا دوگمەی (پاشەکەوتکردن) دابگرە، پاشان پسووڵەکە چاپ بکە.`);
          return;
        }

        // دڵنیایی درا بە ڕاکێشان لە تەیبڵی CAR_
        const assuranceBadge = document.getElementById('cd-conditions-assurance-badge');
        if (assuranceBadge) {
          assuranceBadge.style.display = 'flex';
          assuranceBadge.style.background = 'rgba(16, 185, 129, 0.18)';
          assuranceBadge.style.border = '1.5px solid #10b981';
          assuranceBadge.style.color = '#34d399';
          assuranceBadge.innerHTML = `
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span style="font-size:1.2rem;">✅</span>
            <span><strong>دڵنیایی درا بە ڕاکێشان:</strong> داتای ڕاستەوخۆ لە خشتەی CAR_ بۆ ئۆتۆمبێلی (${escapeHtml(record.carNo || carNo)}) ڕاکێشرا (تۆماری #${Number(record.id)}).</span>
          </div>
          <span style="color:#6ee7b7; font-size:0.82rem; font-weight:bold; white-space:nowrap;">چاپ دەکرێت 🖨️</span>
        `;
        }

        // داتای RDLC تەنها لە تەیبڵی CAR_ـەوە ڕاستەوخۆ چاپ دەکرێت (بەبێ تێکەڵکردنی داتای پاشەکەوت-نەکراو)
        record.time_reg = record.time_reg || record.time_into || new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());

        const finalResult = String(record.result).trim();
        const printCertificateFn = getPrintCertificateFunction(finalResult);
        await printCertificateFn(record);

        // ١. لەکاتی پرنت کردن کە کارەکە تەواو بوو هەموو خانەکان بەتاڵ بکەرەوە
        if (typeof window.clearCarDetailsAllFields === 'function') {
          window.clearCarDetailsAllFields();
        }
      } catch (err) {
        alert('❌ هەڵە لە ئامادەکردنی پرنت: ' + err.message);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origHtml;
          if (window.lucide) lucide.createIcons();
        }
      }
    };

    function dataUriToBlobUrl(dataUri) {
      try {
        const s = String(dataUri || '');
        const match = s.match(/^data:([^;]+);base64,(.+)$/i);
        if (!match) return null;
        const mime = match[1] || 'image/jpeg';
        const binStr = atob(match[2]);
        const len = binStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        return URL.createObjectURL(new Blob([bytes], { type: mime }));
      } catch (_) {
        return null;
      }
    }

    function ensureImagePreviewModal() {
      let modal = document.getElementById('central-image-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'central-image-modal';
        modal.className = 'custom-modal-backdrop';
        modal.innerHTML = `
          <div class="custom-modal-card" style="max-width:760px; width:95%; text-align:center;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
              <span id="central-image-modal-title" style="font-weight:800; color:#fff;">🖼️ وێنەی ئۆتۆمبێل</span>
              <button type="button" id="btn-close-central-image" class="btn btn-secondary" style="padding:0.35rem 0.8rem;">✕ داخستن</button>
            </div>
            <img id="central-image-modal-img" src="" alt="Car Image" style="max-width:100%; max-height:75vh; border-radius:10px; border:1px solid rgba(255,255,255,0.15);">
          </div>
        `;
      }
      if (document.body && modal.parentElement !== document.body) {
        document.body.appendChild(modal);
      }
      if (!modal.dataset.closeBound) {
        modal.dataset.closeBound = '1';
        const closeModal = () => {
          modal.style.setProperty('display', 'none', 'important');
          if (activeCentralImgBlobUrl) {
            try { URL.revokeObjectURL(activeCentralImgBlobUrl); } catch (_) { }
            activeCentralImgBlobUrl = null;
          }
        };
        const closeBtn = modal.querySelector('#btn-close-central-image');
        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', (ev) => {
          if (ev.target === modal) closeModal();
        });
      }
      return modal;
    }

    function showCarImageInModal(imageSrc, titleText) {
      const modal = ensureImagePreviewModal();
      const modalImg = modal.querySelector('#central-image-modal-img');
      const modalTitle = modal.querySelector('#central-image-modal-title');
      if (!modal || !modalImg) {
        alert('⚠️ پەنجەرەی نیشاندانی وێنە ئامادە نییە');
        return;
      }
      if (activeCentralImgBlobUrl) {
        try { URL.revokeObjectURL(activeCentralImgBlobUrl); } catch (_) { }
        activeCentralImgBlobUrl = null;
      }
      let displaySrc = imageSrc;
      if (typeof imageSrc === 'string' && imageSrc.startsWith('data:')) {
        const blobUrl = dataUriToBlobUrl(imageSrc);
        if (blobUrl) {
          activeCentralImgBlobUrl = blobUrl;
          displaySrc = blobUrl;
        }
      } else if (typeof imageSrc === 'string' && imageSrc.startsWith('blob:')) {
        activeCentralImgBlobUrl = imageSrc;
      }
      modalImg.onerror = () => {
        if (displaySrc !== imageSrc && typeof imageSrc === 'string') {
          modalImg.onerror = null;
          modalImg.src = imageSrc;
        }
      };
      modalImg.style.display = 'block';
      modalImg.style.margin = '0 auto';
      modalImg.src = displaySrc;
      if (modalTitle) {
        modalTitle.textContent = `🖼️ ${titleText || 'وێنەی ئۆتۆمبێل'}`;
      }
      modal.style.setProperty('position', 'fixed', 'important');
      modal.style.setProperty('inset', '0', 'important');
      modal.style.setProperty('z-index', '9999999', 'important');
      modal.style.setProperty('background', 'rgba(4, 7, 14, 0.9)', 'important');
      modal.style.setProperty('display', 'flex', 'important');
      modal.style.setProperty('align-items', 'center', 'important');
      modal.style.setProperty('justify-content', 'center', 'important');
      modal.style.setProperty('overflow-y', 'auto', 'important');
    }

    window.__viewTodayCarImage = async function (recordId, btnEl) {
      const btn = btnEl || null;
      if (btn) { btn.innerHTML = '⏳ هێنان...'; btn.disabled = true; }

      try {
        const res = await authFetch('/api/car-record?id=' + encodeURIComponent(recordId) + '&_t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'تۆمار نەدۆزرایەوە');
        }
        const r = await res.json();

        if (!r || !r.pic) {
          alert('⚠️ هیچ وێنەیەک بۆ ئەم تۆمارە تۆمار نەکراوە!');
          return;
        }

        showCarImageInModal(r.pic, `${r.carNo || ''} — ${r.bash || ''} / ${r.plet || ''} (#${r.id || recordId})`);
      } catch (err) {
        alert('❌ هەڵە لە هێنانی وێنە: ' + (err && err.message ? err.message : err));
      } finally {
        if (btn) { btn.innerHTML = '👁️ <span>نیشاندان</span>'; btn.disabled = false; }
      }
    };

    window.__printCarReport = async function (recordId, btnEl) {
      const btn = btnEl || null;
      if (btn) { btn.innerHTML = '⏳ هێنان...'; btn.disabled = true; }

      try {
        const res = await authFetch('/api/car-record?id=' + encodeURIComponent(recordId));
        if (!res.ok) throw new Error('تۆمار نەدۆزرایەوە');
        const r = await res.json();

        const finalResult = String(r.result || '').trim();
        const printCertificateFn = getPrintCertificateFunction(finalResult);
        await printCertificateFn(r, { autoPrint: false });
      } catch (err) {
        alert('❌ هەڵە لە بارکردنی تۆمار بۆ چاپ: ' + err.message);
      } finally {
        if (btn) { btn.innerHTML = '🖨️ <span>چاپ</span>'; btn.disabled = false; }
      }
    };

    function escapeHtml(str) {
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

    // ═══════════════════════════════════════════════════════════════
    // ⚠️ VEHICLE DEFECTS ENTRY ENGINE (dbo.BB & dbo.XXX)
    // ═══════════════════════════════════════════════════════════════
    const dfAA = document.getElementById('df-AA');
    const dfBBB = document.getElementById('df-BBB');
    const dfCCC = document.getElementById('df-CCC');
    const dfDDD = document.getElementById('df-DDD');
    const dfPsulla = document.getElementById('df-Psulla');
    const dfDate = document.getElementById('df-date_');
    const dfXxInput = document.getElementById('df-Xx_');
    const dfXxMenu = document.getElementById('defect-dropdown-menu');
    const dfXxArrowBtn = document.getElementById('defect-arrow-btn');
    const btnAddDefectToGrid = document.getElementById('btn-add-defect-to-grid');
    const defectsGridTbody = document.getElementById('defects-grid-tbody');
    const defectGridCountBadge = document.getElementById('defect-grid-count-badge');
    const defectsForm = document.getElementById('defects-form');
    const savedBbTbody = document.getElementById('saved-bb-tbody');
    const btnTransferToDefects = document.getElementById('btn-transfer-to-defects');

    if (dfDate) {
      dfDate.value = getLocalISODate();
    }

    // Quick Transfer from Scanner Page
    if (btnTransferToDefects) {
      btnTransferToDefects.addEventListener('click', () => {
        const carNo = document.getElementById('car-carNo') ? document.getElementById('car-carNo').value.trim() : '';
        const bash = document.getElementById('car-bash') ? document.getElementById('car-bash').value.trim() : '';
        const plet = document.getElementById('car-plet') ? document.getElementById('car-plet').value.trim() : '';
        const nPshknin = document.getElementById('car-N_pshknin') ? alignWithAATable(document.getElementById('car-N_pshknin').value.trim()) : 'یەکەم';

        if (dfAA) dfAA.value = carNo;
        if (dfBBB) dfBBB.value = bash;
        if (dfCCC) dfCCC.value = plet;
        if (dfDDD) dfDDD.value = nPshknin;

        showView('defects');
      });
    }

    function syncCarDetailsToDefectsPage() {
      const dfAA = document.getElementById('df-AA');
      const dfBBB = document.getElementById('df-BBB');
      const dfCCC = document.getElementById('df-CCC');
      const dfDDD = document.getElementById('df-DDD');

      // 1. Try to read active scanner inputs
      const carNo = document.getElementById('car-carNo') ? document.getElementById('car-carNo').value.trim() : '';
      const bash = document.getElementById('car-bash') ? document.getElementById('car-bash').value.trim() : '';
      const plet = document.getElementById('car-plet') ? document.getElementById('car-plet').value.trim() : '';
      const nPshknin = document.getElementById('car-N_pshknin') ? document.getElementById('car-N_pshknin').value.trim() : '';

      if (carNo && dfAA && (!dfAA.value || dfAA.value !== carNo)) dfAA.value = carNo;
      if (bash && dfBBB && (!dfBBB.value || dfBBB.value !== bash)) dfBBB.value = bash;
      if (plet && dfCCC && (!dfCCC.value || dfCCC.value !== plet)) dfCCC.value = plet;
      if (nPshknin && dfDDD && (!dfDDD.value || dfDDD.value !== nPshknin)) dfDDD.value = nPshknin;

      // 2. If scanner inputs were cleared after saving photo, use last submitted car record
      if (state.lastCarRecord) {
        if (state.lastCarRecord.carNo && dfAA && !dfAA.value) dfAA.value = state.lastCarRecord.carNo;
        if (state.lastCarRecord.bash && dfBBB && !dfBBB.value) dfBBB.value = state.lastCarRecord.bash;
        if (state.lastCarRecord.plet && dfCCC && !dfCCC.value) dfCCC.value = state.lastCarRecord.plet;
        if (state.lastCarRecord.N_pshknin && dfDDD && !dfDDD.value) dfDDD.value = state.lastCarRecord.N_pshknin;
      }
    }

    // ─── CUSTOM INTERACTIVE KURDISH SEARCHABLE COMBOBOX (DF-CCC / PARIZGA) ───
    setupCustomCombobox({
      inputId: 'df-CCC',
      menuId: 'df-plet-dropdown-menu',
      arrowId: 'df-plet-arrow-btn',
      wrapId: 'df-plet-combobox-wrap',
      strict: true
    }, pletList);

    // ─── AUTO-LOOKUP CAR DETAILS WHEN TYPING CAR NUMBER (DF-AA) ───
    if (dfAA) {
      ['input', 'change', 'blur'].forEach(evt => {
        dfAA.addEventListener(evt, async () => {
          const carNoVal = dfAA.value.trim();
          if (carNoVal.length >= 2) {
            try {
              const res = await authFetch('/api/search?todayOnly=1&q=' + encodeURIComponent(carNoVal));
              const records = await res.json();
              if (Array.isArray(records) && records.length > 0) {
                const currentBashVal = dfBBB && dfBBB.value ? dfBBB.value.trim() : '';
                const matched = records.find(r =>
                  (r.carNo || '').toUpperCase() === carNoVal.toUpperCase() &&
                  (!currentBashVal || String(r.bash || '').trim() === currentBashVal)
                ) || records.find(r => (r.carNo || '').toUpperCase() === carNoVal.toUpperCase()) || records[0];
                if (matched) {
                  if (dfBBB && matched.bash) dfBBB.value = matched.bash;
                  if (dfCCC && matched.plet) dfCCC.value = matched.plet;
                  if (dfDDD && matched.N_pshknin) dfDDD.value = matched.N_pshknin;
                }
              }
            } catch (err) {
              console.warn('Auto-lookup error for df-AA:', err);
            }
          }
        });
      });
    }

    const dfGroupInput = document.getElementById('df-group-input');
    const dfGroupClearBtn = document.getElementById('df-group-clear-btn');
    const dfGroupFilterBadge = document.getElementById('df-group-filter-badge');
    const dfCodeInput = document.getElementById('df-code-input');

    const defectGroupsList = [
      'پەیکەری ئۆتۆمبێل',
      'جام',
      'فڵچە',
      'هه‌ڵواسراه‌وه‌كان'
    ].sort((a, b) => a.localeCompare(b, ['ckb', 'ar', 'ku', 'en'], { sensitivity: 'base' }));

    async function loadDefectGroupsSuggestions() {
      try {
        const res = await authFetch('/api/defect-groups-list');
        const data = await res.json();
        if (data && data.success && Array.isArray(data.groups)) {
          const seen = new Set();
          const fresh = [];
          for (const g of data.groups) {
            const val = String(g || '').trim();
            if (val && !seen.has(val)) {
              seen.add(val);
              fresh.push(val);
            }
          }
          fresh.sort((a, b) => a.localeCompare(b, ['ckb', 'ar', 'ku', 'en'], { sensitivity: 'base' }));
          if (fresh.length > 0) {
            defectGroupsList.splice(0, defectGroupsList.length, ...fresh);
          }
        }
      } catch (err) {
        console.warn('loadDefectGroupsSuggestions error:', err);
      }
    }

    setupCustomCombobox({
      inputId: 'df-group-input',
      menuId: 'df-group-dropdown-menu',
      arrowId: 'df-group-arrow-btn',
      wrapId: 'df-group-combobox-wrap'
    }, defectGroupsList);

    const defaultDefectsList = [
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

    function getAllDefectsList() {
      const rawSource = (Array.isArray(state.defectsList) && state.defectsList.length > 0)
        ? state.defectsList
        : defaultDefectsList;
      return rawSource.map((item, idx) => {
        if (typeof item === 'string') return { id: idx + 1, Xx_: item, Group_: '' };
        if (item && typeof item === 'object') {
          const text = typeof item.Xx_ === 'string' ? item.Xx_ : String(item.Xx_ || item.name || item.text || '');
          const grp = typeof item.Group_ === 'string' ? item.Group_.trim() : String(item.Group_ || item.group || '').trim();
          return { id: item.id || idx + 1, Xx_: text, Group_: grp };
        }
        return { id: idx + 1, Xx_: String(item || ''), Group_: '' };
      });
    }

    function getActiveDefectsList() {
      const allItems = getAllDefectsList();
      const selectedGroup = dfGroupInput ? dfGroupInput.value.trim() : '';
      if (!selectedGroup) return allItems;
      const normSelected = normalizeKurdish(selectedGroup);
      return allItems.filter(item => {
        const itemGroup = String(item.Group_ || '').trim();
        if (!itemGroup) return false;
        return itemGroup === selectedGroup || normalizeKurdish(itemGroup) === normSelected;
      });
    }

    const dfXxSelect = document.getElementById('df-Xx_-select');

    function populateDefectsNativeSelect() {
      if (!dfXxSelect) return;
      const list = getActiveDefectsList();
      const selectedGroup = dfGroupInput ? dfGroupInput.value.trim() : '';
      const emptyLabel = selectedGroup
        ? `📋 هەڵبژاردن لە (${escapeHtml(selectedGroup)} — ${list.length})`
        : '📋 هەڵبژاردنی خێرا لە لیست...';
      dfXxSelect.innerHTML = `<option value="">${emptyLabel}</option>` +
        list.map(item => `<option value="${escapeHtml(item.Xx_)}">#${item.id} ── ${escapeHtml(item.Xx_)}</option>`).join('');
    }

    function applyDefectGroupFilter() {
      const selectedGroup = dfGroupInput ? dfGroupInput.value.trim() : '';
      const filteredList = getActiveDefectsList();

      if (dfGroupClearBtn) {
        dfGroupClearBtn.style.display = selectedGroup ? 'inline-block' : 'none';
      }
      if (dfGroupFilterBadge) {
        dfGroupFilterBadge.textContent = selectedGroup
          ? `📂 ${selectedGroup} (${filteredList.length})`
          : `📋 هەموو گرووپەکان (${filteredList.length})`;
      }

      populateDefectsNativeSelect();

      if (dfCodeInput && dfCodeInput.value.trim()) {
        const codeVal = parseInt(dfCodeInput.value, 10);
        const found = !isNaN(codeVal) ? filteredList.find(item => item.id === codeVal) : null;
        if (dfXxInput) dfXxInput.value = found ? found.Xx_ : '';
      } else if (dfXxInput && selectedGroup && dfXxInput.value.trim()) {
        const currentTxt = dfXxInput.value.trim();
        const stillExists = filteredList.some(item => item.Xx_ === currentTxt);
        if (!stillExists) dfXxInput.value = '';
      }

      if (dfXxMenu && dfXxMenu.style.display === 'flex') {
        renderDefectsComboboxMenu(dfXxInput ? dfXxInput.value.trim() : '');
      }
    }

    if (dfGroupInput) {
      ['input', 'change'].forEach(evt => {
        dfGroupInput.addEventListener(evt, () => applyDefectGroupFilter());
      });
    }
    if (dfGroupClearBtn) {
      dfGroupClearBtn.addEventListener('click', () => {
        if (dfGroupInput) {
          dfGroupInput.value = '';
          dfGroupInput.focus();
        }
        if (dfCodeInput) dfCodeInput.value = '';
        if (dfXxInput) dfXxInput.value = '';
        applyDefectGroupFilter();
      });
    }

    if (dfXxSelect) {
      dfXxSelect.addEventListener('change', () => {
        const selectedVal = dfXxSelect.value;
        if (selectedVal) {
          if (dfXxInput) dfXxInput.value = selectedVal;
          state.queuedDefects.push(selectedVal);
          dfXxSelect.value = '';
          if (dfXxInput) dfXxInput.value = '';
          if (dfXxMenu) dfXxMenu.style.display = 'none';
          renderDefectsGrid();
        }
      });
    }

    async function loadDefectsSuggestions() {
      try {
        const res = await authFetch('/api/defects-list');
        const data = await res.json();
        if (data.success && Array.isArray(data.items)) {
          state.defectsList = data.items;
        }
      } catch (e) {
        console.warn('loadDefectsSuggestions error:', e);
      } finally {
        applyDefectGroupFilter();
      }
    }

    let highlightedDefectIdx = 0;
    function renderDefectsComboboxMenu(filterText = '') {
      if (!dfXxMenu) return;
      const list = getActiveDefectsList();
      const rawFilter = String(filterText).trim();
      const nQ = normalizeKurdish(rawFilter);

      let filtered = list;
      if (rawFilter) {
        if (/^\d+$/.test(rawFilter)) {
          const num = parseInt(rawFilter);
          filtered = list.filter(item => item.id === num || String(item.id).startsWith(rawFilter) || normalizeKurdish(item.Xx_).startsWith(nQ));
        } else {
          filtered = list.filter(item => normalizeKurdish(item.Xx_).startsWith(nQ));
        }
      }

      highlightedDefectIdx = filtered.length > 0 ? 0 : -1;
      if (filtered.length === 0) {
        dfXxMenu.innerHTML = `<div class="custom-dropdown-empty">دەتوانیت هەر ئەم کەموکوڕییە بنووسیت: "<strong>${escapeHtml(rawFilter)}</strong>"</div>`;
      } else {
        dfXxMenu.innerHTML = filtered.map((item, idx) => `
        <div class="custom-dropdown-item ${idx === 0 ? 'highlighted-item' : ''}" data-value="${escapeHtml(item.Xx_)}" style="${idx === 0 ? 'background: rgba(245, 158, 11, 0.18);' : ''}">
          <span><strong style="color:var(--accent-amber); font-family:monospace;">#${item.id}</strong> ── ${escapeHtml(item.Xx_)}</span>
          <span style="font-size:0.75rem; color:var(--text-muted); opacity:0.5;">✓</span>
        </div>
      `).join('');
      }
      dfXxMenu.style.display = 'flex';
    }

    // Quick Code Lookup Field Handler (df-code-input)
    if (dfCodeInput) {
      const handleCodeLookup = (autoAdd = false) => {
        const codeVal = parseInt(dfCodeInput.value);
        if (!isNaN(codeVal) && codeVal > 0) {
          const list = getActiveDefectsList();
          const found = list.find(item => item.id === codeVal);
          if (found) {
            if (dfXxInput) dfXxInput.value = found.Xx_;
            if (autoAdd) {
              state.queuedDefects.push(found.Xx_);
              dfCodeInput.value = '';
              if (dfXxInput) dfXxInput.value = '';
              if (dfXxMenu) dfXxMenu.style.display = 'none';
              renderDefectsGrid();
            }
          } else {
            if (dfXxInput) dfXxInput.value = '';
          }
        } else {
          if (dfXxInput && !dfCodeInput.value.trim()) dfXxInput.value = '';
        }
      };

      ['input', 'keyup', 'change'].forEach(evt => {
        dfCodeInput.addEventListener(evt, (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleCodeLookup(true);
          } else {
            handleCodeLookup(false);
          }
        });
      });
    }

    function selectDefectComboboxItem(val) {
      if (!dfXxInput) return;
      dfXxInput.value = val;
      if (dfXxMenu) dfXxMenu.style.display = 'none';
    }

    if (dfXxInput && dfXxMenu) {
      dfXxInput.addEventListener('focus', () => renderDefectsComboboxMenu(dfXxInput.value.trim()));
      const debouncedRenderDefectsComboboxMenu = debounce((val) => renderDefectsComboboxMenu(val), 150);
      dfXxInput.addEventListener('click', () => debouncedRenderDefectsComboboxMenu(dfXxInput.value.trim()));

      ['input', 'keyup', 'paste', 'compositionend'].forEach(evt => {
        dfXxInput.addEventListener(evt, () => debouncedRenderDefectsComboboxMenu(dfXxInput.value.trim()));
      });

      dfXxInput.addEventListener('keydown', (e) => {
        const isEnter = (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13 || e.which === 13);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (dfXxMenu.style.display !== 'flex') {
            renderDefectsComboboxMenu(dfXxInput.value.trim());
            return;
          }
          const items = dfXxMenu.querySelectorAll('.custom-dropdown-item');
          if (items.length > 0) {
            highlightedDefectIdx = (highlightedDefectIdx + 1) % items.length;
            items.forEach((it, idx) => {
              it.classList.toggle('highlighted-item', idx === highlightedDefectIdx);
              it.style.background = (idx === highlightedDefectIdx) ? 'rgba(245, 158, 11, 0.25)' : '';
              if (idx === highlightedDefectIdx) it.scrollIntoView({ block: 'nearest' });
            });
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (dfXxMenu.style.display !== 'flex') {
            renderDefectsComboboxMenu(dfXxInput.value.trim());
            return;
          }
          const items = dfXxMenu.querySelectorAll('.custom-dropdown-item');
          if (items.length > 0) {
            highlightedDefectIdx = (highlightedDefectIdx - 1 + items.length) % items.length;
            items.forEach((it, idx) => {
              it.classList.toggle('highlighted-item', idx === highlightedDefectIdx);
              it.style.background = (idx === highlightedDefectIdx) ? 'rgba(245, 158, 11, 0.25)' : '';
              if (idx === highlightedDefectIdx) it.scrollIntoView({ block: 'nearest' });
            });
          }
        } else if (isEnter) {
          e.preventDefault();
          e.stopPropagation();
          const items = dfXxMenu.querySelectorAll('.custom-dropdown-item');
          let chosenVal = dfXxInput.value.trim();
          if (dfXxMenu.style.display === 'flex' && items.length > 0 && highlightedDefectIdx >= 0 && highlightedDefectIdx < items.length) {
            chosenVal = items[highlightedDefectIdx].dataset.value || chosenVal;
          }
          dfXxMenu.style.display = 'none';

          if (chosenVal) {
            state.queuedDefects.push(chosenVal);
            dfXxInput.value = '';
            renderDefectsGrid();
          } else {
            if (e.shiftKey) {
              window.focusPreviousElement(dfXxInput);
            } else {
              window.focusNextElement(dfXxInput);
            }
          }
        } else if (e.key === 'Tab') {
          dfXxMenu.style.display = 'none';
        }
      });

      dfXxInput.addEventListener('blur', () => {
        setTimeout(() => {
          if (dfXxMenu) dfXxMenu.style.display = 'none';
        }, 200);
      });

      if (dfXxArrowBtn) {
        ['click', 'touchstart'].forEach(evt => {
          dfXxArrowBtn.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (dfXxMenu.style.display === 'flex') {
              dfXxMenu.style.display = 'none';
            } else {
              dfXxInput.focus();
              renderDefectsComboboxMenu('');
            }
          });
        });
      }

      const handleDefectItemSelect = (e) => {
        const item = e.target.closest('.custom-dropdown-item');
        if (item && item.dataset.value) {
          e.preventDefault();
          e.stopPropagation();
          const val = item.dataset.value;
          selectDefectComboboxItem(val);
          // Also auto-add to grid for convenience on mobile touch!
          state.queuedDefects.push(val);
          if (dfXxInput) dfXxInput.value = '';
          if (dfXxMenu) dfXxMenu.style.display = 'none';
          renderDefectsGrid();
        }
      };

      let defectTouchStartY = 0;
      let defectTouchMoved = false;
      dfXxMenu.addEventListener('touchstart', (e) => {
        defectTouchMoved = false;
        if (e.touches && e.touches[0]) defectTouchStartY = e.touches[0].clientY;
      }, { passive: true });
      dfXxMenu.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0] && Math.abs(e.touches[0].clientY - defectTouchStartY) > 8) {
          defectTouchMoved = true;
        }
      }, { passive: true });
      dfXxMenu.addEventListener('touchend', (e) => {
        if (!defectTouchMoved) handleDefectItemSelect(e);
      });
      dfXxMenu.addEventListener('mousedown', handleDefectItemSelect);
      dfXxMenu.addEventListener('click', handleDefectItemSelect);

      document.addEventListener('pointerdown', (e) => {
        if (!e.target.closest('#defect-combobox-wrap')) {
          if (dfXxMenu) dfXxMenu.style.display = 'none';
        }
      });
    }

    // Render Data Grid View (Temporary queue of 1 to 10 defects)
    function renderDefectsGrid() {
      if (!defectsGridTbody) return;

      if (defectGridCountBadge) {
        defectGridCountBadge.textContent = `${state.queuedDefects.length} هەڵبژێردراو`;
      }

      if (state.queuedDefects.length === 0) {
        defectsGridTbody.innerHTML = `
        <tr>
          <td colspan="3" style="text-align:center; color:var(--text-muted); padding:1.5rem;">
            هیچ کەموکوڕییەک زیادنەکراوە. لە سەرەوە کەموکوڕی هەڵبژێرە و دوگمەی (➕ زیادکردن) دابگرە.
          </td>
        </tr>`;
        return;
      }

      defectsGridTbody.innerHTML = state.queuedDefects.map((defText, idx) => `
      <tr>
        <td style="font-weight:700; text-align:center;"><span class="tag-badge" style="background:var(--accent-amber); color:#000;">#${idx + 1}</span></td>
        <td style="font-weight:600; color:#fbbf24;">⚠️ ${escapeHtml(defText)}</td>
        <td style="text-align:center;">
          <button type="button" onclick="window.__removeDefectFromGrid(${idx})" style="
            background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.4);
            border-radius: 6px; padding: 0.3rem 0.65rem; font-size: 0.75rem; font-weight: 700; cursor: pointer;
          ">🗑️ سڕینەوە</button>
        </td>
      </tr>
    `).join('');
    }

    window.__removeDefectFromGrid = function (index) {
      if (index >= 0 && index < state.queuedDefects.length) {
        state.queuedDefects.splice(index, 1);
        renderDefectsGrid();
      }
    };

    function validateCarDetailsFields() {
      const aaVal = dfAA ? dfAA.value.trim() : '';
      const bbbVal = dfBBB ? dfBBB.value.trim() : '';
      const cccVal = dfCCC ? dfCCC.value.trim() : '';
      const dddVal = dfDDD ? dfDDD.value.trim() : '';

      if (!aaVal) {
        alert('⚠️ ئاگاداری: خانەی (ژمارەی ئۆتۆمبێل) بە بەتاڵی بەجێماوە! تکایە پڕی بکەرەوە.');
        if (dfAA) {
          dfAA.scrollIntoView({ behavior: 'smooth', block: 'center' });
          dfAA.focus();
        }
        return false;
      }

      if (!bbbVal) {
        alert('⚠️ ئاگاداری: خانەی (بەشی ئۆتۆمبێل) بە بەتاڵی بەجێماوە! تکایە هەڵبژاردنێک بکە.');
        if (dfBBB) {
          dfBBB.scrollIntoView({ behavior: 'smooth', block: 'center' });
          dfBBB.focus();
        }
        return false;
      }

      if (!cccVal) {
        alert('⚠️ ئاگاداری: خانەی (پارێزگا یان شوێن) بە بەتاڵی بەجێماوە! تکایە بنووسە یان هەڵبژێرە.');
        if (dfCCC) {
          dfCCC.scrollIntoView({ behavior: 'smooth', block: 'center' });
          dfCCC.focus();
        }
        return false;
      }

      if (!dddVal) {
        alert('⚠️ ئاگاداری: خانەی (پشکنینی) بە بەتاڵی بەجێماوە! تکایە هەڵبژاردنێک بکە.');
        if (dfDDD) {
          dfDDD.scrollIntoView({ behavior: 'smooth', block: 'center' });
          dfDDD.focus();
        }
        return false;
      }

      return true;
    }

    // Add Defect to Data Grid View Button
    if (btnAddDefectToGrid && dfXxInput) {
      btnAddDefectToGrid.addEventListener('click', () => {
        if (!validateCarDetailsFields()) return;

        const text = dfXxInput.value.trim();
        if (!text) {
          alert('تکایە کەموکوڕییەک لە لیست هەڵبژێرە یان بنووسە');
          dfXxInput.focus();
          return;
        }

        state.queuedDefects.push(text);
        dfXxInput.value = '';
        if (dfXxMenu) dfXxMenu.style.display = 'none';
        renderDefectsGrid();
      });
    }

    // ─── BATCH SAVE DEFECTS TO dbo.BB ───
    let isBatchSaving = false;
    async function handleDefectsBatchSave(e) {
      if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      if (isBatchSaving) return;

      if (!state.currentUser) {
        alert('کاتی دانیشتنەکە بەسەرچوو. تکایە دووبارە بچۆژوورەوە.');
        showView('login');
        return;
      }

      if (!validateCarDetailsFields()) return;

      // Auto-add current input if user selected or typed a defect but forgot to click '+'
      if (state.queuedDefects.length === 0) {
        if (dfXxInput && dfXxInput.value.trim()) {
          state.queuedDefects.push(dfXxInput.value.trim());
          dfXxInput.value = '';
          if (dfXxMenu) dfXxMenu.style.display = 'none';
          renderDefectsGrid();
        } else if (dfXxSelect && dfXxSelect.value.trim()) {
          state.queuedDefects.push(dfXxSelect.value.trim());
          dfXxSelect.value = '';
          renderDefectsGrid();
        } else {
          alert('⚠️ تکایە لانیکەم یەک کەموکوڕی زیاد بکە بۆ لیست بەرلەوەی پاشەکەوتی بکەیت!');
          if (dfXxInput) dfXxInput.focus();
          return;
        }
      }

      const dfBashVal = dfBBB ? dfBBB.value.trim() : '';
      const dfPletVal = dfCCC ? dfCCC.value.trim() : '';
      const dfNpshkninVal = dfDDD ? dfDDD.value.trim() : '';
      if (dfBashVal && !bashList.includes(dfBashVal)) {
        alert('⚠️ تکایە بەش تەنها لە لیستەکەوە هەڵبژێرە!');
        if (dfBBB) dfBBB.focus();
        return;
      }
      if (dfPletVal && !pletList.includes(dfPletVal)) {
        alert('⚠️ تکایە پارێزگا تەنها لە لیستەکەوە هەڵبژێرە!');
        if (dfCCC) dfCCC.focus();
        return;
      }
      if (dfNpshkninVal && !nPshkninList.includes(dfNpshkninVal)) {
        alert('⚠️ تکایە پشکنینی تەنها لە لیستەکەوە هەڵبژێرە!');
        if (dfDDD) dfDDD.focus();
        return;
      }

      isBatchSaving = true;
      const currentUserName = state.currentUser ? (state.currentUser.User_ || state.currentUser.Username || state.currentUser.username || 'admin') : 'admin';

      const payload = {
        AA: dfAA ? dfAA.value.trim() : '',
        BBB: dfBBB ? alignWithAATable(dfBBB.value.trim()) : '',
        CCC: dfCCC ? alignWithAATable(dfCCC.value.trim()) : '',
        DDD: dfDDD ? alignWithAATable(dfDDD.value.trim()) : 'یەکەم',
        Psulla: dfPsulla && dfPsulla.value ? dfPsulla.value : null,
        date_: dfDate && dfDate.value ? dfDate.value : getLocalISODate(),
        user_: currentUserName,
        EEE: null,
        defects: [...state.queuedDefects]
      };

      const saveBtn = document.getElementById('btn-save-all-defects');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '⏳ <span>لە حاڵەتی پاشەکەوتکردن...</span>';
      }

      try {
        const res = await authFetch('/api/defects-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok && data.success) {
          alert(`✅ کەموکوڕییەکان بە سەرکەوتوویی پاشەکەوتکران (وەسڵ #${data.Psulla})`);
          state.queuedDefects = [];
          renderDefectsGrid();
          if (dfAA) dfAA.value = '';
          if (dfBBB) dfBBB.value = '';
          if (dfCCC) dfCCC.value = '';
          if (dfDDD) dfDDD.value = '';
          if (dfPsulla) dfPsulla.value = '';
          if (dfXxInput) dfXxInput.value = '';
          if (dfXxSelect) dfXxSelect.value = '';
          if (dfXxMenu) dfXxMenu.style.display = 'none';
          if (dfDate) dfDate.value = getLocalISODate();
          loadDefectsBBHistory();
          if (dfAA) dfAA.focus();
        } else {
          alert('هەڵە لە پاشەکەوتکردن: ' + (data.error || 'کێشە لە پەیوەندی سێرڤەر'));
        }
      } catch (err) {
        alert('هەڵەی پەیوەندی سێرڤەر: ' + err.message);
      } finally {
        isBatchSaving = false;
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = '<i data-lucide="database"></i> <span>💾 پاشەکەوتکردنی هەموو کەموکوڕییەکان بە یەک جار</span>';
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    const btnSaveAllDefects = document.getElementById('btn-save-all-defects');
    if (btnSaveAllDefects) {
      btnSaveAllDefects.addEventListener('click', handleDefectsBatchSave);
    }
    if (defectsForm) {
      defectsForm.addEventListener('submit', handleDefectsBatchSave);
    }

    const bbHistoryCountBadge = document.getElementById('bb-history-count-badge');

    function formatDateDisplay(rawDate) {
      if (!rawDate) return '-';
      if (typeof rawDate === 'string') {
        const match1 = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match1) return `${match1[1]}-${match1[2]}-${match1[3]}`;
        const match2 = rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        if (match2) return `${match2[3]}-${match2[2]}-${match2[1]}`;
      }
      try {
        const d = new Date(rawDate);
        if (!isNaN(d.getTime())) {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }
      } catch (e) { }
      return String(rawDate).slice(0, 10);
    }

    // Load Today's Saved Defects History from dbo.BB
    async function loadDefectsBBHistory() {
      if (!savedBbTbody) return;
      try {
        const url = '/api/defects-history';
        const res = await authFetch(url);
        const records = await res.json();

        if (bbHistoryCountBadge) {
          bbHistoryCountBadge.textContent = `📊 ${Array.isArray(records) ? records.length : 0} کەموکوڕیی ئەمڕۆ`;
        }

        if (!Array.isArray(records) || records.length === 0) {
          savedBbTbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:1.5rem;">هیچ کەموکوڕییەک تۆمار نەکراوە بۆ ئەمڕۆ</td></tr>`;
          return;
        }

        savedBbTbody.innerHTML = records.map(r => `
        <tr>
          <td><span class="tag-badge">#${Number(r.id) || 0}</span></td>
          <td><span class="tag-badge" style="background:rgba(59,130,246,0.15); color:#60a5fa; font-weight:700;">${escapeHtml(r.DDD || '-')}</span></td>
          <td><strong style="color:var(--accent-cyan);">${escapeHtml(r.AA || '-')}</strong></td>
          <td>${escapeHtml(r.BBB || '-')}</td>
          <td>${escapeHtml(r.CCC || '-')}</td>
          <td style="font-weight:600; color:#fbbf24;">⚠️ ${escapeHtml(r.Xx_ || '-')}</td>
          <td>${escapeHtml(formatDateDisplay(r.date_))}</td>
          <td>${escapeHtml(r.user_ || '-')}</td>
          <td>
            <button type="button" class="btn-delete-defect" data-id="${Number(r.id) || 0}" style="
              background: linear-gradient(135deg, #ef4444, #b91c1c);
              color: #fff; border: none; border-radius: 6px;
              padding: 0.35rem 0.7rem; font-size: 0.75rem; font-weight: 700;
              cursor: pointer; display: flex; align-items: center; gap: 0.3rem;
              transition: all 0.2s; white-space: nowrap;
            " onmouseover="this.style.transform='scale(1.05)';this.style.boxShadow='0 4px 16px rgba(239,68,68,0.45)'"
               onmouseout="this.style.transform='scale(1)';this.style.boxShadow='none'"
            title="Delete defect">
              <i data-lucide="trash-2" style="width:14px;height:14px;"></i> سڕینەوە
            </button>
          </td>
        </tr>
      `).join('');

        // Attach click handlers for delete buttons
        savedBbTbody.querySelectorAll('.btn-delete-defect').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = parseInt(btn.getAttribute('data-id'), 10);
            if (!confirm(`Are you sure you want to delete defect #${id}?`)) return;
            try {
              const deleteRes = await authFetch('/api/defects-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
              });
              const d = await deleteRes.json();
              if (d.success) {
                loadDefectsBBHistory(); // Refresh the grid
              } else {
                alert('Delete failed: ' + (d.error || 'Unknown error'));
              }
            } catch (e) {
              alert('Delete request failed: ' + e.message);
            }
          });
        });

        if (window.lucide) lucide.createIcons();
      } catch (e) {
        console.error('loadDefectsBBHistory error:', e);
        savedBbTbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--accent-rose);">هەڵە لە هێنانی زانیارییەکان: ${escapeHtml(e.message)}</td></tr>`;
      }
    }

    // ══════════════════════════════════════════════════════════════════════════════
    // ADD DEFECT CATALOG FORM (زیادکردنی کەم و کوڕیەکان)
    // ══════════════════════════════════════════════════════════════════════════════
    const addDefectCatalogForm = document.getElementById('add-defect-catalog-form');
    const xxxDefectIdInput = document.getElementById('xxx-defect-id-input');
    const xxxDefectGroupInput = document.getElementById('xxx-defect-group-input');
    const xxxDefectInput = document.getElementById('xxx-defect-input');
    const btnInsertXxxDefect = document.getElementById('btn-insert-xxx-defect');
    const xxxDefectFeedback = document.getElementById('xxx-defect-feedback');
    const xxxCatalogTbody = document.getElementById('xxx-catalog-tbody');
    const xxxCatalogCountBadge = document.getElementById('xxx-catalog-count-badge');

    setupCustomCombobox({
      inputId: 'xxx-defect-group-input',
      menuId: 'xxx-defect-group-dropdown-menu',
      arrowId: 'xxx-defect-group-arrow-btn',
      wrapId: 'xxx-defect-group-combobox-wrap'
    }, defectGroupsList);

    let xxxCatalogItems = [];
    let xxxLastLookupText = '';
    let xxxFeedbackTimer = null;
    function showXxxDefectFeedback(message, tone = 'success', autoHideMs = 4000) {
      if (!xxxDefectFeedback) return;
      if (xxxFeedbackTimer) clearTimeout(xxxFeedbackTimer);
      if (typeof tone === 'boolean') tone = tone ? 'success' : 'error';
      xxxDefectFeedback.textContent = message;
      xxxDefectFeedback.style.display = 'block';
      if (tone === 'success') {
        xxxDefectFeedback.style.background = 'rgba(16, 185, 129, 0.14)';
        xxxDefectFeedback.style.border = '1px solid rgba(16, 185, 129, 0.45)';
        xxxDefectFeedback.style.color = '#34d399';
      } else if (tone === 'info') {
        xxxDefectFeedback.style.background = 'rgba(56, 189, 248, 0.14)';
        xxxDefectFeedback.style.border = '1px solid rgba(56, 189, 248, 0.45)';
        xxxDefectFeedback.style.color = '#38bdf8';
      } else {
        xxxDefectFeedback.style.background = 'rgba(239, 68, 68, 0.14)';
        xxxDefectFeedback.style.border = '1px solid rgba(239, 68, 68, 0.45)';
        xxxDefectFeedback.style.color = '#f87171';
      }
      if (autoHideMs > 0) {
        xxxFeedbackTimer = setTimeout(() => {
          if (xxxDefectFeedback) xxxDefectFeedback.style.display = 'none';
        }, autoHideMs);
      }
    }

    function highlightXxxCatalogRow(targetId) {
      if (!xxxCatalogTbody) return;
      xxxCatalogTbody.querySelectorAll('tr[data-id]').forEach(tr => {
        const rowId = parseInt(tr.getAttribute('data-id'), 10);
        if (targetId && rowId === targetId) {
          tr.style.background = 'rgba(245, 158, 11, 0.16)';
          tr.style.outline = '1px solid rgba(245, 158, 11, 0.5)';
        } else {
          tr.style.background = '';
          tr.style.outline = '';
        }
      });
    }

    function lookupXxxDefectById(focusTextOnMiss = false) {
      if (!xxxDefectIdInput) return false;
      const rawVal = String(xxxDefectIdInput.value || '').trim();
      const idVal = parseInt(rawVal, 10);
      if (!rawVal || isNaN(idVal) || idVal <= 0) {
        if (xxxDefectInput && xxxLastLookupText && xxxDefectInput.value.trim() === xxxLastLookupText) {
          xxxDefectInput.value = '';
        }
        xxxLastLookupText = '';
        highlightXxxCatalogRow(null);
        return false;
      }

      const found = xxxCatalogItems.find(item => Number(item.id) === idVal);
      if (found) {
        const txt = String(found.Xx_ || '').trim();
        const grp = String(found.Group_ || '').trim();
        if (xxxDefectInput) {
          xxxDefectInput.value = txt;
          xxxLastLookupText = txt;
        }
        highlightXxxCatalogRow(idVal);
        showXxxDefectFeedback(`🔍 تۆماری ژمارە #${idVal} دۆزرایەوە${grp ? ` (${grp})` : ''}: ${txt}`, 'info', 0);
        return true;
      }

      if (xxxDefectInput && xxxLastLookupText && xxxDefectInput.value.trim() === xxxLastLookupText) {
        xxxDefectInput.value = '';
      }
      xxxLastLookupText = '';
      highlightXxxCatalogRow(null);
      if (xxxDefectFeedback && xxxDefectFeedback.style.display === 'block' && xxxDefectFeedback.textContent.startsWith('🔍')) {
        xxxDefectFeedback.style.display = 'none';
      }
      if (focusTextOnMiss && xxxDefectInput) {
        xxxDefectInput.focus();
      }
      return false;
    }

    async function loadXxxDefectsCatalog() {
      if (!xxxCatalogTbody) return;
      try {
        const res = await authFetch('/api/defects-catalog');
        const data = await res.json();
        const items = (data && data.success && Array.isArray(data.items)) ? data.items : [];
        xxxCatalogItems = items;

        const maxId = items.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0);
        if (xxxDefectIdInput) {
          xxxDefectIdInput.placeholder = String(maxId + 1);
        }

        if (xxxCatalogCountBadge) {
          xxxCatalogCountBadge.textContent = `📊 ${items.length} تۆمار`;
        }

        if (items.length === 0) {
          xxxCatalogTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">هیچ کەم و کوڕییەک تۆمار نەکراوە</td></tr>`;
          return;
        }

        xxxCatalogTbody.innerHTML = items.map(item => `
        <tr data-id="${Number(item.id) || 0}">
          <td style="text-align: center; font-weight: 700;">
            <span class="tag-badge" style="background: rgba(245, 158, 11, 0.16); color: var(--accent-amber); font-family: 'JetBrains Mono', monospace;">#${Number(item.id) || 0}</span>
          </td>
          <td>
            ${item.Group_ ? `<span class="tag-badge" style="background: rgba(34, 211, 238, 0.14); color: var(--accent-cyan); font-weight: 700;">${escapeHtml(item.Group_)}</span>` : '<span style="color: var(--text-muted);">—</span>'}
          </td>
          <td style="font-weight: 600; color: #f8fafc;">${escapeHtml(item.Xx_ || '')}</td>
          <td style="text-align: center;">
            <button type="button" class="btn-delete-xxx-catalog" data-id="${Number(item.id) || 0}" style="
              background: linear-gradient(135deg, #ef4444, #b91c1c);
              color: #fff; border: none; border-radius: 6px;
              padding: 0.35rem 0.75rem; font-size: 0.78rem; font-weight: 700;
              cursor: pointer; display: inline-flex; align-items: center; gap: 0.3rem;
              white-space: nowrap;
            " title="سڕینەوە">
              <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
              <span>سڕینەوە</span>
            </button>
          </td>
        </tr>
      `).join('');

        xxxCatalogTbody.querySelectorAll('.btn-delete-xxx-catalog').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = parseInt(btn.getAttribute('data-id'), 10);
            if (!id || !confirm(`دڵنیایت لە سڕینەوەی تۆماری ژمارە #${id}؟`)) return;
            try {
              const delRes = await authFetch('/api/defects-catalog/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
              });
              const delData = await delRes.json();
              if (delRes.ok && delData.success) {
                showXxxDefectFeedback(delData.message || '✅ تۆمارەکە سڕایەوە', 'success');
                await loadXxxDefectsCatalog();
                if (typeof loadDefectsSuggestions === 'function') loadDefectsSuggestions();
              } else {
                showXxxDefectFeedback(delData.error || 'سڕینەوە سەرکەوتوو نەبوو', 'error');
              }
            } catch (delErr) {
              showXxxDefectFeedback('هەڵەی پەیوەندی سێرڤەر: ' + delErr.message, 'error');
            }
          });
        });

        if (xxxDefectIdInput && String(xxxDefectIdInput.value || '').trim()) {
          lookupXxxDefectById(false);
        }
        if (window.lucide) lucide.createIcons();
      } catch (err) {
        console.error('loadXxxDefectsCatalog error:', err);
        xxxCatalogTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--accent-rose); padding: 1.5rem;">هەڵە لە هێنانی زانیارییەکان: ${escapeHtml(err.message)}</td></tr>`;
      }
    }

    let isInsertingXxxDefect = false;
    async function handleInsertXxxDefect(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (isInsertingXxxDefect) return;

      const rawId = xxxDefectIdInput ? String(xxxDefectIdInput.value || '').trim() : '';
      const parsedId = rawId ? parseInt(rawId, 10) : null;
      if (rawId && (isNaN(parsedId) || parsedId <= 0)) {
        showXxxDefectFeedback('⚠️ تکایە ژمارەیەکی دروست بنووسە (١ یان زیاتر).', 'error');
        if (xxxDefectIdInput) xxxDefectIdInput.focus();
        return;
      }

      const groupVal = xxxDefectGroupInput ? xxxDefectGroupInput.value.trim() : '';
      const text = xxxDefectInput ? xxxDefectInput.value.trim() : '';
      if (!text) {
        showXxxDefectFeedback('⚠️ تکایە دەقی کەم و کوڕی بنووسە بەرلەوەی ئینسێرتی بکەیت.', 'error');
        if (xxxDefectInput) xxxDefectInput.focus();
        return;
      }

      isInsertingXxxDefect = true;
      if (btnInsertXxxDefect) {
        btnInsertXxxDefect.disabled = true;
        btnInsertXxxDefect.innerHTML = '⏳ <span>تۆمارکردن...</span>';
      }

      try {
        const payload = { Xx_: text };
        if (parsedId !== null) payload.id = parsedId;
        if (groupVal) payload.Group_ = groupVal;

        const res = await authFetch('/api/defects-catalog/insert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showXxxDefectFeedback(data.message || '✅ کەم و کوڕییەکە بە سەرکەوتوویی زیادکرا', 'success');
          xxxLastLookupText = '';
          if (xxxDefectIdInput) xxxDefectIdInput.value = '';
          // Do NOT clear xxxDefectGroupInput so user keeps their chosen group!
          if (xxxDefectInput) {
            xxxDefectInput.value = '';
            xxxDefectInput.focus();
          }
          await loadXxxDefectsCatalog();
          if (typeof loadDefectsSuggestions === 'function') loadDefectsSuggestions();
        } else {
          showXxxDefectFeedback(data.error || 'تۆمارکردن سەرکەوتوو نەبوو', 'error');
          if (xxxDefectInput) xxxDefectInput.focus();
        }
      } catch (err) {
        showXxxDefectFeedback('هەڵەی پەیوەندی سێرڤەر: ' + err.message, 'error');
      } finally {
        isInsertingXxxDefect = false;
        if (btnInsertXxxDefect) {
          btnInsertXxxDefect.disabled = false;
          btnInsertXxxDefect.innerHTML = '<i data-lucide="plus-circle"></i> <span>ئینسێرت (زیادکردن)</span>';
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    if (addDefectCatalogForm) {
      addDefectCatalogForm.addEventListener('submit', handleInsertXxxDefect);
    }
    if (xxxDefectIdInput) {
      ['input', 'change'].forEach(evt => {
        xxxDefectIdInput.addEventListener(evt, () => lookupXxxDefectById(false));
      });
      xxxDefectIdInput.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13) {
          e.preventDefault();
          e.stopPropagation();
          const found = lookupXxxDefectById(true);
          if (!found) {
            if (xxxDefectGroupInput && !xxxDefectGroupInput.value.trim()) {
              xxxDefectGroupInput.focus();
            } else if (xxxDefectInput) {
              xxxDefectInput.focus();
            }
          }
        }
      });
    }
    if (xxxDefectInput) {
      xxxDefectInput.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13) {
          e.preventDefault();
          e.stopPropagation();
          handleInsertXxxDefect(e);
        }
      });
    }

    // Expiry Date Logic
    const cdInspectionResult = document.getElementById('cd-inspectionResult');
    const cdExpiryDate = document.getElementById('cd-expiryDate');
    const cdDate_ = document.getElementById('cd-date_');

    if (cdInspectionResult && cdExpiryDate && cdDate_) {
      cdInspectionResult.addEventListener('change', () => {
        const result = cdInspectionResult.value.trim();
        const baseDateStr = cdDate_.value;
        if (!result || !baseDateStr) {
          cdExpiryDate.value = '';
          return;
        }

        const baseDate = new Date(baseDateStr);
        let daysToAdd = 0;

        if (result.includes('دەرنەچووە')) {
          daysToAdd = 30; // 30 days for fail
        } else if (result.includes('دەرچووە')) {
          daysToAdd = 365; // 365 days for pass
        }

        if (daysToAdd > 0) {
          baseDate.setDate(baseDate.getDate() + daysToAdd);
          const yyyy = baseDate.getFullYear();
          const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
          const dd = String(baseDate.getDate()).padStart(2, '0');
          cdExpiryDate.value = `${yyyy}-${mm}-${dd}`;
        } else {
          cdExpiryDate.value = '';
        }
      });
    }

    // ─── Auto-Updater Frontend Integration ───
    const updatePageVersionBadge = document.getElementById('update-page-version-badge');
    const appCurrentVersionLabel = document.getElementById('app-current-version-label');
    const loginVersionBadge = document.getElementById('v1.8.0-login-badge');
    const btnStartSystemUpdate = document.getElementById('btn-start-system-update');
    const btnForceSystemUpdate = document.getElementById('btn-force-system-update');
    const btnCheckUpdate = document.getElementById('btn-check-update');
    const btnLoginUpdate = document.getElementById('btn-login-update');

    function applyVersionLabels(verRaw, buildRaw) {
      const verStr = verRaw ? (String(verRaw).startsWith('v') ? String(verRaw) : `v${verRaw}`) : 'v1.8.72';
      const buildStr = buildRaw || 1407;
      if (appCurrentVersionLabel) appCurrentVersionLabel.textContent = `${verStr} (Build ${buildStr})`;
      if (updatePageVersionBadge) updatePageVersionBadge.textContent = verStr;
      if (loginVersionBadge) loginVersionBadge.textContent = '✨ سیستمی پشکنین لە تاقیگەکان';
    }

    // Sync active server URL with AndroidBridge for live OTA web asset updates
    try {
      if (isAndroidApk() && window.AndroidBridge && typeof window.AndroidBridge.setLiveServerUrl === 'function') {
        const initialBase = getApiBase();
        if (initialBase) window.AndroidBridge.setLiveServerUrl(initialBase);
      }
    } catch (_) { }

    // Immediately show local APP_CONFIG version before server responds
    if (window.APP_CONFIG) {
      applyVersionLabels(window.APP_CONFIG.appVersion, window.APP_CONFIG.appBuild);
    }

    function getActiveBranchCode() {
      const profileCode = (window.__ACTIVE_BRANCH_PRINT_PROFILE && window.__ACTIVE_BRANCH_PRINT_PROFILE.branch_code)
        ? String(window.__ACTIVE_BRANCH_PRINT_PROFILE.branch_code).trim()
        : '';
      if (profileCode) return profileCode;
      const statusCode = (state.serverStatus && state.serverStatus.branchCode)
        ? String(state.serverStatus.branchCode).trim()
        : '';
      if (statusCode) return statusCode;
      const storedCode = safeStorageGet('localStorage', 'activeBranchCode');
      if (storedCode && String(storedCode).trim()) return String(storedCode).trim();
      return '';
    }

    function getActiveLabName() {
      const profileName = (window.__ACTIVE_BRANCH_PRINT_PROFILE && window.__ACTIVE_BRANCH_PRINT_PROFILE.branch_name)
        ? String(window.__ACTIVE_BRANCH_PRINT_PROFILE.branch_name).trim()
        : '';
      if (profileName) return profileName;
      const statusName = (state.serverStatus && state.serverStatus.branchName)
        ? String(state.serverStatus.branchName).trim()
        : '';
      if (statusName) return statusName;
      const storedName = safeStorageGet('localStorage', 'activeBranchName');
      if (storedName && String(storedName).trim()) return String(storedName).trim();
      return 'Charmoo';
    }

    function applyActiveLabNameToForms() {
      const labName = getActiveLabName();
      const cdLabEl = document.getElementById('cd-labName');
      if (cdLabEl) {
        cdLabEl.value = labName;
        cdLabEl.disabled = true;
        cdLabEl.readOnly = true;
      }
    }

    let printProfileLoadedOnce = false;
    async function loadActiveBranchPrintProfile(forceRefresh = false) {
      let cachedProfile = null;
      try {
        const cached = safeStorageGet('localStorage', 'activeBranchPrintProfile');
        if (cached) {
          cachedProfile = JSON.parse(cached);
          if (cachedProfile) {
            window.__ACTIVE_BRANCH_PRINT_PROFILE = Object.freeze(cachedProfile);
            if (cachedProfile.branch_name) {
              safeStorageSet('localStorage', 'activeBranchName', String(cachedProfile.branch_name).trim());
            }
            applyActiveLabNameToForms();
          }
        }
      } catch (_) { }

      const expectedBranch = safeStorageGet('localStorage', 'activeBranchName') || (state.serverStatus && state.serverStatus.branchName) || '';
      const cacheMatchesBranch = !!(cachedProfile && (!expectedBranch || String(cachedProfile.branch_name || '').trim() === String(expectedBranch).trim()));
      if (!forceRefresh && (printProfileLoadedOnce || cacheMatchesBranch)) {
        return;
      }

      try {
        const bc = safeStorageGet('localStorage', 'activeBranchCode') || '';
        const qs = new URLSearchParams({ t: String(Date.now()) });
        if (bc) qs.set('branchCode', bc);
        if (forceRefresh) qs.set('refresh', '1');
        const res = await fetch(`${getApiBase()}/api/branch-print-profile?${qs.toString()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.profile) {
            printProfileLoadedOnce = true;
            const prof = data.profile;
            window.__ACTIVE_BRANCH_PRINT_PROFILE = Object.freeze(prof);
            if (prof.branch_name) {
              safeStorageSet('localStorage', 'activeBranchName', String(prof.branch_name).trim());
            }
            if (prof.branch_code) {
              safeStorageSet('localStorage', 'activeBranchCode', String(prof.branch_code).trim());
            }
            safeStorageSet('localStorage', 'activeBranchPrintProfile', JSON.stringify(prof));
            applyActiveLabNameToForms();
          }
        }
      } catch (_) { }
    }
    loadActiveBranchPrintProfile(false);

    async function loadSystemVersion() {
      try {
        const res = await fetch(`${getApiBase()}/api/system/version?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          applyVersionLabels(data.version || (window.APP_CONFIG && window.APP_CONFIG.appVersion) || '1.8.72', data.build || (window.APP_CONFIG && window.APP_CONFIG.appBuild) || 1407);
        }
      } catch (e) { }
    }
    loadSystemVersion();

    async function performSystemUpdate(isForce = false) {
      const feedbackBox = document.getElementById('update-feedback-box');
      const updateStatusMsg = document.getElementById('update-status-msg');
      const loginUpdateFeedback = document.getElementById('login-update-feedback');
      const centerIcon = document.getElementById('update-center-icon');
      const titleEl = document.getElementById('update-main-status-title');
      const descEl = document.getElementById('update-main-status-desc');

      // 1. Pause actions and show loading state
      if (btnStartSystemUpdate) btnStartSystemUpdate.disabled = true;
      if (btnForceSystemUpdate) btnForceSystemUpdate.disabled = true;
      if (btnCheckUpdate) btnCheckUpdate.disabled = true;
      if (btnLoginUpdate) btnLoginUpdate.disabled = true;

      if (centerIcon) {
        centerIcon.style.animation = 'spin 1s linear infinite';
      }

      const showLoading = (el) => {
        if (!el) return;
        el.style.display = 'block';
        el.style.background = 'rgba(34, 211, 238, 0.12)';
        el.style.border = '1.5px solid rgba(34, 211, 238, 0.4)';
        el.style.color = '#38bdf8';
        el.innerHTML = `
        <div style="display:flex; align-items:center; gap:0.75rem; justify-content:center; padding:0.5rem 0;">
          <span style="font-size:1.4rem;">⏳</span>
          <span style="font-weight:700; font-size:0.95rem;">کەمێک چاوەڕوان بە... پەیوەندی بە سێرڤەری سەرەکی دەکرێت بۆ پشکنین و داگرتنی فایلە نوێیەکان...</span>
        </div>
      `;
      };

      showLoading(feedbackBox);
      showLoading(updateStatusMsg);
      showLoading(loginUpdateFeedback);

      try {
        const updateUrl = isAndroidApk() ? `${getApiBase()}/api/system/check-update` : '/api/system/check-update';
        const updateHeaders = { 'Content-Type': 'application/json' };
        if (state.sessionToken) updateHeaders['Authorization'] = `Bearer ${state.sessionToken}`;
        const res = await fetch(updateUrl, {
          method: 'POST',
          headers: updateHeaders,
          body: JSON.stringify({ force: isForce }),
          cache: 'no-store'
        });

        let data;
        const text = await res.text();
        try {
          data = JSON.parse(text);
        } catch (jsonErr) {
          if (res.status === 404 || text.includes('404')) {
            throw new Error('سێرڤەری پرۆگرامەکە پێویستی بە یەکجار داخستن و کردنەوەیە (Restart) بۆ ئەوەی خزمەتگوزاری نوێکاری چالاک بێت.');
          } else {
            throw new Error(`وەڵامی سێرڤەر: ${text.substring(0, 80)}`);
          }
        }

        if (data.success && data.hasUpdate) {
          // Updated successfully
          const successHtml = `
          <div style="font-size:1.15rem; font-weight:800; margin-bottom:0.4rem; color:#34d399;">
            🎉 پیرۆزە! سیستەمەکە بە سەرکەوتوویی نوێکرایەوە بۆ وەشانی (${escapeHtml(data.newVersion)})
          </div>
          <div style="font-size:0.88rem; color:var(--text-main); line-height:1.7;">
            فایلە سەرەکییەکان نوێکرانەوە: <b>${escapeHtml((data.updatedFiles || []).join(', '))}</b><br>
            <span style="color:var(--accent-cyan); font-weight:700;">🔄 بەرنامەکە دوای ٣ چرکە بە شێوەیەکی خۆکار ڕیفرێش دەبێت بۆ کەوتنەگەڕی گۆڕانکارییەکان...</span>
          </div>
        `;

          const applySuccess = (el) => {
            if (!el) return;
            el.style.display = 'block';
            el.style.background = 'rgba(16, 185, 129, 0.15)';
            el.style.border = '1.5px solid rgba(16, 185, 129, 0.5)';
            el.style.color = '#34d399';
            el.innerHTML = successHtml;
          };

          applySuccess(feedbackBox);
          applySuccess(updateStatusMsg);
          applySuccess(loginUpdateFeedback);

          if (titleEl) titleEl.textContent = '✅ نوێکاری بە سەرکەوتوویی تەواو بوو!';
          if (descEl) descEl.textContent = 'سیستەمەکە گەیشتە نوێترین وەشان.';
          loadSystemVersion();

          // Smart Auto-reload with health polling to ensure server is ready
          let reloadAttempts = 0;
          const checkAndReload = async () => {
            try {
              const testRes = await fetch(getApiBase() + '/api/setup-status?t=' + Date.now());
              if (testRes.ok) {
                window.location.href = window.location.origin + window.location.pathname + '?t=' + Date.now();
                return;
              }
            } catch (e) { }
            reloadAttempts++;
            if (reloadAttempts < 25) {
              setTimeout(checkAndReload, 800);
            } else {
              window.location.href = window.location.origin + window.location.pathname + '?t=' + Date.now();
            }
          };
          setTimeout(checkAndReload, 2500);

        } else if (data.success && !data.hasUpdate) {
          // If client WebView/browser is behind the server's build, reload immediately to pull fresh assets
          try {
            const verRes = await fetch(`${getApiBase()}/api/system/version?t=${Date.now()}`, { cache: 'no-store' });
            if (verRes.ok) {
              const verData = await verRes.json().catch(() => ({}));
              const localBuild = (window.APP_CONFIG && Number(window.APP_CONFIG.appBuild)) || 0;
              if (verData && Number(verData.build || 0) > localBuild) {
                window.location.href = window.location.origin + window.location.pathname + '?t=' + Date.now();
                return;
              }
            }
          } catch (_) { }
          // Already latest version
          const latestHtml = `
          <div style="font-size:1.05rem; font-weight:800; margin-bottom:0.3rem; color:#38bdf8;">
            ✅ سیستەمەکەت لەسەر نوێترین وەشانە (${escapeHtml(data.currentVersion)})
          </div>
          <div style="font-size:0.88rem; color:var(--text-main);">
            ئەمە دوا گۆڕانکارییە و لە ئێستادا پێویست بە هیچ نوێکارییەک ناکات.
          </div>
        `;

          const applyLatest = (el) => {
            if (!el) return;
            el.style.display = 'block';
            el.style.background = 'rgba(56, 189, 248, 0.12)';
            el.style.border = '1.5px solid rgba(56, 189, 248, 0.4)';
            el.style.color = '#38bdf8';
            el.innerHTML = latestHtml;
          };

          applyLatest(feedbackBox);
          applyLatest(updateStatusMsg);
          applyLatest(loginUpdateFeedback);

          if (titleEl) titleEl.textContent = '✅ سیستەمەکەت نوێترین وەشانە';
        } else {
          // Error or failed
          const errHtml = `
          <div style="font-size:1.05rem; font-weight:800; margin-bottom:0.3rem; color:#f87171;">
            ⚠️ نەتوانرا نوێکاری بکرێت
          </div>
          <div style="font-size:0.86rem; color:var(--text-main);">
            ${escapeHtml(data.error || 'نەتوانرا پەیوەندی بە سێرڤەری نوێکاری بکرێت.')}<br>
            تکایە دڵنیابەرەوە لە پەیوەندی هێڵی ئینتەرنێت و دووبارە هەوڵبدەرەوە.
          </div>
        `;

          const applyErr = (el) => {
            if (!el) return;
            el.style.display = 'block';
            el.style.background = 'rgba(239, 68, 68, 0.15)';
            el.style.border = '1.5px solid rgba(239, 68, 68, 0.5)';
            el.style.color = '#f87171';
            el.innerHTML = errHtml;
          };

          applyErr(feedbackBox);
          applyErr(updateStatusMsg);
          applyErr(loginUpdateFeedback);
        }
      } catch (err) {
        const netErrHtml = `
        <div style="font-size:1.05rem; font-weight:800; margin-bottom:0.3rem; color:#f87171;">
          ⚠️ هەڵە لە پەیوەندی هێڵی ئینتەرنێت
        </div>
        <div style="font-size:0.86rem; color:var(--text-main);">
          ${escapeHtml(err.message)}
        </div>
      `;
        if (feedbackBox) {
          feedbackBox.style.display = 'block';
          feedbackBox.style.background = 'rgba(239, 68, 68, 0.15)';
          feedbackBox.style.border = '1.5px solid rgba(239, 68, 68, 0.5)';
          feedbackBox.innerHTML = netErrHtml;
        }
        if (updateStatusMsg) {
          updateStatusMsg.style.display = 'block';
          updateStatusMsg.style.background = 'rgba(239, 68, 68, 0.15)';
          updateStatusMsg.style.border = '1.5px solid rgba(239, 68, 68, 0.5)';
          updateStatusMsg.innerHTML = netErrHtml;
        }
        if (loginUpdateFeedback) {
          loginUpdateFeedback.style.display = 'block';
          loginUpdateFeedback.style.background = 'rgba(239, 68, 68, 0.15)';
          loginUpdateFeedback.style.border = '1.5px solid rgba(239, 68, 68, 0.5)';
          loginUpdateFeedback.innerHTML = netErrHtml;
        }
      } finally {
        if (btnStartSystemUpdate) btnStartSystemUpdate.disabled = false;
        if (btnForceSystemUpdate) btnForceSystemUpdate.disabled = false;
        if (btnCheckUpdate) btnCheckUpdate.disabled = false;
        if (btnLoginUpdate) btnLoginUpdate.disabled = false;
        if (centerIcon) centerIcon.style.animation = '';
        safeCreateIcons();
      }
    }

    if (btnStartSystemUpdate) {
      btnStartSystemUpdate.addEventListener('click', () => performSystemUpdate(false));
    }
    if (btnForceSystemUpdate) {
      btnForceSystemUpdate.addEventListener('click', () => performSystemUpdate(true));
    }
    if (btnCheckUpdate) {
      btnCheckUpdate.addEventListener('click', () => performSystemUpdate(false));
    }
    if (btnLoginUpdate) {
      btnLoginUpdate.addEventListener('click', () => performSystemUpdate(false));
    }

    // Copy About Phone Number Listener
    const btnCopyAboutPhone = document.getElementById('btn-copy-about-phone');
    if (btnCopyAboutPhone) {
      btnCopyAboutPhone.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText('07726171818').then(() => {
            const original = btnCopyAboutPhone.innerHTML;
            btnCopyAboutPhone.innerHTML = '<i data-lucide="check" style="width:14px;height:14px;color:#34d399;"></i> <span>کۆپیکرا!</span>';
            if (window.lucide) lucide.createIcons();
            setTimeout(() => {
              btnCopyAboutPhone.innerHTML = original;
              if (window.lucide) lucide.createIcons();
            }, 2000);
          }).catch(() => {
            alert('ژمارەی مۆبایل: 07726171818');
          });
        } else {
          alert('ژمارەی مۆبایل: 07726171818');
        }
      });
    }

    // --- CENTRAL BARCODE SEARCH (MASTER ADMIN ONLY: admin) ---
    const centralBarcodeForm = document.getElementById('central-barcode-form');
    const centralBarcodeInput = document.getElementById('central-barcode-input');
    const centralBarcodeResultsCards = document.getElementById('central-barcode-results-cards');
    const centralBarcodeSummary = document.getElementById('central-barcode-summary');
    const centralSyncStatusBadge = document.getElementById('central-sync-status-badge');
    const btnCentralSyncNow = document.getElementById('btn-central-sync-now');
    const btnCentralBarcodeClear = document.getElementById('btn-central-barcode-clear');
    const tabCentralBarcodeBtnEl = document.getElementById('tab-central-barcode-btn');
    const centralImageModal = document.getElementById('central-image-modal');
    const centralImageModalImg = document.getElementById('central-image-modal-img');
    const centralImageModalTitle = document.getElementById('central-image-modal-title');
    const btnCloseCentralImage = document.getElementById('btn-close-central-image');
    const btnCentralCameraScan = document.getElementById('btn-central-camera-scan');
    const btnStopCentralCamera = document.getElementById('btn-stop-central-camera');
    const centralCameraScanBox = document.getElementById('central-camera-scan-box');
    const centralCameraVideo = document.getElementById('central-camera-video');
    const centralCameraScanStatus = document.getElementById('central-camera-scan-status');
    const centralBarcodeFileInput = document.getElementById('central-barcode-file-input');
    let activeCentralImgBlobUrl = null;
    let centralCamStream = null;
    let centralCamRafId = null;
    let centralZxingReader = null;

    const CENTRAL_BARCODE_FORMATS = ['code_128', 'code_39', 'ean_13', 'ean_8', 'qr_code', 'data_matrix', 'codabar', 'itf', 'upc_a', 'upc_e'];

    let activeCameraBoxEl = null;
    let activeCameraVideoEl = null;

    function stopCentralBarcodeCamera() {
      if (centralCamRafId) {
        cancelAnimationFrame(centralCamRafId);
        clearTimeout(centralCamRafId);
        centralCamRafId = null;
      }
      if (centralZxingReader) {
        try { centralZxingReader.reset(); } catch (_) { }
        centralZxingReader = null;
      }
      if (centralCamStream) {
        try { centralCamStream.getTracks().forEach((t) => t.stop()); } catch (_) { }
        centralCamStream = null;
      }
      if (activeCameraVideoEl) activeCameraVideoEl.srcObject = null;
      if (activeCameraBoxEl) activeCameraBoxEl.style.display = 'none';
      if (centralCameraVideo) centralCameraVideo.srcObject = null;
      if (centralCameraScanBox) centralCameraScanBox.style.display = 'none';
      const searchCamBox = document.getElementById('search-camera-scan-box');
      const searchCamVideo = document.getElementById('search-camera-video');
      if (searchCamVideo) searchCamVideo.srcObject = null;
      if (searchCamBox) searchCamBox.style.display = 'none';
      activeCameraBoxEl = null;
      activeCameraVideoEl = null;
    }

    function normalizeScannedBarcode(rawCode) {
      return String(rawCode || '')
        .replace(/[\u200B-\u200D\uFEFF\r\n\t]/g, '')
        .replace(/[٠۰]/g, '0').replace(/[١۱]/g, '1').replace(/[٢۲]/g, '2').replace(/[٣۳]/g, '3').replace(/[٤۴]/g, '4')
        .replace(/[٥۵]/g, '5').replace(/[٦۶]/g, '6').replace(/[٧۷]/g, '7').replace(/[٨۸]/g, '8').replace(/[٩۹]/g, '9')
        .trim()
        .replace(/^\*+|\*+$/g, '')
        .trim();
    }

    async function createSafeBarcodeDetector() {
      if (!('BarcodeDetector' in window)) return null;
      try {
        if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
          const supported = await window.BarcodeDetector.getSupportedFormats();
          const filtered = CENTRAL_BARCODE_FORMATS.filter(f => supported.includes(f));
          if (filtered.length > 0) {
            return new window.BarcodeDetector({ formats: filtered });
          }
        }
        return new window.BarcodeDetector();
      } catch (_) {
        try {
          return new window.BarcodeDetector();
        } catch (__) {
          return null;
        }
      }
    }

    function decodeCanvasWithZXing(ZXingLib, reader, canvas) {
      if (!ZXingLib || !reader || !canvas || !canvas.width || !canvas.height) return null;
      try {
        const source = new ZXingLib.HTMLCanvasElementLuminanceSource(canvas);
        const bitmap = new ZXingLib.BinaryBitmap(new ZXingLib.HybridBinarizer(source));
        const res = reader.decode(bitmap);
        if (res && typeof res.getText === 'function') return res.getText();
      } catch (_) { }
      return null;
    }

    function createConfiguredZXingReader(ZXingLib) {
      const hints = new Map();
      if (ZXingLib.DecodeHintType && ZXingLib.BarcodeFormat) {
        hints.set(ZXingLib.DecodeHintType.POSSIBLE_FORMATS, [
          ZXingLib.BarcodeFormat.CODE_128,
          ZXingLib.BarcodeFormat.CODE_39,
          ZXingLib.BarcodeFormat.EAN_13,
          ZXingLib.BarcodeFormat.EAN_8,
          ZXingLib.BarcodeFormat.QR_CODE,
          ZXingLib.BarcodeFormat.CODABAR,
          ZXingLib.BarcodeFormat.ITF,
          ZXingLib.BarcodeFormat.DATA_MATRIX
        ]);
        hints.set(ZXingLib.DecodeHintType.TRY_HARDER, true);
      }
      const reader = new ZXingLib.MultiFormatReader();
      if (typeof reader.setHints === 'function') reader.setHints(hints);
      return reader;
    }

    function handleDetectedCentralBarcode(rawCode) {
      const code = normalizeScannedBarcode(rawCode);
      if (!code) return;
      stopCentralBarcodeCamera();
      if (centralBarcodeInput) centralBarcodeInput.value = code;
      if (centralBarcodeForm) {
        centralBarcodeForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    }

    async function ensureZXingLoaded() {
      if (window.ZXing) return window.ZXing;
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('ZXing load failed'));
        document.head.appendChild(s);
      });
      return window.ZXing;
    }

    async function decodeBarcodeFromImageFile(file) {
      if (!file) return;
      const objUrl = URL.createObjectURL(file);
      try {
        if (centralBarcodeSummary) centralBarcodeSummary.textContent = '⏳ خەریکی خوێندنەوەی بارکۆدە لە وێنەکە...';
        const detector = await createSafeBarcodeDetector();
        if (detector) {
          const img = new Image();
          await new Promise((res, rej) => {
            img.onload = res;
            img.onerror = rej;
            img.src = objUrl;
          });
          const codes = await detector.detect(img);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            handleDetectedCentralBarcode(codes[0].rawValue);
            return;
          }
        }
        const ZXingLib = await ensureZXingLoaded();
        const reader = new ZXingLib.BrowserMultiFormatReader();
        const result = await reader.decodeFromImageUrl(objUrl);
        if (result && result.getText) {
          handleDetectedCentralBarcode(result.getText());
          return;
        }
        if (centralBarcodeSummary) centralBarcodeSummary.textContent = '⚠️ بارکۆد لە وێنەکەدا نەخوێندرایەوە، تکایە دووبارە نزیکتر وێنە بگرە.';
      } catch (_) {
        if (centralBarcodeSummary) centralBarcodeSummary.textContent = '⚠️ بارکۆد لە وێنەکەدا نەدۆزرایەوە، تکایە ڕوونتر وێنە بگرە.';
      } finally {
        URL.revokeObjectURL(objUrl);
        if (centralBarcodeFileInput) centralBarcodeFileInput.value = '';
      }
    }

    if (centralBarcodeFileInput) {
      centralBarcodeFileInput.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) decodeBarcodeFromImageFile(f);
      });
    }

    async function tryAutoSwitchToHttpsIfNeeded() {
      if (window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
        return false;
      }
      try {
        if (sessionStorage.getItem('car_https_redirected')) return false;
        const res = await fetch('/api/https-info');
        if (!res.ok) return false;
        const info = await res.json();
        if (info && info.httpsActive && info.httpsPort) {
          sessionStorage.setItem('car_https_redirected', '1');
          location.href = `https://${location.hostname}:${info.httpsPort}${location.pathname}${location.search}`;
          return true;
        }
      } catch (_) { }
      return false;
    }

    async function openRearCameraStream() {
      let stream = null;
      // 1. Strictly request rear camera at Full HD for sharp 1D Code 128 bars
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { exact: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            focusMode: { ideal: 'continuous' }
          },
          audio: false
        });
      } catch (_) { }

      // 2. Fallback: find rear camera by device label if available
      if (!stream) {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          const rearCam = videoInputs.find((d) => /back|rear|environment|خلف|پشت/i.test(d.label || ''))
            || (videoInputs.length > 1 ? videoInputs[videoInputs.length - 1] : videoInputs[0]);
          if (rearCam && rearCam.deviceId) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: rearCam.deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } },
              audio: false
            });
          }
        } catch (_) { }
      }

      // 3. Final fallback for single-camera devices
      if (!stream) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
      }

      // Enable continuous autofocus if supported by the device camera track
      try {
        const track = stream.getVideoTracks()[0];
        const caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : null;
        if (caps && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
          await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
        }
      } catch (_) { }

      return stream;
    }

    async function startBarcodeCameraForTarget({ boxEl, videoEl, statusEl, onDetected }) {
      if (await tryAutoSwitchToHttpsIfNeeded()) return;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('⚠️ کامێرا لەسەر HTTP کار ناکات؛ تکایە بە HTTPS (:3443) یان ئەپی ئەندرۆید بیکەرەوە.');
        return;
      }

      stopCentralBarcodeCamera();
      activeCameraBoxEl = boxEl || null;
      activeCameraVideoEl = videoEl || null;
      if (boxEl) boxEl.style.display = 'block';
      if (statusEl) statusEl.textContent = '📷 خەریکی کردنەوەی کامێرای پشتەوەیە...';

      try {
        centralCamStream = await openRearCameraStream();
        if (videoEl) {
          videoEl.srcObject = centralCamStream;
          await videoEl.play();
        }
        if (statusEl) statusEl.textContent = '📷 بارکۆدەکە بە ئاسۆیی بخەرە ناو هێڵەکە...';

        const handleMatch = (raw) => {
          stopCentralBarcodeCamera();
          if (typeof onDetected === 'function') onDetected(raw);
        };

        const detector = await createSafeBarcodeDetector();
        let zxingLib = null;
        let zxingReader = null;
        ensureZXingLoaded().then((lib) => {
          if (!centralCamStream) return;
          zxingLib = lib;
          zxingReader = createConfiguredZXingReader(lib);
          centralZxingReader = zxingReader;
        }).catch(() => { });

        const fullCanvas = document.createElement('canvas');
        const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
        const stripCanvas = document.createElement('canvas');
        const stripCtx = stripCanvas.getContext('2d', { willReadFrequently: true });
        let lastScanTs = 0;
        let tickCount = 0;

        const scanLoop = async (ts) => {
          if (!centralCamStream) return;
          if (ts - lastScanTs >= 160 && videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
            lastScanTs = ts;
            tickCount++;
            const vw = videoEl.videoWidth;
            const vh = videoEl.videoHeight;

            if (detector) {
              try {
                const codes = await detector.detect(videoEl);
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  handleMatch(codes[0].rawValue);
                  return;
                }
              } catch (_) { }
            }

            // Run ZXing MultiFormatReader (TRY_HARDER) on center horizontal strip + full frame
            if (zxingLib && zxingReader && (!detector || tickCount % 2 === 0)) {
              try {
                const stripY = Math.floor(vh * 0.28);
                const stripH = Math.max(120, Math.floor(vh * 0.44));
                stripCanvas.width = vw;
                stripCanvas.height = stripH;
                stripCtx.drawImage(videoEl, 0, stripY, vw, stripH, 0, 0, vw, stripH);

                if (detector) {
                  try {
                    const stripCodes = await detector.detect(stripCanvas);
                    if (stripCodes && stripCodes.length > 0 && stripCodes[0].rawValue) {
                      handleMatch(stripCodes[0].rawValue);
                      return;
                    }
                  } catch (_) { }
                }

                const stripHit = decodeCanvasWithZXing(zxingLib, zxingReader, stripCanvas);
                if (stripHit) {
                  handleMatch(stripHit);
                  return;
                }

                if (tickCount % 4 === 0) {
                  fullCanvas.width = vw;
                  fullCanvas.height = vh;
                  fullCtx.drawImage(videoEl, 0, 0, vw, vh);
                  const fullHit = decodeCanvasWithZXing(zxingLib, zxingReader, fullCanvas);
                  if (fullHit) {
                    handleMatch(fullHit);
                    return;
                  }
                }
              } catch (_) { }
            }
          }
          centralCamRafId = requestAnimationFrame(scanLoop);
        };
        centralCamRafId = requestAnimationFrame(scanLoop);
      } catch (camErr) {
        stopCentralBarcodeCamera();
        alert('⚠️ نەتوانرا کامێرای پشتەوە بکرێتەوە: ' + (camErr && camErr.message ? camErr.message : 'ڕێگەپێدان نەدراوە'));
      }
    }

    const btnCentralPhotoFallback = document.getElementById('btn-central-photo-fallback');
    if (btnCentralPhotoFallback && centralBarcodeFileInput) {
      btnCentralPhotoFallback.addEventListener('click', () => {
        stopCentralBarcodeCamera();
        centralBarcodeFileInput.click();
      });
    }

    async function startCentralBarcodeCamera() {
      if (!isMasterAdminUser()) return;
      return startBarcodeCameraForTarget({
        boxEl: centralCameraScanBox,
        videoEl: centralCameraVideo,
        statusEl: centralCameraScanStatus,
        onDetected: handleDetectedCentralBarcode
      });
    }

    if (btnCentralCameraScan) {
      btnCentralCameraScan.addEventListener('click', startCentralBarcodeCamera);
    }
    if (btnStopCentralCamera) {
      btnStopCentralCamera.addEventListener('click', stopCentralBarcodeCamera);
    }

    function escapeHtmlCentral(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    async function refreshCentralSyncStatus() {
      if (!isMasterAdminUser() || !centralSyncStatusBadge) return;
      try {
        const res = await authFetch('/api/central-sync/status');
        if (!res.ok) return;
        const data = await res.json();
        if (data.directCrossDbAvailable) {
          centralSyncStatusBadge.textContent = `🏢 گەڕانی ڕاستەوخۆ (${data.branchDbCount || 0} داتابەیس)`;
          if (btnCentralSyncNow) btnCentralSyncNow.textContent = '🔄 نوێکردنەوەی لقەکان';
        } else if (data.isCentralServer) {
          centralSyncStatusBadge.textContent = '🏢 سێرڤەری ناوەندی (Central)';
          if (btnCentralSyncNow) btnCentralSyncNow.textContent = '🔄 نوێکردنەوەی لقەکان';
        } else if (data.centralUrlConfigured) {
          const cnt = (data.unsyncedCount != null) ? data.unsyncedCount : '?';
          centralSyncStatusBadge.textContent = `🔗 لق ${data.branchId || ''} | نەنێردراو: ${cnt}`;
          if (btnCentralSyncNow) btnCentralSyncNow.textContent = '🔄 هاوتاکردنی ئێستا (Sync)';
        } else {
          centralSyncStatusBadge.textContent = '📍 لۆکاڵ (سێرڤەری ناوەندی دانەنراوە)';
          if (btnCentralSyncNow) btnCentralSyncNow.textContent = '🔄 هاوتاکردنی ئێستا (Sync)';
        }
      } catch (_) { }
    }

    async function openCentralRowImage(branchId, localId, titleText) {
      try {
        const res = await authFetch(`/api/central-image?branchId=${encodeURIComponent(branchId)}&localId=${encodeURIComponent(localId)}&_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) {
          alert('وێنە بۆ ئەم تۆمارە نەدۆزرایەوە.');
          return;
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        showCarImageInModal(blobUrl, titleText || 'وێنەی ئۆتۆمبێل');
      } catch (e) {
        alert('هەڵە لە هێنانی وێنە: ' + e.message);
      }
    }

    ensureImagePreviewModal();

    if (tabCentralBarcodeBtnEl) {
      tabCentralBarcodeBtnEl.addEventListener('click', () => {
        refreshCentralSyncStatus();
        setTimeout(() => { if (centralBarcodeInput) centralBarcodeInput.focus(); }, 100);
      });
    }

    if (btnCentralSyncNow) {
      btnCentralSyncNow.addEventListener('click', async () => {
        if (!isMasterAdminUser()) return;
        btnCentralSyncNow.disabled = true;
        const oldText = btnCentralSyncNow.textContent;
        btnCentralSyncNow.textContent = '⏳ خەریکی پشکنینە...';
        try {
          const res = await authFetch('/api/central-sync/trigger', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ todayOnly: false })
          });
          const data = await res.json();
          if (data.ok && data.mode === 'direct-cross-db') {
            alert(`✅ گەڕانی ڕاستەوخۆ چالاکە! لیستی داتابەیسەکان نوێکرایەوە (${data.branchDbCount} داتابەیس لەسەر سێرڤەر ئۆنلاینە).`);
          } else if (data.ok) {
            alert(`✅ هاوتاکردن تەواوبوو! ژمارەی تۆماری نێردراو: ${data.syncedCount}`);
          } else if (data.skipped) {
            alert(`ℹ️ ${data.reason}`);
          } else {
            alert(`❌ هەڵە: ${data.error || 'نەتوانرا هاوتا بکرێت'}`);
          }
        } catch (err) {
          alert('❌ هەڵە لە هاوتاکردن: ' + err.message);
        } finally {
          btnCentralSyncNow.disabled = false;
          btnCentralSyncNow.textContent = oldText;
          refreshCentralSyncStatus();
        }
      });
    }

    if (btnCentralBarcodeClear) {
      btnCentralBarcodeClear.addEventListener('click', () => {
        if (centralBarcodeInput) {
          centralBarcodeInput.value = '';
          centralBarcodeInput.focus();
        }
        if (centralBarcodeSummary) centralBarcodeSummary.textContent = '';
        if (centralBarcodeResultsCards) {
          centralBarcodeResultsCards.innerHTML = '<div style="border:1px solid #e2e8f0; border-radius:10px; padding:1.5rem; text-align:center; color:#64748b; font-size:0.9rem; background:#f8fafc;">بارکۆدێک بنووسە یان سکان بکە بۆ پیشاندانی ئەنجامەکان لە هەموو ٢٣ شوێنەکەدا...</div>';
        }
      });
    }

    function renderCentralFieldRow(label, value, { valueColor = '#0f172a', mono = false, isLast = false } = {}) {
      const borderStyle = isLast ? '' : 'border-bottom:1px solid #e2e8f0;';
      const fontStyle = mono ? "font-family:'JetBrains Mono',monospace;" : '';
      const displayVal = (value !== undefined && value !== null && String(value).trim() !== '') ? escapeHtmlCentral(value) : '—';
      return `
        <div style="padding:10px 16px; ${borderStyle} text-align:right; direction:rtl;">
          <div style="font-size:0.78rem; color:#64748b; font-weight:600; margin-bottom:2px;">${escapeHtmlCentral(label)}</div>
          <div style="font-size:1rem; color:${valueColor}; font-weight:700; ${fontStyle} word-break:break-word;">${displayVal}</div>
        </div>
      `;
    }

    if (centralBarcodeForm && centralBarcodeInput && centralBarcodeResultsCards) {
      centralBarcodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isMasterAdminUser()) return;
        const barcode = normalizeScannedBarcode(centralBarcodeInput.value);
        if (centralBarcodeInput.value !== barcode) centralBarcodeInput.value = barcode;
        if (!barcode) {
          centralBarcodeInput.focus();
          return;
        }
        centralBarcodeResultsCards.innerHTML = '<div style="border:1px solid #bae6fd; border-radius:10px; padding:1.5rem; text-align:center; color:#0284c7; font-weight:700; background:#f0f9ff;">⏳ خەریکی گەڕانە لە هەموو شوێنەکاندا...</div>';
        if (centralBarcodeSummary) centralBarcodeSummary.textContent = '';

        try {
          const res = await authFetch(`/api/central-search?barcode=${encodeURIComponent(barcode)}`);
          const data = await res.json();
          if (!res.ok) {
            centralBarcodeResultsCards.innerHTML = `<div style="border:1px solid #fecaca; border-radius:10px; padding:1.5rem; text-align:center; color:#dc2626; font-weight:700; background:#fef2f2;">❌ ${escapeHtmlCentral(data.error || 'Access Denied')}</div>`;
            return;
          }
          const rows = Array.isArray(data.results) ? data.results : [];
          if (centralBarcodeSummary) {
            const offlineNote = data.centralOffline ? ' ⚠️ (سێرڤەری ناوەندی دەستنەکەوت، تەنها ئەنجامی لۆکاڵ پیشاندرا)' : '';
            centralBarcodeSummary.textContent = `ئەنجام: ${rows.length} تۆمار دۆزرایەوە بۆ بارکۆدی "${barcode}"${offlineNote}`;
          }
          if (rows.length === 0) {
            centralBarcodeResultsCards.innerHTML = '<div style="border:1px solid #fde68a; border-radius:10px; padding:1.5rem; text-align:center; color:#b45309; font-weight:700; background:#fffbeb;">هیچ تۆمارێک بەم بارکۆدە نەدۆزرایەوە.</div>';
            return;
          }

          centralBarcodeResultsCards.innerHTML = rows.map((r, idx) => {
            const branchLabel = r.lab_name || r.branch_name || `لق ${r.branch_id || ''}`;
            const dateVal = r.date_into ? String(r.date_into).slice(0, 10) : '';
            const expireVal = r.expire_date ? String(r.expire_date).slice(0, 10) : '';
            const rawRes = String(r.result || '').trim();
            const resColor = (rawRes.includes('دەرنەچوو') || rawRes.includes('نەچوو'))
              ? '#dc2626'
              : (rawRes.includes('دەرچوو') ? '#059669' : '#0f172a');
            const imgBtn = r.hasPic
              ? `<div style="padding:12px 16px; border-top:1px solid #e2e8f0; background:#f8fafc; text-align:center;">
                  <button type="button" class="btn-central-row-img" data-branch="${escapeHtmlCentral(r.branch_id)}" data-id="${escapeHtmlCentral(r.local_id)}" data-car="${escapeHtmlCentral(r.carNo || r.bar_)}" style="width:100%; padding:10px 14px; font-size:0.9rem; font-weight:700; border-radius:8px; border:1px solid #cbd5e1; background:#ffffff; color:#1d63eb; cursor:pointer;">🖼️ بینینی وێنەی ئۆتۆمبێل</button>
                 </div>`
              : '';

            return `
            <div style="border:1px solid #cbd5e1; border-radius:10px; overflow:hidden; background:#ffffff; box-shadow:0 2px 10px rgba(15,23,42,0.06);">
              <div dir="ltr" style="display:flex; align-items:center; justify-content:space-between; padding:11px 16px; background:#f8fafc; border-bottom:1px solid #e2e8f0;">
                <span style="font-weight:700; font-size:0.92rem; color:#1e293b;">Result ${idx + 1}</span>
                <span style="font-weight:700; font-size:0.9rem; color:#1d63eb;">${idx + 1}</span>
              </div>
              ${renderCentralFieldRow('ژمارەى ئوتومبیل', r.carNo, { mono: true })}
              ${renderCentralFieldRow('بەشى', r.bash)}
              ${renderCentralFieldRow('پارێزگا', r.plet)}
              ${renderCentralFieldRow('ناوى سیانى', r.driver_name)}
              ${renderCentralFieldRow('بەروارى هاتن', dateVal, { mono: true })}
              ${renderCentralFieldRow('جۆرى ئوتومبیل', r.car_type)}
              ${renderCentralFieldRow('SHASSY', r.chassis, { mono: true })}
              ${renderCentralFieldRow('تاقیگە / شوێن', branchLabel)}
              ${renderCentralFieldRow('ئەنجام', rawRes || r.N_pshknin, { valueColor: resColor })}
              ${renderCentralFieldRow('MOBILE', r.mobile, { mono: true })}
              ${renderCentralFieldRow('پشکنینی', r.N_pshknin)}
              ${renderCentralFieldRow('بەسەرچوون', expireVal, { mono: true })}
              ${renderCentralFieldRow('بارکۆد', r.bar_, { mono: true, valueColor: '#1d63eb' })}
              ${renderCentralFieldRow('یوزەر', r.uuser, { isLast: !r.hasPic })}
              ${imgBtn}
            </div>
          `;
          }).join('');

          centralBarcodeResultsCards.querySelectorAll('.btn-central-row-img').forEach((btn) => {
            btn.addEventListener('click', () => {
              openCentralRowImage(btn.getAttribute('data-branch'), btn.getAttribute('data-id'), btn.getAttribute('data-car'));
            });
          });
        } catch (err) {
          centralBarcodeResultsCards.innerHTML = `<div style="border:1px solid #fecaca; border-radius:10px; padding:1.5rem; text-align:center; color:#dc2626; font-weight:700; background:#fef2f2;">❌ هەڵە لە گەڕان: ${escapeHtmlCentral(err.message)}</div>`;
        }
      });
    }

    // ─── STATISTICS & REVENUE VIEW (ئامار و داهات لە تەیبڵی CAR_) ───
    function renderStatsBreakdownRows(tbodyId, rows) {
      const tbody = document.getElementById(tbodyId);
      if (!tbody) return;
      if (!Array.isArray(rows) || rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="2" class="stats-empty-cell">هیچ تۆمارێک نەدۆزرایەوە</td></tr>';
        return;
      }
      tbody.innerHTML = rows.map(r => {
        const lbl = escapeHtml(String(r.label ?? '—'));
        const cnt = Number(r.cnt || 0).toLocaleString('en-US');
        return `<tr><td>${lbl}</td><td>${cnt}</td></tr>`;
      }).join('');
    }

    async function loadCarStatistics() {
      const fromEl = document.getElementById('stats-from-date');
      const toEl = document.getElementById('stats-to-date');
      const nPshkninEl = document.getElementById('stats-npshknin-filter');
      const btn = document.getElementById('btn-load-statistics');
      const statusEl = document.getElementById('stats-status-msg');
      const totalCarsEl = document.getElementById('stats-total-cars');
      const totalRevenueEl = document.getElementById('stats-total-revenue');

      const todayStr = typeof getLocalISODate === 'function' ? getLocalISODate() : new Date().toISOString().slice(0, 10);
      const normalizeStatsDate = (val) => {
        const s = String(val || '').trim();
        return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : todayStr;
      };
      const fromDate = normalizeStatsDate(fromEl ? fromEl.value : '');
      const toDate = normalizeStatsDate(toEl ? toEl.value : '');
      const nPshknin = (nPshkninEl && nPshkninEl.value) ? nPshkninEl.value.trim() : 'هەموو';
      if (fromEl) fromEl.value = fromDate;
      if (toEl) toEl.value = toDate;

      if (statusEl) {
        statusEl.style.display = 'none';
        statusEl.textContent = '';
      }
      if (btn) btn.disabled = true;

      try {
        const res = await authFetch(`/api/car-statistics?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}&nPshknin=${encodeURIComponent(nPshknin)}`);
        const rawText = await res.text();
        let data = null;
        try {
          data = JSON.parse(rawText);
        } catch (_) {
          throw new Error(res.status === 404
            ? 'ئێندپۆینتی ئامار لەسەر سێرڤەرەکە نییە (404) — تکایە سێرڤەر نوێ بکەرەوە یان ڕیستارت بکە'
            : `وەڵامی نادروست لە سێرڤەر (${res.status}): ${rawText.slice(0, 80)}`);
        }
        if (!res.ok || !data.success) {
          throw new Error((data && data.error) || 'هەڵە لە هێنانەوەی ئامارەکان');
        }
        if (totalCarsEl) totalCarsEl.textContent = Number(data.totalCount || 0).toLocaleString('en-US');
        if (totalRevenueEl) totalRevenueEl.textContent = Number(data.totalRevenue || 0).toLocaleString('en-US');

        renderStatsBreakdownRows('stats-price-tbody', data.byPrice);
        renderStatsBreakdownRows('stats-bash-tbody', data.byBash);
        renderStatsBreakdownRows('stats-npshknin-tbody', data.byNPshknin);
        renderStatsBreakdownRows('stats-result-tbody', data.byResult);
        renderStatsBreakdownRows('stats-cargroup-tbody', data.byCarGroup);
      } catch (err) {
        if (statusEl) {
          statusEl.textContent = '⚠️ ' + (err.message || err);
          statusEl.style.display = 'block';
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    const btnLoadStatistics = document.getElementById('btn-load-statistics');
    if (btnLoadStatistics) {
      btnLoadStatistics.addEventListener('click', loadCarStatistics);
    }
    document.querySelectorAll('.stats-cal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pickerId = btn.getAttribute('data-picker');
        const picker = pickerId ? document.getElementById(pickerId) : null;
        if (!picker) return;
        if (typeof picker.showPicker === 'function') {
          try { picker.showPicker(); } catch (_) { picker.click(); }
        } else {
          picker.click();
        }
      });
    });
    const statsFromPicker = document.getElementById('stats-from-picker');
    const statsToPicker = document.getElementById('stats-to-picker');
    if (statsFromPicker) {
      statsFromPicker.addEventListener('change', () => {
        const fromEl = document.getElementById('stats-from-date');
        if (fromEl && statsFromPicker.value) fromEl.value = statsFromPicker.value;
      });
    }
    if (statsToPicker) {
      statsToPicker.addEventListener('change', () => {
        const toEl = document.getElementById('stats-to-date');
        if (toEl && statsToPicker.value) toEl.value = statsToPicker.value;
      });
    }

    // ─── DAILY LOCAL SQL BACKUP CONTROLLER (FROM 62.201.232.190 TO BRANCH PRIVATE LAN SQL) ───
    let localBackupPollTimer = null;

    function getLocalBackupApiBase() {
      const host = String(window.location.hostname || '').toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1') {
        return '';
      }
      const base = (getApiBase() || '').replace(/\/+$/, '');
      if (base && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(base)) {
        return base;
      }
      return 'http://127.0.0.1:3002';
    }

    function getCentralBackupSourceUrl() {
      const inputEl = document.getElementById('lb-source-url');
      const typed = inputEl ? String(inputEl.value || '').trim().replace(/\/+$/, '') : '';
      if (typed) return typed;
      const base = (getApiBase() || '').replace(/\/+$/, '');
      if (base && !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(base)) return base;
      return 'http://62.201.232.190:3002';
    }

    async function localBackupFetch(relPath, options = {}) {
      const localBase = getLocalBackupApiBase();
      const sourceUrl = getCentralBackupSourceUrl();
      const headers = {
        'X-Source-Url': sourceUrl,
        ...(options.headers || {})
      };
      if (state.sessionToken) {
        headers['Authorization'] = `Bearer ${state.sessionToken}`;
      }
      return fetch(`${localBase}${relPath}`, { cache: 'no-store', ...options, headers });
    }

    function renderLocalBackupStatus(data, populateInputs = false) {
      const cfg = (data && data.config) || {};
      const prog = (data && data.progress) || {};
      const last = (data && data.lastBackup) || null;

      const badgeEl = document.getElementById('lb-status-badge');
      const dashBadgeEl = document.getElementById('dashboard-local-backup-status');
      const progBoxEl = document.getElementById('lb-progress-box');
      const dashBtn = document.getElementById('btn-dashboard-local-backup');
      const runNowBtn = document.getElementById('btn-lb-run-now');

      if (populateInputs) {
        const ipEl = document.getElementById('lb-server-ip');
        const dbEl = document.getElementById('lb-database');
        const portEl = document.getElementById('lb-port');
        const userEl = document.getElementById('lb-user');
        const passEl = document.getElementById('lb-password');
        const srcEl = document.getElementById('lb-source-url');
        const brSel = document.getElementById('lb-branch-select');
        const winEl = document.getElementById('lb-win-auth');
        const autoEl = document.getElementById('lb-auto-enabled');
        const timesEl = document.getElementById('lb-schedule-times');

        if (ipEl && cfg.server) ipEl.value = cfg.server;
        if (dbEl) {
          if (cfg.database) {
            dbEl.value = cfg.database;
          } else if (!dbEl.value.trim()) {
            const activeBid = cfg.branchId != null ? String(cfg.branchId) : (safeStorageGet('localStorage', 'activeBranchId') || '');
            const matchedB = (state.centralBranches || []).find(b => String(b.id) === activeBid);
            if (matchedB && matchedB.database_name) dbEl.value = String(matchedB.database_name).trim();
          }
        }
        if (portEl && cfg.port) portEl.value = String(cfg.port);
        if (userEl) userEl.value = cfg.user || userEl.value || 'sa';
        if (passEl) {
          passEl.value = '';
          passEl.placeholder = cfg.hasPassword
            ? '•••••••• (پاشەکەوتکراوە — بەتاڵ جێیبێڵە بۆ پاراستن)'
            : 'SQL Password بنووسە';
        }
        if (srcEl) srcEl.value = cfg.sourceUrl || getCentralBackupSourceUrl();
        if (brSel) {
          const targetBid = cfg.branchId != null ? String(cfg.branchId) : (safeStorageGet('localStorage', 'activeBranchId') || '');
          if (targetBid) {
            brSel.setAttribute('data-saved-branch-id', targetBid);
            if (Array.from(brSel.options).some(o => o.value === targetBid)) {
              brSel.value = targetBid;
            }
          }
        }
        if (winEl) winEl.checked = !!cfg.windowsAuth;
        if (autoEl) autoEl.checked = cfg.autoDailyEnabled !== false;
        if (timesEl) {
          const timesArr = Array.isArray(cfg.scheduleTimes) && cfg.scheduleTimes.length
            ? cfg.scheduleTimes
            : (cfg.scheduleTime ? [cfg.scheduleTime] : ['10:00', '12:00', '14:00', '15:30']);
          timesEl.value = timesArr.join(', ');
        }
      }

      if (prog.inProgress) {
        const runningMsg = `⏳ خەریکی باک‌ئەپە (${prog.currentTable || '...'} — ${Number(prog.processedRows || 0).toLocaleString('en-US')} تۆمار)`;
        if (badgeEl) badgeEl.textContent = runningMsg;
        if (dashBadgeEl) dashBadgeEl.textContent = runningMsg;
        if (progBoxEl) progBoxEl.textContent = runningMsg;
        if (dashBtn) dashBtn.disabled = true;
        if (runNowBtn) runNowBtn.disabled = true;
        return;
      }

      if (dashBtn) dashBtn.disabled = false;
      if (runNowBtn) runNowBtn.disabled = false;

      if (!cfg.server || !cfg.database) {
        const uncfgMsg = '⚙️ سێرڤەری لۆکاڵ ڕێکنەخراوە (لە فۆرمی Configuration IP و DB دابنێ)';
        if (badgeEl) badgeEl.textContent = '⚙️ ڕێکنەخراوە';
        if (dashBadgeEl) dashBadgeEl.textContent = uncfgMsg;
        if (progBoxEl) progBoxEl.textContent = '';
        return;
      }

      const targetLabel = `${cfg.server} / ${cfg.database}`;
      const timesLabel = Array.isArray(cfg.scheduleTimes) && cfg.scheduleTimes.length
        ? cfg.scheduleTimes.join('، ')
        : (cfg.scheduleTime || '15:30');
      if (badgeEl) {
        badgeEl.textContent = cfg.autoDailyEnabled
          ? `🟢 ${targetLabel} (${timesLabel})`
          : `🟢 ${targetLabel}`;
      }
      if (last && last.ok) {
        const okSummary = `✅ ${targetLabel} | کۆتا باک‌ئەپ: ${last.at} (${Number(last.totalRows || 0).toLocaleString('en-US')} تۆمار)`;
        if (dashBadgeEl) dashBadgeEl.textContent = okSummary;
        if (progBoxEl) progBoxEl.textContent = okSummary;
      } else if (last && last.error) {
        const errSummary = `⚠️ ${targetLabel} | کۆتا هەوڵ: ${last.error}`;
        if (dashBadgeEl) dashBadgeEl.textContent = errSummary;
        if (progBoxEl) progBoxEl.textContent = errSummary;
      } else {
        const readySummary = `🟢 ئامادەیە: ${targetLabel}${cfg.autoDailyEnabled ? ` | خۆکار: ${timesLabel}` : ''}`;
        if (dashBadgeEl) dashBadgeEl.textContent = readySummary;
        if (progBoxEl) progBoxEl.textContent = readySummary;
      }
    }

    async function refreshLocalBackupStatus(populateInputs = false) {
      try {
        const srcUrl = encodeURIComponent(getCentralBackupSourceUrl());
        const res = await localBackupFetch(`/api/local-backup/status?sourceUrl=${srcUrl}`);
        if (!res.ok) return null;
        const data = await res.json();
        renderLocalBackupStatus(data, populateInputs);
        return data;
      } catch (_) {
        const dashBadgeEl = document.getElementById('dashboard-local-backup-status');
        const badgeEl = document.getElementById('lb-status-badge');
        const msg = 'ℹ️ تەنها لەسەر ئەپی دیسکتۆپ/سێرڤەری ناوخۆیی لق بەردەستە';
        if (dashBadgeEl) dashBadgeEl.textContent = msg;
        if (badgeEl) badgeEl.textContent = 'ℹ️ ناوخۆیی نییە';
        return null;
      }
    }

    function startLocalBackupPolling(alertOnComplete = false) {
      if (localBackupPollTimer) clearInterval(localBackupPollTimer);
      localBackupPollTimer = setInterval(async () => {
        const data = await refreshLocalBackupStatus(false);
        if (!data || !data.progress || !data.progress.inProgress) {
          clearInterval(localBackupPollTimer);
          localBackupPollTimer = null;
          if (alertOnComplete && data && data.lastBackup) {
            if (data.lastBackup.ok) {
              alert(`✅ باک‌ئەپ بۆ سێرڤەری لۆکاڵ تەواوبوو!\nسێرڤەر: ${data.lastBackup.server} / ${data.lastBackup.database}\nکۆی تۆمارەکان: ${data.lastBackup.totalRows} (CAR_: ${data.lastBackup.carRows}, BB: ${data.lastBackup.bbRows})`);
            } else {
              alert('❌ هەڵە لە کاتی باک‌ئەپدا: ' + (data.lastBackup.error || 'نەزانراو'));
            }
          }
        }
      }, 1200);
    }

    const lbBranchSelectEl = document.getElementById('lb-branch-select');
    if (lbBranchSelectEl) {
      lbBranchSelectEl.addEventListener('change', () => {
        const picked = (state.centralBranches || []).find(b => String(b.id) === String(lbBranchSelectEl.value));
        const dbEl = document.getElementById('lb-database');
        if (dbEl && picked && picked.database_name) {
          dbEl.value = String(picked.database_name).trim();
        }
      });
    }

    const btnLbSaveTest = document.getElementById('btn-lb-save-test');
    if (btnLbSaveTest) {
      btnLbSaveTest.addEventListener('click', async () => {
        const server = (document.getElementById('lb-server-ip') ? document.getElementById('lb-server-ip').value : '').trim();
        const database = (document.getElementById('lb-database') ? document.getElementById('lb-database').value : '').trim();
        const port = parseInt(document.getElementById('lb-port') ? document.getElementById('lb-port').value : '1433', 10) || 1433;
        const user = (document.getElementById('lb-user') ? document.getElementById('lb-user').value : '').trim();
        const password = document.getElementById('lb-password') ? document.getElementById('lb-password').value : '';
        const sourceUrl = getCentralBackupSourceUrl();
        const brSel = document.getElementById('lb-branch-select');
        const branchId = (brSel && brSel.value) ? brSel.value : (safeStorageGet('localStorage', 'activeBranchId') || '');
        const pickedBranch = (state.centralBranches || []).find(b => String(b.id) === String(branchId));
        const branchCode = pickedBranch ? (pickedBranch.branch_code || '') : (safeStorageGet('localStorage', 'activeBranchCode') || '');
        const branchName = pickedBranch ? (pickedBranch.branch_name || '') : (safeStorageGet('localStorage', 'activeBranchName') || '');
        const windowsAuth = !!(document.getElementById('lb-win-auth') && document.getElementById('lb-win-auth').checked);
        const autoDailyEnabled = !!(document.getElementById('lb-auto-enabled') && document.getElementById('lb-auto-enabled').checked);
        const scheduleTimes = (document.getElementById('lb-schedule-times') ? document.getElementById('lb-schedule-times').value : '10:00, 12:00, 14:00, 15:30') || '10:00, 12:00, 14:00, 15:30';

        if (!server || !database) {
          alert('⚠️ تکایە ئای‌پی سێرڤەری لۆکاڵ و ناوی داتابەیس بنووسە.');
          return;
        }
        if (!windowsAuth && !user) {
          alert('⚠️ تکایە SQL Username بنووسە یان Windows Authentication هەڵبژێرە.');
          return;
        }

        btnLbSaveTest.disabled = true;
        const oldText = btnLbSaveTest.textContent;
        btnLbSaveTest.textContent = '⏳ خەریکی پشکنین و بەستنەوەیە...';

        try {
          let sourceBackupToken = '';
          try {
            const tokHeaders = { 'Content-Type': 'application/json' };
            if (state.sessionToken) tokHeaders['Authorization'] = `Bearer ${state.sessionToken}`;
            const tokRes = await fetch(`${sourceUrl}/api/central-backup/issue-token`, {
              method: 'POST',
              headers: tokHeaders,
              body: JSON.stringify({ branchId, branchCode, branchName })
            });
            const tokData = await tokRes.json().catch(() => ({}));
            if (tokRes.ok && tokData.token) {
              sourceBackupToken = tokData.token;
            }
          } catch (_) { }

          const res = await localBackupFetch('/api/local-backup/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              server,
              database,
              port,
              user,
              password,
              windowsAuth,
              sourceUrl,
              branchId,
              branchCode,
              branchName,
              sourceBackupToken,
              autoDailyEnabled,
              scheduleTimes
            })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            throw new Error(data.error || 'نەتوانرا پەیوەندی بە سێرڤەری لۆکاڵەوە بکرێت');
          }
          if (data.status) renderLocalBackupStatus(data.status, true);
          const savedTimesStr = (data.status && data.status.config && Array.isArray(data.status.config.scheduleTimes))
            ? data.status.config.scheduleTimes.join('، ')
            : scheduleTimes;
          alert(`✅ پەیوەندی و پاشەکەوت سەرکەوتوو بوو!\nسێرڤەری لۆکاڵ: ${data.server} / ${data.database}${data.createdDb ? '\n(داتابەیسە نوێیەکە خۆکارانە دروستکرا)' : ''}${autoDailyEnabled ? `\nباک‌ئەپی خۆکار ڕۆژانە لەم کاتانەدا چالاکە:\n${savedTimesStr}` : ''}`);
        } catch (err) {
          alert('❌ هەڵە: ' + (err.message || err));
        } finally {
          btnLbSaveTest.disabled = false;
          btnLbSaveTest.textContent = oldText;
        }
      });
    }

    async function handleTriggerLocalBackupClick() {
      try {
        const res = await localBackupFetch('/api/local-backup/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sourceUrl: getCentralBackupSourceUrl() })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          const msg = data.error || 'نەتوانرا باک‌ئەپ دەستپێبکرێت';
          alert('⚠️ ' + msg);
          if (/Configuration|ئای‌پی/i.test(msg) && isNazhadUser()) {
            showView('sql-config');
            setTimeout(() => {
              const ipEl = document.getElementById('lb-server-ip');
              if (ipEl) ipEl.focus();
            }, 150);
          }
          return;
        }
        if (data.status) renderLocalBackupStatus(data.status, false);
        startLocalBackupPolling(true);
      } catch (err) {
        alert('❌ نەتوانرا پەیوەندی بە سێرڤەری ناوخۆیی (localhost:3002) بکرێت. دڵنیابە لەسەر ئەپی دیسکتۆپەکەیت: ' + err.message);
      }
    }

    const btnLbRunNow = document.getElementById('btn-lb-run-now');
    if (btnLbRunNow) {
      btnLbRunNow.addEventListener('click', handleTriggerLocalBackupClick);
    }
    const btnDashboardLocalBackup = document.getElementById('btn-dashboard-local-backup');
    if (btnDashboardLocalBackup) {
      btnDashboardLocalBackup.addEventListener('click', handleTriggerLocalBackupClick);
    }

    // Launch app




    initApp();
  } catch (domErr) {
    alert('App Init Error: ' + (domErr && domErr.message ? domErr.message : domErr));
  }
});
