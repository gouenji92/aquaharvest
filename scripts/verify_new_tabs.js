const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const tabIds = [
  'page-tab-operations',
  'page-tab-health',
  'page-tab-environment',
  'page-tab-ai-decision',
  'page-tab-compost',
  'page-tab-settings'
];

tabIds.forEach((id, index) => {
  let nextId = tabIds[index + 1];
  let startIdx = html.indexOf(`id="${id}"`);
  let endIdx = nextId ? html.indexOf(`id="${nextId}"`) : html.indexOf('</main>');
  
  if (startIdx !== -1 && endIdx !== -1) {
    const chunk = html.substring(startIdx, endIdx);
    const opens = (chunk.match(/<div\b/gi) || []).length;
    const closes = (chunk.match(/<\/div>/gi) || []).length;
    console.log(`Tab [${id}]: Opens=${opens}, Closes=${closes}, Diff=${opens - closes}`);
  } else {
    console.log(`Tab [${id}]: startIdx=${startIdx}, endIdx=${endIdx}`);
  }
});
