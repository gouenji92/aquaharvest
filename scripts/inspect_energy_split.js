const fs = require('fs');
const tab = fs.readFileSync('scripts/current_energy_tab.html', 'utf8');

// Find where Row 2 ends and Row 3 starts
const row2End = tab.indexOf('<div class="bg-surface-card dark:bg-dark-surface rounded-xl border border-outline-variant dark:border-dark-border p-3 shadow-xs flex flex-col justify-between">');
console.log('Row 2 ends at:', row2End);
console.log('Before Row 3:\n', tab.substring(row2End - 200, row2End));
