const config = require('./config');

/**
 * 高级人工模拟操作工具
 * 贝塞尔曲线鼠标轨迹、自然滚动、随机节律
 */

// 工具: 随机数
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

// 工具: 贝塞尔曲线点计算
function bezierPoint(t, points) {
  var n = points.length - 1;
  var x = 0, y = 0;
  for (var i = 0; i <= n; i++) {
    var coef = 1;
    for (var j = 1; j <= i; j++) coef *= (n - j + 1) / j;
    coef *= Math.pow(t, i) * Math.pow(1 - t, n - i);
    x += coef * points[i].x;
    y += coef * points[i].y;
  }
  return { x: Math.round(x), y: Math.round(y) };
}

// 基础等待
async function wait(ms) {
  var delay = ms || rand(config.humanSim.minDelay, config.humanSim.maxDelay);
  return new Promise(function(resolve) { setTimeout(resolve, delay); });
}

/**
 * 贝塞尔曲线鼠标移动（模拟真实人手轨迹）
 * 真实鼠标轨迹有加速度/减速度，不是线性移动
 */
async function moveMouseBezier(page, fromX, fromY, toX, toY) {
  // 生成控制点（引入随机偏移，使轨迹看起来自然）
  var dist = Math.sqrt(Math.pow(toX - fromX, 2) + Math.pow(toY - fromY, 2));
  var controlPoints = [
    { x: fromX, y: fromY },
    { x: fromX + (toX - fromX) * 0.25 + rand(-dist * 0.1, dist * 0.1),
      y: fromY + (toY - fromY) * 0.25 + rand(-dist * 0.1, dist * 0.1) },
    { x: fromX + (toX - fromX) * 0.75 + rand(-dist * 0.1, dist * 0.1),
      y: fromY + (toY - fromY) * 0.75 + rand(-dist * 0.1, dist * 0.1) },
    { x: toX, y: toY },
  ];

  // 步骤数根据距离动态调整（远距离更多步）
  var steps = Math.max(8, Math.min(25, Math.floor(dist / 50)));
  var prev = { x: fromX, y: fromY };

  for (var i = 1; i <= steps; i++) {
    var t = i / steps;
    // 缓动函数（先快后慢模拟真实加速减速）
    var eased = t < 0.5
      ? 2 * t * t
      : 1 - Math.pow(-2 * t + 2, 2) / 2;
    var pt = bezierPoint(eased, controlPoints);
    // 跳过太近的点（避免抖动）
    if (Math.abs(pt.x - prev.x) < 2 && Math.abs(pt.y - prev.y) < 2) continue;
    await page.mouse.move(pt.x, pt.y);
    prev = pt;
    // 间隔随机化，模拟肌肉运动的不均匀性
    await new Promise(function(r) { setTimeout(r, rand(5, 15)); });
  }
}

/**
 * 点击元素（完整的模拟流程）
 */
async function humanClick(page, selectorOrEl) {
  var el = (typeof selectorOrEl === 'string')
    ? await page.$(selectorOrEl)
    : selectorOrEl;

  if (!el) throw new Error('元素未找到');

  var box = await el.boundingBox();
  if (!box) throw new Error('无法获取元素位置');

  // 目标位置：元素中心 + 随机偏移
  var targetX = box.x + box.width / 2 + rand(-3, 3);
  var targetY = box.y + box.height / 2 + rand(-3, 3);

  // 先从当前位置移到目标附近
  var currentPos = { x: 0, y: 0 };
  try { currentPos = await page.evaluate(function() { return { x: 0, y: 0 }; }); } catch(e) {}

  // 贝塞尔曲线移动
  await moveMouseBezier(page, rand(100, 300), rand(100, 300), targetX, targetY);

  // 悬停微停顿
  await new Promise(function(r) { setTimeout(r, rand(50, 200)); });

  // 点击（带随机延迟）
  await page.mouse.click(targetX, targetY, { delay: rand(30, 120) });

  // 点击后停顿
  await new Promise(function(r) { setTimeout(r, rand(100, 400)); });
}

/**
 * 自然滚动（模拟人手动滚动）
 */
async function humanScroll(page, direction, times) {
  var t = times || 1;
  for (var i = 0; i < t; i++) {
    // 每次滚动距离不同（像真人在读页面）
    var step = direction === 'down'
      ? rand(200, 500)
      : -rand(100, 300);

    await page.evaluate(function(s) { window.scrollBy(0, s); }, step);

    // 滚动后停顿（模拟阅读）
    await new Promise(function(r) { setTimeout(r, rand(500, 1500)); });

    // 偶尔小幅回滚（模拟目光追错行）
    if (Math.random() < 0.15) {
      await page.evaluate(function() { window.scrollBy(0, -rand(30, 80)); });
      await new Promise(function(r) { setTimeout(r, rand(200, 600)); });
    }
  }
}

/**
 * 加载完成 + 随机后等待
 */
async function waitForPageLoad(page, timeout) {
  var t = timeout || 8000;
  try {
    await page.waitForLoadState('domcontentloaded', { timeout: t });
  } catch (e) {
    // ignore timeout
  }
  // 等待时间随机化（模拟真实用户的阅读节奏）
  await new Promise(function(r) { setTimeout(r, rand(1500, 3000)); });
}

/**
 * 进入页面前的自然动作（模拟刚从别处点进来）
 */
async function naturalEntrance(page) {
  var vp = page.viewportSize();
  await moveMouseBezier(page, rand(50, 200), rand(50, 100), rand(vp.width - 200, vp.width), rand(100, 200));
  await new Promise(function(r) { setTimeout(r, rand(300, 800)); });
}

module.exports = {
  rand, wait, moveMouseBezier, humanClick, humanScroll, waitForPageLoad, naturalEntrance,
};
