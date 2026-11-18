const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const waterStart = html.indexOf('id="page-tab-water"');
const energyStart = html.indexOf('id="page-tab-energy"');
const waterTab = html.substring(waterStart, energyStart);

// Match cards and headings
const headings = waterTab.match(/<h[1-4][^>]*>(.*?)<\/h[1-4]>/g) || [];
console.log('Water tab headings:\n', headings);

// Find tables in water tab
const tables = waterTab.match(/<table[\s\S]*?<\/table>/g) || [];
console.log('Tables in water tab:', tables.length);
