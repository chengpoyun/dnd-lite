// node dump.cjs <簡中職業名>  -> digest-<名>.txt: mechanics only, for writing own-words summaries
const fs = require('fs');
const lib = require('../lib.cjs');
const cls = process.argv[2];
const base = `${lib.ROOT}/data/import/`;
const subs = require(`${base}ability-build/_raw/subclasses.json`);
const loose = (e) => typeof e === 'string' ? lib.clean(e) : typeof e !== 'object' || !e ? String(e) : Array.isArray(e) ? e.map(loose).join('\n') : [e.name, e.optionalfeature, e.caption, e.colLabels && e.colLabels.join('|'), e.rows && e.rows.map((r) => loose(r).replace(/\n/g, '|')).join('\n'), e.entries && loose(e.entries), e.entry && loose(e.entry), e.items && loose(e.items)].filter(Boolean).join('\n');
const isHead = (l) => /^\d+级[：:]/.test(l);
const mech = (lines) => { if (!lines) return []; const i = lines.findIndex(isHead); return i < 0 ? [] : lines.slice(i); };
const out = [];
for (const ed of ['2024', '2014']) {
  const j = require(`${base}huijiwiki-classes/${ed}/${cls}/dnd-class-${cls}.json`);
  out.push(`######## ${ed} CLASS`);
  if (ed === '2024') out.push('PROF ' + JSON.stringify(j.zh.startingProficiencies) + ' saves ' + JSON.stringify(j.zh.proficiency));
  for (const g of j.zh.classTableGroups || []) out.push('TABLE ' + (g.title || '') + ' ' + g.colLabels.map(lib.clean).join(' | ') + '\n' + (g.rows || g.rowsSpellProgression).map((r, i) => `${i + 1}:` + r.map((c) => typeof c === 'object' ? JSON.stringify(c.value ?? c.toRoll ?? c) : lib.clean(String(c))).join(',')).join(' '));
  for (const f of j.zh.classFeatures) out.push(`## L${f.level} ${f.name} / ${f.ENG_name} [${f.source}]\n` + loose(f.entries));
}
for (const ed of ['2024', '2014']) {
  for (const s of subs[`${ed}/${cls}`] ?? []) {
    if (ed === '2014') {
      const n = subs[`2024/${cls}`]?.find((o) => o.zh === s.zh);
      if (n && JSON.stringify(mech(n.lines)) === JSON.stringify(mech(s.lines))) { out.push(`@@@ ${ed} ${s.zh} [${s.src}] = same text as 2024 dir`); continue; }
    }
    out.push(`@@@ ${ed} ${s.zh} [${s.src}] ${s.eng}\n` + mech(s.lines).join('\n'));
  }
}
const txt = out.join('\n');
fs.writeFileSync(`${base}ability-build/_raw/digest-${cls}.txt`, txt);
console.log(cls, txt.length, txt.split('\n').length, out.filter((l) => l.startsWith('@@@')).map((l) => l.split('\n')[0]).join('\n'));
