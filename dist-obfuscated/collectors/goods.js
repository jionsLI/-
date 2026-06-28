const { wait, naturalEntrance, humanScroll } = require('../human-simulator');

/**
 * 商品管理采集器
 * 精确提取商品列表数据（名称、价格、库存、销量等）
 */
async function collect(page) {
  console.log('[商品管理] 开始采集...');

  await page.goto('https://mms.pinduoduo.com/goods/goods_list', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await naturalEntrance(page);
  await wait(2500);

  console.log('[商品管理] 正在提取商品数据...');

  var data = await page.evaluate(function() {
    var r = { header: [], products: [] };
    var text = document.body.innerText || '';

    // 商品数统计
    var totalMatch = text.match(/共\s*([\d,]+)\s*条/);
    r.totalCount = totalMatch ? totalMatch[1] : '?';

    // 提取表头
    var headerEls = document.querySelectorAll(
      'thead tr th, [class*="table-header"] [class*="cell"], ' +
      '[class*="header"] [class*="col"], th'
    );
    headerEls.forEach(function(h) {
      var t = h.textContent.trim().replace(/\s+/g, ' ');
      if (t && t.length < 30 && !r.header.includes(t)) r.header.push(t);
    });

    // 提取商品行（优先找商品列表专用的行容器）
    var productRows = document.querySelectorAll(
      '[class*="el-table__row"], ' +
      '[class*="ant-table-row"], ' +
      '[class*="goods-row"], ' +
      '[class*="product-row"], ' +
      'tbody tr'
    );
    var maxRows = 200;
    productRows.forEach(function(row) {
      if (r.products.length >= maxRows) return;
      var cells = row.querySelectorAll('td, [class*="cell"]');
      var rd = [];
      cells.forEach(function(c) {
        var t = c.textContent.trim().replace(/\s+/g, ' ').substring(0, 120);
        if (t) rd.push(t);
      });
      // 商品行至少有 3 个字段
      if (rd.length >= 3) r.products.push(rd);
    });

    // 备用：如果没取到行，尝试从商品卡片中提取
    if (r.products.length < 3) {
      var cards = document.querySelectorAll('[class*="goods-item"], [class*="product-item"], [class*="card"]');
      cards.forEach(function(card) {
        if (r.products.length >= maxRows) return;
        var text = card.textContent.trim().replace(/\s+/g, ' | ');
        if (text && text.length > 10 && text.length < 500) {
          r.products.push([text]);
        }
      });
    }

    return r;
  });

  console.log('[商品管理] 表头: ' + JSON.stringify(data.header));
  console.log('[商品管理] 总计: ' + data.totalCount + ' 条');
  console.log('[商品管理] 已提取: ' + data.products.length + ' 行');
  if (data.products.length > 0) {
    console.log('[商品管理] 首行: ' + JSON.stringify(data.products[0]));
  }

  await humanScroll(page, 'down', 2);
  await wait(1000);

  console.log('[商品管理] 采集完成');
  return data;
}

module.exports = { collect };
