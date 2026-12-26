// 把 JSON 裡標為 SRD（2024: srd52、2014: srd）的職業特性全文，寫回 data/abilities.json 的對應項目。
// 在專案根目錄：node .claude/skills/dnd-class-abilities/scripts/srd.cjs [--write]
// 巢狀子特性／選項 JSON 沒有內文，從 data/import/ability-build/_raw/refs.json（{ "簡中名|版本": "簡中全文" }）補；缺的那項整筆不覆寫。
const fs = require('fs');
const lib = require('./lib.cjs');

const APP = { 战士: '戰士', 圣武士: '聖騎士', 游侠: '遊俠', 牧师: '牧師', 德鲁伊: '德魯伊', 法师: '法師', 术士: '術士', 魔契师: '咒術師', 游荡者: '遊蕩者', 吟游诗人: '吟遊詩人', 武僧: '武僧', 奇械师: '奇械師' };
const ABILITY = { str: '力量', dex: '敏捷', con: '體質', int: '智力', wis: '感知', cha: '魅力' };
const refsFile = 'data/import/ability-build/_raw/refs.json';
const refs = fs.existsSync(refsFile) ? JSON.parse(fs.readFileSync(refsFile, 'utf8')) : {};

const post = (s) => s
  .replace(/超魔(?!法)/g, '超魔法').replace(/一箇/g, '一個').replace(/列表表/g, '列表').replace(/光照光照/g, '光照').replace(/奧秘(?=檢定|）|\)|、|或|熟練)/g, '奧術').replace(/(?<=（|、|或)奧秘/g, '奧術').replace(/體操/g, '特技').replace(/遊說/g, '說服').replace(/醫藥/g, '醫術')
  .replace(/洞悉(?=檢定|（| \(|、|或|熟練)/g, '觀察').replace(/(?<=、|或)洞悉/g, '觀察')
  .replace(/生存(?=檢定|（| \(|、|或|熟練)/g, '求生').replace(/(?<=、|或)生存/g, '求生');

function render(e, ed, missing) {
  if (typeof e === 'string') return [lib.clean(e)];
  if (Array.isArray(e)) return e.flatMap((x) => render(x, ed, missing));
  if (e.type === 'table') {
    const row = (r) => (r.row || r).map((c) => lib.clean(typeof c === 'object' ? String(c.roll?.exact ?? `${c.roll?.min}-${c.roll?.max}`) : String(c))).join('｜');
    return [e.caption ? lib.clean(e.caption) : '', e.colLabels ? e.colLabels.map(lib.clean).join('｜') : '', ...e.rows.map(row)].filter(Boolean);
  }
  if (e.type === 'list') return e.items.map((i) => '• ' + render(i, ed, missing).join(' '));
  if (e.type === 'abilityDc') return [`${e.name}豁免 DC = 8 + 熟練加值 + ${e.attributes.map((a) => ABILITY[a]).join('或')}調整值`];
  if (e.type === 'abilityAttackMod') return [`${e.name}攻擊加值 = 熟練加值 + ${e.attributes.map((a) => ABILITY[a]).join('或')}調整值`];
  if (/^ref/.test(e.type) && !e.entries) {
    const name = String(e.classFeature || e.optionalfeature || e.feat || e.subclassFeature).split('|')[0];
    const text = refs[`${name}|${ed}`];
    if (text === false) return [];
    if (!text) { missing.push(name); return []; }
    return [`• ${name}：${text}`];
  }
  const body = render(e.entries ?? e.entry ?? [], ed, missing);
  if (e.name && body.length) body[0] = `${lib.clean(e.name)}。${body[0]}`;
  return body;
}

const file = 'data/abilities.json';
const abilities = JSON.parse(fs.readFileSync(file, 'utf8'));
const report = { updated: 0, waiting: [], noEntry: [] };
for (const ed of ['2024', '2014']) {
  for (const [cn, app] of Object.entries(APP)) {
    const data = JSON.parse(fs.readFileSync(`data/import/huijiwiki-classes/${ed}/${cn}/dnd-class-${cn}.json`, 'utf8'));
    const prefix = ed === '2024' ? app : `${app}(2014)`;
    const tables = abilities.filter((x) => x.name.startsWith(`${app}: `) && /表$/.test(x.name));
    for (const f of data.zh.classFeatures) {
      if (!f[ed === '2024' ? 'srd52' : 'srd']) continue;
      const entry = abilities.find((x) => x.name.startsWith(`${prefix}: `) && x.nameEn === f.ENG_name && x.name.endsWith(`(${f.level}級)`));
      if (!entry) { report.noEntry.push(`${prefix} ${f.ENG_name} ${f.level}`); continue; }
      const missing = [];
      let text = post(lib.zh(render(f.entries, ed, missing).join('\n')));
      if (missing.length) { report.waiting.push(`${entry.name}: ${missing.join('、')}`); continue; }
      // 「見○○特性表」→ 指向表格能力
      if (tables.length) {
        const slots = tables.find((t) => t.name.endsWith('法術位表'));
        const main = tables.find((t) => t.name.endsWith(': 法術表')) ?? tables[0];
        const ref = new RegExp(`(?:本職業的?)?${app}(?:職業)?特性表`, 'g');
        // 先看句子後面提到哪一欄，找標頭含該欄的表；否則法術位句子指向法術位表
        const COLUMNS = ['戲法', '準備法術', '引導神力', '宿敵', '荒野形態', '詩人骰', '祈喚', '術法點', '回氣', '武器精通', '偷襲'];
        text = text.split('\n').map((l) => l.replace(ref, (m, at) => {
          const column = COLUMNS.find((w) => l.slice(at + m.length, at + m.length + 20).includes(w));
          const byColumn = column && tables.find((t) => t !== slots && (t.name + t.description.split('\n')[0]).includes(column));
          const bySlots = slots && /法術位(數量|如)|^法術位。/.test(l) ? slots : null;
          return `「${(byColumn || bySlots || main).name}」`;
        })).join('\n');
      }
      entry.description = text;
      report.updated++;
    }
  }
}
// SRD 子職（每職業一個）。子職 JSON 沒有內文，讀從灰機頁面抓下的 _raw/subclasses.json。
const SUB = [['战士', 'Champion', '冠軍'], ['法师', 'Evo', '塑能'], ['牧师', 'Life Domain', '生命領域'], ['游荡者', 'Thief', '怪盜'], ['游侠', 'Hunter', '獵人'], ['圣武士', 'Devotion', '奉獻'], ['德鲁伊', 'Land', '大地'], ['吟游诗人', 'Lore', '知識'], ['术士', 'Draconic', '巨龍'], ['魔契师', 'Fiend', '邪魔'], ['武僧', 'Open Hand', '散手']];
const RAW = 'data/import/ability-build/_raw/subclasses.json';
const scraped = fs.existsSync(RAW) ? JSON.parse(fs.readFileSync(RAW, 'utf8')) : {};
// 灰機標題和現有條目名稱不同的
const ALIAS = { '聖誓法術 (3級)': '奉獻聖誓法術 (3級)', '神聖武器 (3級)': '引導神力：神聖武器 (3級)', '驅散不潔 (3級)': '引導神力：驅散不潔 (3級)', '結社法術 (2級)': '結社法術 (3級)' };
// 「• 甲 • 乙」清單後面接同數量的段落時，把名稱併回各段
const pair = (lines) => {
  for (let i = 0; i < lines.length; i++) {
    let n = 0;
    while (lines[i + n]?.startsWith('• ')) n++;
    if (n > 1 && lines.length - i - n === n) return [...lines.slice(0, i), ...lines.slice(i + n).map((t, k) => `${lines[i + k]}：${t}`)];
    if (n) i += n - 1;
  }
  return lines;
};
for (const [cn, eng, short] of SUB) {
  for (const ed of ['2024', '2014']) {
    const sub = scraped[`${ed}/${cn}`]?.find((x) => x.eng.includes(eng) && x.src === (ed === '2024' ? 'XPHB' : 'PHB'));
    if (!sub) { report.noEntry.push(`${ed} ${cn} ${eng} 子職原文`); continue; }
    const prefix = `${APP[cn]}${ed === '2024' ? '' : '(2014)'}-${short}`;
    const sections = [];
    for (const line of sub.lines) {
      const head = line.match(/^(\d+)级[：:](.+)$/);
      if (head) sections.push({ level: head[1], title: head[2].trim(), lines: [] });
      else if (sections.length) sections.at(-1).lines.push(line);
    }
    for (const sec of sections) {
      const title = `${post(lib.zh(sec.title))} (${sec.level}級)`;
      const find = (t) => abilities.find((x) => x.name.startsWith(prefix) && x.name.endsWith(`: ${t}`));
      const entry = find(title) ?? find(ALIAS[title]);
      if (!entry) { report.noEntry.push(`${prefix} ${lib.zh(sec.title)} ${sec.level}`); continue; }
      entry.description = post(lib.zh(pair(sec.lines).map((l) => lib.clean(l).replace(/^(\d+) ?(环|th)｜/, '$1｜')).join('\n')));
      report.updated++;
    }
  }
}
if (process.argv[2] === '--write') fs.writeFileSync(file, JSON.stringify(abilities, null, 2) + '\n');
console.log(JSON.stringify(report, null, 1));
