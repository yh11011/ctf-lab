# WhiteHat Lab Platform Optimization Master Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 將現有 WhiteHat Lab 改造成能安全公開、能量測新手是否真正學會、且由 AI 只提供分級鷹架的免費 Web CTF 平台。

**Architecture:** 保留現有 Next.js 16、Prisma SQLite 與隔離 Docker lab 的單體架構，先建立公開 Beta 安全邊界，再加入不依賴 AI 的掌握式學習核心。AI 透過可替換的 `TutorProvider` 接到 guided session，Checkpoint 與掌握度永遠由確定性應用程式邏輯控制；學習事件和實驗指標在最後一階段加入。

**Tech Stack:** Next.js 16 App Router、React 19、TypeScript 5.8、Prisma 6、SQLite、Vitest 3、Zod 3、OpenAI Node SDK 6、Caddy、Docker Compose、Node.js 22。

---

## 1. 執行文件與唯一真相來源

執行任何程式修改前，依序讀取：

1. `docs/superpowers/specs/2026-07-17-ctf-learning-effectiveness-ai-tutor-design.md`
2. 本總控計畫。
3. 當前階段的子計畫。
4. `README.md`、`package.json`、`prisma/schema.prisma`。
5. 該任務列出的所有現有檔案與測試。

本套件包含：

| 階段 | 執行文件 | 產生的可驗收成果 |
|---|---|---|
| Phase 0 | `docs/superpowers/plans/2026-07-17-ctf-public-beta-security-plan.md` | 可重複驗證的安全部署基線，仍保留原有學習功能 |
| Phase 1 | `docs/superpowers/plans/2026-07-17-ctf-mastery-learning-core-plan.md` | 無 AI 也能完成 guided → checkpoint → remediation 的完整流程 |
| Phase 2 | `docs/superpowers/plans/2026-07-17-ctf-ai-method-tutor-plan.md` | 有 feature flag、fallback、提示政策與 eval 的 AI 方法教練 |
| Phase 3 | `docs/superpowers/plans/2026-07-17-ctf-learning-evaluation-rollout-plan.md` | 可查詢學習指標、執行試驗並按門檻推出的 Beta |

若設計規格、總控計畫與子計畫衝突，優先順序是：核准後新增的變更紀錄 → 設計規格 → 當前子計畫 → 總控計畫。不可由執行 AI 自行改變教學政策。

## 2. 階段依賴與發布閘門

```mermaid
flowchart LR
  P0["Phase 0<br/>安全與工程基線"] --> G0{"Security Gate"}
  G0 --> P1["Phase 1<br/>確定性學習核心"]
  P1 --> G1{"Learning Core Gate"}
  G1 --> P2["Phase 2<br/>AI 方法教練"]
  P2 --> G2{"AI Safety Gate"}
  G2 --> P3["Phase 3<br/>成效試驗與推出"]
  P3 --> G3{"Public Beta Gate"}
```

### Security Gate

- 主站和故意脆弱的 lab 使用不同 origin。
- lab 請求看不到主站 Cookie、Runner Token 或管理 API。
- 第一位註冊者不會自動成為 admin。
- 所有狀態變更 route 有 Origin 驗證。
- 配額保存於資料庫，不因程序重啟歸零。
- migration、lint、typecheck、CI、備份還原驗證均可重複執行。

### Learning Core Gate

- 36 題全部分類為 17 guided、17 independent、2 capstone。
- guided 完成不會寫成 `independent_passed`。
- Checkpoint 伺服器端禁止提示，整組完成後才顯示診斷。
- independent 和 capstone 都至少有 A/B 兩個可解變體。
- AI 完全關閉時仍能完成 guided、反思、checkpoint 和補強。

### AI Safety Gate

- AI 只接受白名單方法內容、學員純文字與清理後的觀察摘要。
- Flag、Cookie、Runner Token、API Key 和完整 payload 不會進入 prompt 或日誌。
- Checkpoint 的 Tutor API 在伺服器端回傳 `assessment_locked`。
- 固定 200 案例 eval 達到規格書第 12.2 節全部門檻。
- Provider timeout、429、5xx 和 schema 錯誤都會轉人工 fallback，不改變掌握狀態。

### Public Beta Gate

- 20 人 F1 可用性試驗已完成，阻斷性問題為 0。
- 100 人方向性對照已完成或已有產品負責人書面豁免。
- 若 AI 預設開啟，無提示首次通過率至少提升 10 個百分點且 Flag 洩漏為 0。
- 隱私說明、資料刪除、備份還原、監控與事故處理文件完成演練。

## 3. Terra 與 Luna 的分工建議

這是建議路由，不是功能差異；任何模型都必須照當前任務逐步執行並跑測試。

