// 把 dist 收成单个 html，双击即可打开。
// 浏览器不允许用 file:// 去加载 type=module 的外部脚本，所以页面会是空白。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html.replace(/<!-- file-fallback -->[\s\S]*?<!-- \/file-fallback -->\s*/, '');

const cssMatch = html.match(/href="(\.\/assets\/[^"]+\.css)"/);
const jsMatch = html.match(/src="(\.\/assets\/[^"]+\.js)"/);
if (!cssMatch || !jsMatch) throw new Error('dist/index.html 里没有找到构建出的 css / js');

const css = fs.readFileSync(path.join(dist, cssMatch[1].slice(2)), 'utf8');
const js = fs.readFileSync(path.join(dist, jsMatch[1].slice(2)), 'utf8')
  .replace(/<\/script/gi, '<\\/script');

html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
html = html.replace(/<link rel="stylesheet"[^>]*>\s*/, '');
html = html.replace(/<script type="module"[^>]*><\/script>\s*/, '');
if (html.includes('src="./assets/') || html.includes("src='./assets/")) {
  throw new Error('还有外部脚本没被收进页面');
}
// 替换串里的 $& / $$ 会被 String.replace 当成特殊符号，three 的压缩代码里正好有 $&。
html = html.replace('</head>', () => `<style>\n${css}\n</style>\n</head>`);
html = html.replace('</body>', () => `<script type="module">\n${js}\n</script>\n</body>`);

const out = path.join(root, 'tree-game.html');
fs.writeFileSync(out, html);
// dist 只是内嵌前的中间产物，全部内容已在单文件里
fs.rmSync(dist, { recursive: true, force: true });
console.log(path.relative(root, out));
