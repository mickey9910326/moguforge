# 魔古工坊（moguforge）

`mabinogi.moguforge.com` 上的瑪奇台服工具站：主頁、mogugi 發布頁、mabilat 延遲頁、人偶計算機入口。

網站：https://mabinogi.moguforge.com/（舊網址 `mabinogi.elden-mogu.com` 仍可用）

## 出貨紀錄（`/drops/`）

`/drops/` 收 mogugi 使用者（開啟「貢獻資料」）上傳的全服上廣，列出誰出了什麼貨，並有統計與轉蛋官方機率對照。正式公開前不放導覽、不從首頁連結，頁面與 API 都帶 `noindex`。

- 前端：`public/drops/`、`public/_shared/drops/`。
- Worker（`src/worker.js`、`src/drops/`）：`/api/drops/*`，資料放 Cloudflare D1（binding `DB`，資料庫 `moguworkshop-drops`，表結構在 `migrations/`）。只用 Cloudflare 免費方案。
- 轉蛋對照表由官方機率頁產生：`node tools/gacha-fetch.mjs <EventADID|網址>`（`--rebuild` 只重建打包檔）；舊資料重算用 `node tools/drops-resub.mjs`。
- `npm run db:migrate` 套用 D1 migration（本機；加 `-- --remote` 套到正式）。`npm run dev` 的本機 D1 要先 migrate 一次。
- 建立與維運細節不放在這個公開 repo。

## 遊戲資料（gamedata）

mabitsequal 的 tw release 會自動切成圖示和 JSON，放在 `https://mabires.moguforge.com/`（R2 桶 `mabires`），對外公開。說明頁：`https://mabires.moguforge.com/index.html`。

- 圖示：`{inv,skill,charactercondition,title}image/tw/{id}/{id}.png`（和 prilus 相同的路徑）。
- 資料：先讀 `gamedata/tw/latest.json`，再讀它的 `dir` 底下的 `{table}.json`。網頁用 `public/_shared/gamedata.js`。
- 本機試切：`node tools/gamedata-export.mjs --tag tw-v173.2 <sqlite> <outDir>`（不碰網路）。
- 自動發布：`.github/workflows/gamedata.yml` 每週四台灣 15:00 檢查，有更新的 tw release 才發布。
- 手動發布或回退：Actions → gamedata → Run workflow，填 tag（例如 `tw-v173`）。填舊 tag 就是回退：會被「釘住」，每週排程不會自動蓋回去；圖示不會回退。要解除，再手動執行一次、tag 留空（發布最新版）。
- 公開 repo 60 天沒有活動時，GitHub 會停用排程；被停用時到 Actions 頁面重新啟用即可。
- 需要的 secrets：`MABITSEQUAL_BUILDS_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`MABIRES_R2_ACCESS_KEY_ID`、`MABIRES_R2_SECRET_ACCESS_KEY`（只限 `mabires` 桶）、`CF_PURGE_TOKEN`（moguforge.com zone）；變數 `CF_ZONE_ID`（moguforge.com zone）。

## 流量統計（Umami）

- 每頁 `<head>` 載入 `https://umami.elden-mogu.com/mw.js`，`data-domains` 只算正式網域，本機開發不計。追蹤 script 與上傳端點（`/api/mw`）改過名，避開擋廣告外掛對 umami 預設路徑的封鎖。
- Discord 連結各有 `data-umami-event`：導覽列一律 `discord-nav`（`page` 屬性記點擊的頁面），其餘為 `discord-home`、`discord-doll`、`discord-mogugi`、`discord-mogugi-report`、`discord-mogugi-oauth`、`discord-mogugi-steps`。
- mogugi 下載連結（由 `releases.js` 動態產生）：`download-exe`、`download-zip`，屬性 `version` 為版本、`place` 為 `main`（上方大按鈕）或 `changelog`（更新紀錄）。GitHub 連結不追蹤。
- 新增頁面或 Discord 連結時，`tests/site.test.mjs` 會檢查有沒有漏掉 script 或事件名稱。

## 授權

本 repo 的程式碼以 [MIT](LICENSE) 授權。本站是非官方玩家工具，與遊戲營運商無關。

以下內容不在 MIT 授權範圍內；除了 AI 產生的圖片，權利屬於各自的權利人：

- 遊戲相關的名稱、圖片、文字與資料，包括 `public/_shared/mogugi/shots/` 的截圖，以及 `tests/fixtures/gear/shared/tables.json` 的遊戲資料。
- `public/_shared/img/` 的插圖與圖示：由 AI 產生，不另外主張或保證著作權。
- 特殊改造數值表（`public/_shared/gear/special.js` 的 `ONE_HAND`、`TWO_HAND`、`S`）：抄自 [Mabinogi World Wiki](https://wiki.mabinogiworld.com/view/Special_Upgrade)，該站內容採 [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)。
- 艾維卡的生命、魔法、耐力比例（`public/_shared/gear/info.js` 的 `EWECA_POOLS`）：由 [wikiwiki.jp 的瑪奇 wiki](https://wikiwiki.jp/mabinogi/) 的數值表換算。
- 普洛貓指令的格式與文字（`public/_shared/gear/procat.js` 的範本、`tests/fixtures/gear/procat-gunslinger.txt`）：來自 Discord 機器人「普洛貓」。
- 轉蛋機率資料（`public/_shared/drops/gacha/`、`src/drops/gacha-data.js`）與測試用的網頁（`tests/fixtures/gacha-*.html`）：來自遊戲橘子的新瑪奇官方網站。
