package com.carmanagement.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri pendingCameraUri;
    private PermissionRequest pendingWebPermissionRequest;
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int PERMISSION_REQUEST_CODE = 2001;
    private static final String PREFS_NAME = "car_mgmt_prefs";
    private static final String KEY_LIVE_SERVER_URL = "live_server_url";
    private static final Set<String> LIVE_OTA_PATHS = new HashSet<>(Arrays.asList(
        "/index.html", "/app.js", "/rdlc-report.js", "/styles.css"
    ));
    private volatile boolean otaVersionChecked = false;
    private volatile boolean allowLiveOtaForSession = false;
    private volatile int cachedBundledBuild = -1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Request All Required Runtime Permissions for Camera, Storage, and GPS Location
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            List<String> permissions = new ArrayList<>();
            permissions.add(Manifest.permission.CAMERA);
            permissions.add(Manifest.permission.ACCESS_FINE_LOCATION);
            permissions.add(Manifest.permission.ACCESS_COARSE_LOCATION);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                permissions.add(Manifest.permission.READ_MEDIA_IMAGES);
            } else {
                permissions.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                permissions.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }

            List<String> needed = new ArrayList<>();
            for (String p : permissions) {
                if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(p);
                }
            }
            if (!needed.isEmpty()) {
                requestPermissions(needed.toArray(new String[0]), PERMISSION_REQUEST_CODE);
            }
        }

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public boolean isLocationEnabled() {
                try {
                    LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
                    return lm != null && (lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER));
                } catch (Exception e) {
                    return false;
                }
            }

            @JavascriptInterface
            public void openLocationSettings() {
                runOnUiThread(() -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "تکایە Location لە ڕێکخستنەکانی مۆبایل هەڵبکە", Toast.LENGTH_LONG).show();
                    }
                });
            }

            @JavascriptInterface
            public void setLiveServerUrl(String url) {
                try {
                    String clean = url == null ? "" : url.trim().replaceAll("/+$", "");
                    if (clean.startsWith("http://") || clean.startsWith("https://")) {
                        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                        prefs.edit()
                            .putString(KEY_LIVE_SERVER_URL, clean)
                            .putString("cfg_car_app_server_url", clean)
                            .commit();
                    }
                } catch (Exception ignored) { }
            }

            @JavascriptInterface
            public String getLiveServerUrl() {
                try {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    String live = prefs.getString(KEY_LIVE_SERVER_URL, "");
                    if (live != null && !live.trim().isEmpty()) return live;
                    return prefs.getString("cfg_car_app_server_url", "");
                } catch (Exception e) {
                    return "";
                }
            }

            @JavascriptInterface
            public void setPref(String key, String value) {
                try {
                    if (key == null || key.trim().isEmpty()) return;
                    String cleanKey = key.trim();
                    String val = value == null ? "" : value;
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    SharedPreferences.Editor ed = prefs.edit().putString("cfg_" + cleanKey, val);
                    if ("car_app_server_url".equals(cleanKey)) {
                        String cleanUrl = val.trim().replaceAll("/+$", "");
                        if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
                            ed.putString(KEY_LIVE_SERVER_URL, cleanUrl);
                        }
                    }
                    ed.commit();
                } catch (Exception ignored) { }
            }

            @JavascriptInterface
            public String getPref(String key) {
                try {
                    if (key == null || key.trim().isEmpty()) return "";
                    String cleanKey = key.trim();
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    String val = prefs.getString("cfg_" + cleanKey, "");
                    if ((val == null || val.isEmpty()) && "car_app_server_url".equals(cleanKey)) {
                        return prefs.getString(KEY_LIVE_SERVER_URL, "");
                    }
                    return val;
                } catch (Exception e) {
                    return "";
                }
            }

            @JavascriptInterface
            public void removePref(String key) {
                try {
                    if (key == null || key.trim().isEmpty()) return;
                    String cleanKey = key.trim();
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    SharedPreferences.Editor ed = prefs.edit().remove("cfg_" + cleanKey);
                    if ("car_app_server_url".equals(cleanKey)) {
                        ed.remove(KEY_LIVE_SERVER_URL);
                    }
                    ed.commit();
                } catch (Exception ignored) { }
            }
        }, "AndroidBridge");
        try {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            boolean gpsOn = lm != null && (lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER));
            if (!gpsOn) {
                new AlertDialog.Builder(this)
                    .setTitle("چالاککردنی لۆکەیشن (GPS)")
                    .setMessage("بۆ گرتنی وێنەی ئۆتۆمبێل بە لۆکەیشنەوە، پێویستە GPS/Location هەڵکرابێت. دەتەوێت ئێستا بیکەیتەوە؟")
                    .setPositiveButton("کردنەوەی Location", (d, w) -> startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)))
                    .setNegativeButton("دواتر", null)
                    .show();
            }
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request != null ? request.getUrl() : null;
                if (uri != null && "localhost".equalsIgnoreCase(uri.getHost())) {
                    String path = uri.getPath();
                    if (path == null || path.equals("/") || path.isEmpty()) {
                        path = "/index.html";
                    }
                    String mimeType = getMimeType(path);
                    if (LIVE_OTA_PATHS.contains(path)) {
                        byte[] liveBytes = fetchAndCacheLiveAsset(path);
                        if (liveBytes != null && liveBytes.length > 0) {
                            return new WebResourceResponse(mimeType, "UTF-8", new ByteArrayInputStream(liveBytes));
                        }
                    }
                    String assetPath = "public" + path;
                    try {
                        InputStream is = getAssets().open(assetPath);
                        return new WebResourceResponse(mimeType, "UTF-8", is);
                    } catch (Exception ignored) {
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("https://wa.me") || url.startsWith("tel:") || url.startsWith("mailto:"))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                        return true;
                    } catch (Exception ignored) {}
                }
                view.loadUrl(url);
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            // Grant Camera Permissions to WebRTC
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    runOnUiThread(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                                checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                pendingWebPermissionRequest = request;
                                requestPermissions(new String[]{Manifest.permission.CAMERA}, PERMISSION_REQUEST_CODE);
                                return;
                            }
                            request.grant(request.getResources());
                        } catch (Exception ignored) {}
                    });
                }
            }

            // Grant Geolocation Permissions to GPS queries
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            // File & Photo Picker Callback
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;

                pendingCameraUri = null;
                if (fileChooserParams != null && fileChooserParams.isCaptureEnabled()) {
                    try {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Images.Media.DISPLAY_NAME, "car_" + System.currentTimeMillis() + ".jpg");
                        values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        pendingCameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);

                        Intent captureIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        if (pendingCameraUri != null) {
                            captureIntent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraUri);
                        }
                        captureIntent.putExtra("android.intent.extras.CAMERA_FACING", 0);
                        captureIntent.putExtra("android.intent.extras.LENS_FACING_BACK", 1);
                        captureIntent.putExtra("android.intent.extra.USE_FRONT_CAMERA", false);
                        startActivityForResult(captureIntent, FILE_CHOOSER_REQUEST_CODE);
                        return true;
                    } catch (Exception camEx) {
                        pendingCameraUri = null;
                    }
                }

                Intent contentIntent = fileChooserParams.createIntent();
                try {
                    startActivityForResult(contentIntent, FILE_CHOOSER_REQUEST_CODE);
                } catch (Exception e) {
                    MainActivity.this.filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Load Local Embedded Web Assets via https://localhost (Secure Context for inline camera/GPS + allowed by server CORS)
        webView.loadUrl("https://localhost/index.html");
    }

    private int getBundledAppBuild() {
        if (cachedBundledBuild >= 0) return cachedBundledBuild;
        int parsed = 0;
        try {
            InputStream is = getAssets().open("public/config.js");
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[2048];
            int len;
            while ((len = is.read(buf)) != -1) {
                bos.write(buf, 0, len);
            }
            is.close();
            String cfg = bos.toString("UTF-8");
            Matcher m = Pattern.compile("appBuild\\s*:\\s*(\\d+)").matcher(cfg);
            if (m.find()) {
                parsed = Integer.parseInt(m.group(1));
            }
        } catch (Exception ignored) { }
        cachedBundledBuild = parsed;
        return parsed;
    }

    private synchronized boolean shouldUseLiveOta(String baseUrl, File cacheDir) {
        if (otaVersionChecked) return allowLiveOtaForSession;
        otaVersionChecked = true;
        allowLiveOtaForSession = false;
        int bundledBuild = getBundledAppBuild();
        if (baseUrl == null || baseUrl.trim().isEmpty()) return false;
        try {
            URL url = new URL(baseUrl.trim() + "/api/system/version?_ota=" + System.currentTimeMillis());
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(2000);
            conn.setReadTimeout(2500);
            conn.setUseCaches(false);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() == 200) {
                InputStream is = conn.getInputStream();
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[2048];
                int len;
                while ((len = is.read(buf)) != -1) {
                    bos.write(buf, 0, len);
                }
                is.close();
                conn.disconnect();
                String verJson = bos.toString("UTF-8");
                Matcher m = Pattern.compile("\"build\"\\s*:\\s*(\\d+)").matcher(verJson);
                if (m.find()) {
                    int serverBuild = Integer.parseInt(m.group(1));
                    if (serverBuild > bundledBuild) {
                        allowLiveOtaForSession = true;
                    }
                }
            } else {
                conn.disconnect();
            }
        } catch (Exception ignored) { }

        if (!allowLiveOtaForSession && cacheDir != null && cacheDir.exists()) {
            try {
                File[] files = cacheDir.listFiles();
                if (files != null) {
                    for (File f : files) {
                        f.delete();
                    }
                }
            } catch (Exception ignored) { }
        }
        return allowLiveOtaForSession;
    }

    private byte[] fetchAndCacheLiveAsset(String path) {
        String safeName = path.replace("/", "_").replaceAll("[^a-zA-Z0-9._-]", "_");
        File cacheDir = new File(getFilesDir(), "ota_web_cache");
        if (!cacheDir.exists()) {
            cacheDir.mkdirs();
        }
        File cacheFile = new File(cacheDir, safeName);

        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String baseUrl = prefs.getString(KEY_LIVE_SERVER_URL, "");
            if (baseUrl == null || baseUrl.trim().isEmpty()) {
                baseUrl = prefs.getString("cfg_car_app_server_url", "");
            }
            if (!shouldUseLiveOta(baseUrl, cacheDir)) {
                return null;
            }
            if (baseUrl != null && !baseUrl.trim().isEmpty()) {
                URL url = new URL(baseUrl.trim() + path + "?_ota=" + System.currentTimeMillis());
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(2500);
                conn.setReadTimeout(4000);
                conn.setUseCaches(false);
                conn.setRequestMethod("GET");
                if (conn.getResponseCode() == 200) {
                    InputStream is = conn.getInputStream();
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int len;
                    while ((len = is.read(buf)) != -1) {
                        bos.write(buf, 0, len);
                    }
                    is.close();
                    conn.disconnect();
                    byte[] bytes = bos.toByteArray();
                    if (bytes.length > 0) {
                        FileOutputStream fos = new FileOutputStream(cacheFile);
                        fos.write(bytes);
                        fos.close();
                        return bytes;
                    }
                }
                conn.disconnect();
            }
        } catch (Exception ignored) { }

        // Fallback to cached OTA file if server is temporarily unreachable
        try {
            if (cacheFile.exists() && cacheFile.length() > 0) {
                FileInputStream fis = new FileInputStream(cacheFile);
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int len;
                while ((len = fis.read(buf)) != -1) {
                    bos.write(buf, 0, len);
                }
                fis.close();
                return bos.toByteArray();
            }
        } catch (Exception ignored) { }

        return null;
    }

    private String getMimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQUEST_CODE && pendingWebPermissionRequest != null) {
            final PermissionRequest req = pendingWebPermissionRequest;
            pendingWebPermissionRequest = null;
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(req.getResources());
                    } else {
                        req.deny();
                    }
                } catch (Exception ignored) {}
            });
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == Activity.RESULT_OK) {
                    if (data != null && data.getDataString() != null) {
                        results = new Uri[]{ Uri.parse(data.getDataString()) };
                    } else if (pendingCameraUri != null) {
                        results = new Uri[]{ pendingCameraUri };
                    }
                }
                pendingCameraUri = null;
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        } else {
            super.onActivityResult(requestCode, resultCode, data);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
