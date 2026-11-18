const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const idx = html.indexOf('function switchTab');
const endIdx = html.indexOf('// Periodic', idx);
console.log('switchTab chunk:');
console.log(html.substring(idx, endIdx));
