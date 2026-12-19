# تۆماری فەرمی وتووێژ و مێژووی گۆڕانکارییەکان (Official Conversation & Session History)
## پڕۆژەی سیستەمی پشکنین و بەڕێوەبردنی ئۆتۆمبێل (Car Management & Inspection System)
- **سەرپەرشتیار و گەشەپێدەر:** نەژاد قادر محەمەد (NAZHAD Q. MAHAMMED)
- **بەرواری کۆتایی هاتن:** 2026-12-19
- **دوایین وەشان:** v1.8.64 (Build 1399)

---

## پوختەی وەشانی v1.8.64 (Build 1399):
- **سێتەپی سەربەخۆی سێرڤەر ([ServerSetup.cs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/ServerSetup.cs)، [build-server-setup.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/build-server-setup.js)):**
  1. دروستکردنی `Server-Setup.exe` و پاکێجی `Car-Management-Server-Setup.zip` کە بە یەک کلیک هەموو فایلەکان (لەگەڵ `bin/node.exe`) دەباتە ناو `C:\CarManagementServer`.
  2. کردنەوەی پۆرتەکانی `1433` (SQL Server)، `3002` (App HTTP) و `3443` (App HTTPS) لە Windows Firewall بە شێوەی خۆکار.
  3. تۆمارکردنی [start-server-watchdog.vbs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/start-server-watchdog.vbs) لە Task Scheduler (`CarManagementServerWatchdog`) بۆ کارکردنی ٢٤/٧ لەگەڵ هەڵبوونی ویندۆز.
- **هاوتاکردنی ٢٣ شوێن بێ دووبارەبوونەوە و خشتەی گەڕانی ناوەندی ([central-sync.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/central-sync.js)، [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)):**
  1. زیادکردنی `sync_uuid` و `synced_at` لە `dbo.CAR_` و دروستکردنی خشتەی `dbo.CAR_CENTRAL` بە کلیلێکی بێهاوتا `(branch_id, local_id)` و `MERGE` تا هیچ تۆمارێک دووبارە نەبێتەوە.
  2. زیادکردنی ئیندێکسی `IX_CAR_CENTRAL_BAR` و ئێندپۆینتەکانی `/api/central-sync/upload`، `/api/central-sync/trigger`، `/api/central-sync/status`، `/api/central-search`، `/api/central-image`، و `/api/https-info`.
- **فۆرمی گەڕانی ناوەندی بە بارکۆد و کامێرای پشتەوەی مۆبایل تەنها بۆ `admin` ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):**
  1. قفڵکردنی گەڕانی ناوەندی بە `requireMasterAdmin` لە سێرڤەر و `isMasterAdminUser()` لە ڕووکاردا تەنها بۆ یوزەری `admin`.
  2. دروستکردنی تابی `#tab-central-barcode-btn`، فۆرمی گەڕان و DataGridView (`#central-barcode-dgv-table`)، لەگەڵ گواستنەوەی خۆکار بۆ HTTPS (`3443`)، کردنەوەی هەمیشەیی کامێرای پشتەوە (`openRearCameraStream` + `ZXing` fallback)، و بەدیلە ئۆتۆماتیکییەکەی `#central-barcode-file-input` بەبێ هیچ هەڵەیەک.

---

## پوختەی وەشانی v1.8.59 (Build 1390):
- **چاککردنی ئاراستەی RTL لە ڕیزی یەکەمی فۆرمی «تۆمارکردنی کەموکوڕی ئۆتۆمبێل» ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)):**
  1. زیادکردنی `dir="rtl"` بۆ ڕیزی یەکەم تا خانەی «گرووپی کەموکوڕی» (`#df-group-input`) لە لای ڕاست (یەکەم خانە) دەرکەوێت.

---

## پوختەی وەشانی v1.8.58 (Build 1385):
- **خستنەپێشەوەی خانەی «گرووپی کەموکوڕی» لە فۆرمی «تۆمارکردنی کەموکوڕی ئۆتۆمبێل» ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)):**
  1. دانانی `#df-group-input` لە سەرەتای ڕیزی یەکەم (پێش `#df-code-input` و `#df-Xx_-select`) بۆ هەڵبژاردنی گرووپ پێش هەموو شتێک.

---

## پوختەی وەشانی v1.8.57 (Build 1380):
- **جێگیرکردنی بەهای بنەڕەتی و گەڕاندنەوەی خۆکار لە فۆرمی «زانیاری ئوتومبێل» ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):**
  1. **بەهای بنەڕەتی «تایبەت» و «سلێمانى»:** خانەی بەش (`#car-bash`) بە شێوەی بنەڕەتی لەسەر `تایبەت` و خانەی پارێزگا (`#car-plet`) لەسەر `سلێمانى` جێگیر کران لەگەڵ مانەوەی ئازادی هەڵبژاردن.
  2. **گەڕاندنەوەی خۆکار دوای پاشەکەوت (`resetScannerForm`):** دوای داگرتنی دوگمەی «داگرتن بۆ پاشەکەوت»، هەر دەق یان هەڵبژاردنێک هەبێت، خانەکان دەخرێنەوە سەر `تایبەت` و `سلێمانى`.
- **ڕێکخستنی شوێنی «گرووپی کەموکوڕی» لە فۆرمی «تۆمارکردنی کەموکوڕی ئۆتۆمبێل» ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)):**
  1. هێنانی کۆمبۆبۆکسی `#df-group-input` ڕێک پێش خانەی «هەڵبژاردنی خێرا لە لیست (بۆ مۆبایل)» (`#df-Xx_-select`).

---

## پوختەی وەشانی v1.8.56 (Build 1375):
- **فلتەرکردنی کەموکوڕییەکان بەپێی «گرووپ» لە فۆرمی «تۆمارکردنی کەموکوڕی ئۆتۆمبێل» ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)):**
  1. **دانانی کۆمبۆبۆکسی گرووپ (`#df-group-input`) لە پەنەڵی هەڵبژاردن و کۆدی کەموکوڕی:** بەستراوەتەوە بە تەیبڵی `dbo.Group_` (کۆلۆمی `df` بە سەگێست و ڕێکخستنی ئەلفبێیی)، لەگەڵ دوگمەی پاککردنەوەی فلتەر (`#df-group-clear-btn`) و باجی ژمارە (`#df-group-filter-badge`).
  2. **فلتەرکردنی خۆکاری کۆدە ژمارەییەکان و لیستی هەڵبژاردنەکان (`getActiveDefectsList` / `applyDefectGroupFilter`):** هەرکات گرووپێک هەڵدەبژێردرێت، تەنها ئەو کەم و کوڕییانە و کۆدە ژمارەییانەیان دەگەڕێنرێنەوە کە ستوونی `Group_` یان لە `dbo.XXX` یەکسانە بە گرووپە هەڵبژێردراوەکە.

---

## پوختەی وەشانی v1.8.55 (Build 1370):
- **زیادکردنی کۆمبۆبۆکسی «گرووپ» لە فۆرمی «زیادکردنی کەم و کوڕیەکان» ([server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):**
  1. **سەرچاوەی داتا لە `dbo.Group_` (کۆلۆمی `df`) بە سەگێست و ڕێکخستن بەپێی ناو:** زیادکردنی `GET /api/defect-groups-list` و بەستنەوەی بە `setupCustomCombobox` لە نێوان خانەی «ژمارەی کۆد» و «ناوی کەم و کوڕی».
  2. **تۆمارکردن لە ستوونی `Group_` ی `dbo.XXX` و نەهێشتنی بەتاڵبوونەوەی خانەی گرووپ:** پاشەکەوتکردنی `Group_` لە `POST /api/defects-catalog/insert` و پیشاندانی لە داتا گرایدەکەدا، لەگەڵ پاراستنی هەڵبژاردنی گرووپ دوای ئینسێرتکردن تا یوزەر خۆی هەڵبژاردن بکات.

---

## پوختەی وەشانی v1.8.54 (Build 1365):
- **چاککردنی تابی «زیادکردنی کەم و کوڕیەکان» و زیادکردنی خانەی ژمارەی کۆد (`id`) لە `dbo.XXX` ([server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):**
  1. **پشتگیری ژمارەی کۆد (`id`) لە تۆمارکردن و گەڕان:** زیادکردنی تێکست بۆکسی `#xxx-defect-id-input` لە فۆرمی «زیادکردنی کەم و کوڕیەکان» بۆ دانانی ژمارەی `id` یان هێنانەوەی دەقی تۆماری هەبوو بەپێی ژمارەکە (لەگەڵ نیشاندانی لە داتا گراید و فۆرمی «کەموکوڕی ئۆتۆمبێل»).
  2. **پشتگیری هەردوو دۆخی `IDENTITY` و `non-IDENTITY` لە `dbo.XXX`:** پشکنینی `IsIdentity` لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js) لە کاتی ناردنی `id` ی دیاریکراو یان ژماردنی خۆکار.
  3. **ڕێکخستنی نمایشکردن و ڕاوتینگی تاب:** دیاریکردنی `inline-flex` بۆ `#tab-add-defect-btn` و ڕێگەپێدانی `#add-defect` لە کاتی ڕیلۆدکردن بۆ ڕۆڵی `Data`.

---

## پوختەی وەشانی v1.8.53 (Build 1360):
- **زیادکردنی فۆرمی نوێی «زیادکردنی کەم و کوڕیەکان» بۆ خشتەی `dbo.XXX` ([server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):**
  1. **ئێندپۆینتەکانی `dbo.XXX` لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js):** زیادکردنی `GET /api/defects-catalog`، `POST /api/defects-catalog/insert` (لەگەڵ پشکنینی دووبارەنەبوونەوە و سنووری ٢٥٠ پیت)، و `POST /api/defects-catalog/delete` بە پاراستنی ڕۆڵی `admin` و `data`.
  2. **ڕووکار و داتا گراید لە [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html) و [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js):** زیادکردنی تابی `#tab-add-defect-btn`، تێکست بۆکس و دوگمەی ئینسێرت، و داتا گرایدی سەرجەم تۆمارکراوەکان لە ژێرەوە لەگەڵ نوێکردنەوەی خۆکاری لیستی پێشنیارەکان لە فۆڕمی «کەموکوڕی ئۆتۆمبێل».

---

## پوختەی وەشانی v1.8.52 (Build 1355):
- **چاککردنی تەواوی کارکردن و چاپی ڕاپۆرتەکانی RDLC لای هەموو یوزەرەکان لەسەر کۆمپیوتەرەکان ([index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [rdlc-report.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/rdlc-report.js)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)):**
  1. **لابردنی بەربەستی `sandbox` لەسەر `#rdlc-report-iframe` و پاککردنەوەی پێشوەختە (`stripActiveHtmlVectors`):** لابردنی `sandbox="allow-modals allow-same-origin"` کە چاپی دستی (`iframe.contentWindow.print()`) ی لە هەندێک وێبگەڕ و WebView2 ڕادەگرت، لەگەڵ سڕینەوەی تەواوی `<script>` و `on*=` پێش دانانی لە `srcdoc`.
  2. **ڕێکخستنی CSP و `X-Frame-Options` لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js):** گۆڕینی `X-Frame-Options` بۆ `SAMEORIGIN` و زیادکردنی `font-src 'self' data:` و `frame-src 'self' data: blob:` بۆ کارکردنی تەواوی فۆنتی بارکۆد و ئایفرەیمی چاپ.
  3. **باشترکردنی `/api/print-direct` و چاپی دەستی خودکار:** دۆزینەوەی Edge/Chrome لە ڕێگەی `LocalAppData` و Registry، ڕێگەدان بە وێنە و فۆنتی ناوخۆیی لە CSP ی headless، فۆڵباک بۆ `--headless`، گەڕاندنەوەی پەیامی ڕوون لە کاتی نەبوونی پرنتەر، و کردنەوەی خۆکاری چاپی دەستی (`triggerManualIframePrint`) ئەگەر چاپی ڕاستەوخۆ بەردەست نەبێت.
  4. **چاککردنی `sanitizeImageUri` و فۆکەسی مۆداڵ:** پشتگیری لە وێنەی base64 ئەگەر بۆشایی/هێڵی نوێی تێدابێت و نەهێشتنی بردنی فۆکەس بۆ پشت مۆداڵی RDLC.

