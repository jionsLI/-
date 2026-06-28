/**
 * ?? ��ҵ���Ʒ�����
 * ͨ��ģ���û��� PDD ��ҳ�������ɼ��ȴʺ���ҵ��������
 * ��ȫģ���˹������Ϊ���������κ��ڲ� API
 */
const { wait, humanScroll, humanClick } = require("../human-simulator");
const { smartClick, smartWaitForPage } = require("../dom-helper");

/**
 * ������Ʒ������ȡ��ҵ�ȴ�
 */
function extractHotKeywords(products) {
  var wordFreq = {};
  var stopWords = ["��", "��", "��", "��", "��", "��", "��", "��", "��", "��", "һ",
    "��", "��", "Ҳ", "��", "��", "˵", "Ҫ", "ȥ", "��", "��", "��", "û��", "��",
    "��", "�Լ�", "��", "��", "��", "��", "��", "С", "�¿�", "2025", "2026",
    "����", "�Ƽ�", "����", "����", "����"];

  products.forEach(function(p) {
    var name = (p.goods_name || p.name || "").replace(/[^\u4e00-\u9fff]/g, " ");
    // ��ȡ2�ִʺ�3�ִ�
    for (var i = 0; i < name.length - 1; i++) {
      var w2 = name.substring(i, i + 2);
      if (w2.length === 2 && /[\u4e00-\u9fff]/.test(w2[0]) && /[\u4e00-\u9fff]/.test(w2[1])) {
        if (stopWords.indexOf(w2) < 0) wordFreq[w2] = (wordFreq[w2] || 0) + 1;
      }
    }
    for (var j = 0; j < name.length - 2; j++) {
      var w3 = name.substring(j, j + 3);
      if (w3.length === 3 && /[\u4e00-\u9fff]/.test(w3[0]) && /[\u4e00-\u9fff]/.test(w3[1]) && /[\u4e00-\u9fff]/.test(w3[2])) {
        if (stopWords.indexOf(w3) < 0) wordFreq[w3] = (wordFreq[w3] || 0) + 1;
      }
    }
  });

  // ����ȡǰ30
  var sorted = Object.keys(wordFreq).sort(function(a, b) {
    return wordFreq[b] - wordFreq[a];
  }).slice(0, 30).map(function(w) {
    return { word: w, count: wordFreq[w] };
  });

  return sorted;
}

/**
 * ͨ�������ɼ���ҵ��Ʒ����
 * ��ȫģ���˹�������ؼ��� �� ���������� �� �������� �� �ɼ���Ʒ��Ϣ
 */
