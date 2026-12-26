// 物品資料的共用讀法：合併兩批匯出、收合變體、依英文名分組
const { ROOT } = require('../lib.cjs');
const A = require(`${ROOT}/data/import/huijiwiki-items/bundle.json`), Z = require(`${ROOT}/data/import/huijiwiki-items/y2014.json`);
const byId = new Map(); for (const d of [...A, ...Z]) byId.set(d._id, d);
// 同一效果套在不同基底武器／護甲上的變體丟掉；治療藥水各級這類子物品（沒有 baseItem）保留
// 例外：成長型物品的第一階雖然綁基底武器，規則只寫在它身上
const FIRST_STAGE = /\(Dormant\)$|^(Three Keyholes Dagger|Ominous Staff of Skulls)$/;
const keep = [...byId.values()].filter((d) => !(d.superiorfork?.superior && d.en.baseItem) || FIRST_STAGE.test(d.en.name));
const groups = new Map();
for (const d of keep) { const k = d.en.name.toLowerCase(); (groups.get(k) ?? groups.set(k, []).get(k)).push(d); }
const is2024 = (d) => Boolean(d.Rules2024) || /^(XDMG|XPHB|XMM)$/.test(d.mainSource.source);
const rank = (d) => (is2024(d) ? 0 : 2) + (/^X(DMG|PHB)$/.test(d.mainSource.source) ? 0 : 1) - (/^(DMG|PHB)$/.test(d.mainSource.source) ? 0.5 : 0);
const pairs = [...groups.values()].map((v) => { const s = [...v].sort((a, b) => rank(a) - rank(b)); return { now: s[0], old: s.find((d) => d !== s[0] && !is2024(d) && is2024(s[0])) }; });
// GV（通用變體）的欄位放在 inherits 裡
const flat = (d, lang) => ({ ...(d[lang].inherits ?? {}), ...d[lang], entries: d[lang].entries ?? d[lang].inherits?.entries ?? [] });
module.exports = { pairs, flat, is2024 };
