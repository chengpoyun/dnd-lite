/**
 * Notion「dnd-lite 待上線素材」資料庫 → data/mh-materials.json 的每日同步
 *  - pageToMaterial：Notion 頁面（API 回傳格式）→ 辨識結果格式的素材
 *  - planSync：依合併規則算出新目錄，以及每一列要改成什麼狀態、寫什麼上線結果
 *  - createNotionClient：查「待上線」的列（會翻頁）、更新列的狀態
 */
import { describe, it, expect, vi } from 'vitest';
import {
  pageToMaterial,
  planSync,
  createNotionClient,
  STATUS,
} from '../../scripts/lib/notionMaterialSync.mjs';

/** 組一個 Notion API 格式的頁面（只放用得到的屬性） */
const rt = (s: string) => ({ type: 'rich_text', rich_text: s ? [{ plain_text: s }] : [] });
const page = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  properties: {
    素材名稱: { type: 'title', title: [{ plain_text: '新怪物的甲殼' }] },
    英文名: rt('New Monster Shell'),
    CR: rt('9'),
    來源: rt('新怪物'),
    說明: rt(''),
    可鑲武器: { type: 'checkbox', checkbox: false },
    可鑲防具: { type: 'checkbox', checkbox: true },
    武器鑲嵌效果: rt(''),
    防具鑲嵌效果: rt('穿戴時 AC +1。'),
    不確定: rt(''),
    狀態: { type: 'select', select: { name: '待上線' } },
    ...over,
  },
});

const catalog = () => [
  { name: '棘茶龍的厚鱗', nameEn: 'Espinas Thick Scale', rarity: '15', source: '棘茶龍', armorDecoration: true },
  { name: '歷戰海龍的角', nameEn: '', rarity: null, source: '歷戰海龍', weaponDecoration: true },
];

describe('pageToMaterial', () => {
  it('把 Notion 屬性轉成辨識結果格式（多段文字會接起來）', () => {
    const p = page('p1', { 武器鑲嵌效果: { type: 'rich_text', rich_text: [{ plain_text: '第一段' }, { plain_text: '第二段' }] } });
    expect(pageToMaterial(p)).toEqual({
      name: '新怪物的甲殼',
      nameEn: 'New Monster Shell',
      rarity: '9',
      source: '新怪物',
      description: '',
      weaponDecoration: false,
      armorDecoration: true,
      weaponEffect: '第一段第二段',
      armorEffect: '穿戴時 AC +1。',
      uncertain: '',
    });
  });

  it('缺欄位時給空字串／false，不會丟錯', () => {
    expect(pageToMaterial({ id: 'x', properties: {} })).toEqual({
      name: '', nameEn: '', rarity: '', source: '', description: '',
      weaponDecoration: false, armorDecoration: false, weaponEffect: '', armorEffect: '', uncertain: '',
    });
  });
});

