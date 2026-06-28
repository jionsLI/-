const path = require("path");
var appRoot = process.cwd();
// 在 Electron 中，用 exe 所在目录作为根
try {
  if (process.versions && process.versions.electron) {
    appRoot = path.dirname(require("electron").app.getPath("exe"));
  }
} catch(e) { appRoot = process.cwd(); }

var config = {
  baseUrl: "https://mms.pinduoduo.com",
  chrome: {
    executablePath: "",
    userDataDir: path.join(appRoot, "chrome-profile")
  },
  outputDir: path.join(appRoot, "outputs"),
  outputFormat: "xlsx",
  collectDays: 30,
  modules: {
    dashboard: true,
    orders: true,
    goods: true,
    aftersales: true,
    finance: true
  },
  retry: {
    maxRetries: 2,
    retryDelayMs: 5000,
    waitForLoginMinutes: 5
  },
  humanSim: {
    minDelay: 800,
    maxDelay: 2500,
    pageTransitionDelay: 2000,
    mouseJitter: 4,
    scrollStep: 300
  }
};

// 尝试自动检测 Chrome
(function findChrome() {
  var commonPaths = [
    "C:/Users/Administrator/.agent-browser/chrome-147.0.7727.24/chrome-win64/chrome.exe",

    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    process.env.LOCALAPPDATA + "\\Google\\Chrome\\Application\\chrome.exe",
    process.env.PROGRAMFILES + "\\Google\\Chrome\\Application\\chrome.exe",
    process.env["PROGRAMFILES(X86)"] + "\\Google\\Chrome\\Application\\chrome.exe",
    path.join(process.env.LOCALAPPDATA || "", "..\\Local\\Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env.USERPROFILE || "", ".agent-browser\\chrome-147.0.7727.24\\chrome-win64\\chrome.exe")
  ];
  for (var i = 0; i < commonPaths.length; i++) {
    try {
      if (require("fs").existsSync(commonPaths[i])) {
        config.chrome.executablePath = commonPaths[i];
        return;
      }
    } catch(e) {}
  }
})();

module.exports = config;

// Ensure output and profile directories exist
try { require("fs").mkdirSync(config.outputDir, { recursive: true }); } catch(e) {}
try { require("fs").mkdirSync(config.chrome.userDataDir, { recursive: true }); } catch(e) {}
