# 任務計畫：評分企劃書執行情況

## 目標
找出專案企劃書，將其中可驗證的需求逐項對照目前程式碼、設定、測試與實際執行結果，產出有證據的完成度評分與缺口清單。

## 階段
- [complete] 1. 掃描專案與定位企劃書
- [complete] 2. 萃取企劃需求與建立評分規則
- [complete] 3. 對照架構、功能、品質、安全與效能證據
- [complete] 4. 執行建構、測試或其他可用驗證
- [complete] 5. 計算分數並產出正式報告
- [complete] 6. 驗收後續 AI 修正提交與五個阻斷問題
- [complete] 7. 重跑完整驗證並更新評分
- [complete] 8. 迭代修正並驗收 Tutor safety semantics
- [complete] 9. 派發並驗收 Phase 3 Task 1 deterministic first-attempt metric
- [complete] 10. 迭代修正並驗收 Phase 3 Task 7 rollout evidence gate
- [complete] 11. 派發並驗收 Phase 3 Task 6 named-human reflection scoring
- [complete] 12. 派發 Public Beta registration default-closed launch gate 給 Codex Terra
- [complete] 13. 獨立驗收 registration gate 並更新企劃評分／剩餘阻斷項
- [complete] 14. 由 Codex Terra 對完整實作分支執行唯讀 differential review
- [complete] 15. 獨立重現 Terra 的 P0/P1 findings，成立者自動派發最小修正
- [complete] 16. 修正並驗收 rate-limit proxy header 信任邊界
- [complete] 17. 修正並驗收 mastery monotonic persistence 邊界
- [complete] 18. 修正並驗收 F1 day-7 rollout evidence 邊界
- [complete] 19. 對三個 P1 修正執行完整品質電池
- [complete] 20. 由 Terra 唯讀複驗修正後分支，確認無剩餘 P0/P1
- [complete] 21. 由 Terra 設計 objective day-7 unseen-transfer 最小實作方案
- [complete] 22. 為 F1 checkpoint 題新增並驗收第三個真實 variant
- [complete] 23. 實作並驗收 ReviewAttempt objective transfer workflow
- [complete] 24. 由 Terra 對 C variants 與 ReviewAttempt 垂直切片執行唯讀 P0/P1 複驗
- [complete] 25. 修正並驗收 multi-method Day 7 aggregation 與 terminal outcome race
- [complete] 26. 由 Terra 唯讀複驗兩個 P1 修正並確認無回歸
- [complete] 27. 重新比對企畫與實作分支，排序下一個可程式化缺口
- [complete] 28. 修正並驗收 admin learning export 的 verified F1 evidence 與持久 rate limit
- [complete] 29. 修正並驗收 production dependency audit 的 high-severity advisories
- [complete] 30. 補齊並驗收 admin aggregate learning analytics dashboard
- [complete] 31. 補齊並驗收 Appendix A 的 17 方法精確內容 seed
- [complete] 32. 補齊並驗收 Appendix B 的 19 題 A/B 精確變體矩陣
- [complete] 33. 重新稽核 Phase 1 剩餘可程式化 Gate 並實作最高價值缺口
- [complete] 34. 修正並驗收 Checkpoint variant 耗盡時的 fail-closed 邊界
- [complete] 35. 釐清並修正 Checkpoint 的 Tutor／hint server-side 423 邊界
- [complete] 36. 補齊並驗收 guided Flag＋三欄反思的持久化事件契約
- [complete] 37. 補齊並驗收 Checkpoint pass/fail 的持久化與併發一致性契約
- [complete] 38. 建立並驗收 AI 完全關閉的 F1 端到端掌握流程腳本
- [complete] 39. 重稽核 Phase 0／2／3 剩餘本機缺口並實作最高價值項目
- [in_progress] 40. 清除 ReviewAction 的唯一 lint warning 並驗收內部導航行為

## 評分原則
- 僅以目前工作區可觀察證據評分。
- 已實作且驗證通過：完整得分；有程式證據但未能驗證：部分得分；僅文件宣稱或占位：低分；無證據：零分。
- 若企劃書自帶權重則沿用；否則依需求條目等權，並另列工程就緒度。
- 總控計畫未提供數值權重；以 Phase 0-3 各占 25 分，依各 Phase completion review 的 10 項門檻等權計分，允許依可觀察證據給 0%、50% 或 100% 單項分數。

## 原始評分基線
- Phase 0：21/25
- Phase 1：16/25
- Phase 2：18/25
- Phase 3：10/25
- 實作覆蓋總分：65/100
- 正式發布閘門：0/4 完整通過
- `main` 合併狀態：0/4 Phase 已合併

