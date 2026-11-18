const fs = require('fs');
const tab = fs.readFileSync('scripts/current_energy_tab.html', 'utf8');

const target = 'Nhật ký hải trình & Sản lượng';
const idx = tab.indexOf(target);
const row3Start = tab.lastIndexOf('<div class="bg-surface-card', idx);
console.log('Row 3 starts at:', row3Start);
console.log('End of tab:', tab.length);
console.log('Row 3 content:\n', tab.substring(row3Start));
