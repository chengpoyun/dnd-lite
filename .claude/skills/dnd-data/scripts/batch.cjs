// 把產生器留下的待寫摘要清單切成一批批好讀的文字檔
// node .claude/skills/dnd-data/scripts/batch.cjs item|spell|feat|race|background
const fs = require('fs');
const { ROOT } = require('./lib.cjs');
const dir = `${ROOT}/data/import/${process.argv[2]}-build/_raw`;
let n = 0, buf = '';
const flush = () => { if (!buf) return; fs.writeFileSync(`${dir}/batch-${String(n++).padStart(2, '0')}.txt`, buf); buf = ''; };
for (const x of JSON.parse(fs.readFileSync(`${dir}/todo.json`, 'utf8')).sort((a, b) => a.nameEn.localeCompare(b.nameEn))) {
  const s = `### ${x.nameEn}\n${x.text}\n`;
  if (buf.length + s.length > 15000) flush();
  buf += s;
}
flush();
console.log(n, 'batches in', dir);
