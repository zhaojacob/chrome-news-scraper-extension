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

// 其他报纸的解析函数
function formatDateParts(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) throw new Error('日期无效');
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { yyyy, mm, dd, yyyymm: `${yyyy}${mm}`, yyyymmdd: `${yyyy}${mm}${dd}` };
}

async function fetchText(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

function cleanText(s) {
  return s.replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/^[\s\u00A0]+|[\s\u00A0]+$/g, '')
    .trim();
}

function absolute(base, relative) {
  try {
    return new URL(relative, base).toString();
  } catch {
    return relative;
  }
}

// 证券时报解析函数
async function scrapeSTCN(date, log) {
  const { yyyy, mm, dd, yyyymm } = formatDateParts(date);
  const basePage = `https://epaper.stcn.com/col/${yyyymm}/${dd}/node_A001.html`;
  log(`[证券时报] 入口: ${basePage}`);
  
  try {
    const html = await fetchText(basePage);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const webtree = dom.querySelector('#webtree');
    if (!webtree) {
      log('[证券时报] 未找到 #webtree', 'error');
      return [];
    }
    
    const records = [];
    const dls = Array.from(webtree.querySelectorAll('dl'));
    
    for (const dl of dls) {
      const dtA = dl.querySelector('dt a');
      if (!dtA) continue;
      let board = cleanText(dtA.textContent || '');
      if (!board || board.includes('信息披露')) continue;

      const lis = Array.from(dl.querySelectorAll('ul.news_list li a'));
      for (const a of lis) {
        const href = a.getAttribute('href');
        if (!href) continue;
        const url = absolute(basePage, href);
        const title = cleanText(a.innerHTML || a.textContent || '');
        if (!title) continue;
        
        records.push({
          newspaper: '证券时报',
          section: board,
          title: title,
          date: date,
          link: url
        });
      }
    }
    
    log(`[证券时报] 抓取完成 ${records.length} 条`);
    return records;
  } catch (e) {
    log(`[证券时报] 解析失败: ${e.message}`, 'error');
    return [];
  }
}

// 中国证券报解析函数
async function scrapeCS(date, log) {
  const { yyyy, mm, dd } = formatDateParts(date);
  const baseUrl = `https://epaper.cs.com.cn/zgzqb/html/${yyyy}-${mm}/${dd}/node_tc.htm`;
  log(`[中国证券报] 入口: ${baseUrl}`);

  try {
    const response = await fetch(baseUrl);
    if (!response.ok) {
      log(`[中国证券报] 响应失败: ${response.status}`, 'error');
      return [];
    }
    const html = await response.text();
    log(`[中国证券报] 网页内容长度: ${html.length}`);
    
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const container = dom.querySelector('#pagearticles');
    if (!container) {
      log('[中国证券报] 未找到 #pagearticles 容器', 'error');
      return [];
    }

    const records = [];
    const sectionTables = container.querySelectorAll('table[width="100%"][border="0"][cellspacing="0"][cellpadding="0"][style*="margin-top:10px"]');
    log(`[中国证券报] 找到 ${sectionTables.length} 个版面表格`);
    
    for (let i = 0; i < sectionTables.length; i++) {
      const sectionTable = sectionTables[i];
      
      let sectionTitle = '';
      const fontElement = sectionTable.querySelector('font');
      if (fontElement) {
        const text = fontElement.textContent?.trim() || '';
        sectionTitle = text.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        log(`[中国证券报] 找到版面: "${sectionTitle}"`);
      }
      
      if (sectionTitle && sectionTitle.includes('信息披露')) {
        log(`[中国证券报] 跳过信息披露版面: ${sectionTitle}`);
        continue;
      }
      
      if (!sectionTitle) {
        log(`[中国证券报] 第 ${i + 1} 个表格未找到版面标题，跳过`);
        continue;
      }
      
      const articleTable = sectionTable.querySelector('table[border="0"][cellspacing="1"][cellpadding="2"]');
      if (!articleTable) {
        log(`[中国证券报] 版面 "${sectionTitle}" 中未找到文章表格`);
        continue;
      }
      
      const articleRows = articleTable.querySelectorAll('tr.default1');
      log(`[中国证券报] 在版面 "${sectionTitle}" 中找到 ${articleRows.length} 个文章行`);
      
      for (const row of Array.from(articleRows)) {
        const link = row.querySelector('a[href]');
        if (!link) continue;
        
        const href = link.getAttribute('href');
        const titleHTML = link.innerHTML;
        
        if (!href || !titleHTML) continue;
        
        const title = cleanText(titleHTML.replace(/<br\s*\/?>/gi, ' '));
        
        if (!title || title === '标题' || title === '无标题' || title.length < 2) {
          continue;
        }
        
        const fullUrl = href.startsWith('http') 
          ? href 
          : `https://epaper.cs.com.cn/zgzqb/html/${yyyy}-${mm}/${dd}/${href}`;
        
        records.push({
          newspaper: '中国证券报',
          section: sectionTitle,
          title: title,
          date: date,
          link: fullUrl
        });
      }
    }
    
    log(`[中国证券报] 抓取完成 ${records.length} 条`);
    return records;
    
  } catch (error) {
    log(`[中国证券报] 解析失败: ${error.message}`, 'error');
    return [];
  }
}

