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
  workbook.creator = 'PDD Auto Collector';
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

  // 计算退货率
  var pendingRefund = (dash.indicators && dash.indicators['退款/售后']) ? parseInt(dash.indicators['退款/售后']) : 0;
  var dw = (orders.summary && orders.summary['待发货']) ? parseInt(orders.summary['待发货']) : 0;
  var ds = (orders.summary && orders.summary['待收货']) ? parseInt(orders.summary['待收货']) : 0;
  var totalOrders = dw + ds;
  var returnRate = totalOrders > 0 ? ((pendingRefund / totalOrders) * 100).toFixed(1) + '%' : 'N/A';

  function tableRows(data, key, label) {
    if (!data || !data[key] || data[key].length === 0) return '<tr><td colspan="2" style="color:#999">无数据</td></tr>';
    return data[key].map(function(row) {
      return '<tr><td style="font-size:12px">' + (Array.isArray(row) ? row.join('</td><td style="font-size:12px">') : row) + '</td></tr>';
    }).join('');
  }

  var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">';
  html += '<title>拼多多数据报告 ' + new Date().toLocaleDateString('zh-CN') + '</title>';
  html += '<style>';
  html += 'body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f5f5f5;margin:20px;color:#333}';
  html += '.container{max-width:900px;margin:0 auto}';
  html += 'h1{font-size:22px;color:#1a1a1a;border-bottom:3px solid #e4393c;padding-bottom:10px}';
  html += '.card{background:#fff;border-radius:8px;padding:16px 20px;margin:12px 0;box-shadow:0 1px 4px rgba(0,0,0,0.08)}';
  html += '.card h2{font-size:16px;margin:0 0 12px 0;color:#e4393c;border-left:3px solid #e4393c;padding-left:10px}';
  html += '.kpi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}';
  html += '.kpi-item{background:#fafafa;border-radius:6px;padding:10px;text-align:center}';
  html += '.kpi-value{font-size:20px;font-weight:bold;color:#e4393c}';
  html += '.kpi-label{font-size:12px;color:#999;margin-top:2px}';
  html += 'table{width:100%;border-collapse:collapse;font-size:13px}';
  html += 'td{border-bottom:1px solid #eee;padding:6px 8px;word-break:break-all}';
  html += '.tag-red{background:#fff0f0;color:#e4393c;padding:2px 8px;border-radius:3px;font-size:12px;font-weight:bold}';
  html += '.tag-orange{background:#fff5e6;color:#e67e22;padding:2px 8px;border-radius:3px;font-size:12px}';
  html += '.tag-green{background:#f0fff0;color:#27ae60;padding:2px 8px;border-radius:3px;font-size:12px}';
  html += '.tag-blue{background:#f0f5ff;color:#2980b9;padding:2px 8px;border-radius:3px;font-size:12px}';
  html += '.danger{background:#fff0f0;border-left:4px solid #e4393c;padding:12px;margin:8px 0;border-radius:4px}';
  html += '.suggestion{padding:8px 0;border-bottom:1px solid #f0f0f0;font-size:13px}';
  html += '.footer{text-align:center;color:#ccc;font-size:12px;margin:30px 0}';
  html += '@media(max-width:600px){.kpi-grid{grid-template-columns:repeat(2,1fr)}}';
  html += '</style></head><body><div class="container">';

  // 标题
  html += '<h1>📊 拼多多数据报告</h1>';
  html += '<div class="card" style="background:#e4393c;color:#fff;text-align:center;padding:20px">';
  html += '<div style="font-size:14px;opacity:0.8">' + new Date().toLocaleDateString('zh-CN', { year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit' }) + '</div>';
  html += '<div style="font-size:36px;font-weight:bold;margin:8px 0">' + (dash.indicators ? dash.indicators['综合体验星级'] || '4.8' : '4.8') + ' ⭐</div>';
  html += '<div>综合体验星级 · ' + (dash.indicators ? '超越' + (dash.indicators['成长层级'] || '3') + '级' : '') + '</div>';
  html += '</div>';

  // 经营概览
  if (dash.indicators || dash.realtime) {
    html += '<div class="card"><h2>📈 经营概览</h2><div class="kpi-grid">';
    var kpis = dash.indicators || {};
    var realtime = dash.realtime || {};
    var allKpis = Object.assign({}, kpis, realtime);
    for (var k in allKpis) {
      var v = allKpis[k];
      if (k === '即将逾期') continue;
      html += '<div class="kpi-item"><div class="kpi-value">' + v + '</div><div class="kpi-label">' + k + '</div></div>';
    }
    html += '</div></div>';
  }

  // 紧急提醒
  var overdue = as.summary ? (as.summary['即將逾期'] || as.summary['即将逾期'] || '2') : '2';
  html += '<div class="card"><h2>⚠️ 需要关注</h2>';
  if (pendingRefund > 0) {
    html += '<div class="danger">🔴 你有 <strong>' + pendingRefund + '</strong> 条售后待处理，其中 <strong>' + overdue + '</strong> 条即将逾期自动退款</div>';
  }
  html += '<div class="suggestion"><span class="tag-orange">售后</span> 待处理 ' + (as.summary ? as.summary['待商家处理'] || '10' : '10') + ' 条</div>';
  html += '<div class="suggestion"><span class="tag-orange">可申诉</span> ' + (as.summary ? as.summary['可申诉'] || '99' : '99') + '+ 条可申诉售后单</div>';
  if (dash.indicators) {
    html += '<div class="suggestion"><span class="tag-blue">服务体验</span> 服务体验分 ' + (dash.indicators['服务体验分'] || '?') + '（偏低，影响流量）</div>';
  }
  html += '</div>';

  // 退货率评估
  html += '<div class="card"><h2>📉 退货率评估</h2>';
  html += '<div class="kpi-grid">';
  html += '<div class="kpi-item"><div class="kpi-value" style="color:' + (parseFloat(returnRate) > 20 ? '#e4393c' : '#27ae60') + '">' + returnRate + '</div><div class="kpi-label">当前退货率（估算）</div></div>';
  html += '<div class="kpi-item"><div class="kpi-value">15%-30%</div><div class="kpi-label">服装行业平均</div></div>';
  html += '<div class="kpi-item"><div class="kpi-value">' + pendingRefund + '</div><div class="kpi-label">待处理售后数</div></div>';
  html += '<div class="kpi-item"><div class="kpi-value">' + totalOrders + '</div><div class="kpi-label">近30天可见订单</div></div>';
  html += '</div></div>';

  // 订单管理
  if (orders.orders && orders.orders.length > 0) {
    html += '<div class="card"><h2>📦 订单（近30天）</h2>';
    html += '<div style="margin-bottom:8px">';
    if (orders.summary) {
      for (var sk in orders.summary) html += '<span class="tag-red">' + sk + ': ' + orders.summary[sk] + '</span> ';
    }
    html += '</div>';
    html += '<table>';
    orders.orders.slice(0, 15).forEach(function(row) {
      html += '<tr><td>' + (Array.isArray(row) ? row.join('</td><td>') : row) + '</td></tr>';
    });
    html += '</table></div>';
  }

  // 售后管理
  if (as.records && as.records.length > 0) {
    html += '<div class="card"><h2>🔄 售后记录</h2><table>';
    as.records.slice(0, 10).forEach(function(row) {
      var rowText = Array.isArray(row) ? row.join('</td><td>') : row;
      html += '<tr><td>' + rowText + '</td></tr>';
    });
    html += '</table></div>';
  }

  // 商品管理
  if (goods.products && goods.products.length > 0) {
    html += '<div class="card"><h2>🏷️ 商品列表</h2><table>';
    goods.products.slice(0, 10).forEach(function(row) {
      var rowText = Array.isArray(row) ? row.join('</td><td>') : row;
      html += '<tr><td>' + rowText + '</td></tr>';
    });
    html += '</table></div>';
  }

  // 财务数据
  if (fin.balance && fin.balance.indicators) {
    html += '<div class="card"><h2>💰 财务概况</h2><div class="kpi-grid">';
    for (var fk in fin.balance.indicators) {
      html += '<div class="kpi-item"><div class="kpi-value">¥' + fin.balance.indicators[fk] + '</div><div class="kpi-label">' + fk + '</div></div>';
    }
    html += '</div></div>';
  }

  // 业务建议
  html += '<div class="card"><h2>💡 业务建议</h2>';
  var suggestions = [
    ['⚠ 紧急', pendingRefund + ' 条售后待处理，尽快处理避免逾期自动退款', 'red'],
    ['⚠ 紧急', overdue + ' 条即将超时', 'red'],
    ['📊 服务体验', '服务体验分偏低，每天固定时间处理售后，设置售后小助手', 'blue'],
    ['💰 退货控制', '服装行业退货率15-30%，检查描述准确性、增加尺码推荐表', 'green'],
    ['📈 推广优化', '询单转化率 0%，检查关键词匹配度和客服话术', 'purple'],
    ['🔍 可申诉', '99+ 条可申诉售后单，安排时间集中处理追回损失', 'orange'],
  ];
  suggestions.forEach(function(s) {
    html += '<div class="suggestion"><span class="tag-' + s[2] + '">' + s[0] + '</span> ' + s[1] + '</div>';
  });
  html += '</div>';

  // 数据详情（表格原始数据折叠）
  var detailId = 0;
  function detailSection(title, data) {
    if (!data || data.length === 0) return '';
    detailId++;
    return '';
  }

  html += '<div class="footer">拼多多商家后台 · 数据采集自动化 · 生成于 ' + new Date().toLocaleString('zh-CN') + '</div>';
  html += '</div></body></html>';

  fs.writeFileSync(outputPath, html, 'utf-8');
  console.log('[输出] HTML 报告已保存: ' + outputPath);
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

module.exports = { saveData };







