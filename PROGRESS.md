# CTF Lab Progress

更新日期：2026-08-04

## Current status

WhiteHat Lab 目前已完成可本機執行與可 Docker 部署的 V2 版本。核心範圍包含繁體中文 Web CTF 入門課程、帳號系統、SQLite 進度紀錄、學習地圖、解後回顧、管理員頁面，以及每位使用者獨立啟動的短期 Docker 靶場。

## Completed

- 學習內容：18 課、36 題，從 Web foundations 延伸到 JWT、CSRF、SSRF mock、GraphQL、API 越權、檔案處理、SSTI 與綜合攻擊鏈。
- 學習路徑：`/map` 顯示完成度、下一個建議題目、熟練度階段與學習方法。
- 題目頁面：`/learn/[slug]`、`/challenges/[slug]`、`/tracks/web-v2` 已串接課程與題目內容。
- 使用者功能：註冊、登入、登出、個人頁、解題進度與提示開啟紀錄。
- 回顧功能：`/review` 可依已解題目彙整觀念覆蓋與複習方向。
- 管理功能：`/admin` 可檢視使用者、執行中的靶場與最近提交，並支援停止異常靶場。
- 靶場 runner：主站透過 bearer token 呼叫 runner 啟動與停止題目容器，避免主站直接掛載 Docker socket。
- 部署檔案：提供 `Dockerfile`、`docker-compose.yml`、Caddy 設定、production env 範例與 SQLite 備份/還原腳本。
- 環境檢查：`npm run env:check` 會阻擋 placeholder secrets、短 token、production 非 HTTPS URL 與未啟用 secure cookie 的設定。
- 測試覆蓋：內容完整性、學習地圖排序、flag 驗證、rate limit、production env 檢查與每題靶場 flag probe。

## Verification

最近一次本機驗證：

```bash
npm test
```

結果：

- 6 個 test files passed
- 15 個 tests passed
- `lab flag coverage` 已確認 36 題皆可由對應 probe 取得隱藏 `WHITEHAT{...}` flag

## Deployment readiness

已具備基本上線準備：

- app image 內含 SQLite backup 需要的 `sqlite3`
- runner 與 app 走 internal network
- 題目容器有 TTL、CPU/memory/pids 限制、read-only rootfs、drop capabilities 與 `no-new-privileges`
- `.env.example` 與 `deploy/production.env.example` 已列出本機與正式部署設定
- README 已記錄 health check、backup、restore、upgrade 與 admin promote 流程

## Next steps

- 補上正式部署環境的實機 smoke test 紀錄。
- 為 `/admin` 操作增加更多稽核紀錄與篩選功能。
- 將提示開啟紀錄延伸成學習分析儀表板。
- 補充 Playwright 或端對端測試，覆蓋註冊、登入、啟動靶場、提交 flag 與 review 流程。
- 規劃 GitHub Actions，在 push 或 PR 時自動執行 `npm test` 與 build 檢查。
