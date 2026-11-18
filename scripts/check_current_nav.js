const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

// Find navigation buttons
const navMatches = html.match(/<button[^>]*id="nav-[^"]*"[^>]*>[\s\S]*?<\/button>/g) || [];
console.log('Nav buttons found:', navMatches.length);
navMatches.forEach(b => {
  const idMatch = b.match(/id="([^"]*)"/);
  const text = b.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  console.log(idMatch ? idMatch[1] : '?', '->', text);
});
