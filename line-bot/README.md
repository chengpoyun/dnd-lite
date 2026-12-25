# LINE 素材表機器人

把 LINE 官方帳號拉進跑團群組後，群組裡有人貼「魔物獵人 D&D 魔物素材表」的圖片，機器人會自動辨識，更新 `data/mh-materials.json`。專案測試通過就直接寫進 `main` 並重新部署網站，再把結果回覆到群組，不需要人審。機器人只新增素材或補空白欄位，不會改掉已有的資料；辨識錯了直接改 JSON 即可。

## 運作方式

```
LINE 群組貼圖
   │  webhook
   ▼
Cloudflare Worker（src/worker.mjs）
   驗證 LINE 簽章 → 挑出群組圖片 → 立刻回 200
   │  GitHub repository_dispatch
   ▼
GitHub Actions（.github/workflows/line-mh-material-import.yml）
   1. 從 LINE 下載圖片
   2. Claude 判斷是不是素材表（不是就安靜略過）
   3. Claude 抽出怪物與素材（結構化輸出）
   4. 合併進目錄：只新增、只補空白欄位；跟目錄不同的地方不覆寫，列在 PR 給人看
   5. 跑專案測試 → 通過就 commit 到 main → 觸發 deploy.yml 重新部署 → 回覆群組
      （main 推不上去時，例如有分支保護，改開 PR）
```

為什麼分成 Worker + Actions：LINE 要求 webhook 很快回應，而 Claude 看圖要十幾秒以上。Worker 只負責收件轉交，辨識交給 Actions，沒有時間限制，還能在寫進 main 前跑 `npm test`。

### 合併規則

| 情況 | 處理 |
|---|---|
| 目錄沒有的素材 | 加在檔案最後面 |
| 目錄已有、某欄位是空的 | 補上（英文名、CR、來源、說明、可鑲武器/防具、鑲嵌效果文字） |
| 目錄已有、值跟圖上不同 | **不改**，列在 commit 說明的「與目錄不同」表格，群組訊息也會提到幾處 |
| 中文名不同但英文名相同 | 視為同一筆，列在 commit 說明的「別名」 |
| 數值加成（`statBonuses`） | 機器人不產生，需要的話合併前手動補 |

命名照目錄慣例：「怪物名的素材名」，撞名或看不出怪物時用「怪物名-素材名」；採集素材的來源是「採集」、CR 留空。

## 費用

- Cloudflare Workers 免費方案（每天 10 萬次請求）、GitHub Actions（公開 repo 免費）、LINE 官方帳號免費方案。
- LINE：機器人先用 reply（回覆訊息，不佔額度）；reply token 過期才用 push（推播，佔每月免費額度）。可用 `LINE_NOTIFY_MODE=reply_only` 關掉推播。
- Claude API：群組裡**每一張圖**都會先做一次短的判斷；是素材表才做完整辨識。預設模型 `claude-opus-5-6`（這個模型需要 Anthropic 組織使用 30 天資料保留，開了零資料保留的組織要改用 `claude-opus-5-5`），可用 repo variable `CLAUDE_MODEL` 換。

## 設定步驟

### 1. GitHub repo（需要 repo 擁有者或有寫入權限的人）

