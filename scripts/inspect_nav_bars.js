const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const navStart = html.indexOf('<nav');
const navEnd = html.indexOf('</nav>');
console.log('--- Desktop NAV ---');
console.log(html.substring(navStart, navEnd + 6));

const mobNavStart = html.indexOf('id="mob-nav');
console.log('--- Mob NAV ---');
console.log(html.substring(mobNavStart - 100, mobNavStart + 600));
