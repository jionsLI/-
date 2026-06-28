const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const license = require("./src/license");

var mainWindow = null;
// ==========================================
// 自动更新模块
// ==========================================
const { autoUpdater } = require("electron-updater");
const UPDATE_CONFIG_PATH = path.join(app.getPath("userData"), "update-config.json");

// 读取自定义更新服务器地址（可由用户配置）
function getUpdateUrl() {
  try {
    if (require("fs").existsSync(UPDATE_CONFIG_PATH)) {
      var cfg = JSON.parse(require("fs").readFileSync(UPDATE_CONFIG_PATH, "utf-8"));
      if (cfg.url) return cfg.url;
    }
  } catch(e) {}
  // 默认从 package.json 的 publish.url 读取
  return null;
}

autoUpdater.autoDownload = false;        // 先通知用户，由用户决定是否下载
autoUpdater.allowPrerelease = false;

// 检查更新
async function checkForUpdates(manual) {
  try {
    var customUrl = getUpdateUrl();
    if (customUrl) {
      autoUpdater.setFeedURL({
        provider: "generic",
        url: customUrl,
        channel: "latest"
      });
    }
    var result = await autoUpdater.checkForUpdates();
    return {
      hasUpdate: result.updateInfo.version !== app.getVersion(),
      version: result.updateInfo.version,
      currentVersion: app.getVersion(),
      releaseDate: result.updateInfo.releaseDate,
      releaseNotes: result.updateInfo.releaseNotes
    };
  } catch(e) {
    if (manual) {
      return { error: "检查更新失败: " + e.message };
    }
    // 静默失败（启动时自动检查）
    console.log("[更新] 检查失败: " + e.message);
    return null;
  }
}

// 下载更新
autoUpdater.on("download-progress", function(progress) {
  if (mainWindow) {
    mainWindow.webContents.send("update:progress", {
      percent: Math.round(progress.percent),
      bytesPerSecond: progress.bytesPerSecond,
      total: progress.total,
      transferred: progress.transferred
    });
  }
});

autoUpdater.on("update-downloaded", function(info) {
  if (mainWindow) {
    mainWindow.webContents.send("update:downloaded", {
      version: info.version,
      releaseDate: info.releaseDate
    });
  }
});

autoUpdater.on("error", function(e) {
  if (mainWindow) {
    mainWindow.webContents.send("update:error", { message: e.message });
  }
});


function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200, height: 800, minWidth: 900, minHeight: 600,
    title: "拼多多商家数据管家", frame: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, "src", "index.html"));
}

app.whenReady().then(function() {
  createWindow();
  // 启动后延迟 3 秒静默检查更新
  setTimeout(function() {
    checkForUpdates(false);
  }, 3000);
});
app.on("window-all-closed", function() { app.quit(); });

ipcMain.handle("license:getMachineCode", function() { return license.getMachineCode(); });
ipcMain.handle("license:checkAccess", function() { return license.checkAccess(); });
ipcMain.handle("license:getTrialInfo", function() { return license.getTrialInfo(); });
ipcMain.handle("license:activate", function(e, key) { return license.validateLicenseKey(key); });
ipcMain.handle("license:save", function(e, key, info) { license.saveLicense(key, info); return true; });
ipcMain.handle("license:recordTrialRun", function() { license.recordTrialRun(); return true; });


// ==========================================
// 自动更新 IPC
// ==========================================
ipcMain.handle("update:check", async function(e, manual) {
  return await checkForUpdates(manual || false);
});

ipcMain.handle("update:download", async function() {
  try {
    autoUpdater.downloadUpdate();
    return { success: true };
  } catch(e) {
    return { error: e.message };
  }
});

ipcMain.handle("update:install", async function() {
  setImmediate(function() {
    autoUpdater.quitAndInstall(false, true);
  });
  return { success: true };
});

ipcMain.handle("update:getVersion", function() {
  return { version: app.getVersion(), name: app.getName() };
});

ipcMain.handle("update:setUrl", function(e, url) {
  try {
    require("fs").writeFileSync(UPDATE_CONFIG_PATH, JSON.stringify({ url: url }, null, 2), "utf-8");
    return { success: true };
  } catch(e) {
    return { error: e.message };
  }
});

ipcMain.handle("update:getUrl", function() {
  try {
    if (require("fs").existsSync(UPDATE_CONFIG_PATH)) {
      return JSON.parse(require("fs").readFileSync(UPDATE_CONFIG_PATH, "utf-8"));
    }
  } catch(e) {}
  return { url: "" };
});
ipcMain.handle("window:minimize", function() { mainWindow.minimize(); });
ipcMain.handle("window:maximize", function() {
  if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
});
ipcMain.handle("window:close", function() { mainWindow.close(); });

ipcMain.handle("shell:openFolder", async function(e, dirPath) {
  if (dirPath) {
    try { await shell.openPath(dirPath); } catch(e) {}
  }
});

ipcMain.handle("dialog:selectDirectory", async function() {
  var result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openDirectory"]
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle("dialog:openFile", async function() {
  var result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: [{ name: "Chrome", extensions: ["exe"] }]
  });
  return result.canceled ? null : result.filePaths[0];
});

var collectionRunning = false;
ipcMain.handle("collection:start", async function(e, userConfig) {
  if (collectionRunning) return { error: "已有采集任务进行中" };
  collectionRunning = true;
  try {
    var engine = require("./src/engine");
    var result = await engine.run(userConfig, function(msg) {
      if (mainWindow) mainWindow.webContents.send("collection:progress", msg);
    });
    return result;
  } catch (err) {
    return { error: err.message };
  } finally {
    collectionRunning = false;
  }
});
ipcMain.handle("collection:status", function() { return { running: collectionRunning }; });
ipcMain.handle("collection:config", function() {
  var cfg = require("./src/config");
  return { chromePath: cfg.chrome.executablePath, collectDays: cfg.collectDays, modules: cfg.modules, outputDir: cfg.outputDir };
});
ipcMain.handle("collection:saveConfig", function(e, cfg) {
  var config = require("./src/config");
  if (cfg.chromePath) config.chrome.executablePath = cfg.chromePath;
  if (cfg.collectDays) config.collectDays = cfg.collectDays;
  if (cfg.modules) config.modules = cfg.modules;
  require("fs").writeFileSync(path.join(__dirname, "src", "config.js"), "const path = require(\"path\");\nvar config = " + JSON.stringify(config, null, 2) + ";\nmodule.exports = config;", "utf-8");
  return true;
});