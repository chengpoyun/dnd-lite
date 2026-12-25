// line-bot 自己的測試設定：跑在 Node 環境（Worker 與 GitHub Actions 腳本都不需要 DOM）
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.mjs'],
  },
});
