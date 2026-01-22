// This file contains the content script that interacts with the web pages being scraped, extracting the necessary information based on the specified selectors.

const scrapeContent = (newspaper: string, date: string) => {
    // Define selectors based on the newspaper type
    let selectors;
    switch (newspaper) {
        case '人民日报':
            selectors = {
                title: 'h1.title',
                link: 'a.link'
            };
            break;
        case '证券时报':
            selectors = {
                title: 'h2.headline',
                link: 'a.article-link'
            };
            break;
        case '上海证券报':
            selectors = {
                title: 'h3.article-title',
                link: 'a.article-url'
            };
            break;
        case '中国证券报':
            selectors = {
                title: 'h4.news-title',
                link: 'a.news-link'
            };
            break;
        case '证券日报':
            selectors = {
                title: 'h5.entry-title',
                link: 'a.entry-url'
            };
            break;
        default:
            console.error('Unknown newspaper type');
            return [];
    }

    // Extract content based on the selectors
    const articles = Array.from(document.querySelectorAll(selectors.title)).map((element) => {
        const title = element.textContent || '';
        const linkElement = element.closest('a');
        const link = linkElement ? linkElement.href : '';
        return { title, link };
    });

    return articles;
};

// Content script loaded
console.log('News Scraper Content Script loaded');