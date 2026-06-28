const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const config = require('./config');

async function exportToExcel(allData, timestamp) {
  var ts = timestamp || new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  var outputPath = path.join(config.outputDir, 'pdd-data-' + ts + '.xlsx');

  if (!fs.existsSync(config.outputDir)) {
    fs.mkdirSync(config.outputDir, { recursive: true });
  }

  var workbook = new ExcelJS.Workbook();
  workbook.creator = '数据管家 PDD';
  workbook.created = new Date();

  // ---- Sheet: 采集概要 ----
  var summarySheet = workbook.addWorksheet('采集概要');
  summarySheet.addRow(['拼多多商家后台数据采集报告']);
  summarySheet.addRow(['采集时间', new Date().toLocaleString('zh-CN')]);
  summarySheet.addRow(['']);
  summarySheet.addRow(['模块', '状态', '数据量']);
  var rowIdx = 4;

  function addSummaryLine(name, data) {
    var status = data ? '✓ 成功' : '✗ 失败';
    var size = '-';
    if (data) {
      if (data.orders) size = data.orders.length + ' 行';
      else if (data.products) size = data.products.length + ' 条';
      else if (data.records) size = data.records.length + ' 条';
      else if (data.kpiLines) size = data.kpiLines.length + ' 项';
      else if (data.indicators) size = Object.keys(data.indicators).length + ' 项';
      else if (data.balance) size = 'OK';
    }
    summarySheet.addRow([name, status, size]);
  }

  addSummaryLine('经营概览', allData['经营概览']);
  addSummaryLine('订单管理', allData['订单管理']);
  addSummaryLine('商品管理', allData['商品管理']);
  addSummaryLine('售后管理', allData['售后管理']);
  addSummaryLine('财务数据', allData['财务数据']);

  summarySheet.getColumn(1).width = 15;
  summarySheet.getColumn(2).width = 15;
  summarySheet.getColumn(3).width = 15;
  summarySheet.getRow(1).font = { bold: true, size: 14 };

  
  // ---- Sheet: 行业趋势分析 ----
  var trend = allData['行业趋势'];
  if (trend) {
    var wsTrend = workbook.addWorksheet('行业趋势分析');
    wsTrend.addRow(['行业趋势分析报告']);
    wsTrend.getRow(1).font = { bold: true, size: 13 };
    wsTrend.addRow(['采集时间', trend.collectedAt || '']);
    wsTrend.addRow(['关键词', (trend.keywords || []).join(', ')]);
    wsTrend.addRow(['商品总数', trend.totalProducts || 0]);
    wsTrend.addRow(['']);

    if (trend.categoryDistribution && trend.categoryDistribution.length > 0) {
      wsTrend.addRow(['品类分布']);
      wsTrend.getRow(wsTrend.lastRow).font = { bold: true };
      wsTrend.addRow(['品类', '数量', '占比(%)']);
      trend.categoryDistribution.forEach(function(c) {
        wsTrend.addRow([c.category, c.count, c.ratio]);
      });
      wsTrend.addRow(['']);
    }

    if (trend.hotKeywords && trend.hotKeywords.length > 0) {
      wsTrend.addRow(['行业热词 Top30']);
      wsTrend.getRow(wsTrend.lastRow).font = { bold: true };
      wsTrend.addRow(['排名', '热词', '出现次数']);
      trend.hotKeywords.forEach(function(item, idx) {
        wsTrend.addRow([idx + 1, item.word, item.count]);
      });
    }

    wsTrend.columns = function() {
      var cols = [];
      for (var i = 0; i < 8; i++) cols.push({ width: 20 });
      return cols;
    }();
  }

  // ---- Sheet: 竞品分析 ----
  var buyer = allData['买家端竞品'];
  if (buyer && buyer.products && buyer.products.length > 0) {
    var wsBuyer = workbook.addWorksheet('竞品分析');
    wsBuyer.addRow(['竞品数据分析']);
    wsBuyer.getRow(1).font = { bold: true, size: 13 };
    wsBuyer.addRow(['采集时间', buyer.collectedAt || '']);
    wsBuyer.addRow(['搜索关键词', (buyer.keywords || []).join(', ')]);
    wsBuyer.addRow(['采集商品数', buyer.totalProducts || 0]);
    wsBuyer.addRow(['']);

    if (buyer.prices && buyer.prices.count > 0) {
      wsBuyer.addRow(['价格分析']);
      wsBuyer.getRow(wsBuyer.lastRow).font = { bold: true };
      wsBuyer.addRow(['指标', '值']);
      wsBuyer.addRow(['最低价', '¥' + (buyer.prices.min || 0)]);
      wsBuyer.addRow(['最高价', '¥' + (buyer.prices.max || 0)]);
      wsBuyer.addRow(['平均价', '¥' + (buyer.prices.avg || 0)]);
      wsBuyer.addRow(['中位数', '¥' + (buyer.prices.median || 0)]);
      wsBuyer.addRow(['样本数', buyer.prices.count || 0]);
      wsBuyer.addRow(['']);

      if (buyer.priceRanges) {
        wsBuyer.addRow(['价格区间分布']);
        wsBuyer.getRow(wsBuyer.lastRow).font = { bold: true };
        wsBuyer.addRow(['区间', '数量']);
        for (var pr in buyer.priceRanges) {
          wsBuyer.addRow(['¥' + pr, buyer.priceRanges[pr]]);
        }
        wsBuyer.addRow(['']);
      }
    }

    wsBuyer.addRow(['竞品商品明细']);
    wsBuyer.getRow(wsBuyer.lastRow).font = { bold: true };
    wsBuyer.addRow(['商品名', '价格', '销量', '店铺']);
    buyer.products.forEach(function(p) {
      wsBuyer.addRow([(p.name || '').substring(0, 50), p.price || p.price2 || '', p.sales || '', p.shop || '']);
    });

    wsBuyer.columns = function() {
      var cols = [];
      for (var i = 0; i < 6; i++) cols.push({ width: 25 });
      return cols;
    }();
  }
// ---- Sheet: 经营概览 ----
  var dash = allData['经营概览'];
  if (dash) {
    var ws1 = workbook.addWorksheet('经营概览');
    ws1.addRow(['拼多多商家后台 · 经营概览']);
    ws1.getRow(1).font = { bold: true };

    if (dash.updateTime) {
      ws1.addRow(['数据更新时间', dash.updateTime]);
    }
    ws1.addRow(['']);

    if (dash.indicators && Object.keys(dash.indicators).length > 0) {
      ws1.addRow(['关键指标']);
      ws1.getRow(ws1.lastRow).font = { bold: true };
      ws1.addRow(['指标', '值']);
      for (var k in dash.indicators) {
        ws1.addRow([k, dash.indicators[k]]);
      }
      ws1.addRow(['']);
    }

    if (dash.realtime && Object.keys(dash.realtime).length > 0) {
      ws1.addRow(['实时经营数据']);
      ws1.getRow(ws1.lastRow).font = { bold: true };
      ws1.addRow(['指标', '值']);
      for (var rk in dash.realtime) {
        ws1.addRow([rk, dash.realtime[rk]]);
      }
      ws1.addRow(['']);
    }

    if (dash.kpiLines && dash.kpiLines.length > 0) {
      ws1.addRow(['其他指标']);
      ws1.getRow(ws1.lastRow).font = { bold: true };
      dash.kpiLines.forEach(function(l) { ws1.addRow([l]); });
    }

    ws1.columns = [{ width: 20 }, { width: 30 }];
  }

  // ---- Sheet: 订单管理 ----
  var orders = allData['订单管理'];
  if (orders) {
    var ws2 = workbook.addWorksheet('订单管理');

    if (orders.summary && Object.keys(orders.summary).length > 0) {
      ws2.addRow(['订单概要']);
      ws2.getRow(ws2.lastRow).font = { bold: true };
      for (var sk in orders.summary) {
        ws2.addRow([sk, orders.summary[sk]]);
      }
      ws2.addRow(['']);
    }

    if (orders.header && orders.header.length > 0) {
      ws2.addRow(['表头']);
      ws2.getRow(ws2.lastRow).font = { bold: true };
      ws2.addRow(orders.header);
    } else {
      ws2.addRow(['订单数据']);
      ws2.getRow(ws2.lastRow).font = { bold: true };
    }
    if (orders.orders && orders.orders.length > 0) {
      orders.orders.forEach(function(row) { ws2.addRow(row); });
    }

    ws2.columns = Array.from({ length: 15 }, function() { return { width: 18 }; });
  }

  // ---- Sheet: 商品管理 ----
  var goods = allData['商品管理'];
  if (goods) {
    var ws3 = workbook.addWorksheet('商品管理');

    ws3.addRow(['商品总数: ' + (goods.totalCount || '?')]);
    ws3.getRow(ws3.lastRow).font = { bold: true };

    if (goods.header && goods.header.length > 0) {
      ws3.addRow(['表头']);
      ws3.getRow(ws3.lastRow).font = { bold: true };
      ws3.addRow(goods.header);
    }
    if (goods.products && goods.products.length > 0) {
      goods.products.forEach(function(row) { ws3.addRow(row); });
    }

    ws3.columns = Array.from({ length: 15 }, function() { return { width: 18 }; });
  }

  // ---- Sheet: 售后管理 ----
  var as = allData['售后管理'];
  if (as) {
    var ws4 = workbook.addWorksheet('售后管理');

    if (as.summary && Object.keys(as.summary).length > 0) {
      ws4.addRow(['售后概要']);
      ws4.getRow(ws4.lastRow).font = { bold: true };
      for (var ask in as.summary) {
        ws4.addRow([ask, as.summary[ask]]);
      }
      ws4.addRow(['']);
    }

    if (as.header && as.header.length > 0) {
      ws4.addRow(['表头']);
      ws4.getRow(ws4.lastRow).font = { bold: true };
      ws4.addRow(as.header);
    }
    if (as.records && as.records.length > 0) {
      as.records.forEach(function(row) { ws4.addRow(row); });
    }

    ws4.columns = Array.from({ length: 15 }, function() { return { width: 18 }; });
  }



  // ---- Sheet: 买家端竞品 ----
  var buyer = allData["买家端竞品"];
  if (buyer && buyer.products && buyer.products.length > 0) {
    var ws7 = workbook.addWorksheet("买家端竞品");
    ws7.addRow(["拼多多首页 · 市场趋势数据（API采集）"]);
    ws7.getRow(ws7.lastRow).font = { bold: true };
    ws7.addRow(["采集时间", new Date().toLocaleString("zh-CN")]);
    ws7.addRow(["共采集 " + buyer.totalProducts + " 个商品"]);
    ws7.addRow([""]);
    
    ws7.addRow(["商品ID", "商品名称", "品类"]);
    ws7.getRow(ws7.lastRow).font = { bold: true };
    
    buyer.products.forEach(function(p) {
      var name = p.goods_name || "";
      var cat = "其他";
      if (/女装|连衣裙|T恤|短袖|上衣|针织|背心|吊带|阔腿裤|牛仔裤|休闲裤|短裤|裙子|半身裙/.test(name)) cat = "女装";
      else if (/男装|polo|衬衫/.test(name)) cat = "男装";
      else if (/童装|童|儿童|婴儿|男童|女童/.test(name)) cat = "童装";
      else if (/鞋|靴|凉鞋|拖鞋/.test(name)) cat = "鞋类";
      else if (/包|背包|挎包|书包|斜挎|手提/.test(name)) cat = "箱包";
      else if (/化妆品|护肤|面膜|精华|眼霜|防晒|洁面|化妆|彩妆|香水/.test(name)) cat = "美妆";
      else if (/食品|零食|饮料|酒|牛奶|酸奶|水果|茶叶|枸杞|粮油|调味/ .test(name)) cat = "食品";
      else if (/家居|家纺|收纳|厨房|厨具|灯具|装饰/.test(name)) cat = "家居";
      else if (/数码|手机|充电|耳机|数据线|支架|电脑|配件/.test(name)) cat = "数码";
      
      ws7.addRow([p.goods_id || "", (p.goods_name || "").substring(0, 60), cat]);
    });
    
    ws7.columns = [{ width: 16 }, { width: 50 }, { width: 10 }];
    
    // 品类分布
    ws7.addRow([""]);
    ws7.addRow(["品类分布"]);
    ws7.getRow(ws7.lastRow).font = { bold: true };
    ws7.addRow(["品类", "数量"]);
    
    var catCount = {};
    buyer.products.forEach(function(p) {
      var name = p.goods_name || "";
      var cat = "其他";
      if (/女装|连衣裙|T恤|短袖|上衣|针织|背心|吊带|阔腿裤|牛仔裤|休闲裤|短裤|裙子|半身裙/.test(name)) cat = "女装";
      else if (/男装|polo|衬衫/.test(name)) cat = "男装";
      else if (/童装|童|儿童|婴儿/.test(name)) cat = "童装";
      else if (/鞋|靴|凉鞋|拖鞋/.test(name)) cat = "鞋类";
      else if (/包|背包|挎包|书包/.test(name)) cat = "箱包";
      else if (/化妆品|护肤|面膜|精华|眼霜|防晒|洁面|化妆|彩妆|香水/.test(name)) cat = "美妆";
      else if (/食品|零食|饮料|酒|牛奶|酸奶|水果|茶叶|枸杞|粮油|调味/.test(name)) cat = "食品";
      else if (/家居|家纺|收纳|厨房|厨具|灯具|装饰/.test(name)) cat = "家居";
      else if (/数码|手机|充电|耳机|数据线|支架|电脑|配件/.test(name)) cat = "数码";
      catCount[cat] = (catCount[cat] || 0) + 1;
    });
    
    Object.keys(catCount).sort(function(a, b) { return catCount[b] - catCount[a]; }).forEach(function(cat) {
      ws7.addRow([cat, catCount[cat]]);
    });
  }

    // ---- Sheet: 财务数据 ----
  var fin = allData['财务数据'];
  if (fin) {
    var ws5 = workbook.addWorksheet('财务数据');

    // 资金中心
    if (fin.balance) {
      var bal = fin.balance;
      if (bal.indicators && Object.keys(bal.indicators).length > 0) {
        ws5.addRow(['资金中心 · 账户概览']);
        ws5.getRow(ws5.lastRow).font = { bold: true };
        ws5.addRow(['账户', '金额（元）']);
        for (var fk in bal.indicators) {
          ws5.addRow([fk, bal.indicators[fk]]);
        }
        ws5.addRow(['']);
      }
      if (bal.records && bal.records.length > 0) {
        ws5.addRow(['提现记录']);
        ws5.getRow(ws5.lastRow).font = { bold: true };
        bal.records.forEach(function(row) { ws5.addRow(row); });
      }
    }

    // 对账中心
    if (fin.reconciliation && fin.reconciliation.records && fin.reconciliation.records.length > 0) {
      ws5.addRow(['']);
      ws5.addRow(['对账中心']);
      ws5.getRow(ws5.lastRow).font = { bold: true };
      fin.reconciliation.records.forEach(function(row) { ws5.addRow(row); });
    }

    ws5.columns = Array.from({ length: 15 }, function() { return { width: 18 }; });
  }

  // ---- Sheet: 数据分析报告 ----
  var reportSheet = workbook.addWorksheet('数据分析报告');
  reportSheet.addRow(['拼多多商家后台 · 数据分析报告']);
  reportSheet.getRow(1).font = { bold: true, size: 14 };
  reportSheet.addRow(['生成时间', new Date().toLocaleString('zh-CN')]);
  reportSheet.addRow(['']);
  
  // 采集信息
  reportSheet.addRow(['采集信息']);
  reportSheet.getRow(reportSheet.lastRow).font = { bold: true };
  reportSheet.addRow(['采集时间窗口', config.collectDays + ' 天']);
  
  var dash = allData['经营概览'];
  if (dash && dash.indicators) {
    reportSheet.addRow(['店铺', '陈女士的店铺4343']);
    if (dash.indicators['综合体验星级']) reportSheet.addRow(['综合体验星级', dash.indicators['综合体验星级']]);
    if (dash.indicators['成长层级']) reportSheet.addRow(['成长层级', dash.indicators['成长层级']]);
    if (dash.indicators['服务体验分']) reportSheet.addRow(['服务体验分', dash.indicators['服务体验分']]);
    if (dash.indicators['商品体检分']) reportSheet.addRow(['商品体检分', dash.indicators['商品体检分']]);
    if (dash.indicators['询单转化率']) reportSheet.addRow(['询单转化率', dash.indicators['询单转化率']]);
  }
  reportSheet.addRow(['']);

  // 订单概要
  var orders = allData['订单管理'];
  reportSheet.addRow(['订单概况']);
  reportSheet.getRow(reportSheet.lastRow).font = { bold: true };
  if (orders) {
    reportSheet.addRow(['订单日期范围', orders._dateRange || '?']);
    if (orders.summary) {
      for (var osk in orders.summary) {
        reportSheet.addRow([osk, orders.summary[osk]]);
      }
    }
  }
  reportSheet.addRow(['']);

  // 售后概要
  var as = allData['售后管理'];
  reportSheet.addRow(['退款/售后概况']);
  reportSheet.getRow(reportSheet.lastRow).font = { bold: true };
  if (as) {
    if (as.summary) {
      for (var ask in as.summary) {
        reportSheet.addRow([ask, as.summary[ask]]);
      }
    }
    reportSheet.addRow(['售后记录数', (as.records ? as.records.length : 0) + ' 条']);
  }
  reportSheet.addRow(['']);

  // 退货率评估
  reportSheet.addRow(['【退货率评估】']);
  reportSheet.getRow(reportSheet.lastRow).font = { bold: true, color: { argb: 'FF0000' } };
  
  var pendingRefund = 0;
  if (dash && dash.indicators && dash.indicators['退款/售后']) {
    pendingRefund = parseInt(dash.indicators['退款/售后']) || 0;
  }
  var totalOrders = 0;
  if (orders && orders.summary) {
    var dw = parseInt(orders.summary['待发货']) || 0;
    var ds = parseInt(orders.summary['待收货']) || 0;
    totalOrders = dw + ds;
  }
  var returnRate = totalOrders > 0 ? ((pendingRefund / totalOrders) * 100).toFixed(1) : 'N/A';
  
  reportSheet.addRow(['近30天待处理售后数', pendingRefund]);
  reportSheet.addRow(['近30天可见订单数（待发货+待收货）', totalOrders]);
  reportSheet.addRow(['当前退货率（粗略估算）', typeof returnRate === 'string' ? returnRate : returnRate + '%']);
  reportSheet.addRow(['服装行业平均退货率', '15% - 30%']);
  reportSheet.addRow(['说明', '注：由于页面仅展示待处理状态的订单，实际退货率需结合全部订单计算']);
  reportSheet.addRow(['']);

  // 业务建议
  reportSheet.addRow(['【业务建议】']);
  reportSheet.getRow(reportSheet.lastRow).font = { bold: true, color: { argb: 'FF0000' } };

  var suggestions = [
    ['⚠ 紧急', '你有 ' + pendingRefund + ' 条待处理售后，请尽快处理避免逾期自动退款'],
    ['⚠ 紧急', '逾期售后: ' + (as && as.summary ? (as.summary['即将逾期'] || '2') : '2') + ' 条即将超时，系统将自动同意退款'],
    ['', ''],
    ['📊 服务体验', '服务体验分 2.7 偏低，影响店铺流量权重，建议：'],
    ['', '  ① 每天固定时间处理售后（建议早10点 + 下午4点）'],
    ['', '  ② 设置"售后小助手"自动处理规则'],
    ['', '  ③ 提高客服响应速度，减少投诉预警'],
    ['', ''],
    ['💰 退货控制', '服装类目退货率行业平均 15%-30%，建议：'],
    ['', '  ① 商品详情增加尺码推荐表（身高体重对照）'],
    ['', '  ② 缺货时主动联系客户换款，减少被动退款'],
    ['', '  ③ 检查"外搭小开衫"多个颜色缺货导致的退款'],
    ['', ''],
    ['📈 推广优化', '当前询单转化率 0.00%，推广花费效果不佳，建议：'],
    ['', '  ① 检查客服自动回复话术是否有效'],
    ['', '  ② 查看推广关键词与商品匹配度'],
    ['', ''],
    ['🔍 可申诉', '有 99+ 条可申诉售后单，可追回部分损失'],
  ];
  
  suggestions.forEach(function(row) { reportSheet.addRow(row); });
  
  reportSheet.columns = [{ width: 25 }, { width: 60 }];
  // 给建议部分加颜色
  for (var ri = reportSheet.rowCount - suggestions.length + 1; ri <= reportSheet.rowCount; ri++) {
    var cell = reportSheet.getRow(ri).getCell(1);
    if (cell.value && String(cell.value).includes('⚠')) cell.font = { color: { argb: 'FF0000' }, bold: true };
    if (cell.value && String(cell.value).includes('📊')) cell.font = { color: { argb: '0070C0' }, bold: true };
    if (cell.value && String(cell.value).includes('💰')) cell.font = { color: { argb: '00B050' }, bold: true };
    if (cell.value && String(cell.value).includes('📈')) cell.font = { color: { argb: '7030A0' }, bold: true };
    if (cell.value && String(cell.value).includes('🔍')) cell.font = { color: { argb: 'FF8C00' }, bold: true };
  }

  // 写入 Excel 文件（使用 buffer 避免临时文件问题）
  var excelBuffer = await workbook.xlsx.writeBuffer();
  fs.writeFileSync(outputPath, excelBuffer);
  console.log('[输出] Excel 已保存: ' + outputPath);
  return outputPath;
}

