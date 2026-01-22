// 经济参考报调试脚本
async function debugJJCKB() {
    const baseUrl = 'http://dz.jjckb.cn/www/pages/webpage2009/html/2025-09/18/';
    const testUrl = baseUrl + 'node_2.htm';
    
    console.log('🔍 开始调试经济参考报...');
    console.log('📍 测试URL:', testUrl);
    
    try {
        // 1. 测试网络连接
        console.log('🌐 测试网络连接...');
        const response = await fetch(testUrl, {
            method: 'GET',
            mode: 'cors'
        });
        
        console.log('📊 响应状态:', response.status, response.statusText);
        console.log('📋 响应头:', Object.fromEntries(response.headers.entries()));
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        // 2. 获取HTML内容
        console.log('📄 获取HTML内容...');
        const html = await response.text();
        console.log('📏 HTML长度:', html.length);
        console.log('🔤 HTML前500字符:', html.substring(0, 500));
        
        // 3. 解析DOM
        console.log('🏗️ 解析DOM结构...');
        const parser = new DOMParser();
        const dom = parser.parseFromString(html, 'text/html');
        
        // 4. 查找关键元素
        console.log('🔎 查找关键元素...');
        
        // 查找版面名称元素
        const boardCells = dom.querySelectorAll('td[bgcolor="#dbd9db"]');
        console.log('📦 找到版面名称单元格数量:', boardCells.length);
        
        if (boardCells.length > 0) {
            boardCells.forEach((cell, index) => {
                console.log(`📋 版面 ${index + 1}:`, cell.textContent?.trim());
                console.log(`🏷️ HTML内容:`, cell.innerHTML);
            });
        }
        
        // 查找content链接
        const contentLinks = dom.querySelectorAll('a[href*="content_"]');
        console.log('🔗 找到content链接数量:', contentLinks.length);
        
        if (contentLinks.length > 0) {
            console.log('📝 前5个链接:');
            Array.from(contentLinks).slice(0, 5).forEach((link, index) => {
                const href = link.getAttribute('href');
                const text = link.textContent?.trim();
                console.log(`  ${index + 1}. ${text} → ${href}`);
            });
        }
        
        // 查找li元素
        const liElements = dom.querySelectorAll('li');
        console.log('📋 找到li元素数量:', liElements.length);
        
        // 查找li内的content链接
        const liContentLinks = dom.querySelectorAll('li a[href*="content_"]');
        console.log('🔗 li内content链接数量:', liContentLinks.length);
        
        // 查找table元素
        const tables = dom.querySelectorAll('table');
        console.log('📊 找到table数量:', tables.length);
        
        // 查找下一版链接
        const nextLinks = Array.from(dom.querySelectorAll('a')).filter(a => 
            a.textContent && a.textContent.includes('下一版')
        );
        console.log('➡️ 找到"下一版"链接数量:', nextLinks.length);
        if (nextLinks.length > 0) {
            nextLinks.forEach((link, index) => {
                console.log(`  下一版 ${index + 1}: ${link.textContent?.trim()} → ${link.getAttribute('href')}`);
            });
        }
        
        console.log('✅ 调试完成');
        
    } catch (error) {
        console.error('❌ 调试失败:', error);
        console.error('📝 错误详情:', error.message);
        
        // 尝试直接访问看是否是CORS问题
        console.log('🔄 尝试使用no-cors模式...');
        try {
            const noCorsResponse = await fetch(testUrl, { mode: 'no-cors' });
            console.log('📊 no-cors响应状态:', noCorsResponse.status);
        } catch (noCorsError) {
            console.error('❌ no-cors也失败:', noCorsError.message);
        }
    }
}

// 运行调试
debugJJCKB();