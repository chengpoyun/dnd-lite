// 物品產生器：node .claude/skills/dnd-data/scripts/items/build.cjs（規則見 ../../references/items.md）
// 讀兩批匯出 + data/general-items.json，寫 data/import/item-preview.{json,md}，不動 data/general-items.json
const fs = require('fs');
const { ROOT, zh } = require('../lib.cjs');
const { pairs, flat } = require('./common.cjs');
const CURRENT = require(`${ROOT}/data/general-items.json`);
const DIR = `${ROOT}/data/import/item-build`;
fs.mkdirSync(`${DIR}/_raw`, { recursive: true });
// 獨立成一筆的隨機表；重跑時不能把上次匯入的表當成自訂物品再留一份
const TABLES = require('../../summaries/item-tables.json');
const OLD = CURRENT.filter((o) => !TABLES.some((t) => t.nameEn === o.nameEn));

// terms.cjs 是魔獸用語表：D&D 的侏儒要保護；地精（goblin）照常轉哥布林
const tw = (s) => zh(s.replaceAll('侏儒', '\u0003').replaceAll('林地精', '\u0004')).replaceAll('\u0003', '侏儒').replaceAll('\u0004', '林地精');

// 2014 與 2024 效果不同 → 兩版都留
const KEEP_BOTH = new Set(`axe of the dwarvish lords|blackrazor|book of vile darkness|boots of striding and springing|bowl of commanding water elementals|brazier of commanding fire elementals|censer of controlling air elementals|elemental gem|stone of controlling earth elementals|cloak of invisibility|cube of force|deck of many things|demonomicon of iggwilv|eye and hand of vecna|hag eye|hammer of thunderbolts|heward's handy haversack|horn of blasting|javelin of lightning|luck blade|mariner's armor|medallion of thoughts|moonblade|nolzur's marvelous pigments|orb of dragonkind|periapt of health|periapt of wound closure|perfume of bewitching|potion of animal friendship|potion of growth|potion of poison|potion of water breathing|purple worm poison|ring of spell turning|ring of warmth|robe of eyes|scarab of protection|sphere of annihilation|staff of the woodlands|sword of kas|sword of life stealing|sword of sharpness|sword of wounding|talisman of pure good|talisman of the sphere|talisman of ultimate evil|tentacle rod|vicious weapon|vorpal sword|wand of fear|wand of orcus|wand of secrets|wand of web|wand of wonder|wave|whelm|winged boots|wyvern poison`.split('|'));

