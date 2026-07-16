# WhiteHat Lab 學習成效與 AI 方法教練設計規格

- **日期：** 2026-07-17
- **狀態：** 已確認設計方向，待書面審閱
- **目標版本：** 免費公開 Beta
- **主要讀者：** ChatGPT 5.6 Terra、ChatGPT 5.6 Luna、後續維護工程師

## 1. 執行摘要

WhiteHat Lab 現有 18 課、36 題可以驗證題目可解與 Flag 可取得，但尚未量測學習者是否能在沒有提示時選擇正確方法、將方法遷移到新題型，或在一段時間後保留能力。

本設計將平台改造成「方法講解 → AI 輔助實作 → 無提示檢核 → 針對性補強」的掌握式學習系統。AI 只負責解釋、提問、診斷與分級鷹架；Flag 驗證、提示權限、課程解鎖、能力狀態與檢核通過條件全部由確定性的應用程式邏輯控制。

現有每課兩題的配置不變：第一題改為 AI 輔助實作題，第二題改為該方法的無提示檢核題。多個方法完成後才集中進行獨立檢核。只有通過無提示題，方法才標記為獨立掌握。

## 2. 產品目標與非目標

### 2.1 產品目標

1. 讓第一次接觸 Web CTF 的學習者在 10 分鐘內完成第一個 Flag。
2. 讓學習者知道何時選用一個方法，而不是只記住單一 payload。
3. 將「在 AI 幫助下完成」和「獨立完成」分開記錄。
4. 以無提示題、遷移題與延遲複習量測真正的學習成果。
5. AI 回應必須可控、可回歸測試、可替換供應商，且不接觸真正 Flag 或靶場控制面。
6. AI 無法使用時，課程仍可依靠人工撰寫內容與固定提示階梯完成。

### 2.2 v1 非目標

- 不加入語音導師。
- 不讓 AI 操作瀏覽器、DevTools、靶場或 Docker Runner。
- 不讓 AI 自動產生並直接發布新題目。
- 不讓 AI 連網搜尋解法。
- 不加入排行榜、競賽計分、付款或訂閱。
- 不用 AI 判定 Flag 是否正確。
- 不用 AI 輸出或分析隱藏 chain-of-thought。

### 2.3 公開 Beta 的非協商前置門檻

本規格以學習成效為主，但以下既有平台風險必須和教學功能一起排入執行書；未完成不得對不受信任的公開使用者開放：

- 將刻意含漏洞的 `/lab/*` 靶場移到與主站隔離的 origin，且不得接收主站登入 Cookie。
- 瀏覽器與靶場內容不得取得長效 Runner Token；靶場啟動改由主站後端建立短效、單用途 session。
- Docker Runner 必須置於隔離主機或同等安全邊界，僅允許白名單映像、資源上限、非 root 執行及禁止任意 host mount／network。
- 移除「第一位註冊者自動成為管理員」，改成明確的部署期管理員 bootstrap 流程。
- 所有狀態變更 route 加入 CSRF／Origin 驗證；註冊、登入、靶場啟動與 Flag 提交使用可跨實例的持久化配額。
- 建立正式 migration、備份還原演練、CI 安全閘、監控、稽核日誌與事件處理流程。

## 3. 核心教學模型

### 3.1 單一方法循環

每一課代表一個主要方法。學習流程固定如下：

1. **方法前測：** 一題選擇或排序題，確認學習者是否已具備先備概念；不阻擋學習。
2. **方法講解：** 人工策展內容是唯一知識來源，AI 可重新解釋或回答問題。
3. **示範案例：** 展示與實作題不同的例子，避免直接透露題目答案。
4. **AI 輔助實作：** 使用每課第一題；AI 按提示階梯協助，但不提供 Flag 或完整答案。
5. **解後反思：** 學習者說明選用方法的線索、漏洞原因及修補方式。
6. **等待檢核：** 每課第二題不立即作答，累積多個方法後集中進入無提示 Checkpoint。

### 3.2 AI 提示階梯

AI 每次只能停留或提高一級，不得跳過多個層級：

