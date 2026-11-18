const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const overviewStart = html.indexOf('id="page-tab-overview"');
const controlStart = html.indexOf('id="page-tab-control"');
console.log('Overview tab length:', controlStart - overviewStart);
fs.writeFileSync('scripts/current_overview_tab.html', html.substring(overviewStart, controlStart));
console.log('Saved current_overview_tab.html');