## 後續驗收更新
- Tutor input boundary 經四輪 Terra 修正與獨立反例驗收後完整通過；Phase 2 更新為 20/25。
- Phase 3 的 deterministic metrics、rollout evidence、named-human reflection review 與 public-registration gate 已修正；Phase 3 更新為 18/25。
- 目前實作覆蓋總分：75/100（Phase 0 21、Phase 1 16、Phase 2 20、Phase 3 18）。
- `ReviewAttempt`、F1 C variants 與 objective Day 1／Day 7 workflow 驗收後，保守重評為 77/100（Phase 0 21、Phase 1 18、Phase 2 20、Phase 3 18）。Phase 3 暫不加分，因 admin export 仍使用 client self-report 且真實研究資料未完成。
- Admin export 改用 verified F1 ReviewAttempt evidence、F1-only metrics、first correct Flag 與 persistent 5/hour/admin limit，並修正共享 variant history 與 rate-limit CAS；Phase 3 更新為 19/25，總分 78/100。
- Admin dashboard 顯示每組 numerator/denominator/missing、Wilson interval、median mastery time 與 remediation distribution；Phase 3 更新為 20/25，總分 79/100。
- Appendix A 的 17 方法已改為逐方法精確 seed，並以獨立 field-by-field golden contract 驗證；Phase 1 更新為 19/25，總分 80/100。
- Appendix B 的 19 題 A/B config 已逐欄精確對齊，38 個錯配 probe 均不洩漏當前 Flag，且 F1 C variants 保持可解；Phase 1 更新為 20/25，總分 81/100。
- Checkpoint variant 耗盡改為 preflight fail-closed，任何題無 unseen variant 時不建立 attempt/session/event；Phase 1 更新為 21/25，總分 82/100。
- Checkpoint/non-guided 的 Tutor、hint 與兩種 give-up 入口統一 server-side 423，unknown/foreign 維持 404；Phase 1 更新為 22/25，總分 83/100。
- Guided completion 改為 session 狀態 CAS；Flag／反思任一順序都只有一個 winner 寫入 mastery 與唯一 `guided_completed`，重試與 stale-active 競態不重複寫入；Phase 1 更新為 23/25，總分 84/100。
- Checkpoint completion 改為 attempt terminal CAS，pass 僅信任同 user/session 的 server-side correct attempt，mastery 保持 monotonic，重試、競態及 rollback 均不重複寫入；Phase 1 更新為 24/25，總分 85/100。
- AI-off F1 verifier 以隔離 SQLite 與真 Next HTTP/auth/API 完成 guided→reflection→2-pass/1-fail checkpoint→remediation→unseen retry pass；Phase 1 本機實作覆蓋更新為 25/25，總分 86/100。Docker Gate 仍未驗證，正式 Gate 不變。
- Database recovery verifier 證明 predecessor committed SQL、冷備份/還原、current schema、legacy rows、session 與 rate-limit 經兩次真 HTTP app restart 保持；Phase 0 保守更新為 22/25，總分 87/100。Production `prisma migrate deploy` schema engine 與 Docker runtime 仍未驗證。
- 正式發布閘門維持 0/4；`main` 合併狀態維持 0/4。
- 未完成條件主要是 Docker／Compose 與備援演練、live 200-case AI eval、20 人 pilot、100 人比較、具名人工簽署，以及實作分支尚未合併。

## 本輪驗收範圍
- 比較 `040febf` 之後的提交與實際 diff。
- 驗證 Tutor prompt 邊界、首次通過指標、rollout leak evidence、人工 reviewer 驗證及公開註冊 fail-closed。
- 檢查是否補齊企劃指定測試並重跑 lint、typecheck、test、build、audit、offline eval。

## 遇到的錯誤
| 錯誤 | 嘗試次數 | 解決方案 |
|---|---:|---|
| 記憶索引搜尋無命中，合併命令回傳 exit 1 | 1 | 改以目前工作區為唯一評估來源 |
| 並行驗證因 Docker CLI 不在 PATH 而中斷回傳 | 1 | 隔離 Docker 檢查，其餘命令個別保留 exit code；Docker Gate 標記為未驗證 |
| PowerShell 讀含 `[slug]` 路徑時未使用 LiteralPath | 1 | 後續一律使用 `Get-Content -LiteralPath` |
| PowerShell mutation route 統計發生空 pipe 語法錯誤 | 1 | 先累積陣列再輸出表格 |
| Node inline template literal 被 PowerShell 展開 | 1 | 改用字串串接完成相同診斷 |
| `prisma validate` 缺少 `DATABASE_URL` | 1 | 設定一次性 `file:./verification.db` 後重跑通過 |
| 更新驗收筆記時 patch 定位錯誤 | 1 | 讀取檔案尾端後以實際章節位置更新 |
| Codex Terra CLI 達使用額度上限 | 1 | 任務未啟動、工作樹未變更；主 agent 先完成唯讀差距重排，待 2026-07-25 11:50 後再派發實作 |