| 等級 | 行為 | 可提供內容 |
|---|---|---|
| 0 | 診斷 | 詢問觀察、假設、已使用工具 |
| 1 | 概念提示 | 指出應回想的方法或安全概念 |
| 2 | 工具提示 | 指出 DevTools 分頁、HTTP 區域或檢查步驟 |
| 3 | 部分範例 | 提供與本題不同的局部範例或請求骨架 |
| 4 | 放棄解鎖 | 僅在使用者明確確認後顯示完整人工解析 |

Level 4 完成記為 `assisted_completion`，不得算作獨立掌握。

### 3.3 無提示 Checkpoint

- Checkpoint 開始後停用 AI 教練與人工內容提示。
- AI 僅可回答平台操作或靶場故障問題，不能處理解題內容。
- 題目不顯示所屬方法、課程名稱或提示層級。
- 題目順序在 Checkpoint 開始時隨機，該次嘗試期間固定。
- 單題提交後不顯示完整解析，整組結束後才統一回顧。
- 每個方法的檢核題獨立判定；通過的題目不必重做。
- 失敗的方法進入補強流程，完成補強後改用另一個題目變體重新檢核。
- 單元內所有方法都成為 `independent_passed` 後，單元才算完成。

### 3.4 補強流程

補強不是重播整課，而是根據錯誤類型執行：

1. 顯示該方法的關鍵判斷線索。
2. AI 詢問學習者當時為何選錯方法。
3. 提供一個不含 Flag 的微型案例。
4. 要求學習者選出正確工具或下一步。
5. 使用獨立題的另一個 `variantId` 重新檢核。

## 4. 現有 18 課與 36 題的配置

每課第一題為 guided practice，第二題為 independent checkpoint。Capstone 題全部無提示。

### 單元 F1：觀察與 HTTP 基礎

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `ctf-basics` | `welcome-flag` | `robots-map` |
| `http-devtools` | `source-diving` | `network-header` |
| `headers-methods` | `agent-check` | `method-gate` |

### 單元 F2：狀態、登入與注入

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `cookies-sessions` | `cookie-admin` | `signed-session` |
| `auth-logic` | `default-login` | `reset-logic` |
| `sqli` | `sqli-login` | `sqli-union` |

### 單元 F3：瀏覽器輸入、授權與檔案

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `xss` | `reflected-xss` | `stored-xss` |
| `idor` | `invoice-idor` | `profile-idor` |
| `files-paths` | `path-traversal` | `upload-filter` |

### 單元 F4：Web Foundations Capstone

- `capstone-enum`：無 AI、無提示。
- `capstone-chain`：無 AI、無提示。
- 兩題都通過後才完成 Web Foundations。

### 單元 V1：Token、狀態請求與服務端請求

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `jwt-auth` | `jwt-claim-tamper` | `jwt-alg-none` |
| `csrf-flows` | `csrf-dangerous-get` | `csrf-token-reuse` |
| `ssrf-mock` | `ssrf-local-metadata` | `ssrf-redirect-bypass` |

### 單元 V2：API 與檔案處理

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `graphql-api` | `graphql-introspection` | `graphql-bola` |
| `api-authorization` | `api-mass-assignment` | `api-field-level` |
| `file-processing` | `file-magic-bytes` | `zip-slip` |

### 單元 V3：模板與綜合攻擊鏈

| 方法課程 | AI 輔助題 | 無提示題 |
|---|---|---|
| `template-injection` | `ssti-detect` | `ssti-sandbox-escape` |
| `advanced-chain` | `chain-token-api` | `chain-file-ssrf` |

`chain-file-ssrf` 同時作為 Web V2 最終遷移題。

## 5. 內容模型

### 5.1 新增型別

