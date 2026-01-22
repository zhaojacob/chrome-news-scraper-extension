export interface Newspaper {
    name: string;
    url: string;
}

export interface ScrapedData {
    title: string;
    link: string;
    date: string;
    newspaper: string;
}

export interface UserSelection {
    selectedDate: string;
    selectedNewspapers: string[];
}

export interface ArticleRecord {
  timestamp: string;      // 抓取时间（到秒）
  targetDate: string;     // 用户选择的目标日期（YYYY-MM-DD）
  newspaper: string;      // 电子报名称
  board: string;          // 版块名称
  title: string;          // 标题
  url: string;            // 文章链接（绝对）
}

export type NewspaperKey = 'rmrb' | 'stcn' | 'cnstock' | 'cs' | 'zqrb' | 'ce' | 'jjckb';