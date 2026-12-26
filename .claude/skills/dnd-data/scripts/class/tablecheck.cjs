// 能力裡的表格逐格比對匯出 JSON 的 classTableGroups
const lib = require('../lib.cjs');
const a = require(`${lib.ROOT}/data/abilities.json`);
const map = { 戰士: '战士', 法師: '法师', 牧師: '牧师', 遊蕩者: '游荡者', 遊俠: '游侠', 聖騎士: '圣武士', 德魯伊: '德鲁伊', 吟遊詩人: '吟游诗人', 術士: '术士', 咒術師: '魔契师', 武僧: '武僧', 奇械師: '奇械师', 野蠻人: '野蛮人' };
const norm = (s) => String(s).replace(/[次種]/g, '').replace(/×/g, '/').replace(/^d(\d+)$/, '1d$1').replace(/\{@\w+ ([^}|]*)[^}]*\}/g, '$1').replace(/[—\-]+/g, '-').replace(/\s|尺|尺寸|英尺|环|環|级|級|\+/g, '') || '-';
const cell = (c) => typeof c !== 'object' || !c ? norm(c) : c.toRoll ? c.toRoll.map((d) => d.number + 'd' + d.faces).join('') : c.type === 'dice' ? c.toRoll.join('') : norm(c.value ?? JSON.stringify(c));
for (const e of a) {
  const m = e.name.match(/^([^:(-]+)(\(2014\))?: (.*表)$/); if (!m || !map[m[1]]) continue;
  let j; try { j = require(`${lib.ROOT}/data/import/huijiwiki-classes/${m[2] ? '2014' : '2024'}/${map[m[1]]}/dnd-class-${map[m[1]]}.json`); } catch { continue; }
  const groups = j.zh.classTableGroups || [];
  const row = (i) => groups.flatMap((g) => ((g.rows || g.rowsSpellProgression)[i] || []).map(cell));
  let bad = [], n = 0;
  for (const line of e.description.split('\n')) {
    const r = line.match(/^(\d+)(?:[–-](\d+))?(級)?(以上)?[｜：]/); if (!r) continue;
    for (const part of line.split(/｜(?=\d+(?:[–-]\d+)?(?:級)?(?:以上)?：)/)) {
      const p = part.match(/^(\d+)(?:[–-](\d+))?(級以上|以上)?[^｜：]*[｜：](.*)$/); if (!p) continue;
      const vals = p[4].split(/[｜\/]/).map(norm).filter((v) => v !== '-' && v !== '否' && v !== '是');
      for (let l = +p[1]; l <= +(p[3] ? 20 : p[2] || p[1]); l++) {
        const have = [...row(l - 1)]; n++;
        const miss = vals.filter((v) => { const k = have.indexOf(v); if (k < 0) return true; have.splice(k, 1); return false; });
        if (miss.length) bad.push(`L${l} [${vals}] vs [${row(l - 1)}]`);
      }
    }
  }
  console.log(e.name, n ? (bad.length ? 'DIFF ' + bad.length + '/' + n + ' ' + bad.slice(0, 2).join(' ; ') : 'ok ' + n) : '(未解析)');
}
