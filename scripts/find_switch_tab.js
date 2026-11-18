const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const matches = html.match(/switchTab\(['"][a-zA-Z0-9_-]+['"]\)/g) || [];
console.log(Array.from(new Set(matches)));
