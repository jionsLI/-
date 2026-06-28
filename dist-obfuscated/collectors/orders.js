const { wait, naturalEntrance, humanScroll } = require('../human-simulator');
const config = require('../config');

/**
 * 在页面上设置时间范围为指定的天数
 * 通过操作自定义 select 组件实现
 */
async function setTimeRange(page, targetDays) {
  var targetLabel = '近' + targetDays + '日';

  // 先检查当前值
  var currentLabel = await page.evaluate(function() {
    var els = document.querySelectorAll('[class*="IPT_mirror"]');
    for (var i = 0; i < els.length; i++) {
      var t = els[i].textContent.trim();
      if (/近\d+/.test(t)) return t;
    }
    return null;
  });

  if (currentLabel === targetLabel) {
    console.log('[筛选] 已经是 ' + targetLabel + '，无需修改');
    return true;
  }

  console.log('[筛选] 当前: ' + currentLabel + ' → 目标: ' + targetLabel);

  // 打开下拉
  var opened = await page.evaluate(function(label) {
    var all = document.querySelectorAll('[class*="ST_outerWrapper"]');
    for (var i = 0; i < all.length; i++) {
      if (all[i].textContent.trim().includes(label)) {
        var rect = all[i].getBoundingClientRect();
        all[i].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: rect.x + rect.width/2, clientY: rect.y + rect.height/2 }));
        all[i].dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, clientX: rect.x + rect.width/2, clientY: rect.y + rect.height/2 }));
        all[i].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: rect.x + rect.width/2, clientY: rect.y + rect.height/2 }));
        return true;
      }
    }
    return false;
  }, currentLabel || '');

  if (!opened) {
    console.log('[筛选] 无法打开下拉框');
    return false;
  }

  await wait(1000);

  // 选择目标选项
  var clicked = await page.evaluate(function(target) {
    var all = document.querySelectorAll('*');
    var found = null;
    all.forEach(function(el) {
      if (el.children.length === 0 && el.textContent.trim() === target) {
        var rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          found = el;
        }
      }
    });
    if (found) {
      found.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      found.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      found.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      return true;
    }
    return false;
  }, targetLabel);

  if (!clicked) {
    console.log('[筛选] 找不到选项: ' + targetLabel);
    return false;
  }

  // 等待页面刷新
  await wait(2000);

  // 验证
  var newLabel = await page.evaluate(function() {
    var els = document.querySelectorAll('[class*="IPT_mirror"]');
    for (var i = 0; i < els.length; i++) {
      var t = els[i].textContent.trim();
      if (/近\d+/.test(t)) return t;
    }
    return null;
  });
  console.log('[筛选] 修改后: ' + newLabel);
  return newLabel === targetLabel;
}

/**
 * 订单管理采集器
 */
async function collect(page) {
  console.log('[订单管理] 开始采集...');

  await page.goto('https://mms.pinduoduo.com/orders/list', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await naturalEntrance(page);
  await wait(2000);

  // 设置时间范围
  var days = config.collectDays || 30;
  var timeSet = await setTimeRange(page, Math.min(days, 90)); // PDD 最多支持近90日

  await wait(1500);

  console.log('[订单管理] 正在提取订单数据...');

  var data = await page.evaluate(function() {
    var r = { header: [], orders: [], summary: {} };
    var text = document.body.innerText || '';

    // 概要
    var summaryPatterns = [
      ['待付款', /待付款\s*(\d+)/],
      ['待发货', /待发货\s*(\d+)/],
      ['待收货', /待收货\s*(\d+)/],
      ['退款售后', /退款\/售后\s*(\d+)/],
      ['待打印', /待打印\s*(\d+)/],
    ];
    for (var si = 0; si < summaryPatterns.length; si++) {
      var m = text.match(summaryPatterns[si][1]);
      if (m) r.summary[summaryPatterns[si][0]] = m[1];
    }

    // 表头
    var headerEls = document.querySelectorAll('thead tr th, [class*="table-header"] [class*="cell"], [class*="header"] [class*="col"], th');
    headerEls.forEach(function(h) {
      var t = h.textContent.trim().replace(/\s+/g, ' ');
      if (t && t.length < 30 && !r.header.includes(t)) r.header.push(t);
    });

    // 订单行
    var maxRows = 200;
    var dataRows = document.querySelectorAll('tbody tr, [class*="el-table__row"], [class*="ant-table-row"], [class*="data-row"], [class*="order-row"]');
    dataRows.forEach(function(row) {
      if (r.orders.length >= maxRows) return;
      var cells = row.querySelectorAll('td, [class*="cell"], [class*="col"]');
      var rd = [];
      cells.forEach(function(c) {
        var t = c.textContent.trim().replace(/\s+/g, ' ').substring(0, 100);
        if (t && t.length > 0) rd.push(t);
      });
      if (rd.length >= 3) r.orders.push(rd);
    });

    // 备用
    if (r.orders.length < 3) {
      var genericTables = document.querySelectorAll('table');
      genericTables.forEach(function(tbl) {
        var rows = tbl.querySelectorAll('tr');
        rows.forEach(function(row) {
          if (r.orders.length >= maxRows) return;
          var cells = row.querySelectorAll('td');
          var rd = [];
          cells.forEach(function(c) {
            var t = c.textContent.trim().replace(/\s+/g, ' ').substring(0, 100);
            if (t) rd.push(t);
          });
          if (rd.length >= 3) r.orders.push(rd);
        });
      });
    }

    // 获取日期范围信息
    var inputs = document.querySelectorAll('input[type="text"]');
    inputs.forEach(function(inp) {
      if (inp.value && inp.value.includes('~')) {
        r._dateRange = inp.value.substring(0, 60);
      }
    });

    return r;
  });

  console.log('[订单管理] 表头: ' + JSON.stringify(data.header));
  console.log('[订单管理] 订单行: ' + data.orders.length + ' 行');
  console.log('[订单管理] 日期范围: ' + (data._dateRange || '?'));
  if (Object.keys(data.summary).length > 0) {
    console.log('[订单管理] 概要: ' + JSON.stringify(data.summary));
  }

  data._timeRangeSet = timeSet;
  data._collectDays = days;

  await wait(1000);
  console.log('[订单管理] 采集完成');
  return data;
}

module.exports = { collect };