1. **Settings → Actions → General → Workflow permissions**：勾選「Allow GitHub Actions to create and approve pull requests」（main 推不上去時的備用 PR 會用到）。workflow 自己會要求寫入權限，不用改預設的 token 權限。如果 `main` 有分支保護不允許 Actions 推送，機器人會改開 PR，要手動合併。
2. **Settings → Secrets and variables → Actions → Secrets**，新增：
   - `ANTHROPIC_API_KEY`：到 [Claude Console](https://platform.claude.com/) 的 API keys 建立。
   - `LINE_CHANNEL_ACCESS_TOKEN`：見下方第 2 步。
3. 建一個 **fine-grained personal access token**（GitHub 頭像 → Settings → Developer settings → Fine-grained tokens）：
   - Repository access：只選 `dnd-lite`
   - Permissions：**Contents: Read and write**（觸發 repository_dispatch 需要）
   - 這個 token 給第 3 步的 Worker 用，不要放進 repo。

### 2. LINE 官方帳號與 Messaging API

1. 到 [LINE Official Account Manager](https://manager.line.biz/) 建立官方帳號（免費方案即可）。
2. 官方帳號的「設定 → Messaging API」→ 啟用 Messaging API。
3. 到 [LINE Developers Console](https://developers.line.biz/console/) 找到這個 channel：
   - **Basic settings** 分頁複製 **Channel secret**
   - **Messaging API** 分頁最下方發行 **Channel access token (long-lived)**
   - **Messaging API** 分頁把「Allow bot to join group chats」改成啟用
4. 官方帳號的「回應設定」：關閉「自動回應訊息」與「加入好友的歡迎訊息」（避免群組裡出現制式回覆），開啟 Webhook。

### 3. 部署 Cloudflare Worker

需要 Node.js 20 以上，在 `line-bot/` 資料夾執行：

```bash
npx wrangler@4 login                          # 瀏覽器登入 Cloudflare（免費帳號）
npx wrangler@4 secret put LINE_CHANNEL_SECRET # 貼上 Channel secret
npx wrangler@4 secret put GITHUB_TOKEN        # 貼上第 1 步的 fine-grained token
npx wrangler@4 deploy                         # 會印出 https://dnd-lite-line-bot.<你的子網域>.workers.dev
```

如果不是部署到 `chengpoyun/dnd-lite`，改 `wrangler.toml` 的 `GITHUB_REPO`。

### 4. 接上 webhook、拉進群組

1. LINE Developers Console → Messaging API → **Webhook URL** 填上一步印出的網址，按 **Verify**（應顯示 Success），再打開 **Use webhook**。
2. 用手機加官方帳號好友，邀請它進跑團群組。
3. 在群組貼一張素材表截圖，1～3 分鐘內機器人會回覆更新結果與 commit 連結；網站再過幾分鐘部署完成。

只想讓特定群組生效：在 `wrangler.toml` 的 `ALLOWED_GROUP_IDS` 填群組 ID（逗號分隔）後重新 `deploy`。群組 ID 可在 GitHub Actions 的執行紀錄（環境變數 `GROUP_ID`）看到。

## 隱私

repo 是公開的，Actions 執行紀錄、commit 和上傳的原圖（artifact）任何人都看得到。機器人只上傳確定是素材表的圖片；不是素材表的照片不會留存，也不會在紀錄裡描述照片內容。群組 ID 會出現在紀錄裡，但沒有 channel access token 無法拿它發訊息。

## 開發

```bash
cd line-bot
npm ci
npm test                    # 單元測試（不會真的呼叫 LINE 或 Claude）

# 用手邊的截圖試辨識，不改檔（需要 Claude API 金鑰）
ANTHROPIC_API_KEY=... node bin/import-image.mjs --file 素材表.png --dry-run
```

手動重跑某張圖：GitHub → Actions → 「LINE 素材表自動匯入」→ Run workflow，填 LINE 訊息 ID（LINE 只保留圖片一段時間，太舊會下載失敗）。

| 檔案 | 用途 |
|---|---|
| `src/worker.mjs` | Cloudflare Worker 入口 |
| `src/signature.mjs` | LINE 簽章驗證 |
| `src/events.mjs` | 挑出群組圖片事件 |
| `src/lineApi.mjs` | 下載圖片、回覆/推播 |
| `src/extract.mjs` | Claude 判斷與抽取（prompt、schema） |
| `src/catalog.mjs` | 驗證與合併進 `data/mh-materials.json` |
| `src/summary.mjs` | PR 標題/內文、LINE 回覆文字 |
| `src/importJob.mjs` | 一張圖的完整流程 |
| `bin/import-image.mjs`、`bin/notify.mjs` | Actions 呼叫的指令 |