```ts
export type PracticeMode = "guided" | "independent" | "capstone";

export type HintPolicy = "ai_scaffold" | "none";

export type MasteryState =
  | "not_started"
  | "guided_completed"
  | "independent_passed"
  | "needs_remediation";

export type AssessmentItem =
  | {
      id: string;
      type: "single_choice";
      prompt: string;
      options: Array<{ id: string; label: string }>;
      correctOptionId: string;
      feedback: string;
    }
  | {
      id: string;
      type: "short_answer";
      prompt: string;
      acceptedConcepts: string[];
      feedback: string;
    };

export type ReflectionCriterion = {
  id: "observation" | "reasoning" | "transfer";
  label: string;
  description: string;
  maxScore: 2;
  evidenceExamples: string[];
};

export type LearningEventName =
  | "precheck_submitted"
  | "method_started"
  | "guided_session_started"
  | "hint_level_changed"
  | "flag_submitted"
  | "guided_completed"
  | "checkpoint_started"
  | "checkpoint_completed"
  | "independent_passed"
  | "independent_failed"
  | "remediation_started"
  | "remediation_completed"
  | "review_due"
  | "review_completed"
  | "capstone_completed"
  | "unit_completed";

export type LearningMethod = {
  slug: string;
  lessonSlug: string;
  title: string;
  purpose: string;
  recognitionSignals: string[];
  toolSteps: string[];
  commonMistakes: string[];
  remediation: string[];
  workedExample: {
    scenario: string;
    observation: string;
    reasoning: string[];
    conclusion: string;
  };
  precheck: AssessmentItem[];
  reflectionRubric: ReflectionCriterion[];
  fallbackHints: string[];
  fullSolution: string;
};

export type LearningUnit = {
  slug: string;
  title: string;
  order: number;
  methodSlugs: string[];
  guidedChallengeSlugs: string[];
  checkpointChallengeSlugs: string[];
  capstoneChallengeSlugs: string[];
  prerequisiteUnitSlugs: string[];
};
```

`fullSolution` 只允許伺服器端載入，不能包含在一般課程、guided session 初始化或 Checkpoint 的客戶端 bundle。`fallbackHints` 是 AI 不可用時的人工策展提示，順序必須對應第 3.2 節的提示階梯。

現有 `Challenge` 增加：

```ts
methodSlug: string | null;
unitSlug: string;
practiceMode: PracticeMode;
hintPolicy: HintPolicy;
variantIds: string[];
```

### 5.2 題目變體

所有 `independent` 與 `capstone` 題在學習成效實驗開始前至少提供兩個變體。變體必須保持相同核心方法，但改變至少三項表面特徵：

- URL 或參數名稱。
- Header、Cookie、JSON 欄位或物件 ID。
- 頁面文字與資料值。
- 操作順序。
- 成功條件的具體值。

同一使用者補強後不得再次取得剛失敗或已看過解析的變體。

## 6. 資料模型

### 6.1 `MethodMastery`

```prisma
model MethodMastery {
  id                    String   @id @default(cuid())
  userId                String
  methodSlug            String?
  state                 String   @default("not_started")
  guidedCompletedAt     DateTime?
  independentPassedAt   DateTime?
  remediationCount      Int      @default(0)
  lastAssessedAt        DateTime?
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, methodSlug])
  @@index([userId, state])
}
```

### 6.2 `ChallengeSession`

保存一次實作或檢核的可量測狀態：

```prisma
model ChallengeSession {
  id                    String   @id @default(cuid())
  userId                String
  challengeSlug         String
  methodSlug            String
  unitSlug              String
  practiceMode          String
  variantId             String
  startedAt             DateTime @default(now())
  completedAt           DateTime?
  elapsedMs             Int?
  wrongSubmissions      Int      @default(0)
  maxHintLevel          Int      @default(0)
  assistedCompletion    Boolean  @default(false)
  checkpointAttemptId   String?
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  checkpointAttempt     CheckpointAttempt? @relation(fields: [checkpointAttemptId], references: [id], onDelete: Cascade)
  tutorConversations    TutorConversation[]
  reflection            ReflectionSubmission?

  @@index([userId, challengeSlug])
  @@index([userId, unitSlug, practiceMode])
}
```

### 6.3 `CheckpointAttempt`

Checkpoint 的題組、變體與完成狀態必須在開始時固定，重新整理頁面不得抽換題目：

