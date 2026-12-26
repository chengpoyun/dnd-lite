// 背景預覽產生器：node .claude/skills/dnd-data/scripts/backgrounds/build.cjs（規則見 ../../references/backgrounds.md）
// 熟練、裝備等清單直接轉繁體；2014 背景特性 SRD 用原文、其餘用摘要（[長]/[短] 代表次數恢復方式）
const fs = require('fs');
const { ROOT, zh, clean } = require('../lib.cjs');

const dir = `${ROOT}/data/import/huijiwiki-backgrounds`;
const everything = fs.readdirSync(dir).filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(fs.readFileSync(`${dir}/${n}`, 'utf8'))).flatMap((b) => [...b.y2024, ...b.y2014]);
const summaries = require('../../summaries/backgrounds.json');
const abilities = require(`${ROOT}/data/abilities.json`);
const spells = require(`${ROOT}/data/spells.json`);

const tw = (s) => zh(s.replaceAll('侏儒', '\u0003').replaceAll('地精', '\u0004'))
  .replaceAll('\u0003', '侏儒').replaceAll('\u0004', '哥布林')
  .replaceAll('洞悉', '觀察').replaceAll('醫藥', '醫術').replaceAll('医药', '醫術').replaceAll('遊說', '說服').replaceAll('欺瞒', '欺瞞').replaceAll('欺瞞', '欺瞞');

// ---------- 版本與變體取捨 ----------
const THIRD_PARTY = /^(IRK|SGttEH|DrD|PS)/; // 網站「排除合作方」濾不掉的第三方，以及 Plane Shift
const SKIP = new Set([
  'Custom Background|PHB', // 自訂背景是創角規則，不是一個背景
  // 特性和原背景相同的變體
  'Variant Criminal (Spy)|PHB', 'Variant Entertainer (Gladiator)|PHB', 'Variant Guild Artisan (Guild Merchant)|PHB',
  'Variant Noble (Retainers)|PHB', 'Variant City Watch (Investigator)|SCAG',
  'Augen Trust (Spy)|EGW', 'Cobalt Scholar (Sage)|EGW', 'Luxonborn (Acolyte)|EGW', 'Myriad Operative (Criminal)|EGW', 'Revelry Pirate (Sailor)|EGW',
]);
// 博德之門的變體＝PHB 同名背景加一個只在當地生效的特性，使用者決定不收（無面者是獨立背景，照收）
const isBaldursVariant = (d) => d.mainSource.source === 'BGDIA' && Boolean(d.zh._copy);
const list = everything.filter((d) => !THIRD_PARTY.test(d.mainSource.source) && !SKIP.has(d.id) && !isBaldursVariant(d));
const byId = new Map(everything.map((d) => [d.id, d]));
const names2024 = new Set(list.filter((d) => d.Rules2024).map((d) => d.en.name));

// ---------- 展開「複製另一個背景再修改」的條目 ----------
const resolve = (d, lang) => {
  const copy = d[lang]._copy ?? d.zh._copy;
  if (!copy) return { entries: d[lang].entries ?? [], skills: d.skillProficiencies };
  const base = byId.get(`${d.zh._copy.ENG_name}|${d.zh._copy.source}`);
  const from = resolve(base, lang);
  let entries = from.entries;
  for (const mod of [].concat(copy._mod?.entries ?? [])) {
    const items = [].concat(mod.items ?? []);
    if (mod.mode === 'appendArr') entries = [...entries, ...items];
    else if (mod.mode === 'insertArr') entries = [...entries.slice(0, mod.index), ...items, ...entries.slice(mod.index)];
    else if (mod.mode === 'replaceArr') entries = entries.flatMap((e) => (e.name === mod.replace ? items : [e]));
    else throw new Error(`未支援的 _mod ${d.id} ${mod.mode}`);
  }
  return { entries, skills: d.skillProficiencies ?? from.skills };
};

