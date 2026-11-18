const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const waterStart = html.indexOf('id="page-tab-water"');
const energyStart = html.indexOf('id="page-tab-energy"');
console.log('Water tab length:', energyStart - waterStart);

const compostStart = html.indexOf('id="page-tab-compost"');
const simStart = html.indexOf('id="page-tab-sim"');
console.log('Compost tab length:', simStart - compostStart);