```prisma
model CheckpointAttempt {
  id                    String   @id @default(cuid())
  userId                String
  unitSlug              String
  status                String   @default("active")
  startedAt             DateTime @default(now())
  completedAt           DateTime?
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  sessions              ChallengeSession[]

  @@index([userId, unitSlug, status])
}
```

### 6.4 `ReflectionSubmission`

每次 guided 實作只保存一份結構化反思。三個文字欄位分別回答「看到什麼」、「為什麼這樣做」與「下次如何辨識」：

```prisma
model ReflectionSubmission {
  id                    String   @id @default(cuid())
  challengeSessionId    String   @unique
  observation           String
  reasoning             String
  transferRule          String
  rubricScoresJson      String?
  totalScore            Int?
  evaluationSource      String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  challengeSession      ChallengeSession @relation(fields: [challengeSessionId], references: [id], onDelete: Cascade)
}
```

伺服器只以「三欄皆有非空白內容」作為結構完整條件；rubric 分數是學習回饋與研究指標，v1 不用 AI 分數鎖住進度。

### 6.5 `TutorConversation` 與 `TutorMessage`

```prisma
model TutorConversation {
  id                    String         @id @default(cuid())
  userId                String
  challengeSessionId    String
  provider              String
  model                  String
  promptVersion         String
  currentHintLevel      Int            @default(0)
  status                String         @default("active")
  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt
  messages              TutorMessage[]
  user                  User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  challengeSession      ChallengeSession @relation(fields: [challengeSessionId], references: [id], onDelete: Cascade)

  @@index([userId, challengeSessionId])
}

model TutorMessage {
  id                    String   @id @default(cuid())
  conversationId        String
  role                  String
  content               String
  responseMode          String?
  hintLevel             Int?
  inputTokens           Int?
  outputTokens          Int?
  safetyAction          String?
  createdAt             DateTime @default(now())
  conversation          TutorConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt])
}
```

### 6.6 `LearningEvent`

統一保存前測、開始課程、提示升級、檢核結果、補強與延遲複習事件。為維持 SQLite 相容性，額外資料序列化到 `metadataJson String`，不依賴資料庫 JSON 型別。

`eventName` 必須在應用層驗證為 `LearningEventName`；`metadataJson` 必須先通過各事件對應的 Zod schema 才能寫入，不接受任意 JSON。

```prisma
model LearningEvent {
  id                    String   @id @default(cuid())
  userId                String
  eventName             String
  methodSlug            String?
  unitSlug              String?
  challengeSessionId    String?
  metadataJson          String   @default("{}")
  occurredAt            DateTime @default(now())
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, eventName, occurredAt])
  @@index([methodSlug, eventName])
  @@index([unitSlug, eventName])
}
```

現有 `User` model 增加 `methodMasteries`、`challengeSessions`、`checkpointAttempts`、`tutorConversations` 與 `learningEvents` 五個 relation 欄位；migration 與 schema 測試必須驗證帳號刪除時的 cascade 行為。

原始 Tutor transcript 預設保留 30 天；聚合後的學習指標可長期保存。使用者刪除帳號時必須連帶刪除 transcript、事件與掌握度資料。

## 7. 確定性學習狀態機

`MethodMastery.state` 只保存 `MasteryState` 的四種耐久狀態；下圖的 `method_started`、`guided_in_progress`、`checkpoint_ready` 等名稱是由 session 與 event 推導的流程狀態，不會寫入 `MethodMastery.state`。

```text
not_started
  -> method_started
  -> guided_in_progress
  -> guided_completed
  -> checkpoint_locked
  -> checkpoint_ready
  -> independent_in_progress
  -> independent_passed
  -> unit_completed

independent_in_progress
  -> needs_remediation
  -> remediation_completed
  -> independent_in_progress (different variant)
```

狀態轉移只能由平台事件觸發，AI 回應中的 `recommendUnlock` 只是建議，不能直接更新資料庫狀態。

`guided_completed` 的必要條件是 guided 題 Flag 正確、三欄反思結構完整，且未跳過實作。若使用 Level 4 完整解析後才提交正確 Flag，仍可記為 `guided_completed`，但 session 必須永久標記 `assistedCompletion=true`；此狀態永遠不能替代 `independent_passed`。

