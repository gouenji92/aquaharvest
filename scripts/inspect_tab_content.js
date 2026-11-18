const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

function printTab(id, nextId) {
  const start = html.indexOf(`id="${id}"`);
  const end = nextId ? html.indexOf(`id="${nextId}"`) : html.indexOf('</main>');
  console.log(`=== Tab ${id} ===`);
  console.log(`Length: ${end - start} chars`);
  console.log(html.substring(start, start + 300));
}

printTab('page-tab-overview', 'page-tab-control');
printTab('page-tab-control', 'page-tab-water');
printTab('page-tab-water', 'page-tab-energy');
printTab('page-tab-energy', 'page-tab-sim');
printTab('page-tab-sim', 'page-tab-settings');