// 证券日报解析函数
async function scrapeZQRB(date, log) {
  const { yyyy, mm, dd } = formatDateParts(date);
  const mainUrl = `http://epaper.zqrb.cn/html/${yyyy}-${mm}/${dd}/node_2.htm`;
  log(`[证券日报] 入口: ${mainUrl}`);
  
  try {
    const html = await fetchText(mainUrl);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const mainDiv = dom.querySelector('div.lf.zuo');
    if (!mainDiv) {
      log('[证券日报] 未找到 div.lf.zuo', 'error');
      return [];
    }
    
    const records = [];
    const boardTables = Array.from(mainDiv.querySelectorAll('table.biaoge'));
    
    for (const table of boardTables) {
      const h2Element = table.querySelector('h2');
      if (!h2Element) continue;
      
      const boardLink = h2Element.querySelector('a');
      if (!boardLink) continue;
      
      const boardName = cleanText(boardLink.textContent || '');
      if (!boardName || boardName.includes('信息披露')) {
        log(`[证券日报] 跳过版块: ${boardName}`);
        continue;
      }
      
      log(`[证券日报] 处理版块: ${boardName}`);
      
      const articleLinks = Array.from(table.querySelectorAll('a.vote_content12px'));
      
      for (const articleLink of articleLinks) {
        const href = articleLink.getAttribute('href');
        const title = cleanText(articleLink.textContent || '');
        
        if (!href || !title) continue;
        
        const fullUrl = absolute(mainUrl, href);
        
        records.push({
          newspaper: '证券日报',
          section: boardName,
          title: title,
          date: date,
          link: fullUrl
        });
      }
    }
    
    log(`[证券日报] 抓取完成 ${records.length} 条`);
    return records;
  } catch (e) {
    log(`[证券日报] 获取入口页面失败: ${e.message}`, 'error');
    return [];
  }
}

