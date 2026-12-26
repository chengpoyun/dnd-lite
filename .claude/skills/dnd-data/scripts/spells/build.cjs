// 法術產生器：node .claude/skills/dnd-data/scripts/spells/build.cjs（規則見 ../../references/spells.md）
// 讀 data/import/huijiwiki-spells/*.json + data/spells.json，寫 data/import/spell-preview.{json,md}，不動 data/spells.json
const fs = require('fs');
const { ROOT, zh } = require('../lib.cjs');
const SRC = `${ROOT}/data/import/huijiwiki-spells`;
const B = fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort().flatMap((f) => require(`${SRC}/${f}`));
const S = require(`${ROOT}/data/spells.json`);
const DIR = `${ROOT}/data/import/spell-build`;
fs.mkdirSync(`${DIR}/_raw`, { recursive: true });

// terms.cjs 是魔獸用語表：D&D 的侏儒要保護；地精（goblin）照常轉哥布林，但「林地精群」不是
const tw = (s) => zh(s.replaceAll('侏儒', '\u0003').replaceAll('林地精', '\u0004')).replaceAll('\u0003', '侏儒').replaceAll('\u0004', '林地精');

// 2014 與 2024 效果不同 → 兩版都留（判斷標準見預覽檔開頭）
const KEEP_BOTH = new Set(`alter self|banishing smite|beast sense|blight|dominate beast|dominate person|flame blade|moonbeam|otto's irresistible dance|phantasmal killer|stoneskin|acid splash|animal shapes|animate objects|antipathy/sympathy|armor of agathys|banishment|barkskin|bigby's hand|blade of disaster|blade ward|blinding smite|blindness/deafness|chromatic orb|circle of death|cloud of daggers|color spray|conjure animals|conjure barrage|conjure celestial|conjure elemental|conjure fey|conjure minor elementals|conjure woodland beings|contagion|cordon of arrows|counterspell|cure wounds|darkvision|earthquake|enervation|enhance ability|enthrall|evard's black tentacles|false life|find steed|flame strike|giant insect|grasping vine|guards and wards|guidance|hail of thorns|healing word|heroes' feast|ice storm|illusory dragon|inflict wounds|jump|lesser restoration|lightning arrow|magic weapon|mass cure wounds|mass healing word|mind spike|mirror image|mordenkainen's faithful hound|mordenkainen's sword|negative energy flood|phantasmal force|plane shift|poison spray|polymorph|power word heal|power word kill|power word pain|prayer of healing|prismatic spray|prismatic wall|produce flame|ray of enfeeblement|ray of sickness|resistance|searing smite|shapechange|shillelagh|shocking grasp|sleep|spare the dying|spiritual weapon|staggering smite|storm of vengeance|symbol|thunderous smite|true polymorph|true strike|vicious mockery|weird|wind wall|witch bolt|wither and bloom|wrathful smite|chill touch|dominate monster`.split('|'));

// 使用者先前指定過的譯名，不被這次資料覆蓋
const KEEP_NAME = new Set(['召喚箭雨', '心靈牢籠', '召喚元素（5r）', '召喚元素（5e）']);

// ---------- 版本分組 ----------
const third = /^(IRK|SGtt|Magus|Fft|DrDh|Summoner)/;
const groups = new Map();
for (const d of B) {
  if (third.test(d.mainSource.source)) continue;
  // 魔獸的群體變形和 XGE 的 Mass Polymorph 是不同法術
  const en = d.mainSource.source === 'WoW' && d.en.name === 'Mass Polymorph' ? 'Mass Polymorph (WoW)' : d.en.name;
  const k = en.toLowerCase();
  if (!groups.has(k)) groups.set(k, { en, v: [] });
  groups.get(k).v.push(d);
}
for (const k of KEEP_BOTH) if (groups.get(k)?.v.length !== 2) throw new Error('KEEP_BOTH without two versions: ' + k);

// ---------- 欄位對應 ----------
const SCHOOL = { V: '塑能', A: '防護', C: '咒法', D: '預言', E: '惑控', I: '幻術', N: '死靈', T: '變化' };
const TIME = { '1 action': '動作', '1 bonus': '附贈動作', '1 reaction': '反應', '1 minute': '1分鐘', '10 minute': '10分鐘', '1 hour': '1小時', '8 hour': '8小時', '12 hour': '12小時', '24 hour': '24小時' };
const DUR = { 'round 1': '一回合', 'minute 1': '1分鐘', 'minute 10': '10分鐘', 'hour 1': '1小時', 'hour 8': '8小時', 'hour 24': '24小時', 'day 1': '24小時' };
const FEET = new Set([5, 10, 30, 60, 90, 120, 150, 300]);
const must = (v, what) => { if (v === undefined) throw new Error('unmapped ' + what); return v; };

