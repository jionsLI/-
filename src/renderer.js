// ============================================
// 拼多多商家数据管家 - UI 逻辑
// ============================================

function switchPage(name) {
  document.querySelectorAll(".nav-item[data-page]").forEach(function(el) { el.classList.remove("active"); });
  document.querySelectorAll(".page").forEach(function(p) { p.classList.remove("active"); });
  var navItem = document.querySelector(".nav-item[data-page=\"" + name + "\"]");
  if (navItem) navItem.classList.add("active");
  var pg = document.getElementById("page-" + name);
  if (pg) pg.classList.add("active");
}

document.querySelectorAll(".nav-item[data-page]").forEach(function(item) {
  item.addEventListener("click", function() { switchPage(this.dataset.page); });
});

async function initLicense() {
  var access = await api.checkAccess();
  var badge = document.getElementById("license-badge");
  var statusText = document.getElementById("welcome-text");
  var licStatus = document.getElementById("license-status");

  if (access.allowed) {
    if (access.type === "activated") {
      badge.textContent = "已激活";
      badge.className = ""; badge.classList.remove("hide");
      statusText.innerHTML = "\u2705 软件已激活，有效期至 <strong>" + access.expireDate + "</strong>";
      if (licStatus) licStatus.innerHTML = "<h3>\u2705 已激活</h3><p>有效期至: " + access.expireDate + "</p>";
    } else if (access.type === "trial") {
      badge.textContent = "试用 " + access.remainingDays + "天";
      badge.className = "trial"; badge.classList.remove("hide");
      statusText.innerHTML = "\ud83d\udd14 试用版 - 剩余 " + access.remainingDays + " 天 / " + access.remainingRuns + " 次";
      if (licStatus) licStatus.innerHTML = "<h3>\ud83d\udd14 试用版</h3><p>剩余 " + access.remainingDays + " 天 / " + access.remainingRuns + " 次采集</p>";
    }
  } else {
    badge.textContent = "未激活";
    badge.className = "expired"; badge.classList.remove("hide");
    if (access.type === "expired") {
      statusText.innerHTML = "\u274c 许可证已过期，请重新购买激活码";
    } else {
      statusText.innerHTML = "\ud83d\udd11 未激活 - 试用已结束，请购买激活码";
    }
  }
  var code = await api.getMachineCode();
  var cd = document.getElementById("machine-code-display");
  if (cd) cd.textContent = code;
}

async function startCollection() {
  var btn = document.getElementById("btn-collect");
  var statusEl = document.getElementById("collect-status");
  var progressCard = document.getElementById("collect-progress-card");
  var logEl = document.getElementById("progress-log");

  var access = await api.checkAccess();
  if (!access.allowed) {
    alert("试用已结束，请购买激活码");
    switchPage("license"); return;
  }
  if (access.type === "trial") await api.recordTrialRun();

  btn.disabled = true;
  btn.textContent = "\u23f3 采集中...";
  statusEl.className = "collect-idle";
  statusEl.querySelector(".status-icon").textContent = "\u23f3";
  statusEl.querySelector(".status-text").textContent = "正在采集数据...";
  progressCard.style.display = "block";
  logEl.innerHTML = "";

  function addLog(text, type) {
    var div = document.createElement("div");
    div.className = "log-entry " + (type || "info");
    div.textContent = "[" + new Date().toLocaleTimeString() + "] " + text;
    logEl.appendChild(div);
    logEl.scrollTop = logEl.scrollHeight;
  }

  api.onProgress(function(msg) {
    if (msg.type === "log") addLog(msg.text, "info");
    else if (msg.type === "start-module") addLog("开始采集: " + msg.module, "info");
    else if (msg.type === "complete" && msg.module) addLog(msg.module + " \u2705 完成", "ok");
    else if (msg.type === "error" && msg.module) addLog(msg.module + " \u274c " + msg.error, "err");
    else if (msg.type === "skip" && msg.module) addLog(msg.module + " \u23ed 跳过", "warn");
    else if (msg.type === "login-required") {
      addLog("\u26a0 请用手机拼多多APP扫码登录", "warn");
      statusEl.querySelector(".status-text").textContent = "等待扫码登录...";
    } else if (msg.type === "complete") {
      addLog("\u2705 全部采集完成！", "ok");
      statusEl.querySelector(".status-icon").textContent = "\u2705";
      statusEl.querySelector(".status-text").textContent = "采集完成！报表已生成";
    } else if (msg.type === "error" && msg.error) {
      addLog("\u274c 错误: " + msg.error, "err");
    }
  });

  var cfg = await api.getConfig();
  addLog("开始数据采集...", "info");
  var result = await api.startCollection({ collectDays: cfg.collectDays, modules: cfg.modules, chromePath: cfg.chromePath, outputDir: cfg.outputDir });

  btn.disabled = false; btn.textContent = "\ud83d\ude80 开始采集";
  if (result && result.success) {
    addLog("报表保存至: " + result.outputPath, "ok");
    statusEl.querySelector(".status-icon").textContent = "\u2705";
    statusEl.querySelector(".status-text").textContent = "采集完成！";
  } else if (result && result.error) {
    addLog("采集失败: " + result.error, "err");
    statusEl.querySelector(".status-icon").textContent = "\u274c";
    statusEl.querySelector(".status-text").textContent = "采集失败: " + result.error;
  }
  
async function loadRecentReports(dir) {
  var el = document.getElementById("recent-reports");
  if (!el || !dir) return;
  try {
    // Try to list files via IPC (basic approach)
    el.innerHTML = '<p class="text-secondary">报表文件保存在: <code>' + dir + '</code></p>';
  } catch(e) {
    el.innerHTML = '<p class="text-secondary">无法加载报表列表</p>';
  }
}

initLicense();

// 加载版本号
api.getAppVersion().then(function(v) {
  var navVer = document.getElementById("app-version");
  var footerVer = document.getElementById("footer-version-num");
  if (navVer) navVer.textContent = v.version;
  if (footerVer) footerVer.textContent = v.version;
  document.title = v.name + " v" + v.version;
}).catch(function() {});

}

