import { ArticleRecord } from "../types/index";

function escapeCell(v: string): string {
  const s = v.replace(/\r?\n+/g, ' ').replace(/"/g, '""').trim();
  return `"${s}"`;
}

export function buildCSV(records: ArticleRecord[]): string {
  const header = ['日期', '电子报名称', '板块名称', '标题', '链接'];
  const lines = [header.map(escapeCell).join(',')];
  
  records.forEach(r => {
    lines.push([
      r.targetDate,     // 第一列：日期（用户选择的目标日期，YYYY-MM-DD）
      r.newspaper,      // 第二列：电子报名称
      r.board,          // 第三列：板块名称
      r.title,          // 第四列：标题
      r.url             // 第五列：链接
    ].map(escapeCell).join(','));
  });
  // 加 BOM 方便 Excel
  return '\uFEFF' + lines.join('\r\n');
}

export function generateCSV(data: Array<{ title: string; link: string; date: string }>, filename: string): void {
    const csvContent = "data:text/csv;charset=utf-8," 
        + data.map(e => `${e.date},${e.title},${e.link}`).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link); // Required for Firefox

    link.click();
    document.body.removeChild(link);
}