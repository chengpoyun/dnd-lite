// 職業能力產生器的共用部分（規則見 ../SKILL.md）
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');

const tr = require('./terms.cjs')(require('../node_modules/opencc-js').Converter({ from: 'cn', to: 'tw' }));
// 轉換後常見的錯字，發現新的就加在這裡
const FIXES = [['併成功', '並成功'], ['併為', '並為'], ['用于', '用於'], ['（（', '（'], ['信息', '資訊'], ['鏈接', '連結'],
  ['雕 eagle', '鵰 eagle'], ['雕的圖騰', '鵰的圖騰'], ['代替雕', '代替鵰']];
const zh = (s) => FIXES.reduce((t, [a, b]) => t.replaceAll(a, b), tr(s));

// ---------- 5etools 標記 → 純文字 ----------
const tag = (_, type, body) => {
  const p = body.split('|');
  if (type === 'filter') return p[0];
  if (type === 'dice' || type === 'damage') return p[1] || p[0];
  if (type === 'dc') return 'DC' + p[0];
  return p[2] || p[0];
};
const clean = (s) => { let prev; do { prev = s; s = s.replace(/\{@(\w+) ([^{}]*)\}/g, tag); } while (prev !== s); return s; };
const render = (e, out = []) => {
  if (typeof e === 'string') out.push(clean(e));
  else if (Array.isArray(e)) e.forEach((x) => render(x, out));
  else if (e.type === 'list') e.items.forEach((i) => out.push('• ' + render(i).join(' ')));
  else {
    const body = render(e.entries ?? e.entry ?? []);
    if (!body.length) throw new Error('unrendered ' + JSON.stringify(e).slice(0, 200));
    if (e.name) body[0] = `${clean(e.name)}。${body[0]}`;
    out.push(...body);
  }
  return out;
};

const entries = [];
const add = (name, nameEn, description, recoveryType = '常駐', statBonuses = {}) =>
  entries.push({ name, nameEn, description, source: '職業', recoveryType, affectsStats: Object.keys(statBonuses).length > 0, statBonuses });

// 檢查後寫出 data/import/ability-preview-<slug>.{json,md}，不會動 data/abilities.json
const writePreview = (slug, className) => {
  const names = entries.map((e) => e.name);
  const existing = new Set(require(`${ROOT}/data/abilities.json`).map((a) => a.name));
  const problems = entries.filter((e) => !e.description || /\{@|@|\[/.test(e.description) || existing.has(e.name)).map((e) => e.name);
  if (new Set(names).size !== names.length || problems.length) throw new Error('problems ' + problems);

  fs.writeFileSync(`${ROOT}/data/import/ability-preview-${slug}.json`, JSON.stringify(entries, null, 2) + '\n');
  const md = [`# ${className}能力預覽（尚未匯入）`, '', `共 ${entries.length} 項。來源欄一律是「職業」。`, ''];
  for (const e of entries) {
    const auto = e.affectsStats ? `｜自動加值：${JSON.stringify(e.statBonuses)}` : '';
    md.push(`## ${e.name}`, `${e.nameEn}｜${e.recoveryType}${auto}`, '', e.description.replace(/\n/g, '\n\n'), '');
  }
  fs.writeFileSync(`${ROOT}/data/import/ability-preview-${slug}.md`, md.join('\n'));
  console.log(entries.length, 'entries');
  console.log('待補:', entries.filter((e) => e.description.includes('待補')).map((e) => e.name).join('、') || '無');
  console.log(names.join('\n'));
};

module.exports = { ROOT, zh, clean, render, entries, add, writePreview };
