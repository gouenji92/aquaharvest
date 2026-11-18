const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const tabIds = [
  'page-tab-overview',
  'page-tab-control',
  'page-tab-water',
  'page-tab-energy',
  'page-tab-sim',
  'page-tab-settings'
];

tabIds.forEach((id, index) => {
  let nextId = tabIds[index + 1];
  let idPos = html.indexOf(`id="${id}"`);
  let startIdx = html.lastIndexOf('<', idPos);
  
  let endIdx;
  if (nextId) {
    let nextPos = html.indexOf(`id="${nextId}"`);
    endIdx = html.lastIndexOf('<', nextPos);
  } else {
    endIdx = html.indexOf('</main>');
  }
  
  if (startIdx !== -1 && endIdx !== -1) {
    const chunk = html.substring(startIdx, endIdx);
    const opens = (chunk.match(/<div\b/gi) || []).length;
    const closes = (chunk.match(/<\/div>/gi) || []).length;
    console.log(`Tab [${id}]: Opens=${opens}, Closes=${closes}, Diff=${opens - closes}`);
  } else {
    console.log(`Tab [${id}]: startIdx=${startIdx}, endIdx=${endIdx}`);
  }
});