const range = (r) => {
  if (r.type === 'point') {
    const { type, amount } = r.distance;
    if (type === 'self') return '自身';
    if (type === 'touch') return '觸碰';
    return type === 'feet' && FEET.has(amount) ? `${amount}尺` : '其他';
  }
  return r.type === 'special' ? '其他' : '自身'; // 以自身為起點的區域
};
const duration = (list) => {
  const d = list[0];
  if (d.type === 'instant') return '即效';
  if (d.type === 'permanent') return '直到取消';
  return (d.type === 'timed' && DUR[`${d.duration.type} ${d.duration.amount}`]) || '其他';
};

// ---------- 敘述 ----------
const tag = (_, type, body) => {
  const p = body.split('|');
  if (['filter', 'book', 'adventure', 'i', 'b', 'note'].includes(type)) return p[0];
  if (type === 'quickref') return p[4] || p[0];
  if (type === 'classFeature') return p[5] || p[0];
  if (type === 'chance') return p[1] || p[0] + '%';
  if (type === 'dice' || type === 'damage') return p[1] || p[0];
  if (type === 'dc') return 'DC' + p[0];
  if (type === 'hit') return '+' + p[0];
  return p[2] || p[0];
};
const clean = (s) => { let prev; do { prev = s; s = s.replace(/\{@(\w+) ([^{}]*)\}/g, tag); } while (prev !== s); return s; };
const cell = (c) => {
  if (typeof c !== 'object') return clean(String(c));
  if (c.roll) return c.roll.exact !== undefined ? String(c.roll.exact) : `${c.roll.min}–${c.roll.max}`;
  return render(c).join(' ');
};
const render = (e, out = []) => {
  if (typeof e === 'string') out.push(clean(e));
  else if (Array.isArray(e)) e.forEach((x) => render(x, out));
  else if (e.type === 'list') e.items.forEach((i) => out.push('• ' + render(i).join(' ')));
  else if (e.type === 'table') {
    if (e.caption) out.push(clean(e.caption));
    if (e.colLabels) out.push(e.colLabels.map(cell).join('｜'));
    e.rows.forEach((r) => out.push((r.row ?? r).map(cell).join('｜')));
  } else if (e.type === 'cell') out.push(cell(e));
  else {
    const body = render(e.entries ?? e.entry ?? []);
    if (!body.length) throw new Error('unrendered ' + JSON.stringify(e).slice(0, 200));
    if (e.name) body[0] = `${clean(e.name)}。${body[0]}`;
    out.push(...body);
  }
  return out;
};
const fullText = (d) => tw(render([d.zh.entries, d.zh.entriesHigherLevel ?? []]).join('\n'));

// 非 SRD 的摘要（自己的話），鍵是最後的英文名
const SUM = require('../../summaries/spells.json');

// ---------- 組資料 ----------
const old = new Map(S.map((s) => [s.nameEn.toLowerCase(), s]));
const rows = []; // { entry, srd, d, prev }
const make = (d, nameEn, name) => {
  const e = d.en, c = e.components ?? {}, zm = d.zh.components?.m;
  const t = e.time[0];
  const prev = old.get(nameEn.toLowerCase());
  const srd = Boolean(d.Rules2024 ? e.srd52 : e.srd);
  const entry = {
    name: prev && (prev.source === 'WOW' || KEEP_NAME.has(prev.name)) ? prev.name : name ?? tw(d.displayName.zh),
    nameEn,
    level: d.level,
    castingTime: must(TIME[`${t.number} ${t.unit}`], `time ${t.number} ${t.unit}`),
    school: must(SCHOOL[d.school], 'school ' + d.school),
    concentration: e.duration.some((x) => x.concentration),
    ritual: Boolean(d.ritual || e.meta?.ritual),
    duration: duration(e.duration),
    range: range(e.range),
    source: { XPHB: "PHB'24", WoW: 'WOW' }[d.mainSource.source] ?? d.mainSource.source,
    verbal: Boolean(c.v),
    somatic: Boolean(c.s),
    material: zm ? tw(clean(typeof zm === 'string' ? zm : zm.text)) : '',
    description: '',
  };
  // 現有敘述附了生物數據而這次資料沒有 → 沿用現有敘述
  const statBlock = Boolean(prev) && /AC\s*\d/.test(prev.description) && /敏捷\s*\d+/.test(prev.description);
  entry.description = statBlock ? prev.description : srd ? fullText(d) : SUM[nameEn] ?? '';
  rows.push({ entry, srd, d, prev, statBlock });
};

