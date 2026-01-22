# News Epaper Scraper 0.3.0

一个Chrome浏览器插件，用于抓取指定日期的电子报内容。

## 功能特性

- 支持7份电子报：人民日报、证券时报、上海证券报、中国证券报、证券日报、经济日报、经济参考报
- 日期选择：可选择任意年月日
- 多选电子报：可同时选择多份电子报进行解析
- 网页解析：自动解析电子报网页并提取新闻标题和链接
- CSV导出：将解析结果保存为CSV文件，格式为：日期、电子报名称、板块名称、标题、链接

## 使用方法

1. **安装插件**：
   - 打开Chrome浏览器
   - 进入 `chrome://extensions/`
   - 开启"开发者模式" 
   - 点击"加载已解压的扩展程序"
   - 选择此项目文件夹

2. **使用插件**：
   - 点击Chrome工具栏中的插件图标
   - 选择想要抓取的日期
   - 在"电子报"多选框中选择想要的报纸
   - 点击"网页解析"按钮开始解析
   - 解析完成后，点击"下载文件"按钮保存CSV文件

## CSV文件格式

生成的CSV文件包含以下5列：
1. 日期（格式：YYYYMMDD-HHMMSS）
2. 电子报名称
3. 板块名称  
4. 标题
5. 链接（完整URL）

文件名格式：`news_epaper_YYYYMMDD-HHMMSS.csv`

## 支持的电子报

### 人民日报
- 网站：https://paper.people.com.cn/
- 功能：完整支持，可解析所有版块（跳过广告版块）

### 证券类报纸
- 证券时报：https://epaper.stcn.com/
- 上海证券报：https://paper.cnstock.com/
- 中国证券报：https://epaper.cs.com.cn/
- 证券日报：http://epaper.zqrb.cn/

### 经济类报纸
- 经济日报：http://ipaper.ce.cn/
- 经济参考报：http://dz.jjckb.cn/

## 技术说明

- 使用Chrome Extension Manifest V3
- 前端技术：HTML、CSS、JavaScript (ES2022)
- 数据抓取：使用Fetch API进行网页内容获取
- DOM解析：使用DOMParser解析HTML内容
- 文件导出：使用Blob API生成CSV文件

## 版本历史

### 0.3.0
- 新增人民日报支持
- 更新界面：按钮改为"网页解析"和"下载文件"
- 优化CSV格式和文件命名
- 完善错误处理和日志输出

### 0.2.0
- 支持四份证券类电子报
- 基础的日期选择和多选功能
- CSV导出功能

MIT License