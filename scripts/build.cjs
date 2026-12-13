// Builds dist/cat-tower.html: one self-contained file (Matter.js, game code, CSS and font inlined).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const safe = js => js.replace(/<\/script/gi, '<\\/script');

let html = read('index.html');
const font = fs.readFileSync(path.join(root, 'fonts/jua-subset.woff2')).toString('base64');
const css = read('src/style.css').replace("url('../fonts/jua-subset.woff2')", `url(data:font/woff2;base64,${font})`);
html = html.replace(/<link rel="stylesheet" href="src\/style.css">/, () => `<style>\n${css}\n</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  return `<script>\n${safe(read(src))}\n</script>`;
});
if (/\s(src|href)="(?!#|data:)[^"]+"/.test(html.replace(/<svg[\s\S]*?<\/svg>/g, ''))) throw new Error('external reference left in build');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/cat-tower.html'), html);
console.log('dist/cat-tower.html', (html.length / 1024).toFixed(0) + ' KB');
