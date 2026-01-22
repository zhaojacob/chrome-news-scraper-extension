// 直接包含scraper和csv功能，避免模块导入问题

console.log('🚀 popup.js 已加载');

// CSV构建函数
function buildCSV(records) {
  if (!records || records.length === 0) {
    return { csvData: '', filename: 'no-data.csv' };
  }
  
  const headers = ['报纸', '版面', '标题', '日期', '链接'];
  const csvRows = [headers.join(',')];
  
  records.forEach(record => {
    const row = [
      `"${record.newspaper || ''}"`,
      `"${record.section || ''}"`,
      `"${record.title || ''}"`,
      `"${record.date || ''}"`,
      `"${record.link || ''}"`
    ];
    csvRows.push(row.join(','));
  });
  
  const firstDate = records[0]?.date || 'unknown';
  const lastDate = records[records.length - 1]?.date || firstDate;
  const filename = firstDate === lastDate 
    ? `news-${firstDate}.csv`
    : `news-${firstDate}-to-${lastDate}.csv`;
    
  return {
    csvData: csvRows.join('\n'),
    filename: filename
  };
}

// 报纸配置
const newspapers = {
  rmrb: { name: '人民日报', baseUrl: 'https://paper.people.com.cn/rmrb' },
  stcn: { name: '证券时报', baseUrl: 'https://epaper.stcn.com/paper/zqsb' },
  cnstock: { name: '上海证券报', baseUrl: 'https://paper.cnstock.com/html' },
  cs: { name: '中国证券报', baseUrl: 'https://epaper.cs.com.cn/html' },
  zqrb: { name: '证券日报', baseUrl: 'http://epaper.zqrb.cn/html' },
  ce: { name: '经济日报', baseUrl: 'http://ipaper.ce.cn/html' },
  jjckb: { name: '经济参考报', baseUrl: 'http://dz.jjckb.cn' }
};

