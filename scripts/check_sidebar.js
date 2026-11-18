const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

// Find the sidebar navigation section
const asideStart = html.indexOf('<aside');
const asideEnd = html.indexOf('</aside>');
if (asideStart !== -1 && asideEnd !== -1) {
  console.log(html.substring(asideStart, asideEnd + 8));
} else {
  console.log('No <aside> found');
}
