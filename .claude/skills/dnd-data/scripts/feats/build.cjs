// 專長預覽產生器：node .claude/skills/dnd-data/scripts/feats/build.cjs（規則見 ../../references/feats.md）
// SRD 用原文轉繁體；其餘用摘要（敘述裡的 [長]/[短] 代表次數恢復方式）
const fs = require('fs');
const path = require('path');
const { ROOT, zh, render } = require('../lib.cjs');

const dir = `${ROOT}/data/import/huijiwiki-feats`;
const F = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => fs.readdirSync(path.join(dir, d.name)).map((n) => JSON.parse(fs.readFileSync(path.join(dir, d.name, n), 'utf8'))));
// 非 SRD 的摘要（自己的話），鍵是「書代號/英文名」
const summaries = require('../../summaries/feats.json');
const todo = [];

// lib 的用語表含魔獸專用對照（侏儒→地精、地精→哥布林），D&D 專長不套用
const tw = (s) => zh(s.replaceAll('侏儒', '\u0003').replaceAll('地精', '\u0004'))
  .replaceAll('\u0003', '侏儒').replaceAll('\u0004', '地精').replaceAll('洞悉', '觀察').replaceAll('醫藥', '醫術').replaceAll('医药', '醫術');

const SKIP = new Set([
  'TCE/Chef', 'TCE/Crusher', 'TCE/Piercer', 'TCE/Slasher', 'TCE/Skill Expert', 'TCE/Telepathic',
  'TCE/Shadow Touched', 'TCE/Fey Touched', 'PHB/Resilient', // 2014 與 2024 規則相同
  'PHB/Tough', 'XPHB/Tough', // 資料庫已有「健壯」
  'XPHB/Ability Score Improvement',
]);
const LABEL = { G: '通用專長', O: '起源專長', FS: '戰鬥風格專長', 'FS:P': '戰鬥風格專長', 'FS:R': '戰鬥風格專長', EB: '傳奇恩惠專長', D: '龍紋專長', DG: '黑暗贈禮專長' };
const PREREQ = { // wiki 清單欄位缺字，依 JSON 的 prerequisite 重寫
  'Strike of the Giants': '軍用武器熟練，或巨人養子背景',
  'Rune Shaper': '施法特性，或符文雕刻者背景',
  'Squire of Solamnia': '龍槍戰役；戰士、聖騎士或索蘭尼亞騎士背景',
  'Initiate of High Sorcery': '龍槍戰役；術士、法師或高等術法會法師背景',
  'Purple Dragon Commandant': '4級及以上且具有紫龍新兵專長，或軍用武器熟練',
};
const SRD_RECOVERY = { 'Boon of Fate': '短休', 'Magic Initiate': '長休' };
const ABILITY = { 力量: 'str', 敏捷: 'dex', 体质: 'con', 智力: 'int', 感知: 'wis', 魅力: 'cha' };
const SKILLS = ['運動', '特技', '巧手', '隱匿', '奧術', '歷史', '調查', '自然', '宗教', '馴獸', '觀察', '醫術', '察覺', '求生', '欺瞞', '威嚇', '表演', '說服'];
const EXTRA = { // 無條件的數值加成
  'PHB/Alert': { combatStats: { initiative: 5 } },
  'PHB/Mobile': { combatStats: { speed: 10 } },
  'XPHB/Speedy': { combatStats: { speed: 10 } },
  'XPHB/Boon of Speed': { combatStats: { speed: 30 } },
  'XPHB/Boon of Fortitude': { combatStats: { maxHp: 40 } },
  'XGE/Squat Nimbleness': { combatStats: { speed: 5 } },
  'EFA/Mark of Passage': { combatStats: { speed: 5 } },
  'AU/Transmuted Anatomy': { combatStats: { speed: 5 } },
  'FRHoF/Boon of Terror': { skillProficiency: { 威嚇: 2 } },
  'RHW/Aberrant Anatomy': { skillProficiency: { 察覺: 2 } },
  'XPHB/Boon of Skill': { skillProficiency: Object.fromEntries(SKILLS.map((s) => [s, 1])) },
};

const prereqText = (f) => PREREQ[f.en.name] ?? (f.list.prereq === '——' ? '' : tw(f.list.prereq)
  .replaceAll('專長專長', '專長').replace(/等級(\d+)\+/g, '$1級及以上').replace(/(力量|敏捷|體質|智力|感知|魅力)13\+/g, '$1 13+'));
