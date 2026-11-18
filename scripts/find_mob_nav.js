const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const idx = html.indexOf('mob-nav-tab-overview');
console.log('mob-nav-tab-overview idx:', idx);
if (idx !== -1) {
  console.log(html.substring(idx - 150, idx + 150));
}
