const { chromium } = require('playwright');
const fs = require('fs');
const config = require('./config');

/**
 * 注入反检测脚本（隐藏自动化特征）
 * 在每次页面导航前注入，防止 PDD 检测到浏览器自动化
 */
const STEALTH_SCRIPT = `
// 隐藏 webdriver 标志
Object.defineProperty(navigator, 'webdriver', { get: () => false });
// 模拟正常的 plugins 数组
Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
// 模拟正常的 languages
Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN', 'zh', 'en'] });
// 覆盖 chrome.runtime（避免被检测）
window.chrome = { runtime: {}, loadTimes: function() {}, csi: function() {} };
// 覆盖 Permission
const originalQuery = window.navigator.permissions.query;
window.navigator.permissions.query = (parameters) => (
  parameters.name === 'notifications' ? Promise.resolve({ state: Notification.permission }) : originalQuery(parameters)
);
// 覆盖 webdriver 相关属性
for (const prop of ['webdriver', '__webdriver', '__selenium', '__fxdriver', '__driver_evaluate', '__webdriver_evaluate', '__lastWatirRemote', '__lastWatir']) {
  Object.defineProperty(window, prop, { get: () => undefined });
}
// 隐藏 Playwright 添加的特定属性
if (document.documentElement.getAttribute('webdriver')) {
  document.documentElement.removeAttribute('webdriver');
}
`;

async function launchBrowser() {
  console.log('[启动] 正在启动 Chrome 浏览器...');
  console.log('[启动] 用户数据目录: ' + config.chrome.userDataDir);

  if (!fs.existsSync(config.chrome.userDataDir)) {
    fs.mkdirSync(config.chrome.userDataDir, { recursive: true });
  }

  // 校验 Chrome 可执行文件是否存在
  if (!fs.existsSync(config.chrome.executablePath)) {
    throw new Error('Chrome 可执行文件不存在: ' + config.chrome.executablePath);
  }

  const context = await chromium.launchPersistentContext(
    config.chrome.userDataDir,
    {
      executablePath: config.chrome.executablePath,
      headless: false,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-features=ChromeWhatsNewUI',
        '--no-first-run',
        '--disable-sync',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-web-security',
        '--disable-client-side-phishing-detection',
        '--disable-crash-reporter',
        '--disable-notifications',
        '--disable-popup-blocking',
        '--disable-extensions',
        '--no-default-browser-check',
        '--mute-audio',
      ],
      viewport: null,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      geolocation: { latitude: 31.2304, longitude: 121.4737 },
      permissions: [],
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
      // 关闭所有可能暴露自动化的特征
      bypassCSP: true,
      ignoreHTTPSErrors: true,
    }
  );

  console.log('[启动] Chrome 启动成功');

  // 在所有新页面上注入反检测脚本
  context.on('page', async (page) => {
    await page.addInitScript(STEALTH_SCRIPT);
  });

  return context;
}

async function getMainPage(context) {
  const pages = context.pages();
  let page = pages.length > 0 ? pages[0] : null;

  if (!page) {
    page = await context.newPage();
  }

  // 随机化视口大小（每次运行不同）
  const sizes = [
    { w: 1366, h: 768 },
    { w: 1440, h: 900 },
    { w: 1536, h: 864 },
    { w: 1280, h: 720 },
    { w: 1600, h: 900 },
    { w: 1920, h: 1080 },
  ];
  const size = sizes[Math.floor(Math.random() * sizes.length)];
  await page.setViewportSize({
    width: size.w + Math.floor(Math.random() * 40 - 20),
    height: size.h + Math.floor(Math.random() * 30 - 15),
  });

  // 注入反检测脚本
  await page.addInitScript(STEALTH_SCRIPT);

  return page;
}

module.exports = { launchBrowser, getMainPage };
