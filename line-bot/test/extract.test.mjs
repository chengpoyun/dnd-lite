// Claude 辨識：先判斷是不是魔物素材表，再抽成結構化資料（用假的 client，不真的呼叫 API）
import { describe, it, expect, vi } from 'vitest';
import {
  classifyImage,
  extractMaterials,
  buildExtractSystemPrompt,
  CLASSIFY_SCHEMA,
  EXTRACT_SCHEMA,
  DEFAULT_MODEL,
} from '../src/extract.mjs';

const image = { data: 'aGVsbG8=', mediaType: 'image/jpeg' };

/** 假的 Anthropic client：依序回傳指定的 response */
function fakeClient(...responses) {
  const create = vi.fn();
  for (const r of responses) create.mockResolvedValueOnce(r);
  return { beta: { messages: { create } }, create };
}
const jsonResponse = (obj, stop_reason = 'end_turn') => ({
  stop_reason,
  content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(obj) }],
});

describe('schemas', () => {
  it('結構化輸出的 schema 都是 strict 物件（additionalProperties: false、欄位全必填）', () => {
    for (const s of [CLASSIFY_SCHEMA, EXTRACT_SCHEMA]) {
      expect(s.type).toBe('object');
      expect(s.additionalProperties).toBe(false);
      expect(s.required.sort()).toEqual(Object.keys(s.properties).sort());
    }
    const item = EXTRACT_SCHEMA.properties.materials.items;
    expect(item.additionalProperties).toBe(false);
    expect(item.required.sort()).toEqual(Object.keys(item.properties).sort());
  });
});

describe('classifyImage', () => {
  it('送出圖片＋分類用 schema，回傳模型判斷結果', async () => {
    const client = fakeClient(jsonResponse({ is_material_table: true, reason: 'MH 5e 素材表' }));
    const out = await classifyImage(client, image);
    expect(out).toEqual({ is_material_table: true, reason: 'MH 5e 素材表' });
    const params = client.create.mock.calls[0][0];
    expect(params.model).toBe(DEFAULT_MODEL);
    expect(params.output_config.format).toEqual({ type: 'json_schema', schema: CLASSIFY_SCHEMA });
    expect(params.messages[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'aGVsbG8=' } });
    // 拒答時改由 Anthropic 建議的模型接手
    expect(params.betas).toContain('server-side-fallback-2026-07-01');
    expect(params.fallbacks).toBe('default');
  });

  it('可以用參數換模型', async () => {
    const client = fakeClient(jsonResponse({ is_material_table: false, reason: '自拍' }));
    await classifyImage(client, image, { model: 'claude-sonnet-5-6' });
    expect(client.create.mock.calls[0][0].model).toBe('claude-sonnet-5-6');
  });

  it('輸出不符 schema（schema_enforcement_failed）時重送一次', async () => {
    const client = fakeClient(
      { stop_reason: 'schema_enforcement_failed', content: [] },
      jsonResponse({ is_material_table: false, reason: '風景照' }),
    );
    const out = await classifyImage(client, image);
    expect(out.is_material_table).toBe(false);
    expect(client.create).toHaveBeenCalledTimes(2);
  });

  it('模型拒答（refusal）或被截斷（max_tokens）時丟出錯誤，不把半成品當結果', async () => {
    await expect(classifyImage(fakeClient({ stop_reason: 'refusal', content: [] }), image)).rejects.toThrow(/refusal/);
    await expect(classifyImage(fakeClient(jsonResponse({}, 'max_tokens')), image)).rejects.toThrow(/max_tokens/);
  });
});

describe('extractMaterials', () => {
  it('system prompt 帶入目錄現有的名稱，讓命名跟既有慣例一致', () => {
    const prompt = buildExtractSystemPrompt([{ name: '棘茶龍的厚鱗', nameEn: 'Espinas Thick Scale', source: '棘茶龍', rarity: '15' }]);
    expect(prompt).toContain('棘茶龍的厚鱗');
    expect(prompt).toContain('Espinas Thick Scale');
    expect(prompt).toMatch(/怪物名-/); // 撞名時加前綴的規則
  });

  it('回傳抽出的怪物與素材清單', async () => {
    const payload = {
      monster: { name: '新怪物', nameEn: 'New Monster', cr: '9' },
      materials: [
        {
          name: '新怪物的甲殼', nameEn: 'New Monster Shell', rarity: '9', source: '新怪物', description: '',
          weaponDecoration: false, armorDecoration: true, weaponEffect: '', armorEffect: 'AC +1', uncertain: '',
        },
      ],
    };
    const client = fakeClient(jsonResponse(payload));
    const out = await extractMaterials(client, image, []);
    expect(out).toEqual(payload);
    const params = client.create.mock.calls[0][0];
    expect(params.output_config.format.schema).toBe(EXTRACT_SCHEMA);
    // 目錄很長，放在 system 並開快取
    expect(params.system[0].cache_control).toEqual({ type: 'ephemeral' });
  });
});