describe('planSync', () => {
  it('新素材 → 加進目錄，那列改成已上線、上線結果寫「新增」', () => {
    const r = planSync(catalog(), [page('p1')]);
    expect(r.changed).toBe(true);
    expect(r.catalog.at(-1)).toMatchObject({ name: '新怪物的甲殼', rarity: '9', armorDecoration: true });
    expect(r.updates).toEqual([{ pageId: 'p1', status: STATUS.done, note: '新增' }]);
  });

  it('目錄已有 → 只補空白欄位，上線結果列出補了什麼', () => {
    const p = page('p2', {
      素材名稱: { type: 'title', title: [{ plain_text: '歷戰海龍的角' }] },
      英文名: rt(''),
      CR: rt('19'),
      來源: rt('歷戰海龍'),
      可鑲防具: { type: 'checkbox', checkbox: true },
      防具鑲嵌效果: rt(''),
    });
    const r = planSync(catalog(), [p]);
    expect(r.catalog.find((e) => e.name === '歷戰海龍的角')).toMatchObject({ rarity: '19', armorDecoration: true });
    expect(r.updates[0]).toEqual({ pageId: 'p2', status: STATUS.done, note: '補欄位：CR、可鑲防具' });
  });

  it('跟目錄的值不同 → 不覆寫，那列改成需確認並寫出差異', () => {
    const p = page('p3', {
      素材名稱: { type: 'title', title: [{ plain_text: '棘茶龍的厚鱗' }] },
      英文名: rt(''),
      CR: rt('14'),
      來源: rt('棘茶龍'),
      防具鑲嵌效果: rt(''),
    });
    const r = planSync(catalog(), [p]);
    expect(r.changed).toBe(false);
    expect(r.catalog[0].rarity).toBe('15');
    expect(r.updates[0]).toEqual({ pageId: 'p3', status: STATUS.review, note: '和目錄不同、沒有改：CR 目錄 15，這列 14' });
  });

  it('目錄已經一樣 → 已上線、寫「目錄已有，不用改」', () => {
    const p = page('p4', {
      素材名稱: { type: 'title', title: [{ plain_text: '棘茶龍的厚鱗' }] },
      英文名: rt('Espinas Thick Scale'),
      CR: rt('15'),
      來源: rt('棘茶龍'),
      防具鑲嵌效果: rt(''),
    });
    const r = planSync(catalog(), [p]);
    expect(r.updates[0]).toEqual({ pageId: 'p4', status: STATUS.done, note: '目錄已有，不用改' });
  });

  it('沒有素材名稱 → 需確認，不動目錄', () => {
    const r = planSync(catalog(), [page('p5', { 素材名稱: { type: 'title', title: [] } })]);
    expect(r.changed).toBe(false);
    expect(r.updates[0]).toEqual({ pageId: 'p5', status: STATUS.review, note: '沒有素材名稱' });
  });

  it('CR 格式不對 → CR 不填，其他照常新增，上線結果註明', () => {
    const r = planSync(catalog(), [page('p6', { CR: rt('CR十九') })]);
    expect(r.catalog.at(-1)?.rarity).toBeNull();
    expect(r.updates[0].status).toBe(STATUS.done);
    expect(r.updates[0].note).toContain('新增');
    expect(r.updates[0].note).toContain('CR 讀到「十九」');
  });

  it('同一次有好幾列，各自得到自己的結果；不會改動傳入的目錄', () => {
    const before = catalog();
    const r = planSync(before, [page('a'), page('b', { 素材名稱: { type: 'title', title: [{ plain_text: '另一個素材' }] }, 英文名: rt('Another Material') })]);
    expect(r.updates.map((u) => u.pageId)).toEqual(['a', 'b']);
    expect(r.catalog).toHaveLength(4);
    expect(before).toHaveLength(2);
  });
});

describe('createNotionClient', () => {
  const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

  it('由資料庫 ID 找到 data source，查狀態＝待上線的列，並翻完所有頁', async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(ok({ data_sources: [{ id: 'ds1' }] }))
      .mockReturnValueOnce(ok({ results: [{ id: 'p1' }], has_more: true, next_cursor: 'c2' }))
      .mockReturnValueOnce(ok({ results: [{ id: 'p2' }], has_more: false, next_cursor: null }));
    const client = createNotionClient({ token: 'secret', fetch: fetchMock });
    const pages = await client.queryPending('db1');

    expect(pages.map((p) => p.id)).toEqual(['p1', 'p2']);
    const [url0, init0] = fetchMock.mock.calls[0];
    expect(url0).toBe('https://api.notion.com/v1/databases/db1');
    expect(init0.headers.Authorization).toBe('Bearer secret');
    expect(init0.headers['Notion-Version']).toBeTruthy();
    const [url1, init1] = fetchMock.mock.calls[1];
    expect(url1).toBe('https://api.notion.com/v1/data_sources/ds1/query');
    expect(JSON.parse(init1.body).filter).toEqual({ property: '狀態', select: { equals: '待上線' } });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body).start_cursor).toBe('c2');
  });

  it('更新列：改狀態並寫上線結果（超過 2000 字會截斷）', async () => {
    const fetchMock = vi.fn().mockReturnValue(ok({}));
    const client = createNotionClient({ token: 't', fetch: fetchMock });
    await client.updatePage({ pageId: 'p1', status: '已上線', note: 'x'.repeat(2100) });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.notion.com/v1/pages/p1');
    expect(init.method).toBe('PATCH');
    const props = JSON.parse(init.body).properties;
    expect(props['狀態']).toEqual({ select: { name: '已上線' } });
    expect(props['上線結果'].rich_text[0].text.content).toHaveLength(2000);
  });

  it('API 回錯誤時丟出含狀態碼的錯誤', async () => {
    const fetchMock = vi.fn().mockReturnValue(Promise.resolve(new Response('{"message":"unauthorized"}', { status: 401 })));
    const client = createNotionClient({ token: 't', fetch: fetchMock });
    await expect(client.queryPending('db1')).rejects.toThrow('401');
  });
});

