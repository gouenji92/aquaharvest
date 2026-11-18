const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const idx = html.indexOf('id="page-tab-settings"');
console.log('page-tab-settings idx:', idx);
if (idx !== -1) {
  console.log(html.substring(idx - 150, idx + 100));
}