// ---------- 固定加值（裝備中無條件生效的才放） ----------
const floor = (k, v) => ({ abilityScoreFloors: { [k]: v } });
const plus = (k, v) => ({ abilityScores: { [k]: v } });
const ac = (n) => ({ combatStats: { ac: n } });
const saves = (n) => ({ savingThrows: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, n])) });
const SKILLS = '運動|特技|巧手|隱匿|奧術|歷史|調查|自然|宗教|馴獸|觀察|醫術|察覺|求生|欺瞞|威嚇|表演|說服'.split('|');
const save1 = (k) => ({ savingThrows: { [k]: 1 } });
const BONUS = {
  'Amulet of Health': floor('con', 19),
  'Gauntlets of Ogre Power': floor('str', 19),
  'Headband of Intellect': floor('int', 19),
  'Belt of Hill Giant Strength': floor('str', 21),
  'Belt of Frost Giant Strength': floor('str', 23),
  'Belt of Stone Giant Strength': floor('str', 23),
  'Belt of Fire Giant Strength': floor('str', 25),
  'Belt of Cloud Giant Strength': floor('str', 27),
  'Belt of Storm Giant Strength': floor('str', 29),
  'Belt of Dwarvenkind': plus('con', 2),
  'Ioun Stone, Agility': plus('dex', 2),
  'Ioun Stone, Fortitude': plus('con', 2),
  'Ioun Stone, Insight': plus('wis', 2),
  'Ioun Stone, Intellect': plus('int', 2),
  'Ioun Stone, Leadership': plus('cha', 2),
  'Ioun Stone, Strength': plus('str', 2),
  'Ioun Stone, Protection': ac(1),
  'Orb of the Veil': plus('wis', 2),
  'Cloak of Protection': { ...ac(1), ...saves(1) },
  'Ring of Protection': { ...ac(1), ...saves(1) },
  'Stone of Good Luck': { ...saves(1), skills: Object.fromEntries(SKILLS.map((s) => [s, 1])) },
  "Harkon's Bite": saves(1),
  'Luck Blade': saves(1),
  'Robe of Stars': saves(1),
  'Chronolometer': save1('int'),
  'Dimensional Loop': save1('str'),
  'Far Gear': save1('cha'),
  'Rotor of Return': save1('con'),
  'Timepiece of Travel': save1('dex'),
  'Wheel of Stars': save1('wis'),
  'Staff of Power': { ...ac(2), ...saves(2) },
  '+1 Armor': ac(1), '+2 Armor': ac(2), '+3 Armor': ac(3),
  '+1 Shield (*)': ac(1), '+2 Shield (*)': ac(2), '+3 Shield (*)': ac(3),
  'Battering Shield': ac(1),
  'Repulsion Shield': ac(1),
  'Shield of the Cavalier': ac(2),
  'Shield of the Tortoise': ac(1),
  'Demon Armor': ac(1),
  'Dragon Scale Mail': ac(1),
  'Dwarven Plate': ac(2),
  'Efreeti Chain': ac(3),
  'Elven Chain': ac(1),
  'Glamoured Studded Leather': ac(1),
  "Hunter's Coat": ac(1),
  'Last Stand Armor': ac(1),
  'Living Armor': ac(1),
  'Tramontane Armor': ac(1),
  'Scarab of Protection': ac(1),
  'Stirring Scaled Ornament': ac(1), 'Wakened Scaled Ornament': ac(1), 'Ascendant Scaled Ornament': ac(1),
  'Stormgirdle (Dormant)': floor('str', 21), 'Stormgirdle (Awakened)': floor('str', 23), 'Stormgirdle (Exalted)': floor('str', 25),
  'Thunderous Greatclub': floor('str', 20),
  'Wand of Orcus': ac(3),
  'Drow +1 Armor': ac(1), 'Drow +2 Armor': ac(2), 'Drow +3 Armor': ac(3),
  'Mithral +1 Armor': ac(1),
  'Hide of the Feral Guardian (Dormant)': ac(1), 'Hide of the Feral Guardian (Awakened)': ac(2), 'Hide of the Feral Guardian (Exalted)': ac(3),
  'Tarnished Idol of Good Fortunes': ac(1), 'Golden Idol of Good Fortunes': ac(1),
};

