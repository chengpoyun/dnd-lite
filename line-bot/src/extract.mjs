// 用 Claude（看圖）辨識魔物素材表
// 分兩步：
//   1. classifyImage：先判斷這張圖是不是「魔物素材表」。群組裡大多數照片不是，這一步提示很短、便宜。
//   2. extractMaterials：確定是素材表才抽成結構化資料；system prompt 帶入目錄現有名稱，讓命名跟既有慣例一致。
// 兩步都用結構化輸出（output_config.format = json_schema），回傳一定符合 schema 的 JSON。
// client 由呼叫端傳入（正式用 @anthropic-ai/sdk 的 Anthropic，測試用假的），這裡不 import SDK。

/** 預設模型；可用環境變數 CLAUDE_MODEL 換掉 */
export const DEFAULT_MODEL = 'claude-opus-5-6';

/** 模型因安全分類拒答時，由 Anthropic 依類別自動改用建議的模型重跑（server-side fallback） */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** 第一步：是不是素材表 */
export const CLASSIFY_SCHEMA = {
  type: 'object',
  properties: {
    is_material_table: { type: 'boolean', description: '這張圖是否為魔物獵人 D&D（MH 5e）的魔物素材表或素材清單' },
    reason: { type: 'string', description: '一句話說明判斷理由（繁體中文）' },
  },
  required: ['is_material_table', 'reason'],
  additionalProperties: false,
};

/** 第二步：素材內容。未知一律填空字串（不用 null，schema 比較單純） */
export const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    monster: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '怪物中文名，看不出來填空字串' },
        nameEn: { type: 'string', description: '怪物英文名，沒有填空字串' },
        cr: { type: 'string', description: '怪物 CR，如 "15"、"1/8"；沒有填空字串' },
      },
      required: ['name', 'nameEn', 'cr'],
      additionalProperties: false,
    },
    materials: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '素材中文名（依命名規則）' },
          nameEn: { type: 'string', description: '素材英文名，圖上沒有填空字串' },
          rarity: { type: 'string', description: '素材來源怪物的 CR，如 "15"、"1/8"；採集素材或看不出來填空字串' },
          source: { type: 'string', description: '掉落的怪物中文名；沒有特定怪物的採集素材填「採集」' },
          description: { type: 'string', description: '素材本身的說明／用途（不是鑲嵌效果）；沒有填空字串' },
          weaponDecoration: { type: 'boolean', description: '可以鑲嵌到武器（⚔️、W、武器）' },
          armorDecoration: { type: 'boolean', description: '可以鑲嵌到防具（🛡️、A、防具／護甲）' },
          weaponEffect: { type: 'string', description: '鑲嵌到武器的效果全文；沒有或看不到填空字串' },
          armorEffect: { type: 'string', description: '鑲嵌到防具的效果全文；沒有或看不到填空字串' },
          uncertain: { type: 'string', description: '看不清、被裁掉、或自行判斷的地方；沒有填空字串' },
        },
        required: ['name', 'nameEn', 'rarity', 'source', 'description', 'weaponDecoration', 'armorDecoration', 'weaponEffect', 'armorEffect', 'uncertain'],
        additionalProperties: false,
      },
    },
  },
  required: ['monster', 'materials'],
  additionalProperties: false,
};

const CLASSIFY_SYSTEM = `你是 D&D 跑團群組的資料助理。群組成員會貼各種照片，你只要判斷這張圖是不是「魔物獵人 D&D（MH 5e）的魔物素材表」。
算是素材表：列出某隻怪物（或採集點）可取得的素材，通常有素材名稱、英文名、可鑲嵌武器／防具的標示（⚔️/🛡️ 或 W/A）、鑲嵌效果文字；可能是 MH 5e 工具站或資料百科的截圖、翻拍照片、試算表截圖。
不算：怪物能力表（只有 AC、HP、攻擊）、角色卡、地圖、骰子結果、聊天截圖、生活照、迷因等。`;