const bonusLine = (f) => {
  const b = f.list.bonus;
  if (b === '——') return '';
  if (!/^\S+ \+1$/.test(b)) return `屬性值提升：${tw(b)}`;
  const names = b.split(' ')[0] === '任意' ? ['任一屬性'] : tw(b.split(' ')[0]).split('/');
  const list = names.length > 1 ? `${names.slice(0, -1).join('、')}或${names.at(-1)}` : names[0];
  return `屬性值提升：${list} +1（上限 ${f.category === 'EB' ? 30 : 20}）。`;
};

const used = F.filter((f) => f.mainSource.source !== 'WoW' && !SKIP.has(`${f.mainSource.source}/${f.en.name}`));
const enCount = used.reduce((m, f) => m.set(f.en.name, (m.get(f.en.name) ?? 0) + 1), new Map());
const order = (f) => `${{ XPHB: 0, PHB: 1 }[f.mainSource.source] ?? 2}${f.mainSource.source} ${f.en.name}`;

const entries = used.sort((a, b) => order(a).localeCompare(order(b))).map((f) => {
  const key = `${f.mainSource.source}/${f.en.name}`;
  const srd = Boolean(f.srd52 || f.srd);
  let body = srd ? tw(render(f.zh.entries).join('\n')) : summaries[key] ?? '';
  if (!body) todo.push({ nameEn: key, name: tw(f.displayName.zh), text: tw(render(f.zh.entries).join('\n')) });
  const recoveryType = srd ? SRD_RECOVERY[f.en.name] ?? '常駐' : body.includes('[短]') ? '短休' : body.includes('[長]') ? '長休' : '常駐';
  body = body.replace(/\[[長短]\]/g, '');

  const statBonuses = {};
  const fixed = f.list.bonus.match(/^(力量|敏捷|体质|智力|感知|魅力) \+1$/);
  if (fixed) statBonuses.abilityScores = { [ABILITY[fixed[1]]]: 1 };
  Object.assign(statBonuses, EXTRA[key]);

  const pre = prereqText(f);
  const head = (LABEL[f.category] ?? '專長') + (pre ? `（先決條件：${pre}）` : '');
  const is2024 = ['XPHB', 'EFA'].includes(f.mainSource.source);
  const name = tw(f.displayName.zh) + (enCount.get(f.en.name) > 1 && !is2024 ? '(2014)' : '');
  return {
    name, nameEn: f.en.name, description: [head, bonusLine(f), body].filter(Boolean).join('\n'),
    source: '專長', recoveryType, affectsStats: Object.keys(statBonuses).length > 0, statBonuses,
    _book: f.mainSource.source, _srd: srd,
  };
});

// 只跟非專長的能力比撞名（重跑時專長本身已經在裡面）
const existing = new Set(require(`${ROOT}/data/abilities.json`).filter((a) => a.source !== '專長').map((a) => a.name));
const names = entries.map((e) => e.name);
const clash = names.filter((n, i) => existing.has(n) || names.indexOf(n) !== i);
if (clash.length) console.log('名稱衝突:', clash);
const bad = entries.filter((e) => /\{@|@|undefined|level=|type=/.test(e.description)).map((e) => e.name);
if (bad.length) console.log('敘述異常:', bad);

fs.mkdirSync(`${ROOT}/data/import/feat-build/_raw`, { recursive: true });
fs.writeFileSync(`${ROOT}/data/import/feat-build/_raw/todo.json`, JSON.stringify(todo));
console.log('待寫摘要', todo.length);

const out = entries.map(({ _book, _srd, ...e }) => e);
fs.writeFileSync(`${ROOT}/data/import/ability-preview-feats.json`, JSON.stringify(out, null, 2) + '\n');
const md = ['# 專長預覽（尚未匯入）', '', `共 ${entries.length} 項。來源欄一律是「專長」。`, ''];
for (const e of entries) {
  const auto = e.affectsStats ? `｜自動加值：${JSON.stringify(e.statBonuses)}` : '';
  md.push(`## ${e.name}`, `${e.nameEn}｜${e._book}${e._srd ? '（SRD 原文）' : ''}｜${e.recoveryType}${auto}`, '', e.description.replace(/\n/g, '\n\n'), '');
}
fs.writeFileSync(`${ROOT}/data/import/ability-preview-feats.md`, md.join('\n'));
const count = (fn) => entries.reduce((m, e) => ({ ...m, [fn(e)]: (m[fn(e)] ?? 0) + 1 }), {});
console.log(entries.length, 'entries', 'SRD', entries.filter((e) => e._srd).length, 'auto', entries.filter((e) => e.affectsStats).length);
console.log(count((e) => e._book), count((e) => e.recoveryType));