for (const [k, { en, v }] of groups) {
  if (v.length > 2) throw new Error('3+ versions ' + en);
  const [n, o] = [...v].sort((a, b) => Number(b.Rules2024) - Number(a.Rules2024));
  make(n, en);
  if (!o || !KEEP_BOTH.has(k)) continue;
  // 召喚元素的舊版沿用既有的（5e）條目
  if (k === 'conjure elemental') make(o, 'Conjure Elemental (5e)');
  else make(o, `${en} (2014)`, `${tw(o.displayName.zh)}（2014）`);
}

const lost = S.filter((s) => !rows.some((r) => r.prev === s));
if (lost.length) throw new Error('existing spells dropped: ' + lost.map((s) => s.nameEn));
for (const field of ['name', 'nameEn']) {
  const seen = new Set();
  const dup = rows.map((r) => r.entry[field]).filter((x) => seen.size === seen.add(x).size);
  if (dup.length) console.log('重複', field, dup.join('、'));
}
const left = rows.map((r) => r.entry).filter((e) => /\{@|@|\[object/.test(e.description + e.material));
if (left.length) throw new Error('markup left ' + left.map((e) => e.nameEn));

// 既有條目維持原順序，新的依環階、英文名接在後面
const order = new Map(S.map((s, i) => [s.nameEn.toLowerCase(), i]));
rows.sort((a, b) => (order.get(a.entry.nameEn.toLowerCase()) ?? 1e9) - (order.get(b.entry.nameEn.toLowerCase()) ?? 1e9)
  || a.entry.level - b.entry.level || a.entry.nameEn.localeCompare(b.entry.nameEn));

// ---------- 輸出 ----------
const todo = rows.filter((r) => !r.entry.description);
fs.writeFileSync(`${DIR}/_raw/todo.json`, JSON.stringify(todo.map((r) => ({
  nameEn: r.entry.nameEn, name: r.entry.name, level: r.entry.level, source: r.entry.source, text: fullText(r.d),
})), null, 1));
fs.writeFileSync(`${ROOT}/data/import/spell-preview.json`, JSON.stringify(rows.map((r) => r.entry), null, 2) + '\n');

const added = rows.filter((r) => !r.prev), upd = rows.filter((r) => r.prev);
console.log('總數', rows.length, '更新', upd.length, '新增', added.length, '其中2014版', added.filter((r) => /2014/.test(r.entry.nameEn)).length);
console.log('沿用現有', rows.filter((r) => r.statBlock).map((r) => r.entry.nameEn).join('、'));
console.log('SRD全文', rows.filter((r) => r.srd).length, '待寫摘要', todo.length, '字數', todo.reduce((n, r) => n + fullText(r.d).length, 0));

// 預覽 md
const FIELDS = { name: '名稱', level: '環階', castingTime: '施法時間', school: '學派', concentration: '專注', ritual: '儀式', duration: '持續', range: '距離', source: '來源' };
const changes = (f) => upd.filter((r) => r.entry[f] !== r.prev[f]).map((r) => `- ${r.prev.name}（${r.prev.nameEn}）：${r.prev[f]} → ${r.entry[f]}`);
const md = [
  '# 法術預覽（尚未匯入）', '',
  `匯入後共 ${rows.length} 筆：更新既有 ${upd.length}、新增 ${added.length}（其中 2014 版 ${added.filter((r) => /2014/.test(r.entry.nameEn)).length}）。合作方的書已排除。`,
  '', '敘述：SRD 內容用全文，其餘是摘要（數值與條件保留）。角色已學的法術不會被更動。',
  '', '## 2014／2024 兩版都留的判斷標準',
  '施法時間、距離、持續時間／專注、傷害或治療數值、對象、豁免、效果機制有不同 → 兩版都留。',
  '只有用字、「半徑→Emanation」、傷害類型、材料或構材、範圍法術的觸發時機統一 → 只留 2024。',
  '', [...KEEP_BOTH].map((k) => groups.get(k).en).join('、'),
  '', '## 新增', ...added.map((r) => `- ${r.entry.level}環 ${r.entry.name}（${r.entry.nameEn}）${r.entry.source}`),
];
for (const [f, label] of Object.entries(FIELDS)) { const c = changes(f); md.push('', `## 既有法術的${label}變更（${c.length}）`, ...c); }
md.push('', '## 全部敘述', ...rows.flatMap((r) => ['', `### ${r.entry.name}（${r.entry.nameEn}）`,
  `${r.entry.level}環 ${r.entry.school}｜${r.entry.castingTime}｜${r.entry.range}｜${r.entry.duration}${r.entry.concentration ? '（專注）' : ''}｜${r.entry.source}｜${r.statBlock ? '沿用現有（含生物數據）' : r.srd ? 'SRD 全文' : '摘要'}`,
  '', r.entry.description.replace(/\n/g, '\n\n')]));
fs.writeFileSync(`${ROOT}/data/import/spell-preview.md`, md.join('\n') + '\n');
