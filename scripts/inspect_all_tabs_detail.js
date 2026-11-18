const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const tabs = ['overview', 'control', 'water', 'energy', 'compost', 'sim', 'settings'];

tabs.forEach(t => {
  const start = html.indexOf(`id="page-tab-${t}"`);
  const nextIdx = tabs.indexOf(t) < tabs.length - 1 ? html.indexOf(`id="page-tab-${tabs[tabs.indexOf(t)+1]}"`) : html.indexOf('</main>');
  const snippet = html.substring(start, nextIdx);
  console.log(`\n=================== TAB: ${t.toUpperCase()} ===================`);
  console.log('Length:', snippet.length);
  const headings = snippet.match(/<h[1-4][^>]*>(.*?)<\/h[1-4]>/g) || [];
  console.log('Headings:', headings.map(h => h.replace(/<[^>]+>/g, '').trim()));
  const titles = snippet.match(/class="[^"]*(?:font-headline|font-bold|uppercase)[^"]*"[^>]*>(.*?)<\/(?:span|div|h[1-4])>/g) || [];
  console.log('Key titles:', titles.slice(0, 8).map(s => s.replace(/<[^>]+>/g, '').trim()));
});
