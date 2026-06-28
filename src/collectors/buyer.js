/**
 * 🛒 买家端竞品深度监控
 * 通过模拟用户浏览 PDD 首页和搜索页，采集竞品数据
 * 全链路模拟人工操作，0 API 调用
 */
const { wait, humanScroll, humanClick } = require("../human-simulator");
const { smartClick, smartWaitForPage } = require("../dom-helper");

/**
 * 从搜索结果页提取商品详情（价格、销量、店铺名）
 * 模拟人工浏览商品卡片
 */
async function extractSearchResults(page) {
  return await page.evaluate(function() {
    var items = [];
    var maxItems = 50;

    // 尝试多种商品卡片选择器
    var cardSelectors = [
      "[class*=\"goods-card\"]",
      "[class*=\"product-item\"]",
      "[class*=\"goods-item\"]",
      "[class*=\"_item\"]",
      "[class*=\"card\"]",
      "a[class*=\"goods\"]",
    ];

    var cards = [];
    for (var si = 0; si < cardSelectors.length; si++) {
      var found = document.querySelectorAll(cardSelectors[si]);
      if (found.length > 0) { cards = found; break; }
    }

    // 备用：找所有带商品链接的卡片
    if (cards.length === 0) {
      var links = document.querySelectorAll("a[href*=\"goods\"], a[href*=\"product\"]");
      links.forEach(function(a) {
        var card = a.closest("[class]");
        if (card && card.textContent.length > 20 && !items.some(function(i) { return i.name === a.textContent.trim().substring(0, 20); })) {
          items.push({
            name: a.textContent.trim().replace(/\s+/g, " ").substring(0, 60),
            url: a.href || "",
            source: "link"
          });
        }
      });
      return items.slice(0, maxItems);
    }

    cards.forEach(function(card) {
      if (items.length >= maxItems) return;
      var text = card.textContent.trim().replace(/\s+/g, " ");

      // 提取价格
      var priceMatch = text.match(/[¥￥]?\s*([\d,]+\.\d{2})/);
      var price = priceMatch ? priceMatch[1] : "";

      // 提取销量
      var salesMatch = text.match(/(\d+[\.\d]*(?:万|件|人已拼|已售|单))/);
      var sales = salesMatch ? salesMatch[1] : "";

      // 提取商品名（取第一段较长的文本）
      var nameMatch = text.match(/([\u4e00-\u9fff\w\s\-、，。！？、（）()]{5,60})/);
      var name = nameMatch ? nameMatch[1].trim().substring(0, 50) : text.substring(0, 30);

      // 提取店铺名
      var shopMatch = card.textContent.match(/([\u4e00-\u9fff]{2,10})店/);
      var shop = shopMatch ? shopMatch[0] : "";

      items.push({
        name: name,
        price: price,
        sales: sales,
        shop: shop,
        source: "card"
      });
    });

    return items.slice(0, maxItems);
  });
}

/**
 * 模拟浏览商品详情页，获取更多信息
 */
async function browseProductDetail(page, url) {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
    await wait(2000);
    // 模拟浏览行为：滚动、停留
    await humanScroll(page, "down", 2);
    await wait(1000);

    var detail = await page.evaluate(function() {
      var text = document.body.innerText || "";

      // 提取价格
      var price = text.match(/[¥￥]\s*([\d,]+\.\d{2})/);
      // 提取原价
      var origPrice = text.match(/原价[：:]\s*[¥￥]?\s*([\d,]+\.\d{2})/);
      // 提取已拼件数
      var sales = text.match(/(\d+[\.\d]*(?:万|))?件?已拼/);
      // 提取店铺名
      var shop = text.match(/([\u4e00-\u9fff]{2,10})店/);
      // 提取商品参数
      var params = text.match(/参数[\s\S]{0,200}?(?:品牌|尺码|颜色|材质)[\s\S]{0,200}?(?:\n\n|$)/);

      return {
        price: price ? price[0] : "",
        originalPrice: origPrice ? origPrice[1] : "",
        sales: sales ? sales[0] : "",
        shop: shop ? shop[0] : "",
        hasParams: params ? true : false,
      };
    });

    return detail;
  } catch(e) {
    return { error: e.message };
  }
}

