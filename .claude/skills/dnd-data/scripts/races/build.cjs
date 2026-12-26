// 種族特性預覽產生器：node .claude/skills/dnd-data/scripts/races/build.cjs（規則見 ../../references/races.md）
// SRD 用原文轉繁體；其餘用摘要（敘述裡的 [長]/[短] 代表次數恢復方式；摘要寫 "=" 代表和另一版相同、不收）
const fs = require('fs');
const { ROOT, zh, clean } = require('../lib.cjs');

const dir = `${ROOT}/data/import/huijiwiki-races`;
const bundles = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(fs.readFileSync(`${dir}/${n}`, 'utf8')));
const everything = bundles.flatMap((b) => [...b.y2024, ...b.y2014]);
const summaries = require('../../summaries/races.json');

// lib 的用語表含魔獸專用對照（侏儒→地精），D&D 的 Gnome 要維持「侏儒」；地精（Goblin）照表轉成「哥布林」
const tw = (s) => zh(s.replaceAll('侏儒', '\u0003')).replaceAll('\u0003', '侏儒')
  .replaceAll('洞悉', '觀察').replaceAll('心靈感應觀察', '心靈感應洞悉').replaceAll('遊說', '說服').replaceAll('医药', '醫術').replaceAll('醫藥', '醫術').replaceAll('生存技能', '求生技能')
  .replace(/（(色彩|寶石|金屬|陰林)\)/g, '（$1）');

// ---------- 展開「複製另一個種族再修改」的條目 ----------
const asArray = (x) => (Array.isArray(x) ? x : [x]);
const byId = new Map(everything.map((d) => [d.id, d]));
const traitsOf = (d) => {
  const copy = d.zh._copy;
  if (!copy) return (d.zh.entries ?? []).map((e) => ({ ...e, _srd: Boolean(d.srd52 || d.srd) }));
  const base = byId.get(`${copy.ENG_name}|${copy.source}`);
  if (!base) throw new Error('找不到複製來源 ' + d.id);
  let list = traitsOf(base);
  for (const mod of asArray(copy._mod?.entries ?? [])) {
    const items = mod.items ? asArray(mod.items).map((e) => ({ ...e, _srd: false })) : [];
    if (mod.mode === 'appendArr') list = [...list, ...items];
    else if (mod.mode === 'prependArr') list = [...items, ...list];
    else if (mod.mode === 'removeArr') list = list.filter((e) => !asArray(mod.names).includes(e.name));
    else if (mod.mode === 'replaceArr') list = list.flatMap((e) => (e.name === mod.replace ? items : [e]));
    else if (mod.mode === 'replaceTxt') list = JSON.parse(JSON.stringify(list).replaceAll(mod.replace, mod.with));
    else throw new Error('未支援的 _mod ' + mod.mode);
  }
  return list;
};

// ---------- 取捨版本 ----------
const official = everything.filter((d) => !/^(PS|WoW)/.test(d.mainSource.source));
const RANK = ['MPMM', 'AAG', 'DSotDQ', 'SCC', 'FTD', 'WBtW', 'AI', 'TCE', 'MOT', 'ERLW', 'EGW', 'GGR', 'LR', 'AWM', 'OGA', 'TTP', 'VGM', 'MTF', 'SCAG', 'EEPC', 'VRGR', 'PHB', 'DMG'];
const reprintedBy2014 = (d) => (d.reprintedAs ?? d.en.reprintedAs ?? []).some((r) => {
  const uid = (typeof r === 'string' ? r : r.uid).toLowerCase();
  return official.some((t) => !t.Rules2024 && t !== d && t.id.toLowerCase() === uid);
});
const old = new Map();
for (const d of official.filter((x) => !x.Rules2024 && !reprintedBy2014(x) && x.id !== 'Gnome (Deep)|DMG')) { // DMG 的深侏儒＝MPMM 的地底侏儒
  const prev = old.get(d.en.name);
  if (!prev || RANK.indexOf(d.mainSource.source) < RANK.indexOf(prev.mainSource.source)) old.set(d.en.name, d);
}
const races = [...official.filter((d) => d.Rules2024), ...old.values()];
const names2024 = new Set(official.filter((d) => d.Rules2024).map((d) => d.en.name));

// ---------- 名稱 ----------
const DRAGONMARK = /^.+:Mark of /;
const RENAME = { 'Faerie|LFL': '洛溫仙靈' }; // 和 MPMM 的仙靈同名
const WOW_NAMES = new Set(['Goblin', 'Minotaur']); // 中文和魔獸的哥布林、牛頭人相同
const label = (d) => {
  const own = RENAME[d.id] ?? tw(d.zh.name);
  const parent = d.en.name.match(DRAGONMARK) ? d.en.name.split(':')[0] : d.baserace;
  const root = parent ?? d.en.name;
  // 2014 版另有 2024 版，或和魔獸種族同名時加註
  const suffix = !d.Rules2024 && (names2024.has(root) || WOW_NAMES.has(d.en.name)) ? '(2014)' : '';
  if (!parent) return { head: own + suffix, sub: '' };
  const base = official.find((x) => x.en.name === parent && !x.baserace);
  return { head: tw(base.zh.name) + suffix, sub: own };
};
const traitName = (d, t) => { const { head, sub } = label(d); return sub ? `${head}-${sub}: ${t}` : `${head}-${t}`; };

