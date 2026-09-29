# WhiteHat Lab — 專案地圖

路徑相對於本檔目錄。先按功能讀第一站，只有涉及跨模組才擴大；程式與地圖不符時以程式為準並更新。

| 功能 | 第一站 | 需要時再看 | 驗證入口 |
| --- | --- | --- | --- |
| 頁面與學習地圖 | `src/app` | `src/components`、`src/lib/map.ts` | npm test；npm run build |
| 教材及關卡內容 | `src/content` | `src/lib/content.ts`、`tests/content.test.ts` | content、lab-coverage 測試 |
| 認證與權限 | `src/lib/auth.ts` | `src/lib/security.ts`、`src/lib/rate-limit.ts`、`src/app/api` | security、rate-limit 測試 |
| 實驗環境 runner | `runner/server.mjs` | `src/lib/runner.ts`、`challenges` | 隔離 lab 生命週期 |
| 資料庫 | `prisma/schema.prisma` | `src/lib/db.ts`、`scripts/backup-db.sh` | 遷移與備份回復 |
| 部署與 CI | `docker-compose.yml` | `.github/workflows/deploy.yml`、`.github/workflows/ci.yml`、`deploy/Caddyfile` | 環境驗證與 /api/health |

## 部署與交付入口

目前分支 agent/add-ci-cd；不要自動切 main。既有 main CI 成功可觸發 deploy workflow；先確認 workflow 結果與 production 設定。主機入口 https://ctf.nex11.me，Nginx 代理 app 13000／runner 14100；Docker 更新依 README，避免與 CI 重複部署。

## 最近更新

每輪修改後核對並新增一筆，最多 20 筆，最新在前；純討論與唯讀查詢不新增。

- 2026-09-29：核對功能入口、驗證與部署方式，建立精簡導航並統一 Codex 工作規則。
