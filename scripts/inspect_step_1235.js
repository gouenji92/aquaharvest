const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const setModeIdx = html.indexOf('function setMode(mode) {');
console.log('setModeIdx in current file:', setModeIdx);
console.log('End of file from setMode:\n', html.substring(setModeIdx));
