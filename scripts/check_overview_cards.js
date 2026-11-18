const fs = require('fs');
const tab = fs.readFileSync('scripts/current_overview_tab.html', 'utf8');

const cards = tab.match(/<div class="[^"]*rounded-xl[^"]*"[\s\S]*?<\/div>/g) || [];
console.log('Cards in overview:', cards.length);
const headings = tab.match(/<h[1-4][^>]*>(.*?)<\/h[1-4]>/g) || [];
console.log('Headings in overview:\n', headings);
