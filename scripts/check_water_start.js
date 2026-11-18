const fs = require('fs');
const tab = fs.readFileSync('scripts/current_water_tab.html', 'utf8');

console.log('Water tab length:', tab.length);
console.log('Preview first 1000 chars:\n', tab.substring(0, 1000));
