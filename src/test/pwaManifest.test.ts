import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** PWA 安裝條件：manifest 欄位、圖示實際尺寸、index.html 的連結 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
// PNG 的寬高固定在檔頭第 16、20 位元組
const pngSize = (p: string) => {
  const buf = readFileSync(resolve(root, p));
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
};

describe('PWA 安裝支援', () => {
  it('manifest 具備安裝所需欄位，網址相對於 manifest（不寫死 base）', () => {
    const m = JSON.parse(read('public/manifest.webmanifest'));
    expect(m).toMatchObject({
      name: 'DnD Lite',
      short_name: 'DnD Lite',
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: '#0f172a',
      theme_color: '#0f172a',
    });
  });

  it('含 192、512 與 maskable 圖示，檔案尺寸與宣告一致', () => {
    const icons: { src: string; sizes: string; purpose?: string }[] = JSON.parse(
      read('public/manifest.webmanifest')
    ).icons;
    expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
    icons.forEach((i) => expect(pngSize(`public/${i.src}`)).toBe(i.sizes));
  });

  it('index.html 連到 manifest 與 iOS 圖示', () => {
    const html = read('index.html');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
    expect(existsSync(resolve(root, 'public/icons/apple-touch-icon.png'))).toBe(true);
    expect(pngSize('public/icons/apple-touch-icon.png')).toBe('180x180');
  });
});
