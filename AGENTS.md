# WhiteHat Lab — 專案工作守則

開工先讀同目錄的 `PROJECT_MAP.md`，依功能入口定位；共同合作方式、獨立判斷及交付規則由 `~/.codex/AGENTS.md` 管理。此檔只補充本專案規則。

## 特殊規則

- 保留 lab 容器隔離、runner 認證及資料權限；靶場不得暴露成可存取主機的公開管理入口。
- SESSION_SECRET／RUNNER_TOKEN 與 HTTPS／Secure cookie 驗證不可繞過。
- Prisma schema 變更先確認資料與備份；不把 db push 當無風險常規測試。
- lint script 需核對 Next 支援情況；使用實際可執行的檢查，不把無效命令當通過。

## 驗證與交付

`npm test` 與 `npm run build`；部署環境執行既有 env:check，勿輸出 secret。

目前分支 agent/add-ci-cd；不要自動切 main。既有 main CI 成功可觸發 deploy workflow；先確認 workflow 結果與 production 設定。主機入口 https://ctf.nex11.me，Nginx 代理 app 13000／runner 14100；Docker 更新依 README，避免與 CI 重複部署。
