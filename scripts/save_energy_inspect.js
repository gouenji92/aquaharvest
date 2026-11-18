const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const energyStart = html.indexOf('id="page-tab-energy"');
const compostStart = html.indexOf('id="page-tab-compost"');
fs.writeFileSync('scripts/current_energy_inspect.html', html.substring(energyStart, compostStart));
console.log('Saved current_energy_inspect.html, length:', compostStart - energyStart);