async function loadSettings() {
  var cfg = await api.getConfig();
  if (cfg) {
    document.getElementById("cfg-chrome").value = cfg.chromePath || "";
    var sel = document.getElementById("cfg-days");
    for (var i = 0; i < sel.options.length; i++) {
      if (parseInt(sel.options[i].value) === cfg.collectDays) { sel.selectedIndex = i; break; }
    }
    document.querySelectorAll("input[data-module]").forEach(function(cb) {
      cb.checked = cfg.modules[cb.dataset.module] !== false;
    });
  }
}

async function selectChrome() {
  var p = await api.openFile();
  if (p) document.getElementById("cfg-chrome").value = p;
}

async function selectOutputDir() {
  var p = await api.selectDirectory();
  if (p) document.getElementById('cfg-output').value = p;
}

async function saveSettings() {
  var modules = {};
  document.querySelectorAll("input[data-module]").forEach(function(cb) { modules[cb.dataset.module] = cb.checked; });
  await api.saveConfig({
    outputDir: document.getElementById('cfg-output').value,
    chromePath: document.getElementById("cfg-chrome").value,
    collectDays: parseInt(document.getElementById("cfg-days").value),
    modules: modules
  });
  alert("设置已保存！");
}

async function activateLicense() {
  var key = document.getElementById("license-key").value.trim();
  if (!key) { alert("请输入激活码"); return; }
  var result = await api.activate(key);
  if (result && result.valid) {
    await api.saveLicense(key, result);
    alert("\ud83c\udf89 激活成功！有效期至: " + result.expireDate);
    initLicense();

// 加载版本号
api.getAppVersion().then(function(v) {
  var navVer = document.getElementById("app-version");
  var footerVer = document.getElementById("footer-version-num");
  if (navVer) navVer.textContent = v.version;
  if (footerVer) footerVer.textContent = v.version;
  document.title = v.name + " v" + v.version;
}).catch(function() {});

  } else {
    alert("\u274c 激活失败：" + (result ? result.reason : "未知错误"));
  }
}

async function openOutputFolder() {
  var dir = document.getElementById('reports-path').textContent;
  if (dir && dir !== '加载中...' && dir !== '未设置') {
    await api.openFolder(dir);
  } else {
    alert('请先设置输出目录');
  }
}

async function openCfgOutput() {
  var dir = document.getElementById('cfg-output').value;
  if (dir) { await api.openFolder(dir); }
  else { alert('请先选择输出目录'); }
}

function openOutputs() {
  alert("报表存储在软件目录的 outputs 文件夹中");
}

initLicense();

// 加载版本号
api.getAppVersion().then(function(v) {
  var navVer = document.getElementById("app-version");
  var footerVer = document.getElementById("footer-version-num");
  if (navVer) navVer.textContent = v.version;
  if (footerVer) footerVer.textContent = v.version;
  document.title = v.name + " v" + v.version;
}).catch(function() {});

loadSettings();

// ==========================================
// 自动更新
// ==========================================
async function checkForUpdates() {
  var statusEl = document.getElementById("update-status");
  if (statusEl) statusEl.textContent = "检查中...";

  var result = await api.checkUpdate(true);
  if (result.error) {
    if (statusEl) statusEl.textContent = "检查失败";
    console.log("[更新] " + result.error);
    return;
  }

  if (result.hasUpdate) {
    console.log("[更新] 发现新版本: v" + result.version);
    if (statusEl) {
      statusEl.innerHTML = '发现新版本 <b>v' + result.version + '</b> ' +
        '<button onclick="downloadUpdate()" class="update-btn">立即更新</button>';
    }
  } else {
    if (statusEl) statusEl.textContent = "已是最新版本 v" + result.currentVersion;
  }
}

async function downloadUpdate() {
  var statusEl = document.getElementById("update-status");
  if (statusEl) statusEl.innerHTML = "正在下载更新... <span id='update-progress'>0%</span>";

  api.onUpdateProgress(function(data) {
    var progEl = document.getElementById("update-progress");
    if (progEl) progEl.textContent = data.percent + "%";
  });

  api.onUpdateDownloaded(function(data) {
    var statusEl = document.getElementById("update-status");
    if (statusEl) {
      statusEl.innerHTML = '更新已下载（v' + data.version + '）' +
        '<button onclick="installUpdate()" class="update-btn install-btn">重启安装</button>';
    }
  });

  api.onUpdateError(function(data) {
    var statusEl = document.getElementById("update-status");
    if (statusEl) statusEl.textContent = "下载失败: " + data.message;
  });

  await api.downloadUpdate();
}

async function installUpdate() {
  var statusEl = document.getElementById("update-status");
  if (statusEl) statusEl.textContent = "正在安装更新...";
  await api.installUpdate();
}

// 启动时检查更新（延迟一下等界面加载完）
setTimeout(function() {
  api.checkUpdate(false).then(function(result) {
    if (result && result.hasUpdate) {
      var statusEl = document.getElementById("update-status");
      if (statusEl) {
        statusEl.innerHTML = '发现新版本 <b>v' + result.version + '</b> ' +
          '<button onclick="downloadUpdate()" class="update-btn">立即更新</button>';
      }
    }
  }).catch(function() {});
}, 5000);