// 经济日报解析函数
async function scrapeCE(date, log) {
  const { yyyy, mm, dd, yyyymm } = formatDateParts(date);
  
  const records = [];
  
  // 检查是否为当天日期
  const today = new Date();
  const todayStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const inputDateStr = `${yyyy}${mm}${dd}`;
  const isToday = inputDateStr === todayStr;

  let boardsInfo = [];

  if (isToday) {
    // 当天数据：从layout/index.html获取版块列表
    const basePage = `http://ipaper.ce.cn/pc/layout/index.html`;
    log(`[经济日报] 当天入口: ${basePage}`);
    
    try {
      const html = await fetchText(basePage);
      const dom = new DOMParser().parseFromString(html, 'text/html');
      const dateStr = `${yyyymm}/${dd}`;
      const boardLinks = Array.from(dom.querySelectorAll(`ul li a[href*="${dateStr}"]`));
      
      if (boardLinks.length === 0) {
        log(`[经济日报] 未找到日期 ${dateStr} 的版块链接`, 'error');
        return [];
      }

      for (const link of boardLinks) {
        const href = link.getAttribute('href');
        const linkText = cleanText(link.textContent || '');
        
        if (!href || !linkText) continue;
        
        const boardMatch = linkText.match(/第\d+版\s*(.+)$/);
        const boardName = boardMatch ? boardMatch[1].trim() : linkText;
        
        if (boardName.includes('广告') || boardName.includes('公告')) {
          log(`[经济日报] 跳过版块: ${boardName}`);
          continue;
        }
        
        const boardUrl = `http://ipaper.ce.cn/pc/layout/${href}`;
        boardsInfo.push({ name: boardName, url: boardUrl });
      }
    } catch (e) {
      log(`[经济日报] 获取入口页面失败: ${e.message}`, 'error');
      return [];
    }
  } else {
    // 历史数据：从第一版页面获取版块导航
    const firstPageUrl = `http://ipaper.ce.cn/pc/layout/${yyyymm}/${dd}/node_01.html`;
    log(`[经济日报] 历史日期入口: ${firstPageUrl}`);
    
    try {
      const html = await fetchText(firstPageUrl);
      const dom = new DOMParser().parseFromString(html, 'text/html');
      
      const navLinks = Array.from(dom.querySelectorAll('li.posRelative a[href*="node_"]')).filter(link => {
        const text = cleanText(link.textContent || '');
        return text.match(/第\d+版[：:]/);
      });
      
      if (navLinks.length === 0) {
        log(`[经济日报] 未找到版块导航链接`, 'error');
        return [];
      }

      for (const link of navLinks) {
        const href = link.getAttribute('href');
        const linkText = cleanText(link.textContent || '');
        
        if (!href || !linkText) continue;
        
        const boardMatch = linkText.match(/第\d+版[：:]\s*(.+?)(?:PDF|$)/);
        const boardName = boardMatch ? boardMatch[1].trim() : linkText;
        
        if (boardName.includes('广告') || boardName.includes('公告')) {
          log(`[经济日报] 跳过版块: ${boardName}`);
          continue;
        }
        
        const boardUrl = `http://ipaper.ce.cn/pc/layout/${yyyymm}/${dd}/${href}`;
        boardsInfo.push({ name: boardName, url: boardUrl });
      }
    } catch (e) {
      log(`[经济日报] 获取第一版页面失败: ${e.message}`, 'error');
      return [];
    }
  }

  // 抓取所有版块的文章（简化版）
  for (const board of boardsInfo) {
    try {
      const html = await fetchText(board.url);
      const dom = new DOMParser().parseFromString(html, 'text/html');
      const articleLinks = Array.from(dom.querySelectorAll('a[href*="content_"]'));
      
      for (const link of articleLinks) {
        const href = link.getAttribute('href');
        const title = cleanText(link.textContent || '');
        
        if (!href || !title || title.length < 3) continue;
        
        const fullUrl = absolute(board.url, href);
        
        records.push({
          newspaper: '经济日报',
          section: board.name,
          title: title,
          date: date,
          link: fullUrl
        });
      }
    } catch (e) {
      log(`[经济日报] 版块 ${board.name} 解析失败: ${e.message}`, 'error');
    }
  }
  
  log(`[经济日报] 抓取完成 ${records.length} 条`);
  return records;
}

// 上海证券报解析函数
async function scrapeCNStock(date, log) {
  const { yyyy, mm, dd } = formatDateParts(date);
  const baseList = `https://paper.cnstock.com/html/${yyyy}-${mm}/${dd}/node_3.htm`;
  log(`[上海证券报] 入口: ${baseList}`);
  
  try {
    const html = await fetchText(baseList);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const paperList = dom.querySelector('.paper-list');
    if (!paperList) {
      log('[上海证券报] 未找到 .paper-list', 'error');
      return [];
    }
    
    const records = [];
    const sections = Array.from(paperList.querySelectorAll('div.section'));
    
    for (const section of sections) {
      const h2Element = section.querySelector('h2');
      if (!h2Element) continue;
      
      const boardLink = h2Element.querySelector('a');
      if (!boardLink) continue;
      
      const boardName = cleanText(boardLink.textContent || '');
      if (!boardName || boardName.includes('信息披露')) {
        log(`[上海证券报] 跳过版块: ${boardName}`);
        continue;
      }
      
      log(`[上海证券报] 处理版块: ${boardName}`);
      
      const articleLinks = Array.from(section.querySelectorAll('ul li h3 a'));
      
      for (const articleLink of articleLinks) {
        const href = articleLink.getAttribute('href');
        const title = cleanText(articleLink.textContent || '');
        
        if (!href || !title) continue;
        
        const fullUrl = absolute(baseList, href);
        
        records.push({
          newspaper: '上海证券报',
          section: boardName,
          title: title,
          date: date,
          link: fullUrl
        });
      }
    }
    
    log(`[上海证券报] 抓取完成 ${records.length} 条`);
    return records;
  } catch (e) {
    log(`[上海证券报] 解析失败: ${e.message}`, 'error');
    return [];
  }
}

