const fs = require('fs');
const s = fs.readFileSync('C:/Users/Admin/.gemini/antigravity/brain/baf99c61-579f-4f7a-88b9-424ec8b2a443/.system_generated/logs/transcript_full.jsonl', 'utf8').split('\n');

const obj = JSON.parse(s[1187]);
console.log('Step 1187 content (lines 340-370 of old public/index.html):');
console.log(obj.content);
