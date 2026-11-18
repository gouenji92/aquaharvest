const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const controlStart = html.indexOf('id="page-tab-control"');
const waterStart = html.indexOf('id="page-tab-water"');
fs.writeFileSync('scripts/current_control_inspect.html', html.substring(controlStart, waterStart));
console.log('Saved current_control_inspect.html, length:', waterStart - controlStart);