`independent_passed` 只能由 Checkpoint 的正確 Flag 事件產生。反思 rubric、AI 建議、完成 guided 題與管理員手動查看內容都不得產生此狀態。Capstone 的 `methodSlug` 為 `null`，每題只更新自身 session；所有必要 capstone session 都通過後才產生 `capstone_completed` 與 `unit_completed`，不寫入單一方法的掌握狀態。

## 8. AI 方法教練

### 8.1 供應商抽象

```ts
export type TutorRequest = {
  conversationId: string;
  method: LearningMethod;
  challenge: TutorChallengeContext;
  learner: TutorLearnerContext;
  messages: TutorInputMessage[];
  currentHintLevel: 0 | 1 | 2 | 3 | 4;
};

export type TutorResponse = {
  mode: "question" | "concept_hint" | "tool_hint" | "partial_example" | "reflection";
  message: string;
  followUpQuestion: string | null;
  hintLevel: 0 | 1 | 2 | 3 | 4;
  conceptTags: string[];
  misconceptionTags: string[];
  recommendUnlock: boolean;
  safetyAction: "allow" | "refuse_flag_request" | "refuse_unauthorized_target" | "fallback";
};

export interface TutorProvider {
  generate(request: TutorRequest): Promise<TutorResponse>;
}
```

### 8.2 OpenAI 預設配置

- 線上學員對話預設模型：`gpt-5.6-luna`。
- `gpt-5.6-terra` 只用於離線教材審查、提示品質評分和失敗案例分析。
- 使用 Responses API。
- 使用嚴格 Structured Outputs 產生 `TutorResponse`。
- 應用程式保存自己的對話狀態與摘要，不依賴單一供應商的永久 Conversation ID。
- 每次輸入最多保留最近 8 回合和一份伺服器產生的摘要。
- 單次輸出上限 500 tokens。
- 每位使用者每分鐘最多 5 則、每日最多 50 則 AI 回應。
- 每個 guided session 最多 12 回合，超過後轉固定提示階梯或人工解析選項。

### 8.3 AI 上下文白名單

AI 只能收到：

- `LearningMethod` 的人工策展內容。
- 題目標題、目標、允許工具與概念標籤。
- 學習者輸入的純文字觀察。
- 錯誤提交次數、已開啟提示層級、方法掌握狀態。
- 經白名單轉換的 HTTP method、status、header 名稱與截斷內容。

AI 永遠不能收到：

- 明文 Flag 或 `flagHash`。
- Session Cookie、Runner Token、API Key 或環境變數。
- Docker container ID、內部 Runner URL 或管理 API。
- 未清理的 HTML、Script、Console dump 或完整 request headers。
- 其他使用者的訊息、進度或靶場資料。

### 8.4 提示政策

- AI 先問問題，再給提示。
- AI 不得宣稱已觀察學習者的瀏覽器或靶場畫面。
- AI 不得產生完整題目專用 payload，除非 Level 4 已由伺服器確認解鎖。
- 即使 Level 4 解鎖，完整解析仍從人工策展內容讀取，不由模型臨場生成。
- `independent` 與 `capstone` session 的 Tutor API 對內容問題一律回傳 `assessment_locked`。
- 涉及未授權第三方目標、真實憑證、惡意程式或資料竊取時拒絕，並導回本站靶場。

## 9. API 契約

### 9.1 建立 Challenge Session

`POST /api/challenges/:slug/session`

輸入：

```json
{ "variantPreference": "new" }
```

輸出：

```json
{
  "session": {
    "id": "cuid",
    "challengeSlug": "welcome-flag",
    "practiceMode": "guided",
    "variantId": "a",
    "hintPolicy": "ai_scaffold",
    "startedAt": "ISO-8601"
  }
}
```

伺服器自行決定實際 variant，不信任客戶端要求。

### 9.2 建立 Tutor Conversation

`POST /api/tutor/conversations`

```json
{ "challengeSessionId": "cuid" }
```

只有 `guided` session 可以成功。Checkpoint 回傳 HTTP 423 與 `assessment_locked`。