// ---------- 類別／裝備部位 ----------
const RARITY = { common: '普通', uncommon: '非常見', rare: '稀有', 'very rare': '非常稀有', legendary: '傳說', artifact: '神器' };
const TYPE_ZH = { '武器': '武器', '护甲': '護甲', '奇物': '奇物', '药水': '藥水', '戒指': '戒指', '法杖': '法杖', '魔杖': '魔杖', '权杖': '權杖', '卷轴': '卷軸', '冒险用品': '冒險用品', '工具': '工具', '宝石': '寶石', '艺术品': '藝術品', '坐骑与载具': '坐騎與載具', '食物和饮品': '食物和飲品', '商业货物': '商業貨物', '钱币': '錢幣', '贸易金属条': '貿易金屬條', '弹药': '彈藥', '其他': '其他' };
const EQUIP = new Set(['武器', '護甲', '奇物', '戒指', '法杖', '魔杖', '權杖']);
const code = (d) => String(d.type ?? '').split('|')[0];
const typeOf = (d) => {
  const t = code(d), n = d.en.name, req = JSON.stringify(d.requires ?? []);
  if (t === 'A' || t === 'AF' || /ammunition/i.test(n)) return '彈藥';
  if (t === 'P') return '藥水';
  if (t === 'SC') return '卷軸';
  if (t === 'GV' && d.simpletype === '其他') {
    if (/armor|shield|mail|plate/i.test(n) || /"armor"|"type":"(LA|MA|HA|S)/.test(req)) return '護甲';
    if (/weapon|sword|axe|bow|blade/i.test(n) || /weapon|sword|axe|bow|dmgType/.test(req)) return '武器';
    return '奇物';
  }
  return TYPE_ZH[d.simpletype] ?? '其他';
};
const KIND_WORDS = [
  ['shoulders', /cloak|cape|mantle/i], ['feet', /boots|slippers/i], ['hands', /gloves|gauntlets/i], ['arms', /bracers|bracer\b/i],
  ['waist', /\bbelt\b|girdle/i], ['head', /\bhelm\b|\bhat\b|crown|circlet|headband|\bcap\b/i], ['neck', /amulet|necklace|periapt|medallion|pendant|brooch|scarab|talisman/i],
  ['face', /goggles|\beyes of\b|lenses|\bmask\b/i], ['torso', /\brobe\b|vestments/i], ['accessory', /ioun stone|stone of good luck|orb of the veil/i],
];
const kindOf = (d, type) => {
  const t = code(d), n = d.en.name;
  if (type === '戒指') return 'ring';
  if (type === '護甲') return t === 'S' || /shield/i.test(n) ? 'shield' : 'body';
  if (type === '武器') return t === 'R' ? 'ranged_weapon' : 'melee_weapon';
  if (type === '法杖') return 'melee_weapon';
  return KIND_WORDS.find(([, re]) => re.test(n))?.[0];
};

// ---------- 敘述 ----------
const tag = (_, type, body) => {
  const p = body.split('|');
  if (['filter', 'book', 'adventure', 'i', 'b', 'note'].includes(type)) return type === 'note' ? '' : p[0];
  if (type === 'quickref') return p[4] || p[0];
  if (type === 'classFeature') return p[5] || p[0];
  if (type === 'chance') return p[1] || p[0] + '%';
  if (type === 'dice' || type === 'damage') return p[1] || p[0];
  if (type === 'dc') return 'DC' + p[0];
  if (type === 'hit') return '+' + p[0];
  if (type === 'bonusweapon') return p[0];
  return p[2] || p[0];
};
const clean = (s) => { let prev; do { prev = s; s = s.replace(/\{@(\w+) ([^{}]*)\}/g, tag); } while (prev !== s); return s; };
const cell = (c) => {
  if (typeof c !== 'object') return clean(String(c));
  if (c.roll) return c.roll.exact !== undefined ? String(c.roll.exact) : `${c.roll.min}–${c.roll.max}`;
  return render(c).join(' ');
};
const render = (e, out = []) => {
  if (e === undefined || e === null) return out;
  if (typeof e !== 'object') out.push(clean(String(e)));
  else if (Array.isArray(e)) e.forEach((x) => render(x, out));
  else if (e.type === 'list') e.items.forEach((i) => out.push('• ' + render(i).join(' ')));
  else if (e.type === 'table') {
    if (e.caption) out.push(clean(e.caption));
    if (e.colLabels) out.push(e.colLabels.map(cell).join('｜'));
    e.rows.forEach((r) => out.push((r.row ?? r).map(cell).join('｜')));
  } else if (e.type === 'cell') out.push(cell(e));
  else if (e.type === 'quote') return out;
  else {
    const body = render(e.entries ?? e.entry ?? e.items ?? []);
    if (e.name) body[0] = `${clean(e.name)}。${body[0] ?? ''}`;
    out.push(...body);
  }
  return out;
};
// 匯出檔裡 {#itemEntry} 只有佔位，共用段落照 5e.tools items-base.json 的模板寫成中文
const RESIST = { acid: '強酸', cold: '寒冷', fire: '火焰', force: '力場', lightning: '閃電', necrotic: '黯蝕', poison: '毒素', psychic: '心靈', radiant: '光耀', thunder: '雷鳴' };
const resist = (d) => (flat(d, 'en').resist ?? []).map((r) => RESIST[r] ?? r).join('、');
const TEMPLATE = {
  'Armor of Resistance': (d) => `穿著此護甲時，你具有${resist(d)}傷害抗性。`,
  'Potion of Resistance': (d) => `飲用此藥水後，你在 1 小時內具有${resist(d)}傷害抗性。`,
  'Ring of Resistance': (d) => `穿戴此戒指時，你具有${resist(d)}傷害抗性。戒指鑲有${tw(flat(d, 'zh').detail1 ?? '')}。`,
  'Absorbing Tattoo': (d) => `刺青附在皮膚上時，你具有${resist(d)}傷害抗性。當你受到${resist(d)}傷害時，可用反應讓自己免疫這次傷害，並回復相當於原本會受到傷害一半的生命值；此反應用過後要到下一個黎明才能再用。\n同調時把刺青針抵在想刺青的位置直到同調完成；同調結束時刺青消失，針回到你身上。`,
  'Grenade': () => '你可以用一個動作把手榴彈投到 60 尺內的一點，或用榴彈發射器射到 1,000 尺內的一點；它在該處爆開，影響半徑 20 尺的球形區域。',
  'Ioun Stone': () => '以魔法動作把艾恩石拋到空中後，它會在你頭部周圍 1d3 尺處繞行並賦予效果。最多同時有 3 顆繞行，繞行中的石頭視為你穿戴的物品，其他生物無法攻擊或搶走它。你可以用一個動作收起任意顆繞行的石頭；同調結束時石頭掉落。',
  'Scroll of Protection': (d) => `用一個魔法動作閱讀卷軸，產生以你為中心的 5 尺光環區域，持續 5 分鐘，${tw(flat(d, 'zh').detail2 ?? '指定類型的生物')}無法進入或影響區域內的任何事物。若你的移動會讓該類生物落入區域內，效果結束。位於區域邊界 5 尺內的生物可用一個魔法動作嘗試突破：進行 DC 15 魅力豁免，成功則不再受此區域限制。`,
  'Powered Vehicles': () => '搭乘時以載具每小時的英里速度計算旅行距離，不需選擇旅行步調。需要燃料：每 8 小時航程用 10 磅、價值 1 金幣（可用鍊金製作）。',
};
// {=bonusWeapon} 之類的佔位換成數值
const entriesText = (d) => {
  const f = flat(d, 'zh'), e = flat(d, 'en');
  const tpl = (JSON.stringify(e.entries).match(/\{#itemEntry ([^|}]+)/) ?? [])[1];
  return tw(render(f.entries).join('\n'))
    .replace(/\{=(\w+)[^}]*\}/g, (_, k) => f[k] ?? e[k] ?? d[k] ?? `{=${k}}`)
    .replace(/\{#itemEntry [^}]*\}/g, () => TEMPLATE[tpl](d));
};

// ---------- 數值列 ----------
const DMG = { S: '揮砍', P: '穿刺', B: '鈍擊', A: '強酸', C: '寒冷', F: '火焰', O: '力場', L: '閃電', N: '黯蝕', I: '毒素', Y: '心靈', R: '光耀', T: '雷鳴' };
const PROP = { A: '彈藥', AF: '彈藥', F: '靈巧', H: '重型', L: '輕型', LD: '裝填', R: '觸及', RLD: '再裝填', T: '投擲', '2H': '雙手', V: '多用途', S: '特殊', BF: '點射' };
const MASTERY = { Cleave: '順勢', Graze: '擦掠', Nick: '迅擊', Push: '推離', Sap: '削弱', Slow: '緩速', Topple: '擊倒', Vex: '侵擾' };
const key = (x) => String(x?.uid ?? x).split('|')[0];
const money = (cp) => (cp >= 100 ? `${cp / 100} 金幣` : cp >= 10 ? `${cp / 10} 銀幣` : `${cp} 銅幣`);
const stats = (d) => {
  if (code(d) === 'GV') return '';
  const w = d.weapon, a = d.armor, out = [];
  if (w?.dmg1) {
    out.push(`傷害 ${w.dmg1} ${DMG[w.dmgType] ?? w.dmgType ?? ''}`.trim());
    const props = (w.property ?? []).map(key).map((p) => (p === 'V' && w.dmg2 ? `多用途（${w.dmg2}）` : PROP[p] ?? p));
    if (props.length) out.push(props.join('、'));
    if (w.range) out.push(`射程 ${w.range.normal ?? w.range}${w.range.long ? '/' + w.range.long : ''} 尺`);
    if (w.mastery?.length) out.push('精通：' + w.mastery.map(key).map((m) => MASTERY[m] ?? m).join('、'));
  }
  if (a?.ac) {
    const t = code(d);
    out.push(t === 'S' ? `AC +${a.ac}` : t === 'LA' ? `AC ${a.ac}＋敏捷調整值` : t === 'MA' ? `AC ${a.ac}＋敏捷調整值（最多 2）` : `AC ${a.ac}`);
    if (a.strength) out.push(`需要力量 ${a.strength}`);
    if (a.stealth) out.push('隱匿檢定劣勢');
  }
  if (d.weight) out.push(`${d.weight} 磅`);
  if (d.value) out.push(money(d.value));
  return out.join('；');
};
const attune = (d) => {
  const e = flat(d, 'en').reqAttune, z = flat(d, 'zh').reqAttune;
  if (!e) return '';
  return typeof e === 'string' ? `（需要同調：${tw(clean(typeof z === 'string' ? z : e))}）` : '（需要同調）';
};

// 非 SRD 的摘要（自己的話），鍵是最後的英文名
const SUM = require('../../summaries/items.json');

// ---------- 組資料 ----------
// '+N 名稱' 是 +1/+2/+3 共用的摘要
const summaryOf = (n) => SUM[n] ?? SUM[n.replace(/^\+[123] /, '+N ')]?.replaceAll('+N', n.slice(0, 2));
const prevByEn = new Map(OLD.map((i) => [i.nameEn.toLowerCase(), i]));
const rows = [];
const make = (d, suffixEn = '', suffixZh = '') => {
  const nameEn = d.en.name + suffixEn;
  const prev = prevByEn.get(nameEn.toLowerCase());
  const e = flat(d, 'en');
  const type = typeOf(d);
  const rarityKey = e.rarity ?? d.rarity;
  const srd = Boolean(e.srd || e.srd52);
  const raw = ['$G', '$A', '$C'].includes(code(d)) ? '' : entriesText(d); // 寶石、藝術品的敘述只是外觀描寫
  // 有些物品靠 _copy 繼承，匯出檔沒有內文（raw 為空），一樣用摘要
  const body = srd && raw ? raw : (summaryOf(nameEn) ?? '');
  const head = `${type}${RARITY[rarityKey] ? '，' + RARITY[rarityKey] : rarityKey === 'varies' ? '，稀有度不一' : ''}${attune(d)}`;
  // 神器的隨機詞條表很多件共用，獨立成一筆，敘述裡指過去
  const tableRef = JSON.stringify([flat(d, 'zh').entries, d.zh?._copy?._mod]).match(/\{@table 神器词条[^}]*\|(x?dmg)\|/i)?.[1];
  const see = tableRef ? `隨機詞條的效果見「神器隨機詞條表${tableRef.toLowerCase() === 'dmg' ? '（2014）' : ''}」。` : '';
  const description = [head, stats(d), body, see].filter(Boolean).join('\n') + `\n\n來源：${d.mainSource.source} 第 ${d.mainSource.page} 頁`;
  const bonus = prev?.statBonuses ?? (suffixEn && !BONUS[nameEn] ? BONUS[d.en.name] : BONUS[nameEn]);
  const equip = EQUIP.has(type);
  const entry = {
    name: prev?.name ?? tw(d.displayName.zh) + suffixZh,
    category: prev?.category ?? (type === '藥水' ? '藥水' : equip ? '裝備' : '雜項'),
    rarity: RARITY[rarityKey] ?? null,
    nameEn,
    description,
  };
  if (d.MagicItem || RARITY[rarityKey]) entry.isMagic = true;
  const kind = prev?.equipmentKind ?? (entry.category === '裝備' && equip ? kindOf(d, type) : undefined);
  if (bonus) entry.affectsStats = true;
  if (kind) entry.equipmentKind = kind;
  if (bonus) entry.statBonuses = bonus;
  if (prev?.appliesUnequipped) entry.appliesUnequipped = prev.appliesUnequipped;
  rows.push({ entry, srd, d, prev, raw, newName: tw(d.displayName.zh), type, noBody: !body && !['$G', '$A', '$C'].includes(code(d)), needsSummary: !srd && Boolean(raw) && !summaryOf(nameEn) });
};

const found = new Set();
for (const { now, old } of pairs) {
  const k = now.en.name.toLowerCase();
  make(now);
  if (old && KEEP_BOTH.has(k)) { make(old, ' (2014)', '（2014）'); found.add(k); }
}
const missing = [...KEEP_BOTH].filter((k) => !found.has(k));
if (missing.length) throw new Error('KEEP_BOTH without two versions: ' + missing);

// 分類母項（子項都在清單裡，且自己沒內文或只是成長型物品的總稱）不收
const listed = new Set(rows.map((r) => r.d.en.name.toLowerCase()));
const members = (r) => (r.d.items ?? []).map((x) => String(x.uid ?? x).split('|')[0]);
const evolving = (r) => members(r).some((n) => n.endsWith('(Dormant)')) || ['Keyholes Dagger', 'Staff of Skulls'].includes(r.d.en.name);
const groupParents = rows.filter((r) => members(r).length && (r.noBody || evolving(r)) && members(r).every((n) => listed.has(n.toLowerCase())));
for (const g of groupParents) rows.splice(rows.indexOf(g), 1);

// 既有目錄裡這次資料沒有的（自訂物品）原樣保留
const untouched = OLD.filter((o) => !rows.some((r) => r.prev === o));

// 中文名重複：後面的加上英文名
const seen = new Set(untouched.map((i) => i.name));
const renamed = [];
for (const r of [...rows].sort((a, b) => Boolean(b.prev) - Boolean(a.prev))) {
  if (seen.has(r.entry.name)) { r.entry.name += `（${r.entry.nameEn}）`; renamed.push(r.entry.name); }
  seen.add(r.entry.name);
}

const order = new Map(CURRENT.map((i, n) => [i.nameEn.toLowerCase(), n]));
rows.sort((a, b) => (order.get(a.entry.nameEn.toLowerCase()) ?? 1e9) - (order.get(b.entry.nameEn.toLowerCase()) ?? 1e9)
  || a.entry.nameEn.localeCompare(b.entry.nameEn));
const all = [...untouched, ...rows.map((r) => r.entry), ...TABLES].sort((a, b) => (order.get(a.nameEn.toLowerCase()) ?? 1e9) - (order.get(b.nameEn.toLowerCase()) ?? 1e9)
  || a.nameEn.localeCompare(b.nameEn));

// ---------- 檢查與輸出 ----------
const left = all.filter((e) => /\{[@=#]|\[object|undefined/.test(e.description + e.name));
if (left.length) console.log('殘留標記', left.length, left.slice(0, 8).map((e) => e.nameEn + ': ' + e.description.match(/.{0,30}(\{[@=#]|\[object|undefined).{0,30}/)?.[0]).join(' || '));
const todo = rows.filter((r) => r.needsSummary);
fs.writeFileSync(`${DIR}/_raw/todo.json`, JSON.stringify(todo.map((r) => ({ nameEn: r.entry.nameEn, name: r.entry.name, text: r.raw }))));
fs.writeFileSync(`${ROOT}/data/import/item-preview.json`, JSON.stringify(all, null, 2) + '\n');

const tally = (f) => Object.entries(all.reduce((m, e) => ((m[f(e)] = (m[f(e)] ?? 0) + 1), m), {})).map(([k, n]) => `${k} ${n}`).join('、');
console.log('總數', all.length, tally((e) => e.category));
console.log('2014版', rows.filter((r) => / \(2014\)$/.test(r.entry.nameEn)).length, 'SRD', rows.filter((r) => r.srd).length, '待寫摘要', todo.length, '字數', todo.reduce((n, r) => n + r.raw.length, 0));
console.log('固定加值', all.filter((e) => e.statBonuses).length, '重名', renamed.length);
const unused = Object.keys(BONUS).filter((k) => !rows.some((r) => r.d.en.name === k));
if (unused.length) console.log('加值表沒對到', unused.join('、'));

const added = rows.filter((r) => !r.prev);
const md = [
  '# 物品預覽（尚未匯入）', '',
  `匯入後共 ${all.length} 筆：新增 ${added.length + TABLES.length}（含隨機表 ${TABLES.length} 筆）、更新既有 ${rows.length - added.length}、原樣保留 ${untouched.length}。`,
  `分類：${tally((e) => e.category)}。稀有度：${tally((e) => e.rarity ?? '無')}。`,
  '', '## 我做的判斷（要改的話跟我說）',
  '- 同一效果套在不同武器／護甲上的變體收成一筆；抗性類型、巨人力量種類這種效果不同的子項各自一筆。',
  '- 2014／2024 數值或能力有增減才兩版都留（舊版名稱加「（2014）」）；一般非魔法裝備（含套組、長矛傷害骰等）只留 2024。',
  '- 既有目錄的物品保留原本的中文名、類別、部位與加值（避免角色身上的同名物品對不起來），只更新敘述與稀有度。',
  '- 固定加值只放裝備期間無條件生效的；武器的命中／傷害加值不放（會套到所有攻擊上）。',
  '- 寶石、藝術品、錢幣只留價值與重量，不放外觀描寫。彈藥歸「雜項」。',
  `- 多件物品共用的隨機表獨立成一筆：${TABLES.map((t) => t.name).join('、')}。物品自己的表直接寫在敘述裡。`,
  '- SRD 內容用全文，其餘是摘要。角色已有的物品和 MH素材不會被更動。',
  `- 只是分類用的母項（子項都在清單裡）不收，共 ${groupParents.length} 筆：${groupParents.map((r) => r.entry.name).join('、')}。`,
  '', '## 兩版都留', [...found].join('、'),
  '', '## 既有物品', ...rows.filter((r) => r.prev).map((r) => `- ${r.entry.name}（${r.entry.nameEn}）稀有度 ${r.prev.rarity ?? '無'} → ${r.entry.rarity ?? '無'}${r.newName !== r.entry.name ? `；這次資料的譯名是「${r.newName}」` : ''}`),
  ...untouched.map((i) => `- ${i.name}（${i.nameEn}）資料裡沒有，原樣保留`),
  '', '## 固定加值', ...all.filter((e) => e.statBonuses).map((e) => `- ${e.name}（${e.nameEn}）：${JSON.stringify(e.statBonuses)}`),
  '', '## 中文名重複而加註英文', ...renamed.map((n) => '- ' + n),
  '', '## 全部物品', ...all.flatMap((e) => ['', `### ${e.name}（${e.nameEn}）`, `${e.category}｜${e.rarity ?? '無稀有度'}${e.equipmentKind ? '｜部位 ' + e.equipmentKind : ''}`, '', e.description.replace(/\n+/g, '\n\n')]),
];
fs.writeFileSync(`${ROOT}/data/import/item-preview.md`, md.join('\n') + '\n');
console.log('沒有內文', rows.filter((r) => r.noBody).map((r) => r.entry.nameEn).join(' | '));
