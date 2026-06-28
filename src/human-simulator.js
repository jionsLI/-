const config = require("./config");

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
 * 贝塞尔曲线鼠标移动
 */
async function moveMouseBezier(page, fromX, fromY, toX, toY) {
  var dist = Math.sqrt(Math.pow(toX - fromX, 2) + Math.pow(toY - fromY, 2));
  var controlPoints = [
    { x: fromX, y: fromY },
    { x: fromX + (toX - fromX) * 0.25 + rand(-dist * 0.1, dist * 0.1),
      y: fromY + (toY - fromY) * 0.25 + rand(-dist * 0.1, dist * 0.1) },
    { x: fromX + (toX - fromX) * 0.75 + rand(-dist * 0.1, dist * 0.1),
      y: fromY + (toY - fromY) * 0.75 + rand(-dist * 0.1, dist * 0.1) },
    { x: toX, y: toY },
  ];

  var steps = Math.max(8, Math.min(25, Math.floor(dist / 50)));
  var prev = { x: fromX, y: fromY };

  for (var i = 1; i <= steps; i++) {
    var t = i / steps;
    var eased = t < 0.5
      ? 2 * t * t
      : 1 - Math.pow(-2 * t + 2, 2) / 2;
    var pt = bezierPoint(eased, controlPoints);
    if (Math.abs(pt.x - prev.x) < 2 && Math.abs(pt.y - prev.y) < 2) continue;
    await page.mouse.move(pt.x, pt.y);
    prev = pt;
    await new Promise(function(r) { setTimeout(r, rand(5, 15)); });
  }
}

/**
 * 点击元素
 */
async function humanClick(page, selectorOrEl) {
  var el = (typeof selectorOrEl === "string")
    ? await page.$(selectorOrEl)
    : selectorOrEl;
  if (!el) throw new Error("元素未找到");
  var box = await el.boundingBox();
  if (!box) throw new Error("无法获取元素位置");
  var targetX = box.x + box.width / 2 + rand(-3, 3);
  var targetY = box.y + box.height / 2 + rand(-3, 3);
  await moveMouseBezier(page, rand(100, 300), rand(100, 300), targetX, targetY);
  await new Promise(function(r) { setTimeout(r, rand(50, 200)); });
  await page.mouse.click(targetX, targetY, { delay: rand(30, 120) });
  await new Promise(function(r) { setTimeout(r, rand(100, 400)); });
}

/**
 * 自然滚动 - 修复版：在 page.evaluate 内部使用自包含的随机数
 */
async function humanScroll(page, direction, times) {
  var t = times || 1;
  for (var i = 0; i < t; i++) {
    // 在 evaluate 内部计算随机数，避免引用外部函数
    await page.evaluate(function(dir) {
      var stepSize = dir === "down"
        ? Math.floor(Math.random() * 300) + 200   // 200~500
        : -(Math.floor(Math.random() * 200) + 100); // -100~-300
      window.scrollBy(0, stepSize);
    }, direction);

    // 滚动后停顿
    await new Promise(function(r) { setTimeout(r, rand(500, 1500)); });

    // 偶尔小幅回滚
    if (Math.random() < 0.15) {
      await page.evaluate(function() {
        window.scrollBy(0, -(Math.floor(Math.random() * 50) + 30));
      });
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
    await page.waitForLoadState("domcontentloaded", { timeout: t });
  } catch (e) { /* ignore timeout */ }
  await new Promise(function(r) { setTimeout(r, rand(1500, 3000)); });
}

/**
 * 进入页面前的自然动作
 */
async function naturalEntrance(page) {
  var vp = page.viewportSize();
  await moveMouseBezier(page, rand(50, 200), rand(50, 100), rand(vp.width - 200, vp.width), rand(100, 200));
  await new Promise(function(r) { setTimeout(r, rand(300, 800)); });
}

module.exports = {
  rand, wait, moveMouseBezier, humanClick, humanScroll, waitForPageLoad, naturalEntrance,
};