/**
 * 主采集函数
 */
async function collect(page, keywords) {
  console.log("[竞品监控] ========================");
  console.log("[竞品监控] 模拟浏览 · 竞品深度采集");
  console.log("[竞品监控] ========================");

  var allItems = [];
  var maxKw = Math.min(keywords.length, 5);

  for (var ki = 0; ki < maxKw; ki++) {
    var kw = keywords[ki];
    if (!kw || kw.length < 2) continue;

    console.log("[竞品监控] 🔍 搜索 \"" + kw + "\"...");

    // 模拟搜索
    var searchUrl = "https://www.pinduoduo.com/?q=" + encodeURIComponent(kw);
    await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    await wait(2000);

    // 模拟滚动浏览
    for (var s = 0; s < 3; s++) {
      await humanScroll(page, "down", 1);
      await wait(1200);
    }

    // 提取搜索结果
    var items = await extractSearchResults(page);
    console.log("  → 找到 " + items.length + " 个商品");

    // 取前几个查看详情（模拟人工点击查看）
    var maxDetail = Math.min(items.length, 3);
    for (var di = 0; di < maxDetail; di++) {
      var item = items[di];
      console.log("  [详情] 查看: " + (item.name || "").substring(0, 30) + "...");

      if (item.url && item.url.startsWith("http")) {
        var detail = await browseProductDetail(page, item.url);
        item.detail = detail;
        if (detail.price) console.log("   价格: " + detail.price + " | 销量: " + (detail.sales || "?"));
      }

      // 回到搜索结果页
      if (di < maxDetail - 1) {
        await page.goBack({ waitUntil: "domcontentloaded", timeout: 15000 });
        await wait(2000);
      }
    }

    allItems = allItems.concat(items);
  }

  // 分析竞品价格分布
  var prices = allItems.filter(function(i) { return i.price; }).map(function(i) {
    return parseFloat(i.price.replace(/[¥￥,\s]/g, ""));
  }).filter(function(p) { return !isNaN(p) && p > 0; });

  var priceStats = {};
  if (prices.length > 0) {
    var sorted = prices.sort(function(a, b) { return a - b; });
    priceStats = {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      avg: Math.round(sorted.reduce(function(a, b) { return a + b; }, 0) / sorted.length * 100) / 100,
      median: sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)],
      count: sorted.length,
    };
  }

  // 按价格区间分组
  var priceRanges = { "0-20": 0, "20-50": 0, "50-100": 0, "100-200": 0, "200+": 0 };
  prices.forEach(function(p) {
    if (p <= 20) priceRanges["0-20"]++;
    else if (p <= 50) priceRanges["20-50"]++;
    else if (p <= 100) priceRanges["50-100"]++;
    else if (p <= 200) priceRanges["100-200"]++;
    else priceRanges["200+"]++;
  });

  console.log("\n[竞品监控] 📊 价格分析 (" + prices.length + " 个商品):");
  console.log("  价格区间: " + JSON.stringify(priceRanges));
  if (priceStats.avg) console.log("  均价: ¥" + priceStats.avg + " | 中位数: ¥" + priceStats.median);

  return {
    collectedAt: new Date().toISOString(),
    keywords: keywords,
    totalProducts: allItems.length,
    prices: priceStats,
    priceRanges: priceRanges,
    products: allItems.slice(0, 60).map(function(item) {
      return {
        name: item.name,
        price: item.price,
        sales: item.sales || (item.detail ? item.detail.sales : ""),
        shop: item.shop || (item.detail ? item.detail.shop : ""),
        price2: item.detail ? item.detail.price : "",
      };
    }),
  };
}

module.exports = { collect };