---

## پوختەی وەشانی v1.8.51 (Build 1350):
- **گۆڕینی تەواوی بەرنامەی تابلێتەکانی Surface بۆ ئەپی ڕەسەنی ویندۆز بە WebView2 ی ناوەکی ([AppLauncher.cs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/AppLauncher.cs)، [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [auto-updater.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/auto-updater.js)، [build-tablet-setup.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/build-tablet-setup.js)):**
  1. **ئەپی ڕەسەنی WinForms + Embedded WebView2 (`CarManagement.exe`):** چیتر `msedge.exe` یان Chrome ناکاتەوە؛ ڕاستەوخۆ لەناو پەنجەرەی تایبەتی `CarManagement.exe` بە ئایکۆن و ناونیشانی خۆی دەکرێتەوە، بەبێ هیچ تاب و مێنووی وێبگەڕ، بە ئۆتۆماتیک ڕێگەپێدانی کامێرا/GPS دەدات، فۆرم ئۆتۆفیل لەسەر ئاستی ئینجین دادەخات، و واچدۆگی سێرڤەری تێدایە لەگەڵ ڕیستارتکردنی خۆکاری `server.js` ئەگەر وەشانی نوێ دابەزیبێت.
  2. **چارەسەرکردنی کێشەی مردنی سێرڤەر لە دوای ئەپدەیت (`EADDRINUSE` لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)):** لە `/api/system/check-update` پێش سپاونکردنی پرۆسە نوێیەکە، پۆرتی `3002` بە تەواوی دەبەسترێت (`server.closeAllConnections` + `server.close`) و پرۆسە نوێیەکەش تا ٦ جار چاوەڕێی ئازادبوونی پۆرت دەکات تا لە دوای ئەپدەیت سێرڤەر نەوەستێت.
  3. **کردنەوەی خێرای کامێرا و کیبۆردی لەمس لە تابلێت ([app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)):** `startCameraStream()` ڕاستەوخۆ دەکرێتەوە بێ چاوەڕوانیی ١٢ چرکەیی GPS، و لە WebView2 دا قفڵی کاتیی `readOnly` لادەبرێت تا کیبۆردی لەمسی Surface بێ کێشە بکرێتەوە.

---

## پوختەی وەشانی v1.8.50 (Build 1345):
- **چارەسەری تەواوی کێشەی تابلێتەکانی Microsoft Surface (دەستپێکردنی سەربەخۆ لە دەرەوەی وێبگەڕ و نەهێشتنی وەستان/فریز لە [AppLauncher.cs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/AppLauncher.cs)، [Setup.cs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/Setup.cs)، [CreateAppShortcuts.cs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/CreateAppShortcuts.cs)، [Start-App.bat](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/Start-App.bat)، [Start-Desktop-App.bat](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/Start-Desktop-App.bat)، [Start-App-Silent.vbs](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/Start-App-Silent.vbs)، [auto-updater.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/auto-updater.js)، و [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)):**
  1. **پڕۆفایلی جیاکراوەی سەربەخۆ (`AppProfile`):** لەبری کردنەوەی ئەپەکە لەناو پڕۆفایلی گشتی وێبگەڕی Edge/Chrome، لانچەری `CarManagement.exe` بە پڕۆفایلی تایبەتی `%LOCALAPPDATA%\CarManagementSystem\AppProfile` و ناونیشانی `http://127.0.0.1:3002` ئەپەکە دەکاتەوە، لەگەڵ ناچالاککردنی `msEdgeSleepingTabs`، `msEdgeEfficiencyMode`، و throttling بۆ ئەوەی تابلێتەکە لەسەر پاتری نەوەستێت.
  2. **نەهێشتنی کوشتنی وێبگەڕ و لووپی PowerShell:** پشکنینی `http://127.0.0.1:3002/api/setup-status` ڕاستەوخۆ بە C# دەکرێت؛ تەنها ئەگەر سێرڤەر وەستابوو پڕۆسەی `node.exe`ی پەیوەست بە `server.js` پاک دەکرێتەوە (بەبێ دەستدان لە Edge/Chrome)، و ئەگەر پەنجەرەی ئەپەکە پێشتر کرابێتەوە هەر ئەو دەهێنرێتە پێشەوە.
  3. **پاراستنی `server.js` و `robocopy`:** زیادکردنی `server.on('error')` و دەرچوون لە `EADDRINUSE` و `unhandledRejection`، و زیادکردنی `/R:2 /W:1` بۆ `robocopy` لە ئینستالەردا تا لە کاتی بوونی فایلی قفڵدا نەوەستێت.
  4. **پشتگیری ئاپدەیتی خودکار بۆ تابلێتەکان (`auto-updater.js`):** زیادکردنی `CarManagement.exe`، `Start-App.exe`، `Setup.exe`، `CreateAppShortcuts.exe`، `MakeShortcut.exe`، و `start-background-silent.vbs` بۆ لیستی `FILES_TO_UPDATE` لەگەڵ نووسینی سەلامەتی فایلی جێبەجێکار (`.old` fallback).

---