async function collect(page, keywords) {
  console.log("[��ҵ����] ========================");
  console.log("[��ҵ����] ģ������ �� �ɼ���ҵ����");
  console.log("[��ҵ����] ========================");

  var allProducts = [];
  var seenIds = new Set();

  // ���� API ��Ӧ���������ռ����ݣ���ͨ�� API ��ȡ�������ݣ�
  page.on("response", async function(response) {
    var url = response.url();
    if (url.includes("query_tf_goods_info")) {
      try {
        var json = await response.json();
        if (json.success && json.result && Array.isArray(json.result)) {
          json.result.forEach(function(p) {
            if (!seenIds.has(p.goods_id)) {
              seenIds.add(p.goods_id);
              allProducts.push({
                goods_id: p.goods_id,
                goods_name: p.goods_name || "",
                thumb_url: p.thumb_url || "",
                source: "api_intercept"
              });
            }
          });
        }
      } catch(e) {}
    }
  });

  // �����ؼ��ʽ�������
  var maxKw = Math.min(keywords.length, 5);
  for (var ki = 0; ki < maxKw; ki++) {
    var kw = keywords[ki];
    if (!kw || kw.length < 2) continue;

    console.log("[��ҵ����] ?? ����: \"" + kw + "\"...");

    // ģ���˹���������
    await page.goto("https://www.pinduoduo.com", { waitUntil: "domcontentloaded", timeout: 20000 });
    await wait(2000);

    // ģ����������
    var searchClicked = await smartClick(page, [
      "input[class*=\"search\"]",
      "[class*=\"search\"] input",
      "[class*=\"search-box\"]",
      "input[type=\"text\"]"
    ], { text: "", timeout: 3000 });

    if (searchClicked) {
      await wait(500);
      // ģ���˹����루����ַ���
      await page.click("input[class*=\"search\"], [class*=\"search\"] input");
      await wait(300);
      // ���
      await page.keyboard.press('Control+a');
      await page.keyboard.press("Delete");
      await wait(200);
      // ��������
      for (var ci = 0; ci < kw.length; ci++) {
        await page.keyboard.type(kw[ci], { delay: Math.floor(Math.random() * 80) + 40 });
      }
      await wait(500);
      // �س�����
      await page.keyboard.press("Enter");
      await wait(3000);
    } else {
      // ���ã�ֱ�ӵ���������URL
      await page.goto("https://www.pinduoduo.com/?q=" + encodeURIComponent(kw), {
        waitUntil: "domcontentloaded", timeout: 20000
      });
      await wait(3000);
    }

    // ģ��������������ظ�����Ʒ
    var beforeCount = allProducts.length;
    for (var si = 0; si < 3; si++) {
      await humanScroll(page, "down", 1);
      await wait(1500);
    }

    var afterCount = allProducts.length;
    console.log("  �� " + kw + ": �ɼ��� " + (afterCount - beforeCount) + " ����Ʒ");
  }

  // ������ҵ�ȴ�
  var hotKeywords = extractHotKeywords(allProducts);

  // ͳ��Ʒ��ֲ�
  var categoryDist = {};
  allProducts.forEach(function(p) {
    var name = p.goods_name || "";
    var cat = "����";
    if (/Ůװ|Ůȹ|����ȹ|T��|����|����|��֯|����|���ȿ�|ţ�п�|���п�/.test(name)) cat = "Ůװ";
    else if (/��װ|polo|����|��/.test(name)) cat = "��װ";
    else if (/ͯװ|��ͯ|Ӥ��|��ͯ|Ůͯ/.test(name)) cat = "ͯװ";
    else if (/Ь|ѥ|��Ь|��Ь/.test(name)) cat = "Ь��";
    else if (/��|����|���/.test(name)) cat = "���";
    else if (/����|��Ĥ|����|��ɹ|����|��ױ|��ױ|��ˮ/.test(name)) cat = "��ױ";
    else if (/ʳƷ|��ʳ|����|ˮ��|��ʳ|��Ҷ/.test(name)) cat = "ʳƷ";
    else if (/�Ҿ�|�ҷ�|����|����|����/.test(name)) cat = "�Ҿ�";
    else if (/����|�ֻ�|���|����|������|֧��|����/.test(name)) cat = "����";
    categoryDist[cat] = (categoryDist[cat] || 0) + 1;
  });

  var sortedCats = Object.keys(categoryDist).sort(function(a, b) {
    return categoryDist[b] - categoryDist[a];
  });

  console.log("\n[��ҵ����] ?? Ʒ��ֲ�:");
  sortedCats.forEach(function(cat) {
    console.log("  " + cat + ": " + categoryDist[cat] + " �� (" + 
      Math.round(categoryDist[cat] / allProducts.length * 100) + "%)");
  });

  console.log("\n[��ҵ����] ?? ��ҵ�ȴ� Top15:");
  hotKeywords.slice(0, 15).forEach(function(item, idx) {
    console.log("  " + (idx + 1) + ". ��" + item.word + "������ " + item.count + " ��");
  });

  return {
    collectedAt: new Date().toISOString(),
    totalProducts: allProducts.length,
    keywords: keywords,
    categoryDistribution: sortedCats.map(function(c) {
      return { category: c, count: categoryDist[c], ratio: Math.round(categoryDist[c] / allProducts.length * 100) };
    }),
    hotKeywords: hotKeywords.slice(0, 30),
    topProducts: allProducts.slice(0, 20).map(function(p) {
      return { name: p.goods_name, source: p.source };
    }),
  };
}

module.exports = { collect };
