const fs = require('fs');

const content = fs.readFileSync('docs/CHANGELOG_DEV.md', 'utf8');

// Find all entries by ## [YYYY-
const header = `# CHANGELOG_DEV — AIoT AUTONOMOUS HYACINTH HARVESTER & COMPOSTING SYSTEM

Nhật ký phát triển và đồng bộ đồ thị phụ thuộc (\`codegraph\` & \`graphify\`).

`;

const sections = content.split(/\n(?=## \[)/);
console.log('Total sections found:', sections.length);

// Deduplicate sections based on the header line
const seen = new Set();
const uniqueSections = [];

sections.forEach((sec, i) => {
  if (i === 0 && !sec.startsWith('## [')) return; // skip initial preamble
  const firstLine = sec.trim().split('\n')[0];
  if (!seen.has(firstLine)) {
    seen.add(firstLine);
    uniqueSections.push(sec.trim());
  }
});

console.log('Unique sections:', uniqueSections.length);
const cleanContent = header + uniqueSections.join('\n\n---\n\n') + '\n';
fs.writeFileSync('docs/CHANGELOG_DEV.md', cleanContent, 'utf8');
console.log('Saved clean docs/CHANGELOG_DEV.md with lines:', cleanContent.split('\n').length);