// 人民日报解析函数
async function scrapeRMRB(date, log) {
  const { yyyy, mm, dd } = formatDateParts(date);
  const yyyymm = `${yyyy}${mm}`;
  
  const basePage = `https://paper.people.com.cn/rmrb/pc/layout/${yyyymm}/${dd}/node_01.html`;
  log(`[人民日报] 入口: ${basePage}`);
  
  try {
    const html = await fetchText(basePage);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const swiperContainer = dom.querySelector('.swiper-container');
    if (!swiperContainer) {
      log('[人民日报] 未找到 .swiper-container', 'error');
      return [];
    }

    const records = [];
    const pageLinks = Array.from(swiperContainer.querySelectorAll('a[id="pageLink"]'));
    
    for (const link of pageLinks) {
      const href = link.getAttribute('href');
      const boardText = cleanText(link.textContent || '');
      
      if (!href || !boardText) continue;
      
      const boardMatch = boardText.match(/^\d+版[：:]\s*(.+)$/);
      const boardName = boardMatch ? boardMatch[1].trim() : boardText;
      
      if (boardName.includes('广告')) {
        log(`[人民日报] 跳过广告版块: ${boardName}`);
        continue;
      }
      
      const boardUrl = absolute(basePage, href);
      log(`[人民日报] 版块 ${boardName} => ${boardUrl}`);
      
      try {
        const boardHtml = await fetchText(boardUrl);
        const boardDom = new DOMParser().parseFromString(boardHtml, 'text/html');
        
        const newsList = boardDom.querySelector('ul.news-list');
        if (!newsList) {
          log(`[人民日报] 版块 ${boardName} 未找到新闻列表`);
          continue;
        }
        
        const articleLinks = Array.from(newsList.querySelectorAll('li a[href]'));
        
        for (const articleLink of articleLinks) {
          const articleHref = articleLink.getAttribute('href');
          const articleTitle = cleanText(articleLink.textContent || '');
          
          if (!articleHref || !articleTitle) continue;
          
          const fullUrl = absolute(boardUrl, articleHref);
          
          records.push({
            newspaper: '人民日报',
            section: boardName,
            title: articleTitle,
            date: date,
            link: fullUrl
          });
        }
      } catch (e) {
        log(`[人民日报] 获取版块失败: ${boardName} ${e.message}`, 'error');
      }
    }
    
    log(`[人民日报] 抓取完成 ${records.length} 条`);
    return records;
  } catch (e) {
    log(`[人民日报] 获取入口页面失败: ${e.message}`, 'error');
    return [];
  }
}

// 简化版其他报纸解析函数
async function scrapeOtherNewspaper(newspaperKey, date, log) {
  const config = newspapers[newspaperKey];
  log(`📰 ${config.name}: 开始解析 ${date}`);
  
  switch(newspaperKey) {
    case 'rmrb':
      return await scrapeRMRB(date, log);
    case 'stcn':
      return await scrapeSTCN(date, log);
    case 'cnstock':
      return await scrapeCNStock(date, log);
    case 'cs':
      return await scrapeCS(date, log);
    case 'zqrb':
      return await scrapeZQRB(date, log);
    case 'ce':
      return await scrapeCE(date, log);
    default:
      log(`⚠️ ${config.name}: 未知报纸类型`);
      return [];
  }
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