## پوختەی وەشانی v1.8.49 (Build 1340):
- **قەپاتکردنی گشتگیری کەلێن و هەڕەشە ئەمنییەکان لە تەواوی سیستەم ([server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [config.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/config.js)، [rdlc-report.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/rdlc-report.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [auto-updater.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/auto-updater.js)، [desktop-main.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/desktop-main.js)، [github-sync.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/github-sync.js)):**
  1. **نەهێشتنی تۆکنی ساختە و چوونەژوورەوەی بێ پاسۆرد:** سڕینەوەی تۆکنە پێشبینیكراوەکانی `local-admin-token-` / `admin-` لە `verifySession` و `authFetch`، و لابردنی چوونەژوورەوەی بێ پاسۆردی `admin` لە `app.js`، لەگەڵ گواستنەوەی تۆکنەکان بۆ `sessionStorage` و هەڵوەشاندنەوەی سیشن لە کاتی سڕینەوە یان ڕاگرتنی یوزەر.
  2. **پاراستنی تەواوی ئێندپۆینتەکان بە Auth و RBAC (`requireAuth` / `requireAdmin`):** داخستنی هەموو ڕاوتەکانی داتا، گەڕان، پرنت (`/api/print-direct`)، ئەپدەیت (`/api/system/check-update`)، AZ/RR/BB، و `reverse-geocode` بە تۆکنی کریپتۆگرافی و ڕۆڵی `Admin`/`Data`/`User`، لەگەڵ `isIpThrottled` لەسەر هەموو ئێندپۆینتەکانی پاسۆردی ئەدمین.
  3. **لابردنی زانیاری نهێنی و پاسۆردە ئاشکراکان لە کۆد و هاشکردنی `Tbl_User`:** لابردنی تەواوی پاسۆرد و ئایپی داتابەیس لە `config.js`، `app.js`، `index.html`، و `server.js` بۆ ناو `.env` (بە هاشی `bcrypt`)، لابردنی `config.json` لە `github-sync.js`، و هاشکردنی پاسۆردەکان لە `Tbl_User` بە `bcrypt`.
  4. **پاراستنی SQL و XSS و چاپ و ئەپدەیتەر و Electron:** پارامیتەرایزکردنی `TOP (@limit)` لە `AzTableService`، ئێسکەیپکردنی LIKE wildcards، پاککردنەوەی هەڵەی SQL لە وەڵامی API، زیادکردنی `sandbox` بۆ iframeی RDLC و پاککردنەوەی `<script>` لە `/api/print-direct`، ڕێگری لە Path Traversal لە `server.js` و `auto-updater.js`، دیاریکردنی CORS، و چالاککردنی `webSecurity: true` و `sandbox: true` لە `desktop-main.js`.

---

## پوختەی وەشانی v1.8.48 (Build 1335):
- **هاوتەریبکردنی پەنەڵی زانیاری ئۆتۆمبێل، پشکنین و چاککردنی فەنکشنەکانی ناردنی داتا، و کەمکردنەوەی قەبارەی وێنە بە پاراستنی کوالێتی لە [styles.css](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/styles.css) و [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js):**
  1. **هاوتەریبکردنی پەنەڵی ڕاست لەگەڵ بۆکسی وێنە و فۆنتی گەورەتر:** بەکارهێنانی `align-items: stretch` و `justify-content: space-evenly` لە `.scanner-row1-card` لەگەڵ گەورەکردنی فۆنتی ناونیشانەکان (`0.94rem`) و خانەکان (`48px` بەرزی و `1.04rem` / `1.18rem` فۆنت) تا هەردوو ستوونەکە ڕێک هاوتەریب بن.
  2. **چاککردنی فەنکشنەکانی ناردن و دۆزینەوەی وێنە (`handleScannerSave` و `checkScannerCarImageStatus` و `resetScannerForm`):**
     - ناردنی `N_pshknin` و `date_into` بۆ `/api/find-car` تا گەڕان و نوێکردنەوەی تۆماری پێشوو بە دروستی کار بکات (و بەستنەوەی ڕووداوی `change` بۆ `#car-N_pshknin`).
     - چاککردنی ID ی بۆکسی پێشاندانی وێنە لە `checkScannerCarImageStatus` و `handleScannerSave` بۆ `#image-preview` و `#capture-preview-wrap` (لە بری `#captured-image` و `#camera-preview` ی نەبوو).
     - پاراستنی تەواوی دژ بە تۆماری بلۆککراوی AZ لەسەر `#btn-save-scanner` و پاککردنەوەی تەواوی پێشبینین لە `resetScannerForm()`.
  3. **بچووککردنەوەی وێنە بەبێ تێکدانی کوالێتی (`captureFrameWithGPS`):** گۆڕینی قەبارە بۆ `896×504` (16:9 ستاندارد، دابەشکراو بەسەر ١٦ بۆ JPEG) و پەستاندنی زیرەکی گونجاو بۆ ئامانجی `<= 38 KB` (`~25–38 KB`) تا کەمترین جێگا لە داتابەیس بگرێت و کوالێتی وێنە و نووسینی GPS بە ڕوونی بمێنێتەوە.

---

## پوختەی وەشانی v1.8.47 (Build 1330):
- **ڕێکخستنی پانی ستانداردی `16:9` و دیزاینی پڕۆفیشناڵی بۆکسی وێنە لە [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html) و [styles.css](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/styles.css):**
  1. **پانی ستاندارد بۆ ستوونی چەپ و بۆکسی وێنە:** سنووردارکردنی پانی ستوونی چەپ (`clamp(340px, 58vh, 520px)`) و بەکارهێنانی `aspect-ratio: 16 / 9` بۆ `#scanner-picture-box` تا وێنە و کامێرا ڕێک بە قەبارەی ستانداردی `16:9` دەرکەون بێ کشانی زیاد لە پێویست لەسەر شاشەی گەورە.
  2. **دیزاینی پڕۆفیشناڵی چوارچێوەی وێنە:** زیادکردنی چوارچێوەی گۆشەکانی ڤیوفایندەر، بازنەی ئایکۆن (`.scanner-pf-icon-ring`)، و سێبەری قووڵ بۆ بۆکسی وێنە بە هەمان ڕەنگ و شێوازی سیستەمەکە، لەگەڵ سەنتەرکردنی هەردوو ستوونەکە.

---

## پوختەی وەشانی v1.8.46 (Build 1325):
- **ڕێکخستنەوەی شوێن و دیزاینی فۆرمی تۆمارکردنی وێنە (`#car-form`) لە [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html) و [styles.css](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/styles.css):**
  1. **دوو ستوونی RTL بێ گۆڕینی ڕەنگ و فۆنت و دەق:** گواستنەوەی چوار خانەی زانیاری ئۆتۆمبێل (`ژمارەی ئۆتۆمبێل`، `بەش`، `پارێزگا یان شوێن`، `پشکنینی`) بۆ ستوونی لای ڕاست بە ڕیزبەندی ستوونی (ناونیشان لە ڕاست و خانە لە چەپ).
  2. **ستوونی چەپ بۆ کامێرا و بۆکسی وێنە و پاشەکەوت:** دانانی ناونیشانی کامێرا، باڕی GPS، دوگمەی کردنەوەی کامێرا، بۆکسی دیاریکراوی وێنە (`#scanner-picture-box`) و دوگمەی `داگرتن بۆ پاشەکەوت` لە ستوونی لای چەپ بۆ کەمترین سکڕۆڵ و دەرکەوتنی تەواوی ڕووکارەکە لە یەک شاشەدا.

---

## پوختەی وەشانی v1.8.44 (Build 1315):
- **چاککردنی تەواوی کێشەی کارنەکردنی پرنت و ئەپدەیتی خودکار لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [auto-updater.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/auto-updater.js)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [rdlc-report.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/rdlc-report.js) و [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html):**
  1. **چارەسەرکردنی قفڵبوونی پڕۆفایلی Edge لە کاتی چاپدا:** زیادکردنی `--user-data-dir` ی کاتی بۆ Edge Headless لە `/api/print-direct` تا کاتێک ئەپی سەرەکی کراوەیە بەبێ کێشە پەڕەی A4 دروست بکات.
  2. **سکوپی دروستی `$script:` لە PowerShell `PrintDocument`:** جێگیرکردنی `$script:img` و `$script:copiesToPrint` و `$script:currentPage` لەناو `add_PrintPage` بۆ ناردنی ٢ پەڕە (دەرچووە) یان ١ پەڕە (دەرنەچووە).
  3. **چاککردنی داونلۆدکردنی فایلی نوێ لە هەمان ئەپدەیتدا (`auto-updater.js`):** هەرکاتێک `auto-updater.js` نوێ دەبێتەوە، ڕاستەوخۆ فایلە زیادکراوە نوێیەکان (`rdlc-report.js`) لە هەمان هەنگاودا دادەبەزێنێت، لەگەڵ فۆڵباکی بارکردنی دینامیکی لە `app.js`.

---

## پوختەی وەشانی v1.8.43 (Build 1310):
- **فۆرمی سەربەخۆی RDLC و چاپی ڕاستەوخۆ بێ Print Dialog لە [rdlc-report.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/rdlc-report.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js)، [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js) و [auto-updater.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/auto-updater.js):**
  1. **مۆدیوڵ و فۆرمی سەربەخۆی RDLC:** لابردنی تەواوی `window.open` و جیاکردنەوەی هەموو تێمپلەیتەکانی RDLC بۆ [rdlc-report.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/rdlc-report.js) و کردنەوەیان لە فۆرمی تایبەتی `#rdlc-report-modal` بە `<iframe>` ی جیاکراوە.
  2. **چاپی ڕاستەوخۆ بێ دایالۆگ (`POST /api/print-direct`):** ئامادەکردنی پەڕەی A4 و ناردنی ڕاستەوخۆ بۆ پرنتەری سەرەکی ویندۆز بە `StandardPrintController` بێ هیچ پەنجەرە و دایالۆگێکی چاپ.
  3. **ڕاکێشانی ٢ پەڕە بۆ دەرچووە و ١ پەڕە بۆ دەرنەچووە:** دیاریکردنی خۆکاری ژمارەی پەڕەکان بەپێی ئەنجامی پشکنین.

---

## پوختەی وەشانی v1.8.42 (Build 1305):
- **هێنانەوەی پارێزگاکان لە خشتەی `parz` و پشتگیری تەواوی کیبۆردی `C4Kurd` لە هەموو فۆرمەکان لە [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js)، [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html) و [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js):**
  1. **ئێندپۆینتی `/api/parz-list`:** هێنانەوەی خانەی `par` لە `dbo.parz` بە ڕیزبەندی `ORDER BY id DESC` بۆ سەرجەم فۆرمەکان.
  2. **سەگێست (Suggest Combobox) لە هەموو فۆرمەکان:** گۆڕینی خانەی پارێزگا لە فۆرمی گەڕان (`#search-car-plet`) بۆ کۆمبۆبۆکسی سەگێست هاوتەریب لەگەڵ `#car-plet`، `#cd-plet` و `#df-CCC`.
  3. **پشتگیری تەواوی کیبۆردی کوردی سۆرانی (C4Kurd):** چارەسەرکردنی کێشەی IME/readOnly و هاوتاکردنی پیتەکانی C4Kurd (`هه‌ولێر`/`هەولێر`/`ههولێر`، `سلێمانى`/`سلێمانی`، `ك`/`ک`، `ى`/`ی`، `کەرکوک`/`کرکوک`).

---

## پوختەی وەشانی v1.8.41 (Build 1300):
- **ڕێکخستنەوەی فۆرمی «گەڕان لە تۆمارەکانی داتابەیس» و پاککردنەوەی ناوی تەیبڵ و داتابەیس بۆ ئاسایش لە [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html)، [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js) و [server.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/server.js):**
  1. **سەنتەرکردنی سەردێڕی فۆرمی گەڕان:** لەیبڵی «گەڕان لە تۆمارەکانی داتابەیس» خرایە سەنتەری فۆرمەکە.
  2. **گۆڕینی لەیبڵی ڕێنمایی و خستنە لای ڕاست:** گۆڕدرا بۆ «بۆ دۆزینەوەی سوار ڕەوی تۆمار کراو تکایە (ژمارەی ئۆتۆمبێل + پارێزگا + بەش) هەڵبژێرە پاشان گەڕان بکە» لە لای ڕاستی فۆرمەکە.
  3. **لابردنی لەیبڵە ئینگلیزییەکان:** لابردنی `(Province / Plet)` و `(Category / Bash)` لە فۆرمی گەڕان.
  4. **لابردنی ناوی تەیبڵ و داتابەیس لە هەموو فۆرم و مەسج بۆکسەکان:** سڕینەوەی ناوی تەیبڵ و داتابەیس (`CAR_`, `Tbl_User`, `image_user`, `image_coart`, `RR`, `VA`, `AZ`, `pic`) لە سەرجەم لەیبڵ، دوگمە، خشتە، باج و ئاگادارکردنەوەکان لەبەر باری سیکیوریتی.

---

## پوختەی وەشانی v1.8.40 (Build 1295):
- **چاکسازی ڕووکاری پەناڵی سووری کاتەکانی دەوام (`#working-hours-red-modal`) لە [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js):**
  1. **لابردنی لەیبڵی `کاتی ئینتەرنێت:`:** تەنها کاتژمێرە زیندووەکە (`🕒 HH:MM:SS`) دەردەکەوێت و دوگمەی پشکنین کرایە `🔄 پشکنینی دووبارە`.
  2. **گۆڕینی دوگمەی چوونەژوورەوەی ئەدمین بۆ `🚪 دەرچوون لە سیستەم`:** بەرنامەکە دادەخات (Capacitor `exitApp`, Electron `quit`, `window.close()`, و پەڕەی داخستنی سەلامەت)، لەگەڵ هێشتنەوەی ڕێگەی نهێنی بۆ ئەدمین (`Ctrl+Shift+A` یان ٣ کلیک لەسەر ئایکۆنی سەرەوە).
  3. **ڕاستکردنەوەی ئاراستەی کاتژمێرەکان لە لەیبڵی خشتەی دەوام:** بە بەکارهێنانی `direction: rtl; unicode-bidi: isolate;` هەردوو کاتی `08:00 – 14:00` و `08:00 – 15:00` بە شێوەی دروستی ڕاست-بۆ-چەپ (`08:00` لە ڕاستەوە و `14:00`/`15:00` لە چەپەوە) نیشان دەدرێن.

---

## پوختەی وەشانی v1.8.39 (Build 1290):
- **چاککردنی `auto-updater.js` بۆ نەهێشتنی دواکەوتنی کاشی GitHub CDN (`raw.githubusercontent.com`) و زیادکردنی فۆنتی `Barcode 39`:**
  1. زیادکردنی فۆنتی `LibreBarcode39Text-Regular.ttf` (بۆ `public/fonts/` و `android-system/`) بۆ لیستی `FILES_TO_UPDATE`.
  2. وەرگرتنی کۆتا کۆمیت SHA لە `api.github.com` لە ڕێگەی `resolveLatestRawBaseUrl()` تا ئەپدەیتەر بەبێ چاوەڕوانی ٥ خولەکی کاشی `main` ڕاستەوخۆ کۆتا وەشان ببینێت و دایبەزێنێت.

---

## پوختەی وەشانی v1.8.38 (Build 1285):
- **فۆنتی `Barcode 39` و ڕێکخستنی پڕۆفیشناڵی سەرەوەی فۆڕمی «ئەنجام و وردەکاری ئۆتۆمبێل»:**
  1. **فۆنتی ڕاستەقینەی `Barcode 39` (`LibreBarcode39Text-Regular.ttf`):** دابەزاندنی فۆنتەکە بۆ `public/fonts/` و بەکارهێنانی لەسەر بارکۆد (`*barcode*`) بە قەبارەی گەورەی `2.75rem` و بە پاشبنەمای تاریکی گونجاو لەگەڵ ڕەنگی فۆڕمەکە (لە جیاتی سپی) و لە سەنتەری تەواودا (`grid-template-columns: 1fr auto 1fr`).
  2. **لابردنی لەیبڵەکانی سەرەوە:** لابردنی لەیبڵەکانی `بارکۆد`، `ناوی تاقیگە`، و `ناوی بەکارهێنەری تۆمارکردن` بۆ ئەوەی خانە سەرەکییەکانی فۆڕم بچنە سەرتر.
  3. **فیتکردن و ڕەنگکردنی خانەی تاقیگە و یوزەر:** فیتکردنی خۆکاری پانی هەردوو خانەکە لەگەڵ دەقەکانی ناویان (`fitHeaderMetaInputWidth`) و ڕەنگکردنی ناوی تاقیگە (`Charmoo`) بە **شین** و ناوی بەکارهێنەری تۆمارکردن بە **سوور** (لەگەڵ مانەوەیان بە `disabled`).

---

## پوختەی وەشانی v1.8.37 (Build 1280):
- **نیشاندانی بارکۆدی ڕاستەقینەی RDLC لە فۆڕمی «ئەنجام و وردەکاری ئۆتۆمبێل»:**
  1. **لابردنی دەقی `١٠ ژمارەی خۆکار`:** پەیس هۆڵدەرەکە بە تەواوی لابرا.
  2. **شێواز و فۆنتی بارکۆدی RDLC (`generateCode128Svg` + `.cd-barcode-text`):** هێڵەکانی Code 128 هاوشێوەی چاپ و دەقی `*barcode*` بە قەبارەی گەورەتر (`1.28rem`، ٣ قەبارە گەورەتر) نیشان دەدرێن لە ناو بۆکسێکی سپی لە سەنتەردا، بە دووری **٥ سم (`5cm`)** لە ناونیشانی «ئەنجام و وردەکاری ئۆتۆمبێل».
  3. **سەلامەتی ١٠٠٪ بۆ ئینسێرت/ئەپدەیت:** بەهای ڕەسەنی ١٠ ژمارەیی لە ناو `cd-barcode` پارێزراوە بۆ ناردن بۆ داتابەیس (`bar_`) بێ هیچ گۆڕانکاری یان کێشەیەک.

---

## پوختەی وەشانی v1.8.36 (Build 1275):
- **لابردنی تەواوەتی پەنجەرەی `Saved info` و هیستۆری ئۆتۆفیڵی وێبگەڕ لە هەموو فۆرمەکانی سیستەم:**
  1. زیادکردنی `autocomplete="off"` بۆ سەرجەم فۆڕمەکان (`<form>`) و خانەکان (`autocomplete="new-password"` بۆ پاسوۆرد) لە [index.html](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/index.html).
  2. جێبەجێکردنی `disableAllBrowserAutofill()` لە [app.js](file:///C:/Users/Nazha/.gemini/antigravity/scratch/image_-car/public/app.js) بە دانانی ناوی بێهاوتا بۆ هەر سیشنێک (`nf_*`), سیفەتەکانی `aria-autocomplete="none"`, `data-lpignore="true"`, `data-form-type="other"`، و پارێزەری `readonly` لە کاتی `focus` لەسەر کۆمپیوتەر تا وێبگەڕی Edge/Chrome بەهیچ شێوەیەک پەنجەرەی `Saved info / Undo autofill / Manage personal info` و ژمارەی هیستۆری پیشان نەدات، بەبێ کاریگەری لەسەر کیبۆردی مۆبایل/تابلێت و جوڵەی Enter-as-Tab.
- **ڕێکخستنەوەی دیزاینی فۆڕمی «ئەنجام و وردەکاری ئۆتۆمبێل»:**
  1. **خانەی بارکۆد (`cd-barcode`):** لەیبڵەکەی گۆڕدرا بۆ **`بارکۆد`** و گوازرایەوە تەنیشت ناونیشانی **«ئەنجام و وردەکاری ئۆتۆمبێل»** بە دووری **٢ سم (`2cm`)**.
  2. **ڕیزی چوارەم (RTL):** بە یەک ڕیز ڕێکخرا بەم پێکهاتەیە: **تێبینی** (`50` پیت) + **بەرواری پشکنین** (فیت لەگەڵ بەروار) + **بەسەرچوون** (فیت لەگەڵ بەروار) + **کیلۆمەتر** (`7` ژمارە، لەیبڵی `کیلۆمەتر`) + **ژمارەی قورس** (`8` ژمارە، لەیبڵی `ژمارەی قورس`).

---

## پوختەی وەشانی v1.8.35 (Build 1270):
- **قفڵکردنی سیستەم بە کاتژمێری ئینتەرنێت (`Asia/Baghdad`) بۆ یوزەرەکان (شەممە-پێنجشەممە، هەینی پشوو، ئەدمین کراوەیە):**
  1. **کاتژمێری ئینتەرنێت لە سێرڤەر (`server.js`):** هاوکاتکردنی خودکاری کاتی ئینتەرنێت لە سەرچاوە باوەڕپێکراوەکان (`google.com`, `cloudflare.com`, `worldtimeapi.org`, `timeapi.io`) لەسەر کاتی کوردستان/بەغدا (`Asia/Baghdad`) بەبێ پشتبەستن بە کاتژمێری ناوخۆیی ئامێر، لە ڕێگەی `/api/working-hours-status`.
  2. **خشتەی فەرمی دەوام:**
     - **هەینی:** پشووە و کار ناکات.
     - **شەممە + پێنجشەممە:** `08:00` بۆ `14:00`.
     - **یەکشەممە + دووشەممە + سێشەممە + چوارشەممە:** `08:00` بۆ `15:00`.
  3. **جیاکردنەوەی دەسەڵات (Admin Bypass):** هەژماری `Admin` بە تەواوی لەم قفڵە بەدەرە و ٢٤ کاتژمێر کراوەیە بۆ کۆنترۆڵکردن (تەنها لەسەر لۆگین دوگمەی `چوونەژوورەوەی ئەدمین` دەدرێت بۆ چوونەژوورەوەی ئەدمین؛ یوزەرە ئاساییەکان لە سێرڤەر و لە فۆڕمەکان بلۆک دەکرێن).
  4. **فۆڕمی سووری ئاگادارکردنەوە (`#working-hours-red-modal`):** لە هەرسێ فۆڕمی **لۆگین**، **زانیاری ئوتومبێل (`scanner`)**، و **ئەنجام و وردەکاری ئۆتۆمبێل (`car-details`)** بە هەمان دیزاینی پەناڵی سووری حجز پیشان دەدرێت بە پەیامی جیاواز بۆ پێش `08:00` («کاتی دەوامی فەرمی دەستی پێ نەکردووە...»)، دوای تەواوبوونی دەوام («کاتی دەوامی فەرمی کۆتایی هاتووە...»)، و ڕۆژی هەینی، لەگەڵ کاتژمێری زیندووی ئینتەرنێت.
  5. **پاراستنی تەواوی سێرڤەر:** هەروەها کواێرییەکانی `POST /api/login` و پاشەکەوتکردن/سڕینەوەی تۆمار (`POST/PUT /api/car-records`, `POST /api/defects-batch`, `POST /api/defects-delete`) لە سێرڤەرەوە بۆ یوزەرە نائەدمینەکان قفڵ دەکرێن.
- **ڕێکخستنی هونەری و سەنتەرکراوی فۆڕمی «زانیاری ئوتومبێل» (RTL + کەمترین سكرۆڵ):**
  1. **گواستنەوەی بەرواری پشکنین (`car-date_into`):** خرایە بەرامبەر لەیبڵی «زانیاری ئوتومبێل» لە ناو بۆکسێکی هاوسەنگدا بۆ کەمکردنەوەی بەرزی فۆڕم و نەهێشتنی سكرۆڵی زیادە.
  2. **یەک ڕیزی RTL سەنتەرکراو لە ڕاستەوە بۆ چەپ (`.scanner-row1-card`):** هەر چوار خانەکە لە یەک ڕیزدا و لە سەنتەر بە دیزاینی شوشەیی ڕێکخران: ژمارەی ئۆتۆمبێل (`8` پیت) ⬅️ بەش (`10` پیت) ⬅️ پارێزگا (`15–20` پیت) ⬅️ پشکنینی (`15` پیت).

---

## پوختەی وەشانی v1.8.34 (Build 1265):
- **گۆڕینی ناوی تاقیگە بۆ `Charmoo` و قفڵکردنی (Enabled = False) هەردوو خانەی تاقیگە و بەکارهێنەری تۆمارکردن:**
  1. **ناوی تاقیگە (`cd-labName`):** بەهای بنەڕەتی لە `تاقیگەی ناوەندی` گۆڕدرا بۆ **`Charmoo`** و کرایە `disabled` (`enabled = false`) لە فۆڕم، لە کاتی چوونەناوەوە، لە کاتی پاککردنەوەی فۆڕم (`clearCarDetailsAllFields`)، و لە فۆڵباکی `server.js` و `buildPhotoCaptionHtml`.
  2. **ناوی بەکارهێنەری تۆمارکردن (`cd-username`):** کرایە `disabled` (`enabled = false`) و بە شێوەی خۆکار ناوی بەکارهێنەری چووەژوورەوە وەردەگرێت بەبێ ئەوەی دەستکاری بکرێت.

---

## پوختەی وەشانی v1.8.33 (Build 1260):
- **سەنتەرکردنی زانیاری وێنە لە RDLC و ڕێکخستنی فۆڕمی گەڕان:**
  1. **سەنتەرکردنی هەردوو دێڕی زانیاری ژێر وێنەکە لە هەر سێ RDLC:** دەقی `کاتی وێنەگرتن / وێنەگر` و `شوێن / لۆکەیشن` لە `.car-photo-caption` کرانە `text-align: center;`.
  2. **گەڕانی ٣ مەرجی لە فۆڕمی گەڕان لە تۆمارەکانی داتابەیس:** ڤۆیدی گەڕان (`performDatabaseSearch`) خرایە سەر هەردوو خانەی پارێزگا (`search-car-plet`) و بەش (`search-car-bash`) و دوگمەی «گەڕان لە داتابەیس» بە مەرجی تەواوی `(ژمارەی ئۆتۆمبێل + پارێزگا + بەش)` لەگەڵ ستانداردکردنی پیتە کوردییەکان لە `/api/search`.
  3. **ڕێکخستنی هەموو خانە و دوگمەکان لە یەک ڕیزدا (RTL):** ژمارەی ئۆتۆمبێل (قەبارەی ١٠ پیت) + پارێزگا (قەبارەی ٣٠ پیت) + بەش (قەبارەی ٢٠ پیت) + دوگمەی گەڕان + دوگمەی پاککردنەوە لە یەک ڕیزدا ڕێکخران.
  4. **لادانی لەیبڵی ئینگلیزی:** دەقی `(Search Database Records)` لە سەردێڕی فۆڕمی گەڕان لابرا.

---

## پوختەی وەشانی v1.8.32 (Build 1255):
- **چاککردنی خوێندنەوەی زانیارییەکانی GPS، کات، بەروار و لۆکەیشن لەسەر وێنە و لەسەر ڕاپۆرتەکانی RDLC:**
  1. **گەورەکردنی فۆنتی سەر وێنەی ئۆتۆمبێل (`captureFrameWithGPS`):**
     - بەرزایی بەندی نووسینەکان زیادکرا بۆ `~21%` ـی وێنەکە بە فۆنتی گەورە و بۆڵد (`28px` بۆ ناوی شوێن و `20px` بۆ GPS و کات و بەروار) لەسەر پاشبنەمای تاریک تا لە کاتی چاپکردن لەسەر پەڕەی A4 بە تەواوی ڕوون بێت و بخوێندرێتەوە.
  2. **زیادکردنی بۆکسی تێکست و ڕوونکردنەوەی وێنە ڕاستەوخۆ لە ژێر وێنەکەوە لە هەر سێ RDLC (`buildPhotoCaptionHtml`):**
     - لە هەرسێ فۆڕماتی چاپی پسوولە (`دەرچووە`، `دەرنەچووە`، `دەرچووە + تێبینی`)، ڕاستەوخۆ لە ژێر چوارچێوەی وێنەکەوە خانەیەکی تێکست بە فۆنتی ڕوونی `7.4pt` زیادکراوە کە کاتی وێنەگرتن (`DD` / `date_into + time`)، ناوی وێنەگر (`uuser`) و شوێن/لۆکەیشن (`gps_info` / `bar_` / `lab_name`) پیشان دەدات.

---

## پوختەی وەشانی v1.8.31 (Build 1250):
- **باشترکردنی سێرڤەر و پاراستنی توانای هەڵگرتن بۆ `108 GB` و ٢٣ تاقیگە (بەبێ وەستاندنی یوزەرەکان):**
  1. **زیادکردنی ٣ ئیندێکسی Non-Clustered لەسەر خشتەی `dbo.CAR_`:**
     - `IX_CAR_id` لەسەر `(id DESC)` — بۆ خێراکردنی گەڕان بە ID و جێبەجێبوونی تریگەری `trg_CAR_AutoSync_From_AA` بەبێ سکانکردنی تەواوی خشتەکە.
     - `IX_CAR_date_into_id` لەسەر `(date_into DESC, id DESC)` — بۆ هێنانەوەی خێرای تۆمارەکانی ئەمڕۆ (`/api/car-records`) و `/api/find-car`.
     - `IX_CAR_carNo_id` لەسەر `(carNo, id DESC)` — بۆ خێراکردنی گەڕان بە ژمارەی ئۆتۆمبێل (`/api/search`).
     - هەروەها کواێرییەکانی `server.js` ڕێکخرانەوە (`date_into = ...` لەبری `CAST(date_into AS DATE)` و فیلتەری داینامیکی پارامێتەری لە `/api/search`) بۆ سوودوەرگرتنی تەواو لە ئیندێکسەکان.
  2. **پەستەنی زیرەکی وێنەی کامێرا لە `public/app.js` (`captureFrameWithGPS`):**
     - قەبارەی وێنە ڕێکخرا بۆ `1024×576` (ستانداردی 16:9) بە کوالێتی پەستەنی گونجاو (`0.68` و بە شێوەی خۆکار تا `0.58`/`0.50` ئەگەر زیاتر بێت لە `65 KB`) تا قەبارەی هەر وێنەیەک ببێتە **~`45–60 KB`** (کەمکردنەوەی نزیکەی ٦٠٪ ـی قەبارەی سێرڤەر لە داهاتوودا بەبێ تێکچوونی ڕوونی پلیت و نووسینی GPS).

---

## پوختەی وەشانی v1.8.30 (Build 1245):
- **زیادکردنی دوو ڤۆیدی سەرەکی لەسەر دوگمەی «پاشەکەوتکردن (نوێکردنەوەی زانیارییەکانی پشکنین)» (`PUT /api/car-records`):**
  1. **ڤۆیدی ١ — ناردنی ئۆتۆمبێلی دەرنەچوو بۆ خشتەی `dbo.AZ` لە داتابەیسی `Taqega`:**
     - ئەگەر خانەی «ئەنجامی پشکنین» یەکسان بوو بە **`دەرنەچووە`** یان **`دەرنەچووە+ تێبینی`** (بە پشکنینی `isFailedInspectionResult`)، داتای ڕیکۆردەکە لە ڕێگەی کلاسی `AzTableService` (`insertRecordDetailed`) دەنێردرێت بۆ خشتەی `dbo.AZ` لە داتابەیسی `Taqega` (`62.201.232.190`).
     - **ناوی تاقیگە لە `Name_`:** لە ئینسێرتەکەدا لە جیاتی ناوی هاوڵاتی، **ناوی تاقیگە** (`lab_name` لە فۆرمەکەوە) دەخرێتە ناو کۆڵۆمی `Name_`، لەگەڵ پڕکردنەوەی `Psulla`, `AA` (پشکنەر), `BB` (قورس), `DD = 'NO'`, `FF` (کیلۆمەتر) و سەرجەم فیڵدەکانی تر.
     - ڕێگری لە دووبارەبوونەوە کراوە بە پشکنینی پێشوەختە لە `dbo.AZ` و شوێنپێهەڵگرتنی `az_inserted` لە `dbo.CAR_`.
  2. **ڤۆیدی ٢ — ناردنی تەنها یەک جار بۆ خشتەی `dbo.VA` لە داتابەیسی `Taqega`:**
     - لە کاتی ئەپدەیتکردنەوەی زانیارییەکاندا، داتای ڕیکۆردەکە لە ڕێگەی `AzTableService.insertVaRecord()` دەنێردرێت بۆ خشتەی `dbo.VA` لە داتابەیسی `Taqega`.
     - **ڕێگری ١٠٠٪ لە دووبارەبوونەوە:** بە دوو چین پارێزگاری کراوە (١. کۆڵۆمی `va_inserted` و `va_id` لە خشتەی `dbo.CAR_`، ٢. پشکنینی `IF EXISTS` لە ناو `dbo.VA` پێش ئینسێرت)، بەمەش ئەگەر هەمان ڕیکۆرد چەندین جاری تر ئەپدەیت بکرێتەوە، **بەهیچ شێوەیەک دووبارە لە `VA` تۆمار ناکرێتەوە**.
     - **هاوتاکردنی تەواوی فیڵدەکان لەگەڵ ڕووکاری فۆرمەکە و ستراکچەری ڕاستەقینەی `dbo.VA`:**
       - `Name_` = ناوی شۆفێر/هاوڵاتی (`driver_name`)، `CC` = ناوی تاقیگە (`lab_name`)، `AA` = ناوی پشکنەر (`inspector_name`)، `BB` = قورس (`qurs`)، `DD` = `'OK'` یان `'NO'`، `EE` = نرخ بە ژمارەی تەواو (`price`)، `FF` = کیلۆمەتر (`km`)، `user_` = بەکارهێنەری تۆمارکردن (`user_reg`)، `Psulla` = `CAR_.id`، لەگەڵ قەبارەی وردی هەموو ستوونەکان (`mobile` تا ١١، `Car_group` تا ٥٠، `color` تا ٥٠، `adress` تا ٥٠، `Feull` تا ٢٠، `Model` و `celender` تا ٤).
  3. **چارەسەری دەرکەوتنی وێنەی ئۆتۆمبێل و کەموکوڕییەکان لە چاپی ڕاستەوخۆی دوای پاشەکەوتکردن:**
     - لە کاتی پرسیاری «ئایا دەتەوێت ئێستا پسوولەی پشکنین چاپ بکەیت؟» لە دوای دوگمەی پاشەکەوتکردن، پێش کردنەوەی ڕاپۆرتی RDLC ڕاستەوخۆ تۆمارەکە لە `/api/car-record` دەهێنرێتەوە بۆ وەرگرتنی وێنە (`pic`) و کەموکوڕییەکان (`defects`) لە تەیبڵی `CAR_` و `BB`.

---

## پوختەی وەشانی v1.8.29 (Build 1240):
- **چارەسەری بنەڕەتی گۆڕینی تاب بۆ ئینتەر (Enter-as-Tab) لە سەرجەم تێکست بۆکسەکان (Textboxes):**
  - **کێشەی سەرەکی بەکارهێنەر:** لە کۆمبۆبۆکسەکاندا گۆڕینی تاب بۆ ئینتەر کاری دەکرد بەڵام لە تێکست بۆکسە ئاساییەکان (وەک ژمارەی ئۆتۆمبێل، جۆری ئۆتۆمبێل، مۆدێل، شۆفێر، مۆبایل، شاسی، بستۆن، تێبینی، کیلۆمەتر، قورس، ناوی بەکارهێنەر و تێپەڕەوشە) مەرج بوو بە تاب بڕۆیتە خانەی تر و بە ئینتەر نەدەڕۆشت بەهۆی ئەوەی فۆڕمەکە سەبمیتی دەکرد.
  - **چارەسەری تەکنیکی پێشکەوتوو:**
    1. دانانی سیستەمی گوێگرتن لە کلیلی ئینتەر بە شێوازی **Capture Phase** لەسەر ئاستی بەڵگەنامە (`document.addEventListener('keydown', ..., true)`) بۆ پێشوەختە قفڵکردنی ناردنی فۆڕم لە لایەن وێبگەڕەوە لە پێش هەموو کردارێک.
    2. بەستنەوەی دەستبەجێ و ڕاستەوخۆی گوێگری کلیل (`bindEnterNavigationToAllInputs()`) بە شێوازی تایبەت بۆ هەموو تێکست بۆکس و خانەکان (`input`, `select`, `textarea`) لە کاتی بارکردن و گۆڕینی پەڕەکاندا.
    3. زیادکردنی `onsubmit="return false;"` بۆ فۆڕمە سەرەکییەکان بۆ ڕێگری ١٠٠٪ لە تێکچوونی ڕێڕەوی کارکردن.
    4. ڕێکخستنەوەی زنجیرەی تەواوی خانەکانی `cdFieldSequence` بە شێوازی تەواو پێکەوەبەستراو:
       (تاقیگە ⬅️ ناوی بەکارهێنەر ⬅️ ژمارەی ئۆتۆمبێل ⬅️ بەش ⬅️ پارێزگا ⬅️ پشکنین ⬅️ گرووپ ⬅️ جۆری ئۆتۆمبێل ⬅️ مۆدێل ⬅️ ناوی شۆفێر ⬅️ مۆبایل ⬅️ ناونیشان ⬅️ شاسی ⬅️ ڕەنگ ⬅️ گێڕ ⬅️ سوتەمەنی ⬅️ بستۆن ⬅️ نرخ ⬅️ ئەنجام ⬅️ تێبینی ⬅️ کیلۆمەتر ⬅️ قورس ⬅️ دوگمەی پاشەکەوتکردن).
    5. پاراستنی جوڵەی پێچەوانە بە **Shift + Enter** بۆ گەڕانەوە بۆ خانەی پێشوو.
    6. پشتگیری تەواوی فۆڕمی وێنەگرتن (Scanner)، فۆڕمی کەموکوڕییەکان (Defects)، و فۆڕمی چوونەژوورەوە (Login).

---

## پوختەی وەشانی v1.8.28 (Build 1235):
- **ڕێکخستنی ئاراستەی خانەکانی فۆڕمی گەڕان و داتاگرایدی ئەنجامەکان بەپێی داواکاری بەکارهێنەر:**
  1. **خانەکانی گەڕان (RTL - ڕاست بۆ چەپ):**
     - ڕیزبەندی خانەکانی گەڕان بە تەواوی ڕێکخران لە ڕاست بۆ چەپ بەم شێوازە:
       - یەکەم لە ڕاستەوە: **ژمارەی ئۆتۆمبێل (Car No)**
       - دووەم لە ناوەڕاست: **پارێزگا (Province / Plet)**
       - سێیەم لە چەپەوە: **بەش (Category / Bash)**
       - ئینجا دوگمەکانی **«گەڕان لە داتابەیس»** و **«پاککردنەوە»**.
  2. **داتاگراید ڤیوی ئەنجامەکان (LTR - چەپ بۆ ڕاست):**
     - ئاراستەی خشتەی ئەنجامەکان کرایە چەپ بۆ ڕاست (`dir="ltr"`).
     - **لادانی ستوونی زنجیرە:** ستوونی ناسێنەری زنجیرە (ID) بە تەواوی لابرا.
     - **زیادکردنی ستوونی ئەنجام (دەرچوو یان دەرنەچوو):** لە نێوان پشکنینی و چاپدا ستوونێکی نوێ دانرا بۆ پیشاندانی ئەنجامی پشکنین:
       - `✅ دەرچووە` بە باجی سەوزی مۆدێرن.
       - `❌ دەرنەچووە` بە باجی سووری جیاکەرەوە.
       - `⚠️ دەرچووە + تێبینی` بە باجی زەرد.
     - دوگمەی **🖨️ چاپ** لە کۆتایی ڕیزەکەدا بە تەواوی پارێزراوە بۆ دەرهێنان و چاپی بڕوانامەی RDLC.

---

## پوختەی وەشانی v1.8.27 (Build 1230):
- **نوێکردنەوەی تەواوەتی فۆڕمی گەڕان (Search Database Records) بۆ شێوازی داتاگراید هاوشێوەی تۆماری وێنەی کامێرا:**
  - **دیزاین و ڕووکاری خشتەی ئەنجامەکان:** خشتەی گەڕان بە تەواوی کرایە هاوشێوەی داتاگراید ڤیوی وێنەی تۆمارکراوەکان (کۆڵۆمەکان: زنجیرە، ژمارە، بەش، پارێزگا، بەروار، یوزەر، پشکنینی، چاپی ڕاپۆرت).
  - **گەڕان بەپێی سێ فیلتەری سەرەکی لە خشتەی `CAR_`:**
    1. **ژمارەی ئۆتۆمبێل (Car No):** دەتوانرێت بە ژمارەی تەواو یان بەشێک لە ژمارە و پیت بگەڕێت.
    2. **بەش (Bash):** هەڵبژاردنی بەشەکان (تایبەت، بار، كرێ، بیناسازی، میری، هتد).
    3. **پارێزگا (Province / Plet):** هەڵبژاردنی پارێزگاکان (سلێمانی، هەولێر، دهۆک، کەرکووک، هەڵەبجە، هتد).
  - **هێنانی داتا لە سەرجەم بەروارەکان بەبێ سنووردارکردن:** گەڕانەکە لەسەر تەواوی خشتەی `[image_coart].[dbo].[CAR_]` ئەنجام دەدرێت بۆ هەموو ڕۆژ و ساڵێک، نەوەک تەنها ئەمڕۆ.
  - **لادانی لۆدی خۆکار لە کاتی کردنەوەی فۆڕمەکە:** لە کاتی چوونە سەر فۆڕمی گەڕان، داتابەیس پڕ ناکرێتەوە بۆ ئەوەی هیچ قورسایی و وەستانێک دروست نەبێت؛ تەنها کاتێک بەکارهێنەر کلیک لە «گەڕان» دەکات یان ئینتەر لێدەدات ئەنجامەکان بە شێوەیەکی خێرا و کارا دەهێنرێن.
  - **دوگمەی چاپی ڕاپۆرتی RDLC بۆ هەر ڕیزێک:** لە هەر ڕیزێکی ئەنجامەکانی گەڕاندا دوگمەی مۆدێرنی 🖨️ چاپ هەیە، کە ڕاستەوخۆ بڕوانامە و ڕاپۆرتی فەرمی پشکنینی ئۆتۆمبێلەکە بە بارکۆد و کەموکوڕییەکانەوە چاپ دەکات.
  - **کاراکردنی فۆڕمی گەڕان بۆ هەموو بەکارهێنەران (All Users):** فۆڕمی گەڕان ئێستا لە بەشی سەرەوە بۆ سەرجەم بەکارهێنەران کراوەیە (`Admin`, `Data`, `User`) و لە هەموو ڕۆڵەکان دەسەڵاتی گەڕانیان پێدراوە.

---

## پوختەی وەشانی v1.8.26 (Build 1225):
- **کۆنتڕۆڵ و دەسەڵاتی بەکارهێنەران (User Permissions) لە خشتەی `[image_coart].[dbo].[Tbl_User]`:**
  - بەستنەوەی تەواوەتی سیستەمی چوونەژوورەوە و کۆنتڕۆڵی فۆرمەکان بە خشتەی `[image_coart].[dbo].[Tbl_User]` لەسەر هەمان سێرڤەر (`185.181.111.17`).
  - پۆلێنکردن و کارکردنی دەسەڵاتەکان:
    1. **ئەگەر `[Permission] = 'Data'` (یان `RR`):**
       - تەنها فۆڕمی **«ئەنجام و وردەکاری ئۆتۆمبێل»** + **«تۆمارکردنی کەموکوڕی ئۆتۆمبێل»** بۆ بەکارهێنەر دەکرێتەوە.
       - فۆڕمەکانی تری سیستم (تۆمارکردنی وێنە و زانیاری دەروازە، سێرڤەر، گەڕان، بەڕێوەبردنی بەکارهێنەران) بە تەواوی دەشاردرێنەوە و لەسەر ئاستی تابی ناڤیگەیشن و ڕووتەکان بلۆک دەکرێن.
       - لە کاتی چوونەژوورەوە ڕاستەوخۆ دەبرێتە سەر فۆڕمی «ئەنجام و وردەکاری ئۆتۆمبێل».
    2. **ئەگەر `[Permission] = 'User'`:**
       - تەنها فۆڕمی **«تۆمارکردنی وێنە و زانیاری ئۆتۆمبێل»** (Scanner) بۆ بەکارهێنەر دەکرێتەوە.
       - تەواوی فۆڕمەکانی تر (ئەنجام و وردەکاری، کەموکوڕی، ڕێکخستنی سێرڤەر، بەکارهێنەران و گەڕان) بە تەواوی دەشاردرێنەوە و ناتوانێت دەستی پێیان بگات.
       - لە کاتی چوونەژوورەوە ڕاستەوخۆ دەبرێتە سەر فۆڕمی «تۆمارکردنی وێنە و زانیاری».
    3. **ئەگەر `[Permission] = 'Admin'` (یان `MANAGER`):**
       - هەموو فۆڕم و بەشەکانی سیستم بۆ بەکارهێنەر کراوەن (تۆمارکردنی وێنە، کەموکوڕی، ئەنجام و وردەکاری، گەڕان، ڕێکخستنی سێرڤەر، دروستکردنی بەکارهێنەر، نوێکردنەوەی سیستم) و دەسەڵاتی تەواوەتی بەدەستە لە هەموو ڕوویەکەوە.
  - نوێکردنەوەی فۆڕمی بەڕێوەبردنی بەکارهێنەرانی ئەدمین بۆ هەڵبژاردنی هەرسێ دەسەڵاتەکە (`User`, `Data`, `Admin`) و پاشەکەوتکردنی ڕاستەوخۆ لە `[image_coart].[dbo].[Tbl_User]`.

---

## پوختەی وەشانی v1.8.25 (Build 1220):
- **چارەسەری بنەڕەتی گۆڕینی تاب (TAB) بۆ ئینتەر (ENTER) لە تەواوی فۆرمەکان:**
  - لە جیاتی دوگمەی تاب، ئێستا لێدانی دوگمەی **ئینتەر (ENTER)** لەسەر کیبۆرد و نەمپاد (Numpad) یەکسەر بەکارهێنەر دەباتە سەر خانەی داهاتوو بەپێی ڕیزبەندی لۆژیکی.
  - چاککردنی کۆمبۆبۆکس و لیستە هەڵبژاردنەکان (`custom-combobox`): پێشتر بەهۆی کراوەیی مینیوی هەڵبژاردن فوکەس گیردەبوو؛ ئێستا بە لێدانی ئینتەر بژاردەکە دادەنێت، مینیوەکە دادەخات و یەکسەر دەچێتە خانەی دواتر بەبێ هیچ وەستانێک.
  - ڕێکخستنی زنجیرەی ڕێگاکان بۆ تەواوی فۆرمەکانی سیستم:
    1. **فۆرمی ئەنجام و وردەکاری ئۆتۆمبێل (`car-details-form`):** لە ناوی بەکارهێنەر و تاقیگە تاوەکو ژمارە، بەش، پارێزگا، پشکنین، گرووپ، جۆر، مۆدێل، شۆفێر، مۆبایل، ناونیشان، شاسی، ڕەنگ، گێڕ، سوتەمەنی، بستۆن، نرخ، ئەنجام، تێبینی، کیلۆمەتر، قورس تا دەگاتە دوگمەی پاشەکەوتکردن.
    2. **فۆرمی وێنەگرتن (`car-form`):** لە ژمارەی ئۆتۆمبێل -> بەش -> پارێزگا -> پشکنینی -> کامێرا / تۆمارکردن.
    3. **فۆرمی کەموکوڕییەکان (`defects-form`):** لە ژمارە -> بەش -> پارێزگا -> پشکنین -> وەسڵ -> لێدانی کۆد (بە ئینتەر زیاد دەبێت) -> دەقی کەموکوڕی -> پاشەکەوتکردن.
    4. **فۆرمی چوونەژوورەوە (`login-form`):** ناوی بەکارهێنەر -> وشەی نهێنی -> چوونەژوورەوە.
  - زیادکردنی تایبەتمەندی **شیفت + ئینتەر (Shift + Enter)** بۆ گەڕانەوە بۆ خانەی پێشوو (هاوشێوەی Shift + Tab).

---

## پوختەی وەشانی v1.8.24 (Build 1215):
- **جێگیرکردنی ناوی بەکارهێنەری تۆمارکردنی وردەکاری (`user_reg`) لەسەر چاپ و ئاردی ئێل سی:**
  - لە فۆرمی «ئەنجام و وردەکاری ئۆتۆمبێل»، ناوی ئەو بەکارهێنەرەی وردەکارییەکان و ئەنجامی پشکنین پڕ دەکاتەوە (`user_reg`) جێگیرکرا بۆ چاپکردن لە ژێر بارکۆد، لە جێگەی یوزەری وێنەگرتنی دەروازە (`uuser`).
  - ڕێگری کرا لەوەی `uuser`ی کامێراوان خانەی ناوی کارمەند (`cd-username`) بشێوێنێت لە کاتی گەڕاندا.
  - لە کاتی پاشەکەوتکردنی وێنەی کامێرا لە بەشی سێرڤەر (`server.js`)، ڕێگری کرا لەوەی `cleanUserReg` بە فۆڵت ناوی وێنەگر وەربگرێت ئەگەر نەبوو.
  - لە هەر سێ ڕاپۆرتی پسوولەی چاپ (`printPassedInspectionCertificate`، `printFailedInspectionCertificate`، `printTemporaryPassedCertificate`)، بەهای `user_reg` لەسەر پەڕە چاپ دەکرێت لە ژێر هێڵی بارکۆد لە شوێنی مێژوو و کات.

---

## پوختەی وەشانی v1.8.23 (Build 1210):
- **گەورەکردنی فۆنتی فووتەر بە ٢ پلە:** فۆنتی دەقی یاسایی بوو بە 8.5pt و هێڵی پەیوەندی بوو بە 9.2pt بە ڕێکخستنی ورد کە لە لاکانەوە دەرنەچێت و نەچێتە پەڕەی دووەم.
- **هێنانە خوارەوەی وێنەی ئۆتۆمبێل بە ٣ سم:** دانانی بۆشایی 30mm لە سەرەوەی وێنەکە.
- **لابردنی بۆردەری خانەی خوار مەرجەکانی توندوتۆڵی:** لابردنی بۆردەری خانەی دووەمی مەرجەکانی توندوتۆڵی و شاردنەوەی لە کاتی نەبوونی تێبینیدا.

---

## پوختەی وەشانی v1.8.22 (Build 1205):
- **زیادکردنی ڤۆیدی هێنانەوەی زانیارییەکانی تر لە داتابەیسی گشتی (T_2023.dbo.RR):**
  - لە فۆرمی ئەنجام و وردەکاری ئۆتۆمبێل پاش دڵنیاییدان لەسەر تۆماربوونی وێنە لە خشتەی `CAR_`، پەیوەندی بە خشتەی `[T_2023].[dbo].[RR]` دەکرێت.
  - هێنانەوە بە مەرجی یەکسانی: `(ژمارەی ئۆتۆمبێل + پارێزگا + بەش)` لەگەڵ پشتگیری پیتی کوردی/عەرەبی.
  - پڕکردنەوەی خودکاری خانەکانی: `SashiNo` (شاسی)، `CarClass` (جۆری ئۆتۆمبێل)، `CelenderNo` (بستۆن)، `Color` (ڕەنگ)، `fuelType` (سوتەمەنی)، `GroupCar` (گرووپی ئۆتۆمبێل)، `CarModul` (مۆدێل) و دروستکردنی بارکۆد.

---

## ١. پوختەی داواکارییە سەرەکییەکانی بەکارهێنەر لەم وتووێژەدا:

1. **چاپکردنی دووەم بۆ ئۆتۆمبێلی دەرنەچووە (Failed Inspection RDLC):**
   - ڕاکێشانی داتای کەموکوڕییەکان لە خشتەی کەموکوڕییەکان (`BB`) بە مەرجی یەکسانی: `(ژمارەی ئۆتۆمبێل + پارێزگا + بەش + بەروار)`.
   - دەرکەوتنی پسوولەی دەرنەچووە بە دیزاینی هاوشێوەی فایلی RDLC بە خشتەی سوور.

2. **پاککردنەوەی کەوانەکان لە بارکۆد و تێکستەکان:**
   - لابردنی هەموو کەوانەکانی `[` و `]` لە سەردێڕ و دەستەواژەکانی وەک `[یەکەم]` و `[دەرنەچووە]`.
   - بەتاڵکردنەوەی تەواوی خانەکان دوای پاشەکەوتکردن و تەواوبوونی چاپ.

3. **چاپکردنی سێیەم بۆ ژمارەی کاتی و دەرچووە بە تێبینی (Temporary Plates & Passed with Notes):**
   - ڕاکێشانی خشتەی سەوزی سەرنج و تێبینییەکان لەگەڵ دەستەواژەی `جۆری پاشگری بارهەڵگر` و بۆکسی تێبینییەکان.
   - دابەشکردنی چاپ بەپێی ئەنجام بۆ سێ دیزاینی سەربەخۆ:
     - `دەرچووە` -> چاپی یەکەم (خشتەی پشکنین بەبێ کەموکوڕی)
     - `دەرنەچووە` -> چاپی دووەم (خشتەی کەموکوڕییەکان بە مەرجی ٤ قۆناغ لەگەڵ وێنە)
     - `دەرچووە + تێبینی` (ژمارەی کاتی) -> چاپی سێیەم (خشتەی سەوزی سەرنج و تێبینی لەگەڵ جۆری پاشگری بارهەڵگر)

4. **ڕێکخستنی کاتی چاپکردن بە کاتی ناوخۆیی (Local Timezone UTC+3):**
   - کاتی کۆمپیوتەری ناوخۆیی (عێراق/کوردستان) جێگیرکرا لە جێگەی کاتی جیهانی UTC، بەمەش کاتی چاپکردن هاوتای کاتژمێری ئامێرەکە دەبێت.

5. **پشکنینی پێشوەختەی ئۆتۆمبێلە ڕاگیراوەکان لە تاقیگەکانی تر (`AZ`):**
   - گەڕان لە تۆماری دەرەکی پێش تۆمارکردن، ئەگەر ئۆتۆمبێلێک لە تاقیگەیەکی تر کێشەی سوارڕەویی هەبووبێت، شاشەکە تەواو سوور دەبێت و بە تەواوی ڕادەوەستێت.
   - مەرجدارکردنی ئەم پشکنینە بە هەر سێ مەرجی **(ژمارەی ئۆتۆمبێل + بەش + پارێزگا)** و خستنەسەری ڕاستەوخۆ لەسەر خانەی **پارێزگا**، بۆ ئەوەی بەتەنها ژمارە قفڵ نەبێت بەهۆی جیاوازی پارێزگاکان و بەشەکان.

6. **خستنەسەری گەڕانی سەرەکی لەسەر خانەی (پشکنینی):**
   - گەڕان لە تۆماری سەرەکی بە **٥ مەرجی تەواو:** `(ژمارەی ئۆتۆمبێل + بەش + پارێزگا + پشکنینی + بەرواری ئەمڕۆ)`.
   - جیاکردنەوەی تەواوی هەوڵەکانی پشکنین (یەکەم، دووەم، سێیەم) بەبێ تێکەڵاوبوونی داتاکان لە کاتی نووسینی ژمارەی ئۆتۆمبێل.

7. **ئاسایش و سڕینەوەی ناوی خشتە و داتابەیسەکان:**
   - سڕینەوەی باجی وەشانی v1.5.6 لە فۆرمی وێنەگرتن.
   - پاککردنەوەی هەموو ناوی خشتە ناوخۆییەکان (`CAR_`, `BB`, `AZ`, `AA`) لە لەیبڵ، دوگمە، ئەلێرت و مەسج بۆکسەکان لەبەر ڕێوشوێنی ئاسایش.

8. **گواستنەوە بۆ سێرڤەری دووەم (185.181.111.17) و هاوتاکردنی خشتەی CAR_ و داتابەیسی (image_coart):**
   - بەستنەوەی سەرجەم فایلەکانی ڕێکخستنی سیستەم بە سێرڤەری دووەم بە بەکارهێنەری `ASA` لەسەر داتابەیسی `image_coart`.
   - پشتڕاستکردنەوە و زیادکردنی سەرجەم فیڵدە پێشکەوتووەکانی `dbo.CAR_` (`car_type`, `Car_group`, `Model`, `qamara`, `driver_name`, `mobile`, `address`, `chassis`, `color`, `gear`, `fuel`, `pistons`, `inspector_name`, `price`, `result`, `expire_date`, `lab_name`, `bar_`, `N_pshknin`) لەگەڵ ستوونی کاتی وێنەگرتن `DD`.
   - جێگیرکردنی هەژماری سەرەکی ئەدمین (`admin`) لەناو خشتەی بەکارهێنەران (`dbo.image_user`).

9. **سیستەمی دوولایەنەی داتابەیس (Dual-Connection) و کلاسی تایبەت بۆ خشتەی AZ لەسەر 62.201.232.190:**
   - لەسەر داوای بەکارهێنەر، خشتەی `dbo.AZ` (ئۆتۆمبێلە ڕاگیراوەکان و پشکنینی حجز لە تاقیگەکانی تر) گەڕێندرایەوە بۆ سێرڤەری یەکەم (`62.201.232.190 / Taqega`) بە هەمیشەیی بە کلاسی تایبەتی `AzTableService` بە کەنێکشن پولی سەربەخۆ، چونکە بەردەوام داتای بۆ دەنێردرێت و داتای لێ دەخوێندرێتەوە.
   - سێرڤەری سەرەکی پڕۆگرام لەسەر سێرڤەری دووەم (`185.181.111.17 / image_coart`) بە تەواوی ئۆپەراسیۆنەکانی `CAR_`، وێنەکان، بەکارهێنەران، و داتاکان بەڕێوەدەبات.
   - دابینکردنی ئیندیپۆینتەکانی `/api/az-records` (بۆ ناردن و خوێندنەوە) و پشکنینی ۳ مەرجی لە `/api/check-az` بە هەردوو پیتی کوردی و عەرەبی.

10. **زیادکردنی ۴ فیڵدی نوێ لە خشتەی CAR_ (سێرڤەری 185.181.111.17 / image_coart):**
   - ناوی بەکارهێنەری تۆمارکردن (`user_reg` - ۳۰ پیت، جیاواز لە بەکارهێنەری وێنەگری `uuser`).
   - کاتی تۆمارکردن (`time_reg` / `time_into` - کاتژمێری تۆمارکردن بە کاتی ناوخۆیی).
   - کیلۆمەتری ئۆتۆمبێل (`km` - ۷ ژمارە).
   - ژمارەی قورس (`qurs` - ۱۰ ژمارە).
   - پێکبەستنەوە لەگەڵ فۆرمی کارتی ئۆتۆمبێل، نوێکردنەوە، پاشەکەوتکردن، و کواێرییەکان.

11. **جێبەجێکردنی ۷ داواکارییەکەی فۆرم و چاپی RDLC و جوڵەی ئینتەر (v1.8.19):**
   - **ناوی بەکارهێنەر (`user_reg`):** هەر ناوێک لەسەر فۆرمەکە بوو لە `#cd-username` ڕاستەوخۆ بنێردرێت بۆ فیڵدی `user_reg` (تا ۳۰ پیت) بە مەبەستی ڕێکخستنی پیرمیشن لە داهاتوودا.
   - **ژمارەی قورس (`qurs`):** دروستکردنی خانەی تایبەت لە فۆرمەکە بە مەرجی ۱۰ ژمارەیی (`maxlength="10"`، تەنها ژمارە).
   - **کیلۆمەتر (`km`):** دروستکردنی خانەی تایبەت لە فۆرمەکە بە مەرجی ۷ ژمارەیی (`maxlength="7"`، تەنها ژمارە).
   - **کاتی خۆکار (`time_reg`):** لابردنی خانەی نوسینی کات لە فۆرمەکە و تۆمارکردنی کاتژمێری ناوخۆیی بە شێوازی ئۆتۆماتیکی لە فیڵدی `time_reg` و `time_into`.
   - **تایبەتکردنی خانەکانی RDLC (هەر سێ فۆڕماتی چاپ):** تەنها گۆڕانکاری لە خانەی (کیلۆمەتر `km`، قورس `qurs`) لە خشتەی تایبەتمەندییەکان، و دانانی (ناوی یوزەر `user_reg`، کات `time_reg`) ڕاستەوخۆ لە خوار بارکۆدەکە.
   - **گۆڕینی کلیلی تاب بە ئینتەر (Enter-as-Tab Navigation):** چالاککردنی تەواوەتی جوڵەی نێوان خانەکان بە کلیلی `Enter` بە شێوازی سەرتاسەری و پارێزراو لە فۆڕمەکان و کۆمبۆبۆکسەکاندا بەبێ دروستبوونی کێشەی سەبمیت.
   - **لابردنی بۆردەری دەوری بەڕێوەبەر لە چاپدا:** لە هەر سێ چاپی RDLC بۆردەری دەوری `(بەڕێوەبەر / هێمن هۆشیار كریم)` بە تەواوی لادرا (`border: none`).

12. **ڕێکخستنەوەی فوودەری RDLC و جێگیرکردنی یەک پەڕەی A4 (v1.8.20):**
   - هێنانی تەواوی پێکهاتەی وێنەی داواکراو بۆ فوودەر لە هەر سێ تێمپلەیتی پسوولەکە: (بۆکسی بەڕێوەبەر بە چوارچێوە لە لای چەپ، هێڵی سەرەوە، دەقی تێبینی یاسایی، هێڵی خوارەوە، و زانیاری پەیوەندی و ئیمەیل).
   - جیاکردنەوەی بەڕێوەبەر لە ستوونی وێنەی ئۆتۆمبێل و دابەزاندنی بەرزی بەشی ناوەڕاست بۆ کەمکردنەوەی زیاتر لە ٤٠ ملم بەرزی.
   - گەرەنتی ١٠٠٪ کە چاپ بە هیچ شێوەیەک دەرناچێت بۆ پەڕەی دووەم (`page-break-after: avoid !important;`, `overflow: hidden !important;`, بەرزی دیاریکراوی 288mm).

13. **بەرزکردنەوەی فووتەر، لابردنی بۆردەر و بۆشایی واژوو (v1.8.21):**
   - بەرزکردنەوەی فووتەر بە ۲ سم لە بنی پەڕەی A4 (`height: 268mm`, `margin-bottom: 20mm`) بۆ ڕێگریکردن لە چوونی بۆ بناری نائاسایی پەڕە.
   - لابردنی تەواوەتی چوارچێوەی بەڕێوەبەر (`border: none; background: transparent;`) و زیادکردنی فۆنتەکەی بە دوو پلە بۆ `11.5pt` بە شێوازی Bold.
   - بەرزکردنەوەی ناوی بەڕێوەبەر بە ۲ سم (20mm) لە سەرووی هێڵی فووتەر بۆ دروستکردنی بۆشایی پێویست بۆ واژوو لە هەر سێ تێمپلەیتی پسوولەکە.

---

## ٢. زنجیرەی وەشانەکان و کارە تەکنیکییەکان:

| وەشان | بونیات (Build) | پوختەی کارەکان |
|---|---|---|
| **v1.8.9** | 1140 | زیادکردنی دیزاینی چاپی سێیەمی پسوولە (ژمارەی کاتی / دەرچووە + تێبینی) بە خشتەی سەوز و جۆری پاشگری بارهەڵگر |
| **v1.8.10** | 1145 | چارەسەری جیاوازی کات و بەرواری چاپ بە کاتی ناوخۆیی (UTC+3) لەبری کاتی جیهانی UTC |
| **v1.8.11** | 1150 | گەڕانی ٥ مەرجی تەواو، بەستنەوەی دەستبەجێی تێکست چەینج لەسەر پشکنینی و بەتاڵکردنەوەی تەواوی خانەکان دوای پاشەکەوتکردن |
| **v1.8.12** | 1155 | پشکنینی ئۆتۆمبێلە کێشەدارەکانی تاقیگەکانی تر، شاشەی سووری ئاگاداری و قەدەغەکردنی تۆمارکردن |
| **v1.8.13** | 1160 | مەرجدارکردنی پشکنینی تاقیگەکانی تر بە ۳ مەرجی (ژمارە + بەش + پارێزگا) لەسەر خانەی پارێزگا |
| **v1.8.14** | 1165 | خستنەسەری گەڕانی تۆماری سەرەکی بە تایبەتی لەسەر خانەی (پشکنینی) بە ٥ مەرجی تەواو |
| **v1.8.15** | 1170 | لادانی باجی v1.5.6 لە فۆرم و پاککردنەوەی تەواوی ناوی خشتە و داتابەیسەکان لە ڕووکاری بەکارهێنەر لەبەر ئاسایش |
| **v1.8.16** | 1175 | گواستنەوەی تەواوی سیستم بۆ سێرڤەری دووەم (185.181.111.17 / image_coart)، زیادکردنی فیڵدەکان و ستوونی DD لە CAR_، گواستنەوەی ۳۱,۸۰۱ تۆماری AZ و جێگیرکردنی ئەدمین |
| **v1.8.17** | 1180 | پێکهاتەی داتابەیسی دوولایەنە (Dual-Connection)، کلاسی تایبەتی هەمیشەیی خشتەی AZ لەسەر 62.201.232.190 و هاوتاکردنی گشتگیر |
| **v1.8.18** | 1185 | زیادکردنی ۴ فیڵدی نوێ (user_reg, time_reg, km, qurs) لە CAR_ لەسەر 185.181.111.17 و نوێکردنەوەی UI |
| **v1.8.19** | 1190 | جێبەجێکردنی ۷ مەرجەکە: فۆرم، قورس، کیلۆمەتر، کاتی خۆکار، یوزەر و کاتی خوار بارکۆد، لابردنی بۆردەری بەڕێوەبەر، و تاب بە ئینتەر |
| **v1.8.20** | 1195 | جێگیرکردنی فوودەری داواکراو لە وێنەی هاوپێچکراو لەسەر هەرسێ چاپی RDLC و پاراستنی چاپ لەسەر یەک پەڕەی تەواوی A4 بەبێ دوو پەڕە |
| **v1.8.21** | 1200 | بەرزکردنەوەی فووتەر بە دوو سم لە بنی پەڕە، بەرزکردنەوەی بەڕێوەبەر بە دوو سم لە سەرووی هێڵەکە، لابردنی بۆردەر و گەورەکردنی فۆنت بۆ 11.5pt |
| **v1.8.22** | 1205 | هێنانەوەی زانیاری تر لە داتابەیسی گشتی (T_2023.dbo.RR) بە مەرجی یەکسانی (ژمارە + بەش + پارێزگا) |
| **v1.8.23** | 1210 | گەورەکردنی فۆنتی فووتەر بە ٢ پلە، هێنانە خوارەوەی وێنەی ئۆتۆمبێل بە ٣ سم، و لابردنی بۆردەری مەرجەکان |
| **v1.8.24** | 1215 | جێگیرکردنی ناوی بەکارهێنەری تۆمارکردن (user_reg) لەسەر چاپ لە ژێر بارکۆد |
| **v1.8.25** | 1220 | دەستپێکی گۆڕینی تاب بۆ ئینتەر لە فۆڕمەکان و کۆمبۆبۆکسەکان |
| **v1.8.26** | 1225 | کۆنتڕۆڵ و دەسەڵاتی بەکارهێنەران لە Tbl_User (Admin, Data, User) |
| **v1.8.27** | 1230 | نوێکردنەوەی تەواوەتی فۆڕمی گەڕان بۆ شێوازی داتاگراید هاوشێوەی تۆماری وێنە بە ٣ فیلتەری سەرەکی |
| **v1.8.28** | 1235 | ڕێکخستنی خانەکانی گەڕان بە RTL و داتاگراید بە LTR لەگەڵ ستوونی ئەنجام (دەرچوو/دەرنەچوو) بە باجی ڕەنگاوڕەنگ |
| **v1.8.29** | 1240 | چارەسەری بنەڕەتی گۆڕینی تاب بۆ ئینتەر (Enter-as-Tab) لە سەرجەم تێکست بۆکسەکان (Textboxes) لە تەواوی فۆڕمەکان و قفڵکردنی ناردنی خودکاری فۆڕم و جوڵەی نەرم بە پێش و پاش (Enter / Shift+Enter) |
| **v1.8.30** | 1245 | زیادکردنی دوو ڤۆید لەسەر دوگمەی پاشەکەوتکردن/نوێکردنەوە: ١) ناردنی ئۆتۆمبێلی دەرنەچوو بۆ خشتەی AZ بە ناوی تاقیگە لە Name_، ٢) ناردنی تەنها یەک جاری ڕیکۆرد بۆ خشتەی VA لە داتابەیسی Taqega بەبێ دووبارەبوونەوە و بە هاوتاکردنی تەواوی فیڵدەکان |
| **v1.8.31** | 1250 | زیادکردنی ٣ ئیندێکسی سەلامەت لەسەر خشتەی CAR_ (`IX_CAR_id`, `IX_CAR_date_into_id`, `IX_CAR_carNo_id`)، باشترکردنی کواێرییەکان بۆ Index Seek، و پەستەنی زیرەکی وێنە بۆ `1024×576` (~45-60 KB) |
| **v1.8.32** | 1255 | گەورەکردنی فۆنتی GPS و کات و لۆکەیشن لەسەر وێنەی ئۆتۆمبێل بۆ چاپ + زیادکردنی بۆکسی تێکست و ڕوونکردنەوەی وێنە لە ژێر وێنەکەوە لە هەر سێ ڕاپۆرتی RDLC |
| **v1.8.33** | 1260 | سەنتەرکردنی زانیاری ژێر وێنەی RDLC، ڕێکخستنی فۆڕمی گەڕان لە یەک ڕیزدا (١٠/٣٠/٢٠ پیت) بە ٣ مەرج، و لادانی لەیبڵی Search Database Records |
| **v1.8.34** | 1265 | گۆڕینی ناوی تاقیگە بۆ `Charmoo` و قفڵکردنی (`disabled`) هەردوو خانەی ناوی تاقیگە و ناوی بەکارهێنەری تۆمارکردن |
| **v1.8.35** | 1270 | قفڵکردنی سیستەم بە کاتژمێری ئینتەرنێت (`Asia/Baghdad`) بۆ یوزەرەکان لە لۆگین و سکانەر و وردەکاری بە پەناڵی سوور، و کراوەبوونی تەواو بۆ ئەدمین |
| **v1.8.36** | 1275 | لابردنی تەواوەتی پەنجەرەی `Saved info` و ئۆتۆفیڵی وێبگەڕ لە هەموو فۆرمەکانی سیستەم (`disableAllBrowserAutofill`) |
| **v1.8.37** | 1280 | نیشاندانی بارکۆدی Code 128 هاوشێوەی RDLC بە ٣ قەبارە گەورەتر لە سەنتەر و بە دووری ٥ سم لە ناونیشان بەبێ دەقی ناوخۆیی و بە پاراستنی تەواوی `bar_` |
| **v1.8.38** | 1285 | فۆنتی `Barcode 39` بە پاشبنەمای تاریک لە سەنتەردا، لابردنی لەیبڵەکانی سەرەوە، و فیتکردن و ڕەنگکردنی خانەی تاقیگە (شین) و بەکارهێنەر (سوور) |
| **v1.8.39** | 1290 | چاککردنی `auto-updater.js` بۆ لادانی کاشی CDN لە ڕێگەی Commit SHA و زیادکردنی فۆنتی `Barcode 39` بۆ لیستی ئەپدەیت |
| **v1.8.40** | 1295 | پاککردنەوەی پەناڵی سووری دەوام: تەنها کاتژمێر بێ لەیبڵی کاتی ئینتەرنێت، دوگمەی «دەرچوون لە سیستەم»، و ڕاستکردنەوەی ئاراستەی کاتژمێرەکان بە RTL |

---

## ٣. بنەما تەلارسازییەکانی پڕۆژە (Architecture Guardrails):

1. **یاسای یەکدەنگی سێ پێکهاتەکە (Tri-Directory Sync):**
   - هەر گۆڕانکارییەک دەکرێت، دەبێت لە سێ شوێنەکە بە تەواوی وەک یەک هاوکات بێت:
     1. پەڕگەکانی کارکردن: `server.js`, `public/app.js`, `public/index.html`, `public/config.js`
     2. پەڕگەکانی پاکێجی دابەشکردن: `dist-package/`
     3. پەڕگەکانی ئەندرۆید: `android-system/www/`
2. **سەلامەتی گیت و تاگەکان:**
   - دوای هەموو هەنگاوێک بە سەرکەوتوویی تێست دەکرێت و تاگی فەرمی لە گیت لێدەدرێت و دەنێردرێت بۆ گیت هاب بە `git push origin main --tags`.
3. **ئاسایشی داتابەیس و پشکنین:**
   - کواێرییەکان بە پارامێتەری پارێزراو کار دەکەن.
   - مەرجەکانی یەکسانی بە ستانداردکردنی پیتە کوردییەکان (`ی/ى`، `ک/ك`، `ە/ة`) ئەنجام دەدرێن.
