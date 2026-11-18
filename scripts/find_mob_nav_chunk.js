const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const idx = html.indexOf('mob-nav-tab-overview');
const divStart = html.lastIndexOf('<div', idx);
const divEnd = html.indexOf('</div>', idx) + 6;
console.log('Mobile nav chunk:');
console.log(html.substring(divStart, divEnd));