/** 第二步的 system prompt：命名規則＋目錄現有名稱 */
export function buildExtractSystemPrompt(catalog) {
  const known = catalog
    .map((e) => `${e.name}｜${e.nameEn || '-'}｜${e.source || '-'}｜CR ${e.rarity ?? '-'}`)
    .join('\n');
  return `你是 D&D 跑團專案 dnd-lite 的資料助理，負責把「魔物獵人 D&D（MH 5e）魔物素材表」圖片轉成素材目錄資料。

規則：
1. 只寫圖上看得到的內容，不要自己補、不要用你記得的遊戲資料。看不清或被裁掉的文字留空字串，並在 uncertain 說明。
2. 中文一律用繁體中文。效果文字照圖上原文完整抄寫（含法術英文名、括號、數字、骰子）。
3. 素材中文名稱慣例是「怪物名的素材名」，例如「棘茶龍的厚鱗」。如果素材名本身看不出是哪隻怪物，或會跟其他怪物的同名素材撞名（例如「爆炎袋」），用「怪物名-素材名」，例如「斬龍-爆炎袋」。名稱若已在下方既有目錄中，請用目錄裡的寫法。
4. source 填掉落這個素材的怪物中文名；沒有特定怪物的採集素材填「採集」。
5. rarity 填來源怪物的 CR（文字，例如 "15"、"1/8"，不要寫「CR」字樣）；採集素材或看不出來留空字串。
6. ⚔️、W、「武器」→ weaponDecoration = true；🛡️、A、「防具」「護甲」→ armorDecoration = true。
7. description 只放素材本身的說明或用途（例如「可以拿給鐵匠換 2 顆鎧玉」），鑲嵌效果放 weaponEffect／armorEffect。
8. 圖上有幾種素材就列幾筆，同一個素材不要重複。

既有目錄（中文名｜英文名｜來源｜CR），共 ${catalog.length} 筆：
${known}`;
}

/** 從 response 取出 JSON；異常的停止原因一律丟錯 */
function readJson(response) {
  const reason = response.stop_reason;
  if (reason === 'refusal') throw new Error(`Claude 拒絕處理這張圖（refusal: ${response.stop_details?.category ?? 'unknown'}）`);
  if (reason !== 'end_turn') throw new Error(`Claude 沒有正常完成（stop_reason: ${reason}）`);
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

/**
 * 呼叫一次結構化輸出；輸出不符 schema（schema_enforcement_failed）時重送一次。
 */
async function callStructured(client, params) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages.create(params);
    if (response.stop_reason === 'schema_enforcement_failed') continue;
    return readJson(response);
  }
  throw new Error('Claude 兩次輸出都不符合 schema（schema_enforcement_failed）');
}

function imageBlock(image) {
  return { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } };
}

function baseParams(model) {
  return {
    model,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
  };
}

/**
 * 第一步：判斷是不是素材表。
 * @param {import('@anthropic-ai/sdk').default} client
 * @param {{ data: string, mediaType: string }} image base64 圖片
 */
export async function classifyImage(client, image, { model = DEFAULT_MODEL } = {}) {
  return callStructured(client, {
    ...baseParams(model),
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: CLASSIFY_SCHEMA } },
    system: CLASSIFY_SYSTEM,
    messages: [{ role: 'user', content: [imageBlock(image), { type: 'text', text: '這張圖是魔物素材表嗎？' }] }],
  });
}

/**
 * 第二步：抽出怪物與素材清單。
 * @param {import('@anthropic-ai/sdk').default} client
 * @param {{ data: string, mediaType: string }} image
 * @param {object[]} catalog 目前的 data/mh-materials.json
 */
export async function extractMaterials(client, image, catalog, { model = DEFAULT_MODEL } = {}) {
  return callStructured(client, {
    ...baseParams(model),
    max_tokens: 16000,
    output_config: { effort: 'high', format: { type: 'json_schema', schema: EXTRACT_SCHEMA } },
    // 目錄名單很長且每次幾乎一樣 → 放 system 並開 prompt caching
    system: [{ type: 'text', text: buildExtractSystemPrompt(catalog), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: [imageBlock(image), { type: 'text', text: '請把這張素材表轉成資料。' }] }],
  });
}