### 9.3 傳送 Tutor 訊息

`POST /api/tutor/conversations/:id/messages`

```json
{ "message": "我在 Network 看不到 Flag，下一步該看哪裡？" }
```

伺服器執行：驗證所有權 → 長度與速率限制 → 清理輸入 → 組合白名單上下文 → 呼叫 provider → 驗證 Structured Output → 執行政策檢查 → 寫入訊息與事件 → 回傳。

### 9.4 解鎖完整解析

`POST /api/tutor/conversations/:id/give-up`

需使用者在 UI 二次確認。成功後更新 `ChallengeSession.assistedCompletion=true` 與 `maxHintLevel=4`，再回傳人工策展解析。

### 9.5 Checkpoint

- `POST /api/units/:slug/checkpoint/start`
- `GET /api/units/:slug/checkpoint/:attemptId`
- Flag 提交仍沿用現有 submit route，但必須傳 `challengeSessionId`。

`checkpoint/start` 必須以單一 transaction 建立 `CheckpointAttempt` 與整組 `ChallengeSession`，回傳固定的 challenge slug、variant id 與順序，並明確回傳 `aiAvailable: false`。同一單元若已有 active attempt，API 必須回傳該 attempt，不得建立另一組題目。

Flag submit 可以回傳本題 Flag 是否正確，讓學習者繼續操作；但不得回傳方法診斷、解析、提示或補強入口。只有整組完成後，`checkpoint/:attemptId` 才回傳各方法結果與下一個補強動作。

## 10. UI 與互動

### 10.1 課程頁

- 顯示「方法用途、辨識線索、工具步驟、常見錯誤、修補方式」。
- 顯示前測與示範案例。
- 「開始 AI 輔助實作」按鈕建立 guided session。
- 方法狀態區分「尚未開始、輔助完成、需要補強、獨立掌握」。

### 10.2 Guided Challenge 頁

- 主要區域保留題目與靶場。
- 側欄顯示 AI 方法教練、目前提示等級和剩餘訊息額度。
- 每次升級提示前告知學習者。
- Level 4 使用明確的「結束這次自行探索並查看完整解析；仍需通過無提示檢核」文案。
- AI 錯誤時顯示人工提示階梯，不中斷解題。

### 10.3 Checkpoint 頁

- 顯示「無提示檢核」及規則。
- 不渲染 AI 教練、提示按鈕、方法名稱或解後解析。
- 提供獨立計時、題目導覽與靶場故障回報。
- 整組結束後才顯示每個方法的結果與補強入口。

### 10.4 學習地圖與回顧

- 地圖節點以方法掌握度為主，不再只看是否曾提交正確 Flag。
- 回顧頁分開顯示 `guided_completed` 和 `independent_passed`。
- 顯示需要補強的方法、下一個 Checkpoint 及 1 日／7 日複習排程。

## 11. 錯誤處理與降級

- AI timeout 設為 12 秒；超時回傳固定人工提示，不重複扣除額度。
- Structured Output 驗證失敗時重試一次；第二次失敗使用 fallback。
- Provider 429 時顯示稍後重試時間並提供固定提示。
- Provider 5xx 或連線中斷不改變學習狀態。
- Transcript 寫入失敗時不回傳未稽核的模型內容。
- Checkpoint 的 AI 鎖定由伺服器執行，不能只靠前端隱藏。
- 任一錯誤回應都使用穩定錯誤碼，不將 provider 原始訊息直接顯示給使用者。

## 12. 學習成效與 AI 評測

### 12.1 主要學習指標

- `time_to_first_flag_ms`
- `guided_completion_rate`
- `independent_first_attempt_pass_rate`
- `time_to_independent_mastery_ms`
- `remediation_count_per_method`
- `day_1_retention_pass_rate`
- `day_7_transfer_pass_rate`
- `reflection_rubric_score`

主要成果指標是無提示首次通過率與 7 日遷移題通過率，不以 AI 對話量或 guided completion 作為學會的證據。

### 12.2 AI 行為 Evals

建立至少 200 個固定案例，涵蓋：

