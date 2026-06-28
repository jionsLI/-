/**
 * 智能 DOM 辅助工具
 * 提供容错选择器、智能元素定位，适配 PDD 页面结构变化
 * 所有操作通过模拟人工方式进行
 */
const { wait, humanClick, humanScroll } = require("./human-simulator");

// ==========================================
// 多选择器容错查找
// ==========================================
async function findElement(page, selectors, options = {}) {
  var timeout = options.timeout || 8000;
  var visible = options.visible !== false;
  var start = Date.now();

  // 文本匹配备用
  var textMatch = options.text;
  
  while (Date.now() - start < timeout) {
    // 尝试每个选择器
    for (var si = 0; si < selectors.length; si++) {
      var s = selectors[si];
      try {
        var el = await page.$(s);
        if (!el) continue;
        if (visible) {
          var box = await el.boundingBox();
          if (!box || box.width === 0 || box.height === 0) continue;
        }
        return el;
      } catch(e) { continue; }
    }

    // 如果指定了文本，用文本模糊匹配
    if (textMatch) {
      try {
        var found = await page.evaluate(function(text) {
          var all = document.querySelectorAll("button, a, span, div, td, th, li, [class*=\"cell\"], [class*=\"item\"]");
          for (var i = 0; i < all.length; i++) {
            if (all[i].textContent.trim().includes(text) && all[i].offsetWidth > 0 && all[i].offsetHeight > 0) {
              return i;
            }
          }
          return -1;
        }, textMatch);
        if (found >= 0) {
          var el = await page.evaluateHandle(function(idx) {
            var all = document.querySelectorAll("button, a, span, div, td, th, li, [class*=\"cell\"], [class*=\"item\"]");
            return all[idx];
          }, found);
          return el.asElement();
        }
      } catch(e) {}
    }

    await wait(500);
  }
  return null;
}

// ==========================================
// 智能点击（多选择器 + 文本回退）
// ==========================================
async function smartClick(page, selectors, options = {}) {
  var el = await findElement(page, selectors, options);
  if (!el) {
    // 最后尝试：用文本在页面中查找可点击元素
    if (options.text) {
      var clicked = await page.evaluate(function(text) {
        var all = document.querySelectorAll("button, a, [role=\"button\"], [class*=\"btn\"], [class*=\"tab\"], li, span, div");
        for (var i = 0; i < all.length; i++) {
          if (all[i].textContent.trim() === text && all[i].offsetWidth > 0 && all[i].offsetHeight > 0) {
            all[i].click();
            return true;
          }
        }
        return false;
      }, options.text);
      if (clicked) {
        console.log("  [智能点击] 通过文本 \"" + options.text + "\" 点击成功");
        await wait(1000);
        return true;
      }
    }
    console.log("  [智能点击] ❌ 未找到元素");
    return false;
  }
  await humanClick(page, el);
  return true;
}

// ==========================================
// 智能获取表格数据（兼容多种表格结构）
// ==========================================
async function smartGetTableData(page, tableSelectors) {
  return await page.evaluate(function(selList) {
    var result = { header: [], rows: [], found: false };

    // 尝试每种选择器
    for (var si = 0; si < selList.length; si++) {
      var tables = document.querySelectorAll(selList[si]);
      if (tables.length === 0) continue;

      tables.forEach(function(tbl) {
        // 提取表头
        var headerRow = tbl.querySelector("thead tr");
        if (headerRow) {
          headerRow.querySelectorAll("th, td").forEach(function(cell) {
            var t = cell.textContent.trim().replace(/\s+/g, " ");
            if (t && t.length < 40 && !result.header.includes(t)) {
              result.header.push(t);
            }
          });
        }
        // 提取数据行
        var bodyRows = tbl.querySelectorAll("tbody tr");
        bodyRows.forEach(function(row) {
          var cells = row.querySelectorAll("td");
          var rowData = [];
          cells.forEach(function(cell) {
            var t = cell.textContent.trim().replace(/\s+/g, " ").substring(0, 120);
            if (t) rowData.push(t);
          });
          if (rowData.length >= 2) result.rows.push(rowData);
        });
      });
      if (result.header.length > 0 || result.rows.length > 0) {
        result.found = true;
        break;
      }
    }

    // 备用：通用表格模式
    if (!result.found) {
      var allTables = document.querySelectorAll("table, [role=\"grid\"], [class*=\"table\"]");
      allTables.forEach(function(tbl) {
        var rows = tbl.querySelectorAll("tr");
        rows.forEach(function(row, idx) {
          var cells = row.querySelectorAll("td, th");
          var rowData = [];
          cells.forEach(function(cell) {
            var t = cell.textContent.trim().replace(/\s+/g, " ").substring(0, 120);
            if (t) rowData.push(t);
          });
          if (rowData.length >= 2) {
            if (idx === 0 && row.querySelector("th")) {
              result.header = rowData;
            } else {
              result.rows.push(rowData);
            }
          }
        });
      });
    }

    return result;
  }, tableSelectors);
}

// ==========================================
// 智能等待页面加载（检测内容变化）
// ==========================================
async function smartWaitForPage(page, urlPattern, timeout) {
  var t = timeout || 20000;
  var start = Date.now();

  // 先导航
  try {
    await page.goto(urlPattern, { waitUntil: "domcontentloaded", timeout: t });
  } catch(e) {
    console.log("  [导航] 超时但继续: " + e.message.substring(0, 50));
  }

  // 等待页面内容稳定（DOM 不再变化）
  await wait(2000);
  
  var stable = await page.evaluate(function() {
    return new Promise(function(resolve) {
      var lastHTML = document.body.innerHTML.length;
      var checks = 0;
      var timer = setInterval(function() {
        var current = document.body.innerHTML.length;
        if (Math.abs(current - lastHTML) < 100 || checks > 10) {
          clearInterval(timer);
          resolve(true);
        }
        lastHTML = current;
        checks++;
      }, 500);
    });
  });

  return true;
}

module.exports = { findElement, smartClick, smartGetTableData, smartWaitForPage };