// ---------- 敘述 ----------
const render = (e, out = []) => {
  if (typeof e === 'string') out.push(clean(e));
  else if (Array.isArray(e)) e.forEach((x) => render(x, out));
  else if (e.type === 'list') e.items.forEach((i) => out.push('• ' + render(i).join(' ')));
  else if (e.type === 'table') {
    if (e.caption) out.push(clean(e.caption));
    for (const row of [e.colLabels, ...e.rows]) out.push(row.map((c) => render(c).join(' ')).join('｜'));
  } else if (e.type === 'abilityDc') out.push(`${e.name}豁免 DC＝8＋熟練加值＋施法屬性調整值`);
  else {
    const body = render(e.entries ?? e.entry ?? []);
    if (!body.length) throw new Error('unrendered ' + JSON.stringify(e).slice(0, 200));
    if (e.name) body[0] = `${clean(e.name)}。${body[0]}`;
    out.push(...body);
  }
  return out;
};

const SKIP_TRAIT = new Set(['Age', 'Alignment', 'Size', 'Languages', 'Language', 'Appearance']);
// 速度不是 30 尺、且沒有任何特性寫到時，從結構化欄位補一條「速度」
const SPEED_IN_TRAIT = new Set(['Aarakocra', 'Fairy', 'Faerie', 'Owlin', 'Tiefling (Winged)', 'Human:Mark of Passage', 'Wood Elf']);
const speedText = (s) => {
  if (s === undefined) return '';
  const v = typeof s === 'number' ? { walk: s } : s;
  const extra = [['climb', '攀爬'], ['swim', '游泳'], ['fly', '飛行']].filter(([k]) => v[k])
    .map(([k, n]) => `${n}速度${v[k] === true ? '等同步行速度' : `${v[k]}尺`}`);
  if (v.walk === 30 && !extra.length) return '';
  return [`你的步行速度為${v.walk}尺`, ...extra].join('，') + '。';
};
const ABILITY = { str: '力量', dex: '敏捷', con: '體質', int: '智力', wis: '感知', cha: '魅力' };
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

// 無條件的固定加值（固定技能熟練、AC）
const skill = (...n) => ({ skillProficiency: Object.fromEntries(n.map((s) => [s, 1])) });
const EXTRA = {
  'Warforged|EFA/Integrated Protection': { combatStats: { ac: 1 } },
  'Warforged|ERLW/Integrated Protection': { combatStats: { ac: 1 } },
  'Troglodyte|DMG/Natural Armor': { combatStats: { ac: 1 } },
  'Astral Elf|AAG/Keen Senses': skill('察覺'),
  'Bugbear|MPMM/Sneaky': skill('隱匿'),
  'Eladrin|MPMM/Keen Senses': skill('察覺'),
  'Elf|PHB/Keen Senses': skill('察覺'),
  'Goliath|MPMM/Little Giant': skill('運動'),
  'Grung|OGA/Arboreal Alertness': skill('察覺'),
  'Half-Orc|PHB/Menacing': skill('威嚇'),
  'Harengon|MPMM/Leporine Senses': skill('察覺'),
  'Locathah|LR/Observant & Athletic': skill('運動', '察覺'),
  'Owlin|SCC/Silent Feathers': skill('隱匿'),
  'Satyr|MPMM/Reveler': skill('表演', '說服'),
  'Sea Elf|MPMM/Keen Senses': skill('察覺'),
  'Shadar-Kai|MPMM/Keen Senses': skill('察覺'),
  'Tabaxi|MPMM/Cat\'s Talent': skill('察覺', '隱匿'),
  'Verdan|AI/Persuasive': skill('說服'),
};
const RECOVERY = { 'Elf|XPHB/Trance': '常駐' }; // 提到長休但沒有次數限制

const todo = [], same = [], entries = [];
const push = (d, name, nameEn, description, srd, recoveryType = '常駐', statBonuses = {}) => entries.push({
  name, nameEn, description, source: '種族', recoveryType, affectsStats: Object.keys(statBonuses).length > 0, statBonuses,
  _book: d.mainSource.source, _srd: srd,
});

