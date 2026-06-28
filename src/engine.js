const path = require("path");
const fs = require("fs");
const config = require("./config");
const { launchBrowser, getMainPage } = require("./chrome-launcher");
const { wait } = require("./human-simulator");
const { saveData } = require("./output");

async function checkLogin(page) {
  var result = await page.evaluate(function() {
    var text = document.body.innerText || "";
    var hasLogout = /\u9000\u51fa\u8d26\u53f7|\u9000\u51fa\u767b\u5f55/.test(text);
    var hasStore = /\u5e97\u94fa/.test(text);
    var hasDashboard = /\u5f85\u4ed8\u6b3e|\u5f85\u53d1\u8d27|\u5f85\u6536\u8d27|\u7efc\u5408\u4f53\u9a8c|\u6210\u957f\u5c42\u7ea7/.test(text);
    var loginForm = document.querySelector("[class*=\u006cogin], [class*=qrcode], [class*=qr-code], [class*=scan]");
    var isLoginPage = loginForm !== null && !hasLogout;
    return { loggedIn: hasLogout || hasStore || hasDashboard, isLoginPage: isLoginPage };
  });
  return result;
}

async function runModule(name, modulePath, page, onProgress) {
  var maxRetries = config.retry.maxRetries || 2;
  var retryDelay = config.retry.retryDelayMs || 5000;
  for (var attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) { onProgress({ type: "retry", module: name, attempt: attempt }); await wait(retryDelay); }
      var mod = require(modulePath);
      var data = await mod.collect(page);
      onProgress({ type: "complete", module: name, data: data });
      return data;
    } catch (e) {
      onProgress({ type: "error", module: name, error: e.message });
      if (attempt >= maxRetries) { onProgress({ type: "skip", module: name }); return null; }
    }
  }
}

async function run(userConfig, onProgress) {
  onProgress({ type: "start", time: new Date().toLocaleString("zh-CN") });
  if (userConfig) {
    if (userConfig.collectDays) config.collectDays = userConfig.collectDays;
    if (userConfig.modules) { for (var k in userConfig.modules) config.modules[k] = userConfig.modules[k]; }
    if (userConfig.chromePath) config.chrome.executablePath = userConfig.chromePath;
    if (userConfig.outputDir) config.outputDir = userConfig.outputDir;
  }
  var context = null, page = null, allData = {};
  try {
    onProgress({ type: "log", text: "\u6b63\u5728\u542f\u52a8\u6d4f\u89c8\u5668..." });
    context = await launchBrowser();
    page = await getMainPage(context);
    onProgress({ type: "log", text: "\u6b63\u5728\u524d\u5f80\u62fc\u591a\u591a\u5546\u5bb6\u540e\u53f0..." });
    await page.goto(config.baseUrl + "/home", { waitUntil: "domcontentloaded", timeout: 30000 });
    await wait(2000);
    var loginStatus = await checkLogin(page);
    if (!loginStatus.loggedIn) {
      onProgress({ type: "login-required" });
      var waitMs = (config.retry.waitForLoginMinutes || 5) * 60 * 1000;
      var loggedIn = false;
      for (var waited = 0; waited < waitMs; waited += 5000) {
        await wait(5000);
        var check = await checkLogin(page);
        if (check.loggedIn) { loggedIn = true; onProgress({ type: "log", text: "\u68c0\u6d4b\u5230\u767b\u5f55\u6210\u529f\uff01" }); break; }
        if (waited > 0 && waited % 30000 === 0) onProgress({ type: "log", text: "\u7b49\u5f85\u626b\u7801\u4e2d... " + (waited/1000) + "s" });
      }
      if (!loggedIn) return { error: "\u626b\u7801\u8d85\u65f6" };
    }
    onProgress({ type: "log", text: "\u767b\u5f55\u6210\u529f\uff0c\u5f00\u59cb\u91c7\u96c6\u6570\u636e..." });
    var modules = [
      { name: "\u7ecf\u8425\u6982\u89c8", path: "./collectors/dashboard", enabled: config.modules.dashboard },
      { name: "\u8ba2\u5355\u7ba1\u7406", path: "./collectors/orders", enabled: config.modules.orders },
      { name: "\u5546\u54c1\u7ba1\u7406", path: "./collectors/goods", enabled: config.modules.goods },
      { name: "\u552e\u540e\u7ba1\u7406", path: "./collectors/aftersales", enabled: config.modules.aftersales },
      { name: "\u8d22\u52a1\u6570\u636e", path: "./collectors/finance", enabled: config.modules.finance },
      { name: "\u884c\u4e1a\u8d8b\u52bf", path: "./collectors/trend", enabled: config.modules.trendAnalysis },
      { name: "\u4e70\u5bb6\u7aef\u7ade\u54c1", path: "./collectors/buyer", enabled: config.modules.buyer },
    ];
    for (var mi = 0; mi < modules.length; mi++) {
      var m = modules[mi];
      if (!m.enabled) { onProgress({ type: "skip", module: m.name }); continue; }
      onProgress({ type: "start-module", module: m.name });
      var data = await runModule(m.name, m.path, page, onProgress);
      if (data) allData[m.name] = data;
      await wait(3000);
    }
    onProgress({ type: "log", text: "\u6b63\u5728\u751f\u6210\u62a5\u8868..." });
    var outputPath = await saveData(allData);
    onProgress({ type: "complete", outputPath: outputPath, allData: allData });
    return { success: true, outputPath: outputPath, data: allData };
  } catch (error) {
    onProgress({ type: "error", error: error.message });
    return { error: error.message };
  } finally {
    if (context) { try { await context.close(); } catch(e) {} }
  }
}

module.exports = { run: run };