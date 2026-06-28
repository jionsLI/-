const { wait, naturalEntrance, humanScroll } = require('../human-simulator');

/**
 * 经营概览采集器
 * 专注提取核心经营指标：访客、浏览量、支付金额、订单数等
 */
async function collect(page) {
  console.log('[经营概览] 开始采集...');

  // 导航到首页
  await page.goto('https://mms.pinduoduo.com/home', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await naturalEntrance(page);
  await wait(2000);

  var data = await page.evaluate(function() {
    var r = { indicators: {}, realtime: {}, summary: {} };
    var text = document.body.innerText || '';

    // 提取首页关键数据（拼多多首页通常有固定格式的 KPI 卡片）
    var lines = text.split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l; });

    // 找到包含数字的 KPI 行（排除菜单和导航文字）
    var kpiLines = [];
    var menuKeywords = ['管理', '售后', '商品', '发货', '订单', '客服', '营销', '数据', '资金', '店铺', '设置'];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // 这行包含数字、不是菜单、不是太长
      if (/[\d,.%]/.test(line) && line.length < 50) {
        var isMenu = false;
        for (var j = 0; j < menuKeywords.length; j++) {
          if (lines[i-1] && lines[i-1].includes(menuKeywords[j]) && line.length < 10) {
            isMenu = true; break;
          }
        }
        if (!isMenu && !/客户端|版本|更新|下载/.test(line)) {
          kpiLines.push(line);
        }
      }
    }
    r.kpiLines = kpiLines.slice(0, 30);

    // 提取具体的经营指标
    var indicators = {
      '待付款': text.match(/待付款\s*(\d+)/),
      '待发货': text.match(/待发货\s*(\d+)/),
      '待收货': text.match(/待收货\s*(\d+)/),
      '退款/售后': text.match(/退款\/售后\s*(\d+)/),
      '售后待处理': text.match(/待商家处理售后\s*(\d+)/),
      '即将逾期': text.match(/即将逾期/),
      '可申诉': text.match(/可申诉[订单]*\s*(\d+)/),
      '未读站内信': text.match(/未读站内信\s*(\d+)/),
      '综合体验星级': text.match(/综合体验星级[\s\S]{0,10}?(\d+\.?\d*)/),
      '成长层级': text.match(/成长层级\s*(\d+)/),
      '店铺评分': text.match(/店铺评价分排名\s*([\d.]+%)/),
      '商品体检分': text.match(/商品体检分[\s\S]{0,10}?([\d.]+)/),
      '服务体验分': text.match(/服务体验分[\s\S]{0,10}?([\d.]+)/),
      '询单转化率': text.match(/询单转化率[\s\S]{0,10}?([\d.]+%)/),
    };
    for (var key in indicators) {
      if (indicators[key]) {
        r.indicators[key] = indicators[key][1] || indicators[key][0];
      }
    }

    // 实时经营数据
    var realtimeSection = text.match(/实时数据[\s\S]{0,1000}?(?:累计趋势|$)/);
    if (realtimeSection) {
      var rt = realtimeSection[0];
      var realtimeMetrics = {
        '成交金额': rt.match(/成交金额[\s\S]{0,20}?([\d,.]+)/),
        '成交订单数': rt.match(/成交订单数[\s\S]{0,20}?([\d]+)/),
        '推广花费': rt.match(/推广花费[\s\S]{0,20}?([\d,.]+)/),
        '商品访客数': rt.match(/商品访客数[\s\S]{0,20}?([\d]+)/),
        '商品浏览量': rt.match(/商品浏览量[\s\S]{0,20}?([\d]+)/),
        '商品评价数': rt.match(/商品评价数[\s\S]{0,20}?([\d]+)/),
      };
      for (var mk in realtimeMetrics) {
        if (realtimeMetrics[mk]) r.realtime[mk] = realtimeMetrics[mk][1];
      }
    }

    // 数据更新时间
    var timeMatch = text.match(/更新时间[：:]\s*([\d-:\s]+)/);
    if (timeMatch) r.updateTime = timeMatch[1].trim();

    // 数据时间范围
    var text2 = document.body.innerText || '';
    var timeMatch2 = text2.match(/实时数据[\s\S]{0,200}?更新时间[：:]\s*([\d-:\s]+)/);
    if (timeMatch2) r._updateTime = timeMatch2[1].trim();
    // 今日/昨日/7日/30日 Tab（了解当前查看的时间范围）
    var timeTabs = document.querySelectorAll('[class*="tab"], [class*="Tab"], [class*="time"], [class*="date"]');
    var timeLabels = [];
    timeTabs.forEach(function(t) {
      var txt = t.textContent.trim();
      if (/实时|昨日|7日|30日|今日|最近/.test(txt)) timeLabels.push(txt);
    });
    r._timeTabs = timeLabels;

    return r;
  });

  console.log('[经营概览] 关键指标:');
  for (var k in data.indicators) {
    console.log('  ' + k + ': ' + data.indicators[k]);
  }
  if (data.realtime && Object.keys(data.realtime).length > 0) {
    console.log('[经营概览] 实时数据:');
    for (var rk in data.realtime) {
      console.log('  ' + rk + ': ' + data.realtime[rk]);
    }
  }
  if (data.kpiLines && data.kpiLines.length > 0) {
    console.log('[经营概览] 其他指标: ' + data.kpiLines.length + ' 条');
  }

  await wait(1000);
  console.log('[经营概览] 采集完成');
  return data;
}

module.exports = { collect };

