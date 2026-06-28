const { wait, naturalEntrance, humanScroll } = require('../human-simulator');

/**
 * 财务数据采集器
 * 采集资金中心、对账中心等多个子页面
 */
async function collect(page) {
  console.log('[财务数据] 开始采集...');
  var result = {};

  // ---- 页面1: 资金中心 ----
  console.log('[财务数据] 资金中心...');
  try {
    await page.goto('https://mms.pinduoduo.com/cashier/finance/balance', { waitUntil: 'domcontentloaded', timeout: 30000 });
  } catch(e) {
    await page.goto('https://cashier.pinduoduo.com/main/finance?__app_code=113', { waitUntil: 'domcontentloaded', timeout: 30000 });
  }
  await naturalEntrance(page);
  await wait(2500);

  var balanceData = await page.evaluate(function() {
    var r = { indicators: {}, records: [] };
    var text = document.body.innerText || '';

    // 提取关键财务账户数据
    var labelPatterns = [
      ['货款账户', /货款账户[（(]元[）)][\s\S]{0,50}?([\d,]+\.\d{2})/],
      ['可用余额', /可用余额[：:]\s*([\d,]+\.\d{2})/],
      ['营销账户', /营销账户[（(]元[）)][\s\S]{0,50}?([\d,]+\.\d{2})/],
      ['营销可提现', /可提现余额[：:]\s*([\d,]+\.\d{2})/],
      ['店铺保证金', /店铺保证金[（(]元[）)][\s\S]{0,50}?([\d,]+\.\d{2})/],
      ['活动保证金', /活动保证金[（(]元[）)][\s\S]{0,50}?([\d,]+\.\d{2})/],
    ];
    for (var si = 0; si < labelPatterns.length; si++) {
      var m = text.match(labelPatterns[si][1]);
      if (m) r.indicators[labelPatterns[si][0]] = m[1];
    }

    // 提取所有金额
    var allAmounts = text.match(/[\d,]+\.\d{2}/g) || [];
    r.amounts = [...new Set(allAmounts)].slice(0, 30);

    // 提取提现记录表格
    var tables = document.querySelectorAll('table, [role="grid"]');
    tables.forEach(function(tbl) {
      var rows = tbl.querySelectorAll('tr');
      rows.forEach(function(row) {
        var cells = row.querySelectorAll('td, th');
        var rd = [];
        cells.forEach(function(c) {
          var t = c.textContent.trim().replace(/\s+/g, ' ');
          if (t) rd.push(t);
        });
        if (rd.length >= 3) r.records.push(rd);
      });
    });

    return r;
  });

  result.balance = balanceData;
  console.log('[财务数据] 货款账户: ' + (balanceData.indicators['货款账户'] || '?'));
  console.log('[财务数据] 可用余额: ' + (balanceData.indicators['可用余额'] || '?'));
  console.log('[财务数据] 店铺保证金: ' + (balanceData.indicators['店铺保证金'] || '?'));

  await humanScroll(page, 'down', 2);
  await wait(1500);

  // ---- 页面2: 对账中心 ----
  console.log('[财务数据] 对账中心...');
  try {
    await page.goto('https://mms.pinduoduo.com/finance/reconciliation', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await wait(2000);
    var recData = await page.evaluate(function() {
      var text = document.body.innerText || '';
      var r = { text: text.substring(0, 500) };
      var tables = document.querySelectorAll('table, [role="grid"]');
      var records = [];
      tables.forEach(function(tbl) {
        var rows = tbl.querySelectorAll('tr');
        rows.forEach(function(row) {
          var cells = row.querySelectorAll('td, th');
          var rd = [];
          cells.forEach(function(c) {
            var t = c.textContent.trim().replace(/\s+/g, ' ');
            if (t) rd.push(t);
          });
          if (rd.length >= 2) records.push(rd);
        });
      });
      r.records = records;
      return r;
    });
    result.reconciliation = recData;
    console.log('[财务数据] 对账中心: ' + (recData.records?.length || 0) + ' 条');
  } catch(e) {
    console.log('[财务数据] 对账中心跳过: ' + e.message);
  }

  console.log('[财务数据] 采集完成');
  return result;
}

module.exports = { collect };
