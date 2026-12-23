/**
 * 🚗 CAR MANAGEMENT SYSTEM - STANDALONE CONFIGURATION FILE
 * ═══════════════════════════════════════════════════════════════
 * Client-side API endpoint configuration.
 * All database credentials and admin passwords are stored strictly on the backend server (.env / config.json).
 * ═══════════════════════════════════════════════════════════════
 */

window.APP_CONFIG = {
  // Default Backend Server URL (Node.js API Server on port 3002)
  // ئای‌پی و پۆڕتی سێرڤەری پرۆگرامەکە (بۆ بەستنەوەی ئەندرۆید و تابلێت)
  serverUrl: "http://185.181.111.17:3002",

  // Lock server URL: When true, the app strictly uses the serverUrl above and prevents accidental overrides
  lockServerUrl: true,

  // App Metadata
  appName: "تۆمارکردنی زانیاری ئۆتۆمبێل",
  appVersion: "1.8.74",
  appBuild: 1409
};