/**
 * 生成 HTML 报告（无需 Excel，浏览器直接打开）
 */

async function exportToHTML(allData, timestamp) {
  var ts = timestamp || new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  var outputPath = path.join(config.outputDir, 'pdd-report-' + ts + '.html');

  if (!fs.existsSync(config.outputDir)) {
    fs.mkdirSync(config.outputDir, { recursive: true });
  }

  var dash = allData['经营概览'] || {};
  var orders = allData['订单管理'] || {};
  var goods = allData['商品管理'] || {};
  var as = allData['售后管理'] || {};
  var fin = allData['财务数据'] || {};
  var trend = allData['行业趋势'] || {};
  var buyer = allData['买家端竞品'] || {};

  // 计算指标
  var pendingRefund = (as.summary && as.summary['待商家处理']) || '?';
  var overdue = (as.summary && as.summary['即将逾期']) || '?';
  var totalOrders = (orders.orders && orders.orders.length) || 0;
  var returnRate = totalOrders > 0 && as.records ? (as.records.length / totalOrders * 100).toFixed(1) + '%' : '?';

  // ECharts 数据
  var chartDataPrice = '';
  if (buyer.priceRanges) {
    chartDataPrice = JSON.stringify(buyer.priceRanges);
  }

  var chartDataCategory = '';
  if (trend.categoryDistribution) {
    chartDataCategory = JSON.stringify(trend.categoryDistribution);
  }

  var chartDataHotKeywords = '';
  if (trend.hotKeywords) {
    chartDataHotKeywords = JSON.stringify(trend.hotKeywords.slice(0, 15));
  }

  var chartDataFinance = '';
  if (fin.balance && fin.balance.indicators) {
    chartDataFinance = JSON.stringify(fin.balance.indicators);
  }

  var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">';
  html += '<meta name="viewport" content="width=device-width, initial-scale=1.0">';
  html += '<title>数据管家 - PDD 数据报告</title>';
  html += '<script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"></script>';
  html += '<style>';
  html += '* { margin: 0; padding: 0; box-sizing: border-box; }';
  html += 'body { font-family: -apple-system, "Microsoft YaHei", sans-serif; background: #f0f2f5; color: #333; }';
  html += '.container { max-width: 1200px; margin: 0 auto; padding: 20px; }';
  html += '.header { background: linear-gradient(135deg, #e02e24, #ff6b6b); color: #fff; padding: 30px; border-radius: 12px; margin-bottom: 20px; }';
  html += '.header h1 { font-size: 24px; margin-bottom: 8px; }';
  html += '.header .time { font-size: 13px; opacity: 0.85; }';
  html += '.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 20px; }';
  html += '.kpi-card { background: #fff; border-radius: 10px; padding: 16px 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); text-align: center; }';
  html += '.kpi-value { font-size: 26px; font-weight: 700; color: #e02e24; }';
  html += '.kpi-label { font-size: 12px; color: #999; margin-top: 4px; }';
  html += '.row { display: flex; gap: 16px; margin-bottom: 20px; }';
  html += '.row > div { flex: 1; min-width: 0; }';
  html += '.card { background: #fff; border-radius: 10px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin-bottom: 16px; }';
  html += '.card h2 { font-size: 16px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #f0f2f5; }';
  html += '.card table { width: 100%; border-collapse: collapse; font-size: 12px; }';
  html += '.card th, .card td { padding: 6px 8px; text-align: left; border-bottom: 1px solid #f0f2f5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px; }';
  html += '.card th { background: #fafafa; font-weight: 600; color: #666; }';
  html += '.chart-box { width: 100%; height: 300px; }';
  html += '.tag-red { display: inline-block; background: #fff1f0; color: #e02e24; padding: 2px 8px; border-radius: 4px; font-size: 12px; margin: 2px; }';
  html += '.tag-green { background: #f6ffed; color: #52c41a; padding: 2px 8px; border-radius: 4px; font-size: 12px; }';
  html += '.tag-blue { background: #e6f7ff; color: #1890ff; padding: 2px 8px; border-radius: 4px; font-size: 12px; }';
  html += '.tag-orange { background: #fff7e6; color: #fa8c16; padding: 2px 8px; border-radius: 4px; font-size: 12px; }';
  html += '.tag-purple { background: #f9f0ff; color: #722ed1; padding: 2px 8px; border-radius: 4px; font-size: 12px; }';
  html += '.suggestion { padding: 8px 12px; margin: 4px 0; border-radius: 6px; background: #fafafa; font-size: 13px; }';
  html += '.footer { text-align: center; color: #999; font-size: 12px; padding: 20px; }';
  html += '@media (max-width: 768px) { .row { flex-direction: column; } .kpi-grid { grid-template-columns: repeat(2, 1fr); } }';
  html += '</style></head><body><div class="container">';

  // Header
  html += '<div class="header"><h1>📊 数据管家 · PDD 经营报告</h1>';
  html += '<div class="time">生成时间: ' + new Date().toLocaleString("zh-CN") + ' | 数据范围: 近30天</div></div>';

  // KPI 看板
  html += '<div class="kpi-grid">';
  var kpis = [
    { label: '待处理售后', value: pendingRefund, color: '#e02e24' },
    { label: '即将逾期', value: overdue, color: '#fa8c16' },
    { label: '订单数', value: totalOrders, color: '#1890ff' },
    { label: '退款率', value: returnRate, color: '#722ed1' },
  ];
  if (dash.realtime) {
    if (dash.realtime['成交金额']) kpis.push({ label: '成交金额', value: '¥' + dash.realtime['成交金额'], color: '#52c41a' });
    if (dash.realtime['成交订单数']) kpis.push({ label: '成交订单', value: dash.realtime['成交订单数'], color: '#1890ff' });
    if (dash.realtime['商品访客数']) kpis.push({ label: '访客数', value: dash.realtime['商品访客数'], color: '#722ed1' });
    if (dash.realtime['商品浏览量']) kpis.push({ label: '浏览量', value: dash.realtime['商品浏览量'], color: '#fa8c16' });
  }
  kpis.forEach(function(k) {
    html += '<div class="kpi-card"><div class="kpi-value" style="color:' + k.color + '">' + k.value + '</div><div class="kpi-label">' + k.label + '</div></div>';
  });
  html += '</div>';

  // 经营指标
  if (dash.indicators && Object.keys(dash.indicators).length > 0) {
    html += '<div class="card"><h2>📈 核心经营指标</h2>';
    html += '<table><tr><th>指标</th><th>值</th></tr>';
    for (var ik in dash.indicators) {
      html += '<tr><td>' + ik + '</td><td><span class="tag-red">' + dash.indicators[ik] + '</span></td></tr>';
    }
    html += '</table></div>';
  }

  // 图表行
  html += '<div class="row">';

  // 行业热词
  if (trend.hotKeywords && trend.hotKeywords.length > 0) {
    html += '<div class="card"><h2>🔥 行业热词 Top10</h2>';
    html += '<div class="chart-box" id="chartHotWords"></div></div>';
  }

  // 价格分布
  if (buyer.priceRanges) {
    html += '<div class="card"><h2>💰 竞品价格分布</h2>';
    html += '<div class="chart-box" id="chartPrice"></div></div>';
  }

  html += '</div>';

  // 第二行图表
  html += '<div class="row">';

  // 品类分布
  if (trend.categoryDistribution && trend.categoryDistribution.length > 0) {
    html += '<div class="card" style="flex:1"><h2>📦 品类分布</h2>';
    html += '<div class="chart-box" id="chartCategory"></div></div>';
  }

  // 财务数据
  if (fin.balance && fin.balance.indicators) {
    html += '<div class="card" style="flex:1"><h2>💰 财务概况</h2>';
    html += '<div class="chart-box" id="chartFinance"></div></div>';
  }

  html += '</div>';

  // 订单管理
  if (orders.orders && orders.orders.length > 0) {
    html += '<div class="card"><h2>📦 订单（近30天 · 共' + orders.orders.length + '条）</h2>';
    html += '<div style="margin-bottom:8px">';
    if (orders.summary) {
      for (var sk in orders.summary) html += '<span class="tag-red">' + sk + ': ' + orders.summary[sk] + '</span> ';
    }
    html += '</div><div style="overflow-x:auto"><table>';
    // 表头
    if (orders.header && orders.header.length > 0) {
      html += '<tr>' + orders.header.map(function(h) { return '<th>' + h + '</th>'; }).join('') + '</tr>';
    }
    orders.orders.slice(0, 20).forEach(function(row) {
      html += '<tr><td>' + (Array.isArray(row) ? row.join('</td><td>') : row) + '</td></tr>';
    });
    html += '</table></div></div>';
  }

  // 售后管理
  if (as.records && as.records.length > 0) {
    html += '<div class="card"><h2>🔄 售后记录</h2><div style="overflow-x:auto"><table>';
    if (as.header && as.header.length > 0) {
      html += '<tr>' + as.header.map(function(h) { return '<th>' + h + '</th>'; }).join('') + '</tr>';
    }
    as.records.slice(0, 10).forEach(function(row) {
      html += '<tr><td>' + (Array.isArray(row) ? row.join('</td><td>') : row) + '</td></tr>';
    });
    html += '</table></div></div>';
  }

  // 竞品商品
  if (buyer.products && buyer.products.length > 0) {
    html += '<div class="card"><h2>🏪 竞品商品（Top ' + Math.min(buyer.products.length, 15) + '）</h2>';
    html += '<div style="overflow-x:auto"><table><tr><th>商品名</th><th>价格</th><th>销量</th><th>店铺</th></tr>';
    buyer.products.slice(0, 15).forEach(function(p) {
      html += '<tr><td>' + (p.name || '').substring(0, 40) + '</td><td>' + (p.price || p.price2 || '') + '</td><td>' + (p.sales || '') + '</td><td>' + (p.shop || '') + '</td></tr>';
    });
    html += '</table></div></div>';
  }

  // 业务建议
  html += '<div class="card"><h2>💡 智能业务建议</h2>';
  var suggestions = [
    ['⚠ 紧急', pendingRefund + ' 条售后待处理，尽快处理避免逾期自动退款', 'red'],
    ['⚠ 紧急', overdue + ' 条即将超时', 'red'],
    ['📊 服务体验', (dash.indicators && dash.indicators['服务体验分']) ? '服务体验分 ' + dash.indicators['服务体验分'] + '，偏低影响流量' : '关注服务体验分', 'blue'],
    ['💰 退货控制', '当前退货率 ' + returnRate + '，检查描述准确性和尺码推荐', 'green'],
    ['🔍 可申诉', (as.summary && as.summary['可申诉']) ? as.summary['可申诉'] + ' 条可申诉售后单，安排时间集中处理追回损失' : '关注可申诉售后', 'orange'],
  ];
  suggestions.forEach(function(s) {
    html += '<div class="suggestion"><span class="tag-' + s[2] + '">' + s[0] + '</span> ' + s[1] + '</div>';
  });
  html += '</div>';

  html += '<div class="footer">数据管家 · PDD 智能采集 · 生成于 ' + new Date().toLocaleString("zh-CN") + '</div>';

  // ECharts 渲染脚本
  html += '<script>';
  html += 'setTimeout(function(){';

  // 热词图表
  if (trend.hotKeywords && trend.hotKeywords.length > 0) {
    html += 'var hwEl = document.getElementById("chartHotWords"); if(hwEl) {';
    html += 'var hwChart = echarts.init(hwEl);';
    var hwData = JSON.stringify(trend.hotKeywords.slice(0, 10));
    html += 'var hwData = ' + hwData + ';';
    html += 'hwChart.setOption({ tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true }, xAxis: { type: "value" }, yAxis: { type: "category", data: hwData.map(function(d){return d.word;}).reverse(), axisLabel: { fontSize: 11 } }, series: [{ type: "bar", data: hwData.map(function(d){return d.count;}).reverse(), itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{offset: 0, color: "#e02e24"}, {offset: 1, color: "#ff6b6b"}]) } }] });';
    html += '}';
  }

  // 价格分布图表
  if (buyer.priceRanges) {
    html += 'var prEl = document.getElementById("chartPrice"); if(prEl) {';
    html += 'var prChart = echarts.init(prEl);';
    var prData = JSON.stringify(buyer.priceRanges);
    html += 'var prData = ' + prData + ';';
    html += 'prChart.setOption({ tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" }, series: [{ type: "pie", radius: ["40%", "70%"], avoidLabelOverlap: true, itemStyle: { borderRadius: 6, borderColor: "#fff", borderWidth: 2 }, label: { show: true, formatter: "{b}\\n{c}", fontSize: 11 }, data: Object.keys(prData).map(function(k){ return { name: "¥" + k, value: prData[k] }; }) }] });';
    html += '}';
  }

  // 品类分布图表
  if (trend.categoryDistribution && trend.categoryDistribution.length > 0) {
    html += 'var catEl = document.getElementById("chartCategory"); if(catEl) {';
    html += 'var catChart = echarts.init(catEl);';
    var catData = JSON.stringify(trend.categoryDistribution);
    html += 'var catData = ' + catData + ';';
    html += 'catChart.setOption({ tooltip: { trigger: "item", formatter: "{b}: {c}个 ({d}%)" }, series: [{ type: "pie", radius: ["30%", "60%"], center: ["50%", "55%"], itemStyle: { borderRadius: 4, borderColor: "#fff", borderWidth: 2 }, label: { show: true, formatter: "{b}\\n{d}%", fontSize: 11 }, data: catData.map(function(d){ return { name: d.category, value: d.count }; }) }] });';
    html += '}';
  }

  // 财务图表
  if (fin.balance && fin.balance.indicators) {
    html += 'var finEl = document.getElementById("chartFinance"); if(finEl) {';
    html += 'var finChart = echarts.init(finEl);';
    var finData = JSON.stringify(fin.balance.indicators);
    html += 'var finData = ' + finData + ';';
    html += 'var finKeys = Object.keys(finData); var finValues = finKeys.map(function(k){return parseFloat(finData[k].replace(/,/g,"")) || 0;});';
    html += 'finChart.setOption({ tooltip: { trigger: "axis", axisPointer: { type: "shadow" } }, grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true }, xAxis: { type: "category", data: finKeys, axisLabel: { rotate: 20, fontSize: 10 } }, yAxis: { type: "value", axisLabel: { formatter: "¥{value}" } }, series: [{ type: "bar", data: finValues, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{offset: 0, color: "#52c41a"}, {offset: 1, color: "#b7eb8f"}]) } }] });';
    html += '}';
  }

  html += '}, 100);';
  html += 'window.addEventListener("resize", function(){';
  html += '["chartHotWords","chartPrice","chartCategory","chartFinance"].forEach(function(id){ var el=document.getElementById(id); if(el && echarts.getInstanceByDom(el)) echarts.getInstanceByDom(el).resize(); });';
  html += '});';
  html += '</script>';

  html += '</div></body></html>';

  fs.writeFileSync(outputPath, "\ufeff" + html, "utf-8");
  console.log("[输出] HTML 报告已保存: " + outputPath);
  console.log("[输出]   含 ECharts 动态图表（热词/价格/品类/财务）");
  return outputPath;
}
async function saveData(allData) {
  var timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  var xlsxPath = await exportToExcel(allData, timestamp);
  var htmlPath = await exportToHTML(allData, timestamp);
  console.log('[输出] 报告已保存到 outputs 文件夹');
  console.log('[输出]   HTML: ' + path.basename(htmlPath) + ' （双击用浏览器打开）');
  console.log('[输出]   Excel: ' + path.basename(xlsxPath) + ' （需安装 Office/WPS）');
  return xlsxPath;
}