// ---------- 敘述 ----------
const render = (e, out = []) => {
  if (typeof e === 'string') out.push(clean(e));
  else if (Array.isArray(e)) e.forEach((x) => render(x, out));
  else if (e.type === 'list') e.items.forEach((i) => out.push('• ' + render(i).join(' ')));
  else if (e.type === 'table') { for (const row of [e.colLabels, ...e.rows]) out.push(row.map((c) => render(c).join(' ')).join('｜')); }
  else {
    const body = render(e.entries ?? e.entry ?? []);
    if (e.name) body[0] = `${clean(e.name)}。${body[0]}`;
    out.push(...body);
  }
  return out;
};
const appName = (map, en, fallback) => map.get(en.toLowerCase().replace(/’/g, "'")) ?? fallback;
const spellNames = new Map(spells.map((s) => [s.nameEn.toLowerCase().replace(/’/g, "'"), s.name]));
const featNames = new Map();
for (const a of abilities.filter((x) => x.source === '專長' && !x.name.includes('(2014)'))) featNames.set(a.nameEn.toLowerCase(), a.name);
const tags = (s, type) => [...String(s).matchAll(new RegExp(`\\{@${type} ([^}|]+)[^}]*\\}`, 'g'))].map((m) => m[1]);

const LABEL = {
  'Ability Scores': '屬性值提升', Feat: '起源專長', 'Skill Proficiencies': '技能熟練', 'Tool Proficiencies': '工具熟練',
  'Tool Proficiency': '工具熟練', Languages: '語言', 'Languages and Tool Proficiencies': '語言與工具熟練', Equipment: '裝備',
};
const listLines = (zhEntries, enEntries) => {
  const items = (es) => es.filter((e) => e.type === 'list').flatMap((e) => e.items).filter((i) => i.type === 'item');
  const en = items(enEntries);
  return items(zhEntries).flatMap((item) => {
    const key = item.ENG_name?.replace(/:$/, '');
    if (!LABEL[key]) return [];
    let raw = [].concat(item.entry ?? item.entries).map((x) => (typeof x === 'string' ? x : render(x).join(' '))).join(' ');
    if (key === 'Feat') { // 專長名稱照能力庫
      const src = en.find((i) => (i.ENG_name ?? i.name)?.replace(/:$/, '') === 'Feat');
      const enNames = tags(src?.entry ?? src?.entries ?? '', 'feat');
      let n = 0;
      raw = raw.replace(/\{@feat ([^}|]+)[^}]*\}/g, (_, name) => appName(featNames, enNames[n++] ?? '', tw(name)));
    }
    let text = tw(clean(raw)).replace(/[。\s]+$/, '');
    text = text.replace(/一種賭具類型的賭具/g, '一種賭具').replace(/一種類型的\s*/g, '一種')
      .replace(/(或)?一個\s*(你選擇的)?\s*自選黑暗贈禮專長/g, (_, or) => `${or ? '或' : ''}任一黑暗贈禮專長`)
      .replace(/(?<=[\u3000-\u9fff\uff00-\uffef]) +(?=[\u3000-\u9fff\uff00-\uffef])/g, '').replace(/ {2,}/g, ' ');
    if (key === 'Ability Scores') text += '（其中一項 +2、另一項 +1，或三項各 +1）';
    return [`${LABEL[key]}：${text}`];
  });
};

const guildSpells = (section) => {
  const table = (section.entries ?? []).find((e) => e.type === 'table');
  const rows = table.rows.map(([level, cell]) => {
    // 公會法術都是 2014 規則：app 有分版本的法術指向 5e 版
    const names = tags(cell, 'spell').map((n) => appName(spellNames, `${n} (5e)`, appName(spellNames, n, n)));
    return `${/cantrip|0/i.test(level) && !/\d\w\w/.test(level) ? '戲法' : `${parseInt(level, 10)} 環`}：${names.join('、')}`;
  });
  return ['公會法術（需有施法或契約魔法特性，加入你的法術列表）：', ...rows];
};

const SKILL = {
  athletics: '運動', acrobatics: '特技', 'sleight of hand': '巧手', stealth: '隱匿', arcana: '奧術', history: '歷史',
  investigation: '調查', nature: '自然', religion: '宗教', 'animal handling': '馴獸', insight: '觀察', medicine: '醫術',
  perception: '察覺', survival: '求生', deception: '欺瞞', intimidation: '威嚇', performance: '表演', persuasion: '說服',
};
const NAME = {
  'Variant Noble (Knight)|PHB': '貴族（騎士）', 'Variant Sailor (Pirate)|PHB': '水手（海盜）',
  // 中文名撞名：和專長同名的加「(背景)」，兩個背景同名的改譯
  'Artisan|XPHB': '工匠(背景)', 'Athlete|MOT': '運動員(背景)', 'Inquisitive|EFA': '偵探', 'Marine|GoS': '水兵',
};
const isFeature = (e) => e.type === 'entries' && (e.data?.isFeature || /Feature:/i.test(e.ENG_name ?? ''));