// 经济参考报解析函数 - 支持动态版面检测
async function scrapeJJCKB(date, log) {
  const [year, month, day] = date.split('-');
  
  // 正确的URL格式: http://dz.jjckb.cn/www/pages/webpage2009/html/2025-09/18/node_2.htm
  const baseUrl = `http://dz.jjckb.cn/www/pages/webpage2009/html/${year}-${month}/${day}`;
  
  log(`🔍 经济参考报: 开始解析 ${date}`);
  
  const allRecords = [];
  let currentNode = 2; // 从第1版开始 (node_2.htm)
  let hasNextPage = true;
  
  // 动态检测版面数量
  while (hasNextPage) {
    const url = `${baseUrl}/node_${currentNode}.htm`;
    
    try {
      log(`📄 经济参考报: 尝试获取第${currentNode-1}版 ${url}`);
      
      const response = await fetch(url);
      if (!response.ok) {
        if (response.status === 404) {
          log(`⚠️ 经济参考报: 第${currentNode-1}版不存在 (404)，可能已到最后`);
          break;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const html = await response.text();
      log(`✅ 经济参考报: 第${currentNode-1}版获取成功，${html.length} 字符`);
      
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      
      // 检查是否有"下一版"链接来判断是否继续
      const nextPageLinks = doc.querySelectorAll('a[href*="node_"]');
      hasNextPage = false;
      
      nextPageLinks.forEach(link => {
        const linkText = link.textContent?.trim();
        const href = link.getAttribute('href');
        
        if (linkText && linkText.includes('下一版') && href) {
          // 提取下一版的节点号
          const nextNodeMatch = href.match(/node_(\d+)\.htm/);
          if (nextNodeMatch) {
            const nextNodeNum = parseInt(nextNodeMatch[1]);
            if (nextNodeNum > currentNode) {
              hasNextPage = true;
              log(`🔄 经济参考报: 第${currentNode-1}版发现"下一版"链接，指向第${nextNodeNum-1}版`);
            }
          }
        }
      });
      
      if (!hasNextPage) {
        log(`📍 经济参考报: 第${currentNode-1}版未发现"下一版"链接，判断为最后一版`);
      }
      
      // 解析当前版面的文章
      // 策略1: 查找文章链接
      const articleLinks = doc.querySelectorAll('a[href*="content_"]');
      log(`🔗 经济参考报: 第${currentNode-1}版找到 ${articleLinks.length} 个文章链接`);
      
      articleLinks.forEach(link => {
        const href = link.getAttribute('href');
        const title = link.textContent?.trim();
        
        if (title && title.length > 3) {
          allRecords.push({
            newspaper: '经济参考报',
            section: `第${currentNode-1}版`,
            title: title,
            date: date,
            link: href.startsWith('http') ? href : `http://dz.jjckb.cn/www/pages/webpage2009/html/${year}-${month}/${day}/${href}`
          });
        }
      });
      
      // 策略2: 如果没找到文章链接，尝试其他选择器
      if (articleLinks.length === 0) {
        const generalLinks = doc.querySelectorAll('a[href]');
        log(`🔗 经济参考报: 第${currentNode-1}版尝试通用链接解析，找到 ${generalLinks.length} 个链接`);
        
        generalLinks.forEach(link => {
          const href = link.getAttribute('href');
          const title = link.textContent?.trim();
          
          if (title && title.length > 5 && 
              !title.includes('返回') && 
              !title.includes('首页') && 
              !title.includes('上一版') &&
              !title.includes('下一版') &&
              href && href.includes('.htm') && !href.includes('node_')) {
            
            allRecords.push({
              newspaper: '经济参考报',
              section: `第${currentNode-1}版`,
              title: title,
              date: date,
              link: href.startsWith('http') ? href : `http://dz.jjckb.cn/www/pages/webpage2009/html/${year}-${month}/${day}/${href}`
            });
          }
        });
      }
      
      currentNode++; // 准备检查下一版
      
      // 安全限制：最多检查20版，防止无限循环
      if (currentNode > 22) {
        log(`⚠️ 经济参考报: 已检查到第${currentNode-2}版，达到安全限制，停止检查`);
        break;
      }
      
    } catch (error) {
      log(`❌ 经济参考报第${currentNode-1}版解析失败: ${error.message}`, 'error');
      break; // 遇到错误就停止
    }
  }
  
  log(`📊 经济参考报: 解析完成，共检查了${currentNode-2}版，找到 ${allRecords.length} 条记录`);
  return allRecords;
}

// 其他报纸的简化解析函数
async function scrapeOtherNewspaper(newspaperKey, date, log) {
  const config = newspapers[newspaperKey];
  log(`📰 ${config.name}: 开始解析 ${date}`);
  
  // 这里应该包含具体的解析逻辑，现在返回空数组
  log(`⚠️ ${config.name}: 解析逻辑待完善`);
  return [];
}

// 主解析函数
async function scrapeSelected(selectedNewspapers, date, log) {
  const allRecords = [];
  
  for (const newspaper of selectedNewspapers) {
    try {
      let records = [];
      
      if (newspaper === 'jjckb') {
        records = await scrapeJJCKB(date, log);
      } else {
        records = await scrapeOtherNewspaper(newspaper, date, log);
      }
      
      allRecords.push(...records);
    } catch (error) {
      log(`❌ ${newspapers[newspaper]?.name || newspaper}: ${error.message}`, 'error');
    }
  }
  
  return allRecords;
}

// DOM加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
  console.log('📍 DOM 已加载');
  
  const parseBtn = document.getElementById('parseBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const startDateInput = document.getElementById('startDateInput');
  const endDateInput = document.getElementById('endDateInput');
  const statusDiv = document.getElementById('status');
  const summaryDiv = document.getElementById('summary');
  
  console.log('📍 DOM 元素获取结果:', {
    parseBtn: !!parseBtn,
    downloadBtn: !!downloadBtn,
    startDateInput: !!startDateInput,
    endDateInput: !!endDateInput,
    statusDiv: !!statusDiv,
    summaryDiv: !!summaryDiv
  });
  
  let currentData = null;
  
  function log(msg, type = 'info') {
    console.log(`📝 [${type}] ${msg}`);
    const p = document.createElement('div');
    p.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    if (type === 'error') p.classList.add('error');
    statusDiv.appendChild(p);
    statusDiv.scrollTop = statusDiv.scrollHeight;
  }
  
  function getDateRange(startDate, endDate) {
    const dates = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      dates.push(`${year}-${month}-${day}`);
    }
    
    return dates;
  }
  
  if (parseBtn) {
    parseBtn.addEventListener('click', async function() {
      console.log('📍 解析按钮被点击!');
      
      if (!startDateInput.value || !endDateInput.value) {
        alert('请选择开始和结束日期');
        return;
      }
      
      const checked = Array.from(document.querySelectorAll('fieldset input[type=checkbox]:checked'))
        .map(cb => cb.value);
      
      if (checked.length === 0) {
        alert('请选择至少一个电子报');
        return;
      }
      
      statusDiv.innerHTML = '';
      summaryDiv.textContent = '';
      downloadBtn.disabled = true;
      parseBtn.disabled = true;
      
      try {
        const dateRange = getDateRange(startDateInput.value, endDateInput.value);
        log(`开始解析: 日期范围=${startDateInput.value}到${endDateInput.value} (共${dateRange.length}天) 电子报=${checked.join(',')}`);
        
        let allRecords = [];
        
        for (let i = 0; i < dateRange.length; i++) {
          const currentDate = dateRange[i];
          log(`正在处理: ${currentDate} (${i + 1}/${dateRange.length})`);
          
          try {
            const records = await scrapeSelected(checked, currentDate, log);
            allRecords.push(...records);
            log(`${currentDate} 完成: 获取 ${records.length} 条记录`);
          } catch (e) {
            log(`${currentDate} 失败: ${e.message}`, 'error');
          }
        }
        
        if (allRecords.length === 0) {
          log('无数据，可能当日尚未发布或解析规则需调整');
        } else {
          currentData = buildCSV(allRecords);
          downloadBtn.disabled = false;
          summaryDiv.textContent = `解析完成，共 ${allRecords.length} 条`;
          log('数据解析完成，可下载CSV文件');
        }
      } catch (e) {
        log(`总体错误: ${e.message}`, 'error');
      } finally {
        parseBtn.disabled = false;
      }
    });
    
    console.log('📍 解析按钮事件监听器已绑定');
  }
  
  if (downloadBtn) {
    downloadBtn.addEventListener('click', function() {
      if (!currentData) return;
      
      const blob = new Blob([currentData.csvData], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', currentData.filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
    
    console.log('📍 下载按钮事件监听器已绑定');
  }
});