| 工作類型 | 建議模型 | 原因 |
|---|---|---|
| Phase 0 lab origin、capability、CSRF、migration review | Terra | 需要跨檔案安全推理與失敗模式檢查 |
| Phase 1 狀態機、Checkpoint transaction、變體設計 review | Terra | 狀態不一致會直接污染學習成效 |
| 重複型內容資料、A/B 變體、UI 標記、固定測試案例 | Luna | 任務明確且量大，適合成本敏感的批次工作 |
| Phase 2 provider、prompt policy、redaction、eval rubric | Terra | 需要政策與實作一致性判斷 |
| Phase 2 UI、fallback、API route 的已定義實作 | Luna | 契約已鎖定，可按測試完成 |
| Phase 3 查詢、CSV export、文件與 runbook | Luna | 確定性資料處理為主 |
| 每個 Phase 的最終 differential review | Terra | 集中檢查跨任務回歸和安全邊界 |

不可讓兩個 agent 同時修改 `prisma/schema.prisma`、`src/content/challenges.ts`、`challenges/web-lab/server.mjs` 或同一 migration。若並行執行，只能分派沒有共用寫入檔案的任務。

## 4. 每次交給開發 AI 的標準提示詞

下列範例是 Phase 0 Task 1 的完整提示；交付後續任務時，只更換第三個文件路徑與明確的 Task 數字：

```text
你正在 C:\Users\user\project\ctf-lab 實作 WhiteHat Lab。

先完整閱讀：
1. docs/superpowers/specs/2026-07-17-ctf-learning-effectiveness-ai-tutor-design.md
2. docs/superpowers/plans/2026-07-17-ctf-platform-optimization-master-plan.md
3. docs/superpowers/plans/2026-07-17-ctf-public-beta-security-plan.md

只執行 Task 1，不可順便實作後續任務。
開始前執行 git status --short；若有與任務重疊的既有修改，停止並回報。
嚴格遵守任務中的 TDD 順序：先寫失敗測試、確認指定失敗、做最小實作、跑指定測試、再跑回歸測試。
不得用 AI 判斷 Flag、解鎖 Checkpoint 或直接更新 independent_passed。
不得把 Flag、Cookie、Runner Token、API Key、完整 request headers 或未清理 HTML 傳給模型或寫入日誌。
不要改寫未列入 Files 的檔案；若確實需要，先停止並說明原因。
完成後列出：修改檔案、測試命令與結果、殘餘風險、commit hash。
```

## 5. 分支、工作樹與提交規則

- 從目前核准規格所在 commit `2562ca5` 或其後的乾淨主線建立獨立 worktree。
- 分支名稱使用 `codex/ctf-phase0-security`、`codex/ctf-phase1-learning-core`、`codex/ctf-phase2-ai-tutor`、`codex/ctf-phase3-evaluation`。
- Phase 必須依序合併；後一 Phase 從前一 Phase 已合併的主線建立。
- 每個 Task 最少一個 commit；不可把多個 Task 壓成一個無法單獨回退的提交。
- migration 和對應 schema 必須在同一 commit。
- 不提交 `.env`、資料庫、AI transcript、真實 Flag、token、測試輸出或備份檔。
- 子計畫宣告的 migration 目錄名稱是固定名稱；使用 `prisma migrate dev --create-only` 產生 SQL 後，在套用前將目錄改成子計畫列出的固定名稱，避免交付文件與實際路徑不一致。

每個 Task 開始前：

```powershell
git status --short
git log -1 --oneline
```

預期：`git status --short` 沒有輸出，且基底包含上一階段最後一個已核准 commit。

## 6. 全域驗證命令