const order = (d) => `${d.Rules2024 ? 0 : 1} ${label(d).head.replace('(2014)', '')} ${label(d).sub}`;
for (const d of races.sort((a, b) => order(a).localeCompare(order(b), 'zh-Hant'))) {
  if (d.ability) {
    const [a] = d.ability;
    const fixed = Object.entries(a).filter(([k]) => k !== 'choose');
    const parts = [fixed.map(([k, v]) => `${ABILITY[k]} ${signed(v)}`).join('、')];
    if (a.choose) {
      const { from, count = 1, amount = 1 } = a.choose;
      parts.push(`${fixed.length ? '另外' : ''}從${from.map((k) => ABILITY[k]).join('、')}中任選${count}項，各 +${amount}（自行調整）`);
    }
    push(d, traitName(d, '屬性加值'), 'Ability Score Increase', parts.filter(Boolean).join('；') + '。', false, '常駐',
      fixed.length ? { abilityScores: Object.fromEntries(fixed) } : {});
  }
  // 洛溫精靈只和玩家手冊精靈差在血系，只收差異
  const traits = d.id === 'Elf|LFL' ? traitsOf(d).filter((t) => !t._srd) : traitsOf(d);
  const speed = speedText(d.speed);
  if (speed && summaries[`${d.id}/Speed`] !== '=' && !SPEED_IN_TRAIT.has(d.en.name) && !traits.some((t) => t.ENG_name === 'Speed')) {
    push(d, traitName(d, '速度'), 'Speed', speed, false);
  }
  for (const t of traits) {
    const en = t.ENG_name;
    if (!en || SKIP_TRAIT.has(en)) continue;
    const text = tw(render(t.entries ?? t.entry ?? []).join('\n'));
    if (en === 'Creature Type' && /類人/.test(summaries[`${d.id}/${en}`] ?? text) && !/也被視作|適用/.test(summaries[`${d.id}/${en}`] ?? text)) continue; // 單純的類人生物沒有規則效果
    const key = `${d.id}/${en}`;
    const summary = summaries[key];
    if (summary === '=') { same.push(key); continue; }
    const srd = t._srd && !summary;
    let body = srd ? text : summary ?? '';
    // 速度特性沒寫出步行速度時補在前面（2014 矮人：25 尺）
    if (en === 'Speed' && speed && !body.includes(`${d.speed.walk ?? d.speed}尺`) && !body.includes(`${d.speed.walk ?? d.speed} 尺`)) body = speed + body;
    if (!body) todo.push({ nameEn: key, text: `${traitName(d, tw(t.name))}\n${text}` });
    const recoveryType = RECOVERY[key] ?? (body.includes('[短]') ? '短休' : body.includes('[長]') ? '長休'
      : !srd ? '常駐' : /短(休)?或長休|長休或短休/.test(body) ? '短休' : /完成(一次)?長休/.test(body) ? '長休' : '常駐');
    body = body.replace(/\[[長短]\]/g, '');
    push(d, traitName(d, tw(t.name).replace(/[：:]$/, '') + (d.id === 'Elf|LFL' ? '（洛溫）' : '')), en, body, srd, recoveryType, EXTRA[key]);
  }
}

// 同名但敘述不同才算撞名（匯入後重跑時，種族條目本身已經在裡面）
const existing = new Map(require(`${ROOT}/data/abilities.json`).map((a) => [a.name, a.description]));
const names = entries.map((e) => e.name);
const clash = entries.filter((e, i) => (existing.has(e.name) && existing.get(e.name) !== e.description) || names.indexOf(e.name) !== i).map((e) => e.name);
if (clash.length) console.log('名稱衝突:', clash);
const bad = entries.filter((e) => /\{@|@|undefined|\[object/.test(e.description)).map((e) => e.name);
if (bad.length) console.log('敘述異常:', bad);

fs.mkdirSync(`${ROOT}/data/import/race-build/_raw`, { recursive: true });
fs.writeFileSync(`${ROOT}/data/import/race-build/_raw/todo.json`, JSON.stringify(todo));
console.log('待寫摘要', todo.length, '／和另一版相同而略過', same.length);

const out = entries.map(({ _book, _srd, ...e }) => e);
fs.writeFileSync(`${ROOT}/data/import/ability-preview-races.json`, JSON.stringify(out, null, 2) + '\n');
const md = ['# 種族特性預覽（尚未匯入）', '', `共 ${entries.length} 項。來源欄一律是「種族」。`, ''];
for (const e of entries) {
  const auto = e.affectsStats ? `｜自動加值：${JSON.stringify(e.statBonuses)}` : '';
  md.push(`## ${e.name}`, `${e.nameEn}｜${e._book}${e._srd ? '（SRD 原文）' : ''}｜${e.recoveryType}${auto}`, '', e.description.replace(/\n/g, '\n\n'), '');
}
fs.writeFileSync(`${ROOT}/data/import/ability-preview-races.md`, md.join('\n'));
const count = (fn) => entries.reduce((m, e) => ({ ...m, [fn(e)]: (m[fn(e)] ?? 0) + 1 }), {});
console.log(races.length, 'races', entries.length, 'entries', 'SRD', entries.filter((e) => e._srd).length, 'auto', entries.filter((e) => e.affectsStats).length);
console.log(count((e) => e._book), count((e) => e.recoveryType));
