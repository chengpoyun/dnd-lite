// node .claude/skills/dnd-data/scripts/class/add.cjs <名稱> <在此名稱之後插入> <敘述檔>
const fs = require('fs'); const { ROOT } = require('../lib.cjs'); const a = require(`${ROOT}/data/abilities.json`); const [name, after, file] = process.argv.slice(2);
if (a.some((e) => e.name === name)) throw new Error('exists ' + name);
const i = a.findIndex((e) => e.name === after); if (i < 0) throw new Error('no anchor ' + after);
a.splice(i + 1, 0, { ...a[i], name, description: fs.readFileSync(file, 'utf8').trim().replace(/\\n/g, '\n') });
fs.writeFileSync(`${ROOT}/data/abilities.json`, JSON.stringify(a, null, 2) + '\n'); console.log('added', name);