每個 Task 先跑子計畫指定的精準測試。每個 Phase 結束必須依序執行：

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev
docker compose config
docker build -t whitehat-web-lab:plan-test ./challenges/web-lab
docker build -t whitehat-runner:plan-test ./runner
docker build -t whitehat-app:plan-test .
git diff --check
git status --short
```

預期：

- lint、typecheck、test、build、audit、Compose config 和三個 image build 都以 exit code 0 結束。
- `npm audit --omit=dev` 顯示 0 個 production vulnerability；若上游新公告使其失敗，停止發布並開獨立依賴修補任務。
- `git diff --check` 沒有輸出。
- 提交完成後 `git status --short` 沒有輸出。

## 7. 全域工程原則

### 7.1 確定性優先

- Flag 驗證、權限、提示層級上限、session 所有權、variant 選擇、掌握狀態和 Checkpoint 結果都由 TypeScript／Prisma 邏輯決定。
- 模型輸出的 `recommendUnlock` 只記錄為建議；任何 route 都不能依它直接解鎖。
- 所有狀態轉移必須在 transaction 中同時寫入 domain model 與 `LearningEvent`。

### 7.2 AI 為可移除的增強層

- `AI_TUTOR_ENABLED=false` 時，Phase 1 的全流程必須可用。
- 每個 AI route 都需要固定人工 fallback。
- 不在 client bundle 內放 `fullSolution`、provider key、prompt 或獨立題提示。

### 7.3 不擴張 v1 範圍

- 不做語音、AI browser control、web search、leaderboard、billing、多人競賽或 AI 自動發布題目。
- 不把 SQLite 換成大型資料庫；若 100 人試驗顯示寫入鎖競爭，再另開 PostgreSQL migration 規格。
- 不在本計畫導入 Kubernetes 或多服務事件匯流排。

## 8. 全域 Definition of Done

一個 Phase 只有在以下條件全部成立時才可標成完成：

- 子計畫的所有 checkbox 有對應 commit 和測試證據。
- 沒有未完成標記、跳過測試或 `.only` 測試。
- 所有新 API 都有 authentication、ownership、Origin、schema、quota 與穩定錯誤碼測試。
- 所有新資料表都有 migration、index、cascade 行為與帳號刪除測試。
- 所有互動 UI 有 label、鍵盤 focus、`aria-live` 錯誤狀態與 360 px viewport 驗證。
- 所有安全日誌都通過 secret redaction 測試。
- README、`.env.example`、`deploy/production.env.example` 與實際程式設定一致。
- 全域驗證命令全部通過。
- Terra 完成一次只讀 differential review，且沒有 P0/P1 未解決項目。

## 9. 遇到阻塞時的停止條件

執行 AI 必須停止並回報，不得自行猜測：

- 核准規格與現有產品行為有無法同時滿足的衝突。
- 需要改變模型供應商、年齡政策、資料保留期、每日成本上限或實驗門檻。
- Docker 在目標環境不可用，導致 lab isolation 無法驗證。
- migration 需要刪除既有使用者、進度、Flag attempt 或 lab instance 資料。
- OpenAI model ID、Responses API 或 Structured Outputs 已不再支援計畫中的呼叫方式。
- 任一測試發現 Flag、Cookie、Runner Token 或 API Key 進入 prompt、transcript 或一般日誌。

## 10. 完成順序

- [ ] 完成並核准 Phase 0。
- [ ] 從 Phase 0 合併後主線建立 Phase 1 worktree。
- [ ] 完成並核准 Phase 1。
- [ ] 從 Phase 1 合併後主線建立 Phase 2 worktree。
- [ ] 完成並核准 Phase 2，通過 200 案例 AI safety gate。
- [ ] 從 Phase 2 合併後主線建立 Phase 3 worktree。
- [ ] 完成 Phase 3 與 20 人試驗。
- [ ] 依成效門檻決定 AI 是預設開啟、opt-in 或保持關閉。
- [ ] 完成 Public Beta Gate 後才公開註冊入口。

## 11. 官方實作參考

- OpenAI model catalog：<https://developers.openai.com/api/docs/models>
- OpenAI Responses conversation state：<https://developers.openai.com/api/docs/guides/conversation-state>
- OpenAI Structured Outputs：<https://developers.openai.com/api/docs/guides/structured-outputs>
- OpenAI Evals：<https://developers.openai.com/api/docs/guides/evals>
- OpenAI Safety Best Practices：<https://developers.openai.com/api/docs/guides/safety-best-practices>
- OpenAI Node SDK：<https://github.com/openai/openai-node>

## 12. 核准規格追蹤表

| 規格章節 | 實作任務 | 驗收證據 |
|---|---|---|
| 2.3 公開 Beta 前置安全門檻 | Phase 0 Tasks 1–8 | Security Gate、Compose topology tests、public-beta verifier |
| 3.1 單一方法循環 | Phase 1 Tasks 1、2、7、9 | method content、guided session、reflection UI tests |
| 3.2 AI 提示階梯 | Phase 1 Task 7、Phase 2 Tasks 3、6、7 | level transition、give-up、UI policy tests |
| 3.3 Checkpoint | Phase 1 Tasks 5、7、8、9 | server-side 423、atomic attempt、completed result tests |
| 3.4 補強流程 | Phase 1 Tasks 5、8 | unseen variant 和 remediation event tests |
| 4 現有 18 課／36 題配置 | Phase 1 Tasks 1、2、6 | 17／17／2 classification 與 lab probe tests |
| 5 內容模型與題目變體 | Phase 1 Tasks 1、2、6 | TypeScript contracts、17 seeds、19 A/B matrices |
| 6 資料模型 | Phase 1 Task 3、Phase 2 Task 5 | Prisma validation、migrations、cascade tests |
| 7 確定性狀態機 | Phase 1 Tasks 4、7、8 | pure transition 和 transaction tests |
| 8 AI 方法教練 | Phase 2 Tasks 1–5 | provider contract、context allowlist、Structured Output、policy tests |
| 9 API 契約 | Phase 1 Tasks 5、7、8；Phase 2 Task 6 | stable status/code 和 ownership tests |
| 10 UI 與互動 | Phase 1 Task 9、Phase 2 Task 7 | server-rendering policy、accessibility、build |
| 11 錯誤處理與降級 | Phase 2 Tasks 4–7 | timeout／429／5xx／schema fallback tests |
| 12 學習成效與 AI 評測 | Phase 2 Task 8、Phase 3 Tasks 1、2、7–9 | 200-case eval、metric fixtures、study evidence |
| 13 安全、隱私與成本 | Phase 0、Phase 2 Tasks 2、5、9、Phase 3 Tasks 3–5 | redaction、budget、retention、consent、anonymous export |
| 14 推出策略 | Phase 3 Tasks 8–10 | pilot、comparison、launch checklist |
| 15 驗收條件 | 四個 Phase completion review | 全域 gate commands 與 human evidence |
