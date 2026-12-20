// 结局图鉴。文件名与 03 导图里的结局名一一对应。
const files = import.meta.glob('./art/*_图鉴.jpg', { eager: true, query: '?url', import: 'default' });

const ART = {};
for (const [path, url] of Object.entries(files)) {
  const file = path.split('/').pop();
  const name = file.replace(/_图鉴\.jpg$/, '');
  ART[name] = url;
}

export function artOf(name) {
  if (ART[name]) return ART[name];
  const hit = Object.keys(ART).find((key) => key.endsWith(`_${name}`));
  return hit ? ART[hit] : '';
}
