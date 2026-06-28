const { wait, naturalEntrance, humanScroll } = require('../human-simulator');

async function collect(page) {
  console.log('[售后管理] 开始采集...');

  await page.goto('https://mms.pinduoduo.com/aftersales/aftersale_list', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await naturalEntrance(page);
  await wait(2500);

  console.log('[售后管理] 正在提取售后数据...');

  var data = await page.evaluate(function() {
    var r = { header: [], records: [], summary: {} };
    var text = document.body.innerText || '';

    // 汇总
    var summaryPatterns = [
      ['待商家处理', /待商家处理(?:售后)?\s*(\d+)/],
      ['即将逾期', /即将逾期[售后]*\s*(\d+)/],
      ['可申诉', /可申诉[订单]*\s*(\d+)/],
    ];
    for (var si = 0; si < summaryPatterns.length; si++) {
      var m = text.match(summaryPatterns[si][1]);
      if (m) r.summary[summaryPatterns[si][0]] = m[1];
    }

    // 提取表头
    var headers = document.querySelectorAll('[class*="header_cell"], [class*="th"]');
    headers.forEach(function(h) {
      var t = h.textContent.trim();
      if (t && t.length < 20 && !r.header.includes(t)) r.header.push(t);
    });

    // 提取售后行
    var maxRows = 100;
    var itemRows = document.querySelectorAll('[class*="after-sales-table_item"], [class*="el-table__row"], [class*="data-row"], tbody tr');

    itemRows.forEach(function(row) {
      if (r.records.length >= maxRows) return;
      var cells = row.querySelectorAll('td, [class*="cell"], [class*="col"], [class*="item"]');
      var rd = [];
      cells.forEach(function(c) {
        var t = c.textContent.trim().replace(/\s+/g, ' ').substring(0, 100);
        if (t) rd.push(t);
      });
      if (rd.length >= 2) r.records.push(rd);
    });

    // 提取所有退款金额
    var refundAmounts = text.match(/退款[：:]\s*¥?([\d,.]+)/g) || [];
    r.refundAmounts = refundAmounts.slice(0, 20);

    // 提取所有实收金额
    var receivedAmounts = text.match(/实收[：:]\s*¥?([\d,.]+)/g) || [];
    r.receivedAmounts = receivedAmounts.slice(0, 20);

    // 提取售后类型统计
    var typeCounts = {};
    var types = text.match(/售后类型[\s\S]{0,200}/);
    if (types) {
      var typeMatches = types[0].match(/(退款|退货|换货|仅退款)\s*(\d+)/g);
      if (typeMatches) {
        typeMatches.forEach(function(tm) {
          var parts = tm.match(/(退款|退货|换货|仅退款)\s*(\d+)/);
          if (parts) typeCounts[parts[1]] = parts[2];
        });
      }
    }
    r.typeCounts = typeCounts;

    // 售后状态统计
    var statusCounts = {};
    var statuses = text.match(/售后状态[\s\S]{0,200}/);
    if (statuses) {
      var statusMatches = statuses[0].match(/(待商家处理|待处理|已同意|已拒绝|已完成|已关闭|退款中)\s*(\d+)/g);
      if (statusMatches) {
        statusMatches.forEach(function(sm) {
          var parts = sm.match(/(待商家处理|待处理|已同意|已拒绝|已完成|已关闭|退款中)\s*(\d+)/);
          if (parts) statusCounts[parts[1]] = parts[2];
        });
      }
    }
    r.statusCounts = statusCounts;

    return r;
  });

  console.log('[售后管理] 表头: ' + JSON.stringify(data.header));
  console.log('[售后管理] 售后记录: ' + data.records.length + ' 条');
  if (data.records.length > 0) {
    console.log('[售后管理] 首行: ' + JSON.stringify(data.records[0]));
  }
  if (data.typeCounts && Object.keys(data.typeCounts).length > 0) {
    console.log('[售后管理] 售后类型分布: ' + JSON.stringify(data.typeCounts));
  }
  if (Object.keys(data.summary).length > 0) {
    console.log('[售后管理] 汇总: ' + JSON.stringify(data.summary));
  }

  await humanScroll(page, 'down', 2);
  await wait(1000);

  console.log('[售后管理] 采集完成');
  return data;
}

module.exports = { collect };
