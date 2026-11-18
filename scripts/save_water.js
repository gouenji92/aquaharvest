const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const waterStart = html.indexOf('id="page-tab-water"');
const energyStart = html.indexOf('id="page-tab-energy"');
fs.writeFileSync('scripts/current_water_tab.html', html.substring(waterStart, energyStart));
console.log('Saved current_water_tab.html');
