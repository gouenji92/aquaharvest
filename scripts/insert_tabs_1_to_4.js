const fs = require('fs');

let html = fs.readFileSync('public/index.html', 'utf8');

const { tab1_operations_html, tab2_health_html, tab3_environment_html, tab4_ai_decision_html } = require('./generate_4_tabs_hmi.js');

// Remove 'undefinedundefinedundefinedundefined' if present
html = html.replace('undefinedundefinedundefinedundefined', '');

const compostMarker = '<div id="page-tab-compost"';
const idxCompost = html.indexOf(compostMarker);

if (idxCompost !== -1) {
  const tabs1to4 = tab1_operations_html + '\n' + tab2_health_html + '\n' + tab3_environment_html + '\n' + tab4_ai_decision_html + '\n      ';
  html = html.substring(0, idxCompost) + tabs1to4 + html.substring(idxCompost);
  console.log('Inserted tabs 1-4 before tab 5 compost successfully.');
} else {
  console.error('Could not find compostMarker.');
}

fs.writeFileSync('public/index.html', html, 'utf8');
fs.writeFileSync('index.html', html, 'utf8');
console.log('Saved public/index.html and root index.html.');
