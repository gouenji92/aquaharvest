const fs = require('fs');

const stitchAlerts = JSON.parse(fs.readFileSync('C:/Users/Admin/.gemini/antigravity/brain/baf99c61-579f-4f7a-88b9-424ec8b2a443/.system_generated/steps/332/output.txt')).html;

const s = stitchAlerts.indexOf('<main');
const e = stitchAlerts.indexOf('</main>');
const main = stitchAlerts.substring(s, e + 7);

console.log(main.substring(3500, 10000));
