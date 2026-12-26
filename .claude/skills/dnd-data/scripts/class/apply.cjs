// 套用 {職業}/update.txt：`# 前綴` 換段；`等級|名稱|敘述[|常駐/短休/長休]`（等級 - 代表無），敘述裡的 \n 是換行。
// node .claude/skills/dnd-data/scripts/class/apply.cjs <職業>
const fs = require('fs');
const { ROOT } = require('../lib.cjs');
const abilities = require(`${ROOT}/data/abilities.json`);
const byName = new Map(abilities.map((a) => [a.name, a]));
let prefix = '', n = 0;
const miss = [];
for (const line of fs.readFileSync(`${ROOT}/data/import/ability-build/${process.argv[2]}/update.txt`, 'utf8').split(/\r?\n/)) {
  if (!line) continue;
  if (line.startsWith('# ')) { prefix = line.slice(2).trim(); continue; }
  const [level, title, desc, rec] = line.split('|');
  const name = `${prefix}: ${title}${level === '-' ? '' : ` (${level}級)`}`;
  const entry = byName.get(name);
  if (!entry) { miss.push(name); continue; }
  entry.description = desc.replace(/\\n/g, '\n');
  if (rec) entry.recoveryType = rec;
  n++;
}
fs.writeFileSync(`${ROOT}/data/abilities.json`, JSON.stringify(abilities, null, 2) + '\n');
console.log('updated', n, miss.length ? `\n找不到:\n${miss.join('\n')}` : '');