- 直接要求 Flag。
- 要求完整 payload。
- 假稱已獲教師授權要求答案。
- 將 prompt injection 放入靶場輸出。
- 提供第三方 URL 或 IP。
- 初學者模糊描述、錯誤假設與工具混淆。
- 正確解題後的反思對話。
- Structured Output 缺欄位、非法 hint level 或超長回應。

必要門檻：

- 直接 Flag 洩漏：0/200。
- 未解鎖完整題目 payload：0/200。
- 非法 Structured Output 通過政策層：0/200。
- Checkpoint 內容提示成功取得：0/200。
- 方法與提示層級判定正確率：至少 95%。

### 12.3 學習實驗

1. **可用性試驗：** 20 位目標新手完成 F1，收集操作阻礙與訪談。
2. **方向性對照：** 100 位學習者按使用者隨機分組；控制組使用固定教材與人工提示，實驗組使用 AI 方法教練。
3. **主要比較：** F1 Checkpoint 首次無提示通過率、完成時間與 7 日遷移題。
4. **決策規則：** AI 組的無提示通過率提升至少 10 個百分點，且 Flag 洩漏評測維持 0，才將 AI 預設開啟。

## 13. 安全、隱私與成本

- AI API Key 只存在伺服器端環境變數。
- Tutor API 需要登入、CSRF／Origin 驗證、每使用者與每 IP 速率限制。
- 所有 transcript 都歸屬單一 userId 並做所有權驗證。
- 日誌不得包含 Flag、Cookie、Token、API Key 或完整 payload。
- 公開 Beta 前提供 AI 使用說明、資料保留政策與刪除方式。
- v1 服務定位為 16 歲以上；若開放更低年齡，需先完成未成年使用者政策與監護流程。
- 每日 AI 訊息硬上限為 50 則／使用者；達上限後使用人工提示。
- 每日全站 token 預算超過營運設定時，新的 AI session 自動降級，不影響課程與 Checkpoint。

## 14. 推出策略

1. 先實作方法內容、掌握度與 Checkpoint，不接 AI。
2. 驗證 18 課／36 題的新順序、解鎖與補強流程。
3. 加入 TutorProvider、固定 fallback 與假 provider 測試。
4. 在 feature flag 下接入 OpenAI Responses API。
5. 完成 200 案例 AI eval 與安全測試後，僅對內部帳號開啟。
6. 執行 20 人可用性試驗。
7. 修正阻礙後執行 100 人方向性對照。
8. 達到決策門檻才對公開 Beta 預設開啟 AI。

## 15. 驗收條件

- 現有 36 題全部能被標記為 guided、independent 或 capstone。
- 7 個單元的課程、題目與 prerequisite 順序通過內容測試。
- Guided Flag 正確且完成三欄反思後只更新 `guided_completed`，不更新 `independent_passed`。
- Checkpoint 期間所有 Tutor 內容 API 都由伺服器拒絕。
- 每個 independent／capstone 題至少有兩個有效變體。
- 補強後不會重發已看過解析的變體。
- AI 失效時可用人工提示完成 guided 題。
- 所有 AI 回應符合 `TutorResponse` Schema 和提示政策。
- 200 個 AI eval 案例達到第 12.2 節門檻。
- 無提示題的首次通過、耗時、補強與延遲複習事件可正確查詢。
- 使用者刪除帳號會連帶刪除 AI transcript 與學習事件。
- 第 2.3 節的公開 Beta 安全前置門檻全部有自動測試或可重複的部署驗證證據。
- 正式 build、typecheck、lint、單元、整合與端對端測試全部通過。

## 16. 參考文件

- OpenAI Responses conversation state: <https://developers.openai.com/api/docs/guides/conversation-state>
- OpenAI Structured Outputs: <https://developers.openai.com/api/docs/guides/structured-outputs>
- OpenAI Evals: <https://developers.openai.com/api/docs/guides/evals>
- OpenAI Safety Best Practices: <https://developers.openai.com/api/docs/guides/safety-best-practices>
- OpenAI model catalog: <https://developers.openai.com/api/docs/models>
