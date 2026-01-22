import { NEWSPAPERS } from "./newspapers";
function formatDateParts(dateStr) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime()))
        throw new Error('日期无效');
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return { yyyy, mm, dd, yyyymm: `${yyyy}${mm}`, yyyymmdd: `${yyyy}${mm}${dd}` };
}
async function fetchText(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok)
        throw new Error(`HTTP ${res.status}`);
    return await res.text();
}
function cleanText(s) {
    return s.replace(/<br\s*\/?>/gi, ' ')
        .replace(/\s+/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/^[\s\u00A0]+|[\s\u00A0]+$/g, '') // 处理各种空白字符，包括 &nbsp;
        .trim();
}
function absolute(base, relative) {
    try {
        return new URL(relative, base).toString();
    }
    catch {
        return relative;
    }
}
/* 人民日报 */
async function scrapeRMRB(ctx) {
    const { yyyy, mm, dd } = formatDateParts(ctx.dateInput);
    const yyyymm = `${yyyy}${mm}`;
    // 构建入口页面 URL
    const basePage = `https://paper.people.com.cn/rmrb/pc/layout/${yyyymm}/${dd}/node_01.html`;
    ctx.log(`[人民日报] 入口: ${basePage}`);
    let html;
    try {
        html = await fetchText(basePage);
    }
    catch (e) {
        ctx.log(`[人民日报] 获取入口页面失败: ${e.message}`, 'error');
        return [];
    }
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const swiperContainer = dom.querySelector('.swiper-container');
    if (!swiperContainer) {
        ctx.log('[人民日报] 未找到 .swiper-container', 'error');
        return [];
    }
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 获取所有版块信息
    const pageLinks = Array.from(swiperContainer.querySelectorAll('a[id="pageLink"]'));
    for (const link of pageLinks) {
        const href = link.getAttribute('href');
        const boardText = cleanText(link.textContent || '');
        if (!href || !boardText)
            continue;
        // 提取版块名称 (例如: "01版：要闻" -> "要闻")
        const boardMatch = boardText.match(/^\d+版[：:]\s*(.+)$/);
        const boardName = boardMatch ? boardMatch[1].trim() : boardText;
        // 跳过广告版块
        if (boardName.includes('广告')) {
            ctx.log(`[人民日报] 跳过广告版块: ${boardName}`);
            continue;
        }
        // 构建版块页面 URL
        const boardUrl = absolute(basePage, href);
        ctx.log(`[人民日报] 版块 ${boardName} => ${boardUrl}`);
        let boardHtml;
        try {
            boardHtml = await fetchText(boardUrl);
        }
        catch (e) {
            ctx.log(`[人民日报] 获取版块失败: ${boardName} ${e.message}`, 'error');
            continue;
        }
        const boardDom = new DOMParser().parseFromString(boardHtml, 'text/html');
        // 查找新闻列表
        const newsList = boardDom.querySelector('ul.news-list');
        if (!newsList) {
            ctx.log(`[人民日报] 版块 ${boardName} 未找到新闻列表`);
            continue;
        }
        // 提取文章链接和标题
        const articleLinks = Array.from(newsList.querySelectorAll('li a[href]'));
        for (const articleLink of articleLinks) {
            const articleHref = articleLink.getAttribute('href');
            const articleTitle = cleanText(articleLink.textContent || '');
            if (!articleHref || !articleTitle)
                continue;
            // 补全链接 (../../../content/202509/04/content_30102596.html)
            const fullUrl = absolute(boardUrl, articleHref);
            records.push({
                timestamp,
                targetDate: ctx.dateInput,
                newspaper: NEWSPAPERS.rmrb.name,
                board: boardName,
                title: articleTitle,
                url: fullUrl
            });
        }
    }
    ctx.log(`[人民日报] 抓取完成 ${records.length} 条`);
    return records;
}
/* 证券时报 */
async function scrapeSTCN(ctx) {
    const { yyyy, mm, dd, yyyymm } = formatDateParts(ctx.dateInput);
    const basePage = `https://epaper.stcn.com/col/${yyyymm}/${dd}/node_A001.html`;
    ctx.log(`[证券时报] 入口: ${basePage}`);
    const html = await fetchText(basePage);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const webtree = dom.querySelector('#webtree');
    if (!webtree) {
        ctx.log('[证券时报] 未找到 #webtree', 'error');
        return [];
    }
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dls = Array.from(webtree.querySelectorAll('dl'));
    for (const dl of dls) {
        const dtA = dl.querySelector('dt a');
        if (!dtA)
            continue;
        let board = cleanText(dtA.textContent || '');
        if (!board)
            continue;
        if (board.includes('信息披露'))
            continue;
        // 文章列表
        const lis = Array.from(dl.querySelectorAll('ul.news_list li a'));
        for (const a of lis) {
            const href = a.getAttribute('href');
            if (!href)
                continue;
            const url = absolute(basePage, href);
            const title = cleanText(a.innerHTML || a.textContent || '');
            if (!title)
                continue;
            records.push({
                timestamp,
                targetDate: ctx.dateInput,
                newspaper: NEWSPAPERS.stcn.name,
                board,
                title,
                url
            });
        }
    }
    ctx.log(`[证券时报] 抓取完成 ${records.length} 条`);
    return records;
}
/* 上海证券报 */
async function scrapeCNStock(ctx) {
    const { yyyy, mm, dd } = formatDateParts(ctx.dateInput);
    const baseList = `https://paper.cnstock.com/html/${yyyy}-${mm}/${dd}/node_3.htm`;
    ctx.log(`[上海证券报] 入口: ${baseList}`);
    let html;
    try {
        html = await fetchText(baseList);
    }
    catch (e) {
        ctx.log(`[上海证券报] 获取入口页面失败: ${e.message}`, 'error');
        return [];
    }
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const paperList = dom.querySelector('.paper-list');
    if (!paperList) {
        ctx.log('[上海证券报] 未找到 .paper-list', 'error');
        return [];
    }
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 查找所有版块的section容器
    const sections = Array.from(paperList.querySelectorAll('div.section'));
    for (const section of sections) {
        // 提取版块信息
        const h2Element = section.querySelector('h2');
        if (!h2Element)
            continue;
        const boardLink = h2Element.querySelector('a');
        if (!boardLink)
            continue;
        const boardName = cleanText(boardLink.textContent || '');
        if (!boardName || boardName.includes('信息披露')) {
            ctx.log(`[上海证券报] 跳过版块: ${boardName}`);
            continue;
        }
        ctx.log(`[上海证券报] 处理版块: ${boardName}`);
        // 在同一个section中查找文章列表
        const articleLinks = Array.from(section.querySelectorAll('ul li h3 a'));
        for (const articleLink of articleLinks) {
            const href = articleLink.getAttribute('href');
            const title = cleanText(articleLink.textContent || '');
            if (!href || !title)
                continue;
            // 补全相对链接为绝对链接
            const fullUrl = absolute(baseList, href);
            records.push({
                timestamp,
                targetDate: ctx.dateInput,
                newspaper: NEWSPAPERS.cnstock.name,
                board: boardName,
                title,
                url: fullUrl
            });
        }
    }
    ctx.log(`[上海证券报] 抓取完成 ${records.length} 条`);
    return records;
}
/* 中国证券报 */
async function scrapeCS(ctx) {
    const { yyyy, mm, dd, yyyymmdd } = formatDateParts(ctx.dateInput);
    // 使用正确的URL格式：YYYY-MM/DD
    const baseUrl = `https://epaper.cs.com.cn/zgzqb/html/${yyyy}-${mm}/${dd}/node_tc.htm`;
    ctx.log(`[中国证券报] 入口: ${baseUrl}`);
    let html;
    try {
        const response = await fetch(baseUrl);
        if (!response.ok) {
            ctx.log(`[中国证券报] 响应失败: ${response.status}`, 'error');
            return [];
        }
        html = await response.text();
        ctx.log(`[中国证券报] 网页内容长度: ${html.length}`);
    }
    catch (error) {
        ctx.log(`[中国证券报] 获取网页失败: ${error.message}`, 'error');
        return [];
    }
    try {
        const dom = new DOMParser().parseFromString(html, 'text/html');
        // 查找 pagearticles 容器
        const container = dom.querySelector('#pagearticles');
        if (!container) {
            ctx.log('[中国证券报] 未找到 #pagearticles 容器', 'error');
            return [];
        }
        ctx.log('[中国证券报] 找到 #pagearticles 容器');
        const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
        const records = [];
        // 查找所有顶级版面表格（具有特定样式的表格）
        const sectionTables = container.querySelectorAll('table[width="100%"][border="0"][cellspacing="0"][cellpadding="0"][style*="margin-top:10px"]');
        ctx.log(`[中国证券报] 找到 ${sectionTables.length} 个版面表格`);
        for (let i = 0; i < sectionTables.length; i++) {
            const sectionTable = sectionTables[i];
            // 查找版面标题 - 在嵌套的 font 元素中
            let sectionTitle = '';
            const fontElement = sectionTable.querySelector('font');
            if (fontElement) {
                const text = fontElement.textContent?.trim() || '';
                // 移除 &nbsp; 并清理文本
                sectionTitle = text.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
                ctx.log(`[中国证券报] 找到版面: "${sectionTitle}"`);
            }
            // 跳过包含"信息披露"的版面
            if (sectionTitle && sectionTitle.includes('信息披露')) {
                ctx.log(`[中国证券报] 跳过信息披露版面: ${sectionTitle}`);
                continue;
            }
            if (!sectionTitle) {
                ctx.log(`[中国证券报] 第 ${i + 1} 个表格未找到版面标题，跳过`);
                continue;
            }
            ctx.log(`[中国证券报] 处理版面: ${sectionTitle}`);
            // 在该版面表格中查找文章链接表格
            const articleTable = sectionTable.querySelector('table[border="0"][cellspacing="1"][cellpadding="2"]');
            if (!articleTable) {
                ctx.log(`[中国证券报] 版面 "${sectionTitle}" 中未找到文章表格`);
                continue;
            }
            // 查找所有文章行（排除标题行）
            const articleRows = articleTable.querySelectorAll('tr.default1');
            ctx.log(`[中国证券报] 在版面 "${sectionTitle}" 中找到 ${articleRows.length} 个文章行`);
            for (const row of Array.from(articleRows)) {
                const link = row.querySelector('a[href]');
                if (!link)
                    continue;
                const href = link.getAttribute('href');
                const titleHTML = link.innerHTML; // 使用 innerHTML 来处理 <br> 标签
                if (!href || !titleHTML)
                    continue;
                // 清理标题文本，将 <br> 转换为空格
                const title = cleanText(titleHTML.replace(/<br\s*\/?>/gi, ' '));
                // 跳过无效标题
                if (!title || title === '标题' || title === '无标题' || title.length < 2) {
                    continue;
                }
                // 构建完整URL
                const fullUrl = href.startsWith('http')
                    ? href
                    : `https://epaper.cs.com.cn/zgzqb/html/${yyyy}-${mm}/${dd}/${href}`;
                records.push({
                    timestamp,
                    targetDate: ctx.dateInput,
                    newspaper: NEWSPAPERS.cs.name,
                    board: sectionTitle,
                    title,
                    url: fullUrl
                });
                ctx.log(`[中国证券报] 添加文章: "${title}" (${sectionTitle})`);
            }
        }
        ctx.log(`[中国证券报] 抓取完成 ${records.length} 条`);
        if (records.length === 0) {
            ctx.log('[中国证券报] 未获取到任何文章，进行调试分析');
            ctx.log(`[中国证券报] 容器内容长度: ${container.innerHTML.length}`);
            ctx.log(`[中国证券报] 是否包含版面标识: ${container.innerHTML.includes('第A')}`);
            ctx.log(`[中国证券报] 是否包含链接: ${container.innerHTML.includes('href=')}`);
        }
        return records;
    }
    catch (error) {
        ctx.log(`[中国证券报] 解析失败: ${error.message}`, 'error');
        return [];
    }
}
/* 证券日报 */
async function scrapeZQRB(ctx) {
    const { yyyy, mm, dd } = formatDateParts(ctx.dateInput);
    const mainUrl = `http://epaper.zqrb.cn/html/${yyyy}-${mm}/${dd}/node_2.htm`;
    ctx.log(`[证券日报] 入口: ${mainUrl}`);
    let html;
    try {
        html = await fetchText(mainUrl);
    }
    catch (e) {
        ctx.log(`[证券日报] 获取入口页面失败: ${e.message}`, 'error');
        return [];
    }
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const mainDiv = dom.querySelector('div.lf.zuo');
    if (!mainDiv) {
        ctx.log('[证券日报] 未找到 div.lf.zuo', 'error');
        return [];
    }
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 查找所有版块的table容器
    const boardTables = Array.from(mainDiv.querySelectorAll('table.biaoge'));
    for (const table of boardTables) {
        // 提取版块信息
        const h2Element = table.querySelector('h2');
        if (!h2Element)
            continue;
        const boardLink = h2Element.querySelector('a');
        if (!boardLink)
            continue;
        const boardName = cleanText(boardLink.textContent || '');
        if (!boardName || boardName.includes('信息披露')) {
            ctx.log(`[证券日报] 跳过版块: ${boardName}`);
            continue;
        }
        ctx.log(`[证券日报] 处理版块: ${boardName}`);
        // 在同一个table中查找文章列表
        const articleLinks = Array.from(table.querySelectorAll('a.vote_content12px'));
        for (const articleLink of articleLinks) {
            const href = articleLink.getAttribute('href');
            const title = cleanText(articleLink.textContent || '');
            if (!href || !title)
                continue;
            // 补全相对链接为绝对链接
            const fullUrl = absolute(mainUrl, href);
            records.push({
                timestamp,
                targetDate: ctx.dateInput,
                newspaper: NEWSPAPERS.zqrb.name,
                board: boardName,
                title,
                url: fullUrl
            });
        }
    }
    ctx.log(`[证券日报] 抓取完成 ${records.length} 条`);
    return records;
}
/* 经济日报 */
async function scrapeCE(ctx) {
    const { yyyy, mm, dd, yyyymm } = formatDateParts(ctx.dateInput);
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 检查是否为当天日期
    const today = new Date();
    const todayStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
    const inputDateStr = `${yyyy}${mm}${dd}`;
    const isToday = inputDateStr === todayStr;
    let boardsInfo = [];
    if (isToday) {
        // 当天数据：从layout/index.html获取版块列表
        const basePage = `http://ipaper.ce.cn/pc/layout/index.html`;
        ctx.log(`[经济日报] 当天入口: ${basePage}`);
        let html;
        try {
            html = await fetchText(basePage);
        }
        catch (e) {
            ctx.log(`[经济日报] 获取入口页面失败: ${e.message}`, 'error');
            return [];
        }
        const dom = new DOMParser().parseFromString(html, 'text/html');
        const dateStr = `${yyyymm}/${dd}`;
        const boardLinks = Array.from(dom.querySelectorAll(`ul li a[href*="${dateStr}"]`));
        if (boardLinks.length === 0) {
            ctx.log(`[经济日报] 未找到日期 ${dateStr} 的版块链接`, 'error');
            return [];
        }
        // 处理当天的版块链接
        for (const link of boardLinks) {
            const href = link.getAttribute('href');
            const linkText = cleanText(link.textContent || '');
            if (!href || !linkText)
                continue;
            const boardMatch = linkText.match(/第\d+版\s*(.+)$/);
            const boardName = boardMatch ? boardMatch[1].trim() : linkText;
            if (boardName.includes('广告') || boardName.includes('公告')) {
                ctx.log(`[经济日报] 跳过版块: ${boardName}`);
                continue;
            }
            const boardUrl = `http://ipaper.ce.cn/pc/layout/${href}`;
            boardsInfo.push({ name: boardName, url: boardUrl });
        }
    }
    else {
        // 历史数据：从第一版页面获取版块导航
        const firstPageUrl = `http://ipaper.ce.cn/pc/layout/${yyyymm}/${dd}/node_01.html`;
        ctx.log(`[经济日报] 历史日期入口: ${firstPageUrl}`);
        let html;
        try {
            html = await fetchText(firstPageUrl);
        }
        catch (e) {
            ctx.log(`[经济日报] 获取第一版页面失败: ${e.message}`, 'error');
            return [];
        }
        const dom = new DOMParser().parseFromString(html, 'text/html');
        // 查找版块导航链接 - 查找 li.posRelative 中的 node_ 链接
        const navLinks = Array.from(dom.querySelectorAll('li.posRelative a[href*="node_"]')).filter(link => {
            const text = cleanText(link.textContent || '');
            return text.match(/第\d+版[：:]/);
        });
        if (navLinks.length === 0) {
            ctx.log(`[经济日报] 未找到版块导航链接`, 'error');
            return [];
        }
        // 提取所有版块信息
        for (const link of navLinks) {
            const href = link.getAttribute('href');
            const linkText = cleanText(link.textContent || '');
            if (!href || !linkText)
                continue;
            // 提取版块名称，例如从 "第01版：要闻" 提取 "要闻"
            const boardMatch = linkText.match(/第\d+版[：:]\s*(.+?)(?:PDF|$)/);
            const boardName = boardMatch ? boardMatch[1].trim() : linkText;
            // 跳过特定版块
            if (boardName.includes('广告') || boardName.includes('公告')) {
                ctx.log(`[经济日报] 跳过版块: ${boardName}`);
                continue;
            }
            // 构建完整版块URL
            const boardUrl = `http://ipaper.ce.cn/pc/layout/${yyyymm}/${dd}/${href}`;
            boardsInfo.push({ name: boardName, url: boardUrl });
        }
    }
    // 抓取所有版块的文章
    for (const board of boardsInfo) {
        await scrapeCEBoard(ctx, board.url, board.name, records, timestamp);
    }
    ctx.log(`[经济日报] 抓取完成 ${records.length} 条`);
    return records;
}
// 提取版块文章的通用函数
async function scrapeCEBoard(ctx, boardUrl, boardName, records, timestamp) {
    ctx.log(`[经济日报] 版块 ${boardName} => ${boardUrl}`);
    let boardHtml;
    try {
        boardHtml = await fetchText(boardUrl);
    }
    catch (e) {
        ctx.log(`[经济日报] 获取版块失败: ${boardName} ${e.message}`, 'error');
        return;
    }
    const boardDom = new DOMParser().parseFromString(boardHtml, 'text/html');
    // 查找文章链接 - 经济日报有两种结构：MAP区域链接和列表链接
    const mapLinks = Array.from(boardDom.querySelectorAll('map area[href*="content_"]'));
    const listLinks = Array.from(boardDom.querySelectorAll('li a[href*="content_"]'));
    // 使用Map来去重，key是完整URL，value是记录对象
    const articleMap = new Map();
    // 先处理MAP区域链接（优先级较低）
    for (const articleLink of mapLinks) {
        const articleHref = articleLink.getAttribute('href');
        if (!articleHref)
            continue;
        const fullUrl = absolute(boardUrl, articleHref);
        const hrefParts = articleHref?.split('_');
        const id = hrefParts?.pop()?.split('.')[0] || 'unknown';
        articleMap.set(fullUrl, {
            timestamp,
            targetDate: ctx.dateInput,
            newspaper: NEWSPAPERS.ce.name,
            board: boardName,
            title: `文章-${id}`,
            url: fullUrl
        });
    }
    // 再处理列表链接（优先级较高，会覆盖MAP链接的记录）
    for (const articleLink of listLinks) {
        const articleHref = articleLink.getAttribute('href');
        if (!articleHref)
            continue;
        const pTag = articleLink.querySelector('p');
        const articleTitle = cleanText(pTag ? pTag.textContent || '' : articleLink.textContent || '');
        if (!articleTitle)
            continue;
        const fullUrl = absolute(boardUrl, articleHref);
        // 如果有真实标题，则覆盖之前的记录
        articleMap.set(fullUrl, {
            timestamp,
            targetDate: ctx.dateInput,
            newspaper: NEWSPAPERS.ce.name,
            board: boardName,
            title: articleTitle,
            url: fullUrl
        });
    }
    // 将去重后的记录添加到结果中
    records.push(...Array.from(articleMap.values()));
}
/* 经济参考报 */
async function scrapeJJCKB(ctx) {
    const { yyyy, mm, dd } = formatDateParts(ctx.dateInput);
    // 构建基础URL，从第一版开始
    const baseUrl = `http://dz.jjckb.cn/www/pages/webpage2009/html/${yyyy}-${mm}/${dd}/`;
    const startPageUrl = `${baseUrl}node_2.htm`;
    ctx.log(`[经济参考报] 入口: ${startPageUrl}`);
    const records = [];
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 首先测试基础连接
    try {
        ctx.log(`[经济参考报] 测试基础连接...`);
        const testHtml = await fetchText(startPageUrl);
        ctx.log(`[经济参考报] 连接成功，HTML长度: ${testHtml.length}`);
        if (testHtml.length < 100) {
            ctx.log(`[经济参考报] HTML内容过短，可能是错误页面`, 'error');
            return [];
        }
        // 检查是否包含预期内容
        if (!testHtml.includes('经济参考报') && !testHtml.includes('content_')) {
            ctx.log(`[经济参考报] HTML内容不包含预期的关键词`, 'error');
            ctx.log(`[经济参考报] HTML前500字符: ${testHtml.substring(0, 500)}`);
            return [];
        }
    }
    catch (e) {
        ctx.log(`[经济参考报] 基础连接测试失败: ${e.message}`, 'error');
        return [];
    }
    // 确定总版数
    let maxNodeNumber = 2;
    try {
        // 从node_2开始，向后查找确定最大版号
        for (let nodeNum = 2; nodeNum <= 200; nodeNum++) {
            const checkUrl = `${baseUrl}node_${nodeNum}.htm`;
            try {
                const html = await fetchText(checkUrl);
                const dom = new DOMParser().parseFromString(html, 'text/html');
                // 查找"下一版"链接来判断是否还有更多版面
                const nextPageLinks = Array.from(dom.querySelectorAll('a'));
                const hasNextPage = nextPageLinks.some(link => (link.textContent || '').includes('下一版'));
                if (!hasNextPage) {
                    maxNodeNumber = nodeNum;
                    break;
                }
                maxNodeNumber = nodeNum;
            }
            catch (e) {
                // 如果某个版面无法访问，说明已经超出范围
                maxNodeNumber = nodeNum - 1;
                break;
            }
        }
    }
    catch (e) {
        ctx.log(`[经济参考报] 确定版数失败: ${e.message}`, 'error');
        return [];
    }
    ctx.log(`[经济参考报] 发现版面数: ${maxNodeNumber - 1}`);
    // 遍历所有版面
    for (let nodeNum = 2; nodeNum <= maxNodeNumber; nodeNum++) {
        const pageUrl = `${baseUrl}node_${nodeNum}.htm`;
        try {
            const html = await fetchText(pageUrl);
            const dom = new DOMParser().parseFromString(html, 'text/html');
            // 查找版面名称: td[height="20"][align="left"][bgcolor="#dbd9db"]
            const boardNameCells = Array.from(dom.querySelectorAll('td[bgcolor="#dbd9db"]'));
            for (const boardCell of boardNameCells) {
                // 提取版面名称，移除<strong>标签
                let boardName = cleanText(boardCell.innerHTML || boardCell.textContent || '');
                if (!boardName)
                    continue;
                // 移除HTML标签并清理版面名称: "第A01版：<strong>封面</strong>" -> "第A01版：封面"
                boardName = boardName.replace(/<\/?strong>/gi, '').replace(/<\/?span[^>]*>/gi, '').trim();
                // 如果没有找到有效的版面名称，跳过
                if (!boardName || !boardName.includes('版'))
                    continue;
                ctx.log(`[经济参考报] 处理版面: ${boardName}`);
                // 查找该版面对应的新闻列表
                // 在同一个table或相邻的结构中查找新闻链接
                let parentElement = boardCell.closest('table');
                if (!parentElement) {
                    // 如果没有找到table，尝试查找整个页面的content链接
                    parentElement = dom.body;
                }
                // 查找所有新闻链接: li > a[href*="content_"]
                const newsLinks = Array.from(parentElement.querySelectorAll('li a[href*="content_"]'));
                ctx.log(`[经济参考报] 版面 ${boardName} 找到 ${newsLinks.length} 个链接`);
                for (const link of newsLinks) {
                    const href = link.getAttribute('href');
                    if (!href || !href.includes('content_'))
                        continue;
                    // 构建完整URL
                    const fullUrl = absolute(pageUrl, href);
                    // 获取新闻标题 - 从div[style="display:inline"]或直接从链接文本
                    let title = '';
                    const titleDiv = link.querySelector('div[style="display:inline"]');
                    if (titleDiv) {
                        title = cleanText(titleDiv.innerHTML || titleDiv.textContent || '');
                    }
                    else {
                        title = cleanText(link.textContent || '');
                    }
                    // 处理标题中的<br>标签，转换为空格
                    title = title.replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();
                    if (!title)
                        continue;
                    records.push({
                        timestamp,
                        targetDate: ctx.dateInput,
                        newspaper: NEWSPAPERS.jjckb.name,
                        board: boardName,
                        title: title,
                        url: fullUrl
                    });
                }
                // 如果这个版面找到了内容，就不需要继续处理其他boardNameCells了
                if (newsLinks.length > 0)
                    break;
            }
            // 如果没有找到版面名称单元格，尝试通用解析
            if (boardNameCells.length === 0) {
                ctx.log(`[经济参考报] 版面 node_${nodeNum} 未找到版面名称单元格，尝试通用解析`);
                // 使用版面序号作为默认版面名称
                const defaultBoardName = `第${String.fromCharCode(64 + nodeNum - 1).padStart(2, '0')}版`;
                // 查找页面中所有content链接
                const allContentLinks = Array.from(dom.querySelectorAll('a[href*="content_"]'));
                ctx.log(`[经济参考报] 版面 ${defaultBoardName} 通用解析找到 ${allContentLinks.length} 个链接`);
                for (const link of allContentLinks) {
                    const href = link.getAttribute('href');
                    if (!href || !href.includes('content_'))
                        continue;
                    const fullUrl = absolute(pageUrl, href);
                    let title = cleanText(link.textContent || '');
                    // 处理标题中的<br>和多余空格
                    title = title.replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();
                    if (!title)
                        continue;
                    records.push({
                        timestamp,
                        targetDate: ctx.dateInput,
                        newspaper: NEWSPAPERS.jjckb.name,
                        board: defaultBoardName,
                        title: title,
                        url: fullUrl
                    });
                }
            }
        }
        catch (e) {
            ctx.log(`[经济参考报] 版面 node_${nodeNum} 解析失败: ${e.message}`, 'error');
        }
    }
    ctx.log(`[经济参考报] 抓取完成 ${records.length} 条`);
    return records;
}
export async function scrapeSelected(keys, dateInput, log) {
    const ctx = { dateInput, log };
    const all = [];
    log(`[调试] 开始处理报纸: ${keys.join(', ')}`);
    for (const key of keys) {
        log(`[调试] 正在处理报纸: ${key} (${NEWSPAPERS[key].name})`);
        try {
            switch (key) {
                case 'rmrb':
                    log(`[调试] 调用 scrapeRMRB`);
                    all.push(...await scrapeRMRB(ctx));
                    break;
                case 'stcn':
                    log(`[调试] 调用 scrapeSTCN`);
                    all.push(...await scrapeSTCN(ctx));
                    break;
                case 'cnstock':
                    log(`[调试] 调用 scrapeCNStock`);
                    all.push(...await scrapeCNStock(ctx));
                    break;
                case 'cs':
                    log(`[调试] 调用 scrapeCS`);
                    all.push(...await scrapeCS(ctx));
                    break;
                case 'zqrb':
                    log(`[调试] 调用 scrapeZQRB`);
                    all.push(...await scrapeZQRB(ctx));
                    break;
                case 'ce':
                    log(`[调试] 调用 scrapeCE`);
                    all.push(...await scrapeCE(ctx));
                    break;
                case 'jjckb':
                    log(`[调试] 调用 scrapeJJCKB`);
                    all.push(...await scrapeJJCKB(ctx));
                    break;
                default:
                    log(`[调试] 未知报纸类型: ${key}`, 'error');
            }
            log(`[调试] ${key} 处理完成，当前总记录数: ${all.length}`);
        }
        catch (e) {
            log(`[${NEWSPAPERS[key].name}] 发生错误: ${e.message}`, 'error');
            log(`[调试] 错误详情: ${e.stack || e.toString()}`, 'error');
        }
    }
    log(`[调试] 所有报纸处理完成，总记录数: ${all.length}`);
    return all;
}