const todo = [], entries = [];
const order = (d) => `${d.Rules2024 ? 0 : 1} ${d.mainSource.source === 'XPHB' || d.mainSource.source === 'PHB' ? 0 : 1} ${d.mainSource.source} ${d.en.name}`;
for (const d of list.sort((a, b) => order(a).localeCompare(order(b)))) {
  const z = resolve(d, 'zh');
  const e = resolve(d, 'en');
  const name = (NAME[d.id] ?? tw(d.zh.name)) + (!d.Rules2024 && names2024.has(d.en.name.replace(/^Variant .*\((.+)\)$/, '$1')) ? '(2014)' : '');
  const lines = listLines(z.entries, e.entries);
  let recoveryType = '常駐';
  const enFeatures = e.entries.filter(isFeature);
  z.entries.filter(isFeature).forEach((f, i) => {
    const en = f.ENG_name ?? enFeatures[i]?.name;
    const key = `${d.mainSource.source}/${en}`;
    const text = tw(render(f.entries).join('\n'));
    const body = summaries[key] ?? (d.srd ? text : '');
    if (!body && !todo.some((t) => t.nameEn === key)) todo.push({ nameEn: key, text: `${name} ${tw(f.name)}\n${text}` });
    if (body.includes('[短]')) recoveryType = '短休';
    else if (body.includes('[長]')) recoveryType = '長休';
    const title = tw(f.name).replace(/^.*特性[：:]\s*/, '');
    lines.push(`背景特性「${title}」：${body.replace(/\[[長短]\]/g, '')}`);
  });
  const enSpells = e.entries.find((x) => /Guild Spells/.test(x.name ?? ''));
  if (enSpells) lines.push(...guildSpells(enSpells));

  const fixed = Object.entries(z.skills?.[0] ?? {}).filter(([k, v]) => v === true && SKILL[k]).map(([k]) => SKILL[k]);
  const statBonuses = fixed.length ? { skillProficiency: Object.fromEntries(fixed.map((s) => [s, 1])) } : {};
  entries.push({
    name, nameEn: d.en.name, description: lines.join('\n'), source: '背景', recoveryType,
    affectsStats: fixed.length > 0, statBonuses, _book: d.mainSource.source,
  });
}

// 同名但敘述不同才算撞名（匯入後重跑時，背景條目本身已經在裡面）
const existing = new Map(abilities.map((a) => [a.name, a.description]));
const names = entries.map((x) => x.name);
const clash = entries.filter((x, i) => (existing.has(x.name) && existing.get(x.name) !== x.description) || names.indexOf(x.name) !== i).map((x) => x.name);
if (clash.length) console.log('名稱衝突:', clash);
const bad = entries.filter((x) => /\{@|@|undefined|\[object/.test(x.description) || !x.description).map((x) => x.name);
if (bad.length) console.log('敘述異常:', bad);

fs.mkdirSync(`${ROOT}/data/import/background-build/_raw`, { recursive: true });
fs.writeFileSync(`${ROOT}/data/import/background-build/_raw/todo.json`, JSON.stringify(todo));
console.log('待寫摘要', todo.length);

const out = entries.map(({ _book, ...x }) => x);
fs.writeFileSync(`${ROOT}/data/import/ability-preview-backgrounds.json`, JSON.stringify(out, null, 2) + '\n');
const md = ['# 背景預覽（尚未匯入）', '', `共 ${entries.length} 項。來源欄一律是「背景」。`, ''];
for (const x of entries) {
  const auto = x.affectsStats ? `｜自動加值：${JSON.stringify(x.statBonuses)}` : '';
  md.push(`## ${x.name}`, `${x.nameEn}｜${x._book}｜${x.recoveryType}${auto}`, '', x.description.replace(/\n/g, '\n\n'), '');
}
fs.writeFileSync(`${ROOT}/data/import/ability-preview-backgrounds.md`, md.join('\n'));
const count = (fn) => entries.reduce((m, x) => ({ ...m, [fn(x)]: (m[fn(x)] ?? 0) + 1 }), {});
console.log(entries.length, 'entries', 'auto', entries.filter((x) => x.affectsStats).length);
console.log(count((x) => x._book));
