import { scrapeSelected } from "../scraping/scraper";
import { buildCSV } from "../utils/csv";
import { NewspaperKey } from "../types/index";

// 添加基本的加载测试
console.log('📍 popup.ts 已加载');

const parseBtn = document.getElementById('parseBtn') as HTMLButtonElement;
const downloadBtn = document.getElementById('downloadBtn') as HTMLButtonElement;
const startDateInput = document.getElementById('startDateInput') as HTMLInputElement;
const endDateInput = document.getElementById('endDateInput') as HTMLInputElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;
const summaryDiv = document.getElementById('summary') as HTMLDivElement;

console.log('📍 DOM 元素获取结果:', {
  parseBtn: !!parseBtn,
  downloadBtn: !!downloadBtn, 
  startDateInput: !!startDateInput,
  endDateInput: !!endDateInput,
  statusDiv: !!statusDiv,
  summaryDiv: !!summaryDiv
});

let currentData: ReturnType<typeof buildCSV> | null = null;
let rawRecordsCount = 0;

function log(msg: string, type: 'error' | 'info' = 'info') {
  console.log(`📝 [${type}] ${msg}`);
  const p = document.createElement('div');
  p.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  if (type === 'error') p.classList.add('error');
  statusDiv.appendChild(p);
  statusDiv.scrollTop = statusDiv.scrollHeight;
}

function ensureDateSelected(): boolean {
  if (!startDateInput.value) {
    alert('请选择开始日期');
    return false;
  }
  if (!endDateInput.value) {
    alert('请选择结束日期');
    return false;
  }
  return true;
}

// 生成日期范围数组
function getDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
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

console.log('📍 准备绑定事件监听器...');

if (parseBtn) {
  parseBtn.addEventListener('click', async () => {
    console.log('📍 解析按钮被点击!');
    log('🔄 开始处理...');
    
    try {
      if (!ensureDateSelected()) {
        console.log('📍 日期验证失败');
        return;
      }

      statusDiv.innerHTML = '';
      summaryDiv.textContent = '';
      downloadBtn.disabled = true;
      currentData = null;
      rawRecordsCount = 0;

      const checked = Array.from(document.querySelectorAll('fieldset input[type=checkbox]:checked'))
        .map(cb => (cb as HTMLInputElement).value as NewspaperKey);

      console.log('📍 选中的报纸:', checked);

      if (checked.length === 0) {
        alert('请选择至少一个电子报');
        return;
      }

      const dateRange = getDateRange(startDateInput.value, endDateInput.value);
      log(`开始解析: 日期范围=${startDateInput.value}到${endDateInput.value} (共${dateRange.length}天) 电子报=${checked.join(',')}`);
      
      parseBtn.disabled = true;
      
      try {
        let allRecords: any[] = [];
        
        for (let i = 0; i < dateRange.length; i++) {
          const currentDate = dateRange[i];
          log(`正在处理: ${currentDate} (${i + 1}/${dateRange.length})`);
          
          try {
            console.log('📍 准备调用 scrapeSelected...', { checked, currentDate });
            const records = await scrapeSelected(checked, currentDate, log);
            console.log('📍 scrapeSelected 返回结果:', records);
            allRecords.push(...records);
            log(`${currentDate} 完成: 获取 ${records.length} 条记录`);
          } catch (e: any) {
            console.error('📍 scrapeSelected 出错:', e);
            log(`${currentDate} 失败: ${e.message}`, 'error');
          }
        }
        
        rawRecordsCount = allRecords.length;
        if (allRecords.length === 0) {
          log('无数据，可能当日尚未发布或解析规则需调整');
          parseBtn.disabled = false;
          return;
        }
        const csv = buildCSV(allRecords);
        currentData = csv;
        downloadBtn.disabled = false;
        summaryDiv.textContent = `解析完成，共 ${allRecords.length} 条`;
        log('数据解析完成，可下载CSV文件');
      } catch (e: any) {
        console.error('📍 处理过程出错:', e);
        log(`总体错误: ${e.message}`, 'error');
      } finally {
        parseBtn.disabled = false;
      }
    } catch (e: any) {
      console.error('📍 事件处理器出错:', e);
      log(`事件处理错误: ${e.message}`, 'error');
    }
  });
  console.log('📍 解析按钮事件监听器已绑定');
} else {
  console.error('📍 无法找到解析按钮!');
}

downloadBtn.addEventListener('click', () => {
  if (!ensureDateSelected()) return;
  if (!currentData) {
    alert('暂无数据，请先执行解析');
    return;
  }
  
  // 生成文件名：news_epaper_日期及时间 (YYYYMMDD-HHMMSS)
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timestamp = `${year}${month}${day}-${hours}${minutes}${seconds}`;
  const filename = `news_epaper_${timestamp}.csv`;
  
  const blob = new Blob([currentData], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  log(`已下载: ${filename}`);
});