describe('runPlan / runMark（排程用的兩個步驟）', () => {
  it('runPlan：有變更才寫目錄，並把每列的結果存成檔案；runMark 依檔案更新 Notion', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { runPlan, runMark } = await import('../../scripts/lib/notionMaterialSync.mjs');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-sync-'));
    const catalogPath = path.join(dir, 'mh.json');
    const outPath = path.join(dir, 'out', 'updates.json');
    fs.writeFileSync(catalogPath, `${JSON.stringify(catalog(), null, 2)}\n`);

    const client = { queryPending: vi.fn().mockResolvedValue([page('p1')]), updatePage: vi.fn().mockResolvedValue({}) };
    const plan = await runPlan({ client, databaseId: 'db', catalogPath, outPath });

    expect(plan).toMatchObject({ changed: true, rows: 1 });
    expect(JSON.parse(fs.readFileSync(catalogPath, 'utf8')).at(-1).name).toBe('新怪物的甲殼');
    expect(fs.readFileSync(catalogPath, 'utf8').endsWith(']\n')).toBe(true);
    expect(JSON.parse(fs.readFileSync(outPath, 'utf8'))).toEqual([{ pageId: 'p1', status: STATUS.done, note: '新增' }]);

    await runMark({ client, inPath: outPath });
    expect(client.updatePage).toHaveBeenCalledWith({ pageId: 'p1', status: STATUS.done, note: '新增' });
  });

  it('runPlan：沒有待上線的列 → 不動目錄，結果檔是空陣列', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { runPlan } = await import('../../scripts/lib/notionMaterialSync.mjs');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-sync-'));
    const catalogPath = path.join(dir, 'mh.json');
    const outPath = path.join(dir, 'updates.json');
    const original = `${JSON.stringify(catalog(), null, 2)}\n`;
    fs.writeFileSync(catalogPath, original);

    const client = { queryPending: vi.fn().mockResolvedValue([]), updatePage: vi.fn() };
    expect(await runPlan({ client, databaseId: 'db', catalogPath, outPath })).toMatchObject({ changed: false, rows: 0 });
    expect(fs.readFileSync(catalogPath, 'utf8')).toBe(original);
    expect(JSON.parse(fs.readFileSync(outPath, 'utf8'))).toEqual([]);
  });
});

describe('清掉已上線超過 N 天的列（移到 Notion 垃圾桶）', () => {
  const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  // 2026-12-31 00:00 UTC
  const NOW = Date.UTC(2026, 11, 31);

  it('queryStaleDone：查狀態＝已上線、最後編輯早於 N 天前的列（會翻頁）', async () => {
    const fetchMock = vi.fn()
      .mockReturnValueOnce(ok({ data_sources: [{ id: 'ds1' }] }))
      .mockReturnValueOnce(ok({ results: [{ id: 'old1' }], has_more: true, next_cursor: 'c2' }))
      .mockReturnValueOnce(ok({ results: [{ id: 'old2' }], has_more: false }));
    const client = createNotionClient({ token: 't', fetch: fetchMock });
    const pages = await client.queryStaleDone('db1', { days: 30, now: NOW });

    expect(pages.map((p) => p.id)).toEqual(['old1', 'old2']);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).filter).toEqual({
      and: [
        { property: '狀態', select: { equals: '已上線' } },
        { timestamp: 'last_edited_time', last_edited_time: { before: '2026-12-01T00:00:00.000Z' } },
      ],
    });
  });

  it('trashPage：把列移到垃圾桶（in_trash）', async () => {
    const fetchMock = vi.fn().mockReturnValue(ok({}));
    const client = createNotionClient({ token: 't', fetch: fetchMock });
    await client.trashPage('p9');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.notion.com/v1/pages/p9');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ in_trash: true });
  });

  it('runPrune：把查到的列逐一移到垃圾桶，回傳筆數', async () => {
    const { runPrune } = await import('../../scripts/lib/notionMaterialSync.mjs');
    const client = {
      queryStaleDone: vi.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]),
      trashPage: vi.fn().mockResolvedValue({}),
    };
    expect(await runPrune({ client, databaseId: 'db', days: 30, now: NOW })).toBe(2);
    expect(client.queryStaleDone).toHaveBeenCalledWith('db', { days: 30, now: NOW });
    expect(client.trashPage.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
  });
});
