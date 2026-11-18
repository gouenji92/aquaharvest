const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const start = html.lastIndexOf('<', html.indexOf('id="page-tab-settings"'));
const end = html.indexOf('</main>');
const chunk = html.substring(start, end);
console.log('Tab starts with:', chunk.substring(0, 100));

// Let's track div balance step by step or find where the imbalance happens
let depth = 0;
const regex = /<\/?div\b[^>]*>/gi;
let match;
let count = 0;
while ((match = regex.exec(chunk)) !== null) {
  const isClose = match[0].startsWith('</');
  if (isClose) depth--;
  else depth++;
  count++;
  if (depth < 0) {
    console.log('Depth went negative at match', count, match[0], 'around index', match.index);
    console.log('Context:', chunk.substring(match.index - 50, match.index + 50));
    break;
  }
}
console.log('Final depth:', depth);
