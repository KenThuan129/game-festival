// Xuất bản tĩnh (không cần server) vào dist/ để đăng lên GitHub Pages hoặc bất kỳ hosting tĩnh nào.
// Cách dùng: node tools/build-static.mjs [thư-mục-ra=dist]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(ROOT, process.argv[2] || 'dist');

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'client'), OUT, { recursive: true });
fs.cpSync(path.join(ROOT, 'shared'), path.join(OUT, 'shared'), { recursive: true });
// Mã sinh dữ liệu của server được dùng lại trong trình duyệt (client/js/core/local.js)
fs.cpSync(path.join(ROOT, 'server/data/seed'), path.join(OUT, 'server/data/seed'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'server/services'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'server/services/world.js'), path.join(OUT, 'server/services/world.js'));

const index = path.join(OUT, 'index.html');
const html = fs.readFileSync(index, 'utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta name="pixelcon-mode" content="static">');
fs.writeFileSync(index, html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

let files = 0, bytes = 0;
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else { files++; bytes += fs.statSync(p).size; } } })(OUT);
console.log(`Bản tĩnh: ${OUT} (${files} file, ${(bytes / 1024).toFixed(0)} KB)`);
