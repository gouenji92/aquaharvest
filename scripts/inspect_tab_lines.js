const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
  if (l.includes('id="page-tab-') || l.includes('class="tab-content')) {
    console.log(`${i + 1}: ${l.trim().substring(0, 90)}`);
  }
});