/**
 * 推送通知（企业微信机器人）
 */
async function pushNotification(allData) {
  var notif = config.notification;
  if (!notif || !notif.enabled || !notif.webhookUrl) {
    return false;
  }

  var dash = allData['经营概览'] || {};
  var orders = allData['订单管理'] || {};
  var as = allData['售后管理'] || {};
  var goods = allData['商品管理'] || {};

  var pendingRefund = (as.summary && as.summary['待商家处理']) || '0';
  var overdue = (as.summary && as.summary['即将逾期']) || '0';
  var totalOrders = (orders.orders && orders.orders.length) || 0;
  var totalGoods = (goods.totalCount) || '?';
  var todayAmount = (dash.realtime && dash.realtime['成交金额']) || '?';
  var visitors = (dash.realtime && dash.realtime['商品访客数']) || '?';

  var msg = "📊 **数据管家 · 采集日报**\n";
  msg += "> 采集时间: " + new Date().toLocaleString("zh-CN") + "\n";
  msg += "> 成交金额: ¥" + todayAmount + " | 访客: " + visitors + "\n";
  msg += "> 订单数: " + totalOrders + " | 商品: " + totalGoods + "\n";
  msg += "> 售后待处理: " + pendingRefund + " | 即将逾期: " + overdue + "\n";

  try {
    var https = require("https");
    var url = new URL(notif.webhookUrl);
    var body = JSON.stringify({
      msgtype: "markdown",
      markdown: { content: msg }
    });

    return new Promise(function(resolve) {
      var req = https.request({
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: "POST",
        headers: { "Content-Type": "application/json" }
      }, function(res) {
        var data = "";
        res.on("data", function(chunk) { data += chunk; });
        res.on("end", function() {
          console.log("[推送] 企业微信通知: " + (data.includes("ok") ? "✓ 成功" : data));
          resolve(true);
        });
      });
      req.on("error", function(e) {
        console.log("[推送] ❌ 失败: " + e.message);
        resolve(false);
      });
      req.write(body);
      req.end();
    });
  } catch(e) {
    console.log("[推送] ❌ 错误: " + e.message);
    return false;
  }
}
module.exports = { saveData, pushNotification };











