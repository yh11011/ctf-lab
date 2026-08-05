# WhiteHat Lab Mastery Learning Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 AI 完全關閉時，提供「方法講解 → guided 實作 → 結構化反思 → 多方法無提示 Checkpoint → 針對性補強 → 不同變體重測」的完整掌握式學習流程。

**Architecture:** 靜態內容層定義 7 個單元、17 個方法和 36 題的 practice mode；Prisma 保存耐久掌握狀態、challenge session、checkpoint、反思和事件。所有狀態轉移由 `learning` domain service 在 transaction 中執行；UI 和 API 只能要求事件，不能直接指定下一個 mastery state。

**Tech Stack:** Next.js App Router、React Server Components、TypeScript、Prisma SQLite、Zod、Vitest、Node lab server。

---

## 0. File responsibility map

| File | Responsibility |
|---|---|
| `src/content/types.ts` | 公開內容與學習流程型別 |
| `src/content/learning-units.ts` | 7 個單元、17 個方法、36 題的唯一分類表 |
| `src/content/learning-methods.ts` | 人工策展的方法說明、前測、案例、fallback |
| `src/server/method-solutions.ts` | guided Level 4 人工解析；server-only |
| `src/server/challenge-variants.ts` | A/B lab 變體的 server-only 設定 |
| `src/lib/learning/state-machine.ts` | 純函式掌握度轉移 |
| `src/lib/learning/sessions.ts` | session 建立、variant 選擇、所有權政策 |
| `src/lib/learning/checkpoints.ts` | Checkpoint transaction 與整組結果 |
| `src/lib/learning/events.ts` | 有 schema 的 `LearningEvent` 寫入 |
| `src/app/api/challenges/[slug]/session/route.ts` | 建立 guided／independent／capstone session |
| `src/app/api/units/[slug]/checkpoint/*` | 開始與查詢 Checkpoint |
| `src/app/units/[slug]/checkpoint/page.tsx` | 無提示題組 UI |

## Task 1: Define units, methods, practice modes, and content invariants

**Files:**
- Modify: `src/content/types.ts`
- Create: `src/content/learning-units.ts`
- Modify: `src/content/challenges.ts`
- Modify: `src/lib/content.ts`
- Modify: `tests/content.test.ts`

- [ ] **Step 1: Add failing classification tests**

Append to `tests/content.test.ts`:

```ts
import { learningUnits } from "@/content/learning-units";

it("classifies every challenge exactly once", () => {
  expect(learningUnits).toHaveLength(7);
  expect(challenges.filter((challenge) => challenge.practiceMode === "guided")).toHaveLength(17);
  expect(challenges.filter((challenge) => challenge.practiceMode === "independent")).toHaveLength(17);
  expect(challenges.filter((challenge) => challenge.practiceMode === "capstone")).toHaveLength(2);
  expect(new Set(challenges.map((challenge) => challenge.slug)).size).toBe(36);
});

it("keeps AI hints out of independent and capstone metadata", () => {
  for (const challenge of challenges) {
    if (challenge.practiceMode !== "guided") {
      expect(challenge.hintPolicy).toBe("none");
      expect(challenge.variantIds).toEqual(["a", "b"]);
    }
  }
});

it("assigns no single method to the cross-method capstone", () => {
  expect(challenges.filter((challenge) => challenge.practiceMode === "capstone").every((challenge) => challenge.methodSlug === null)).toBe(true);
});
```

- [ ] **Step 2: Run and confirm type/property failures**

Run `npx vitest run tests/content.test.ts`.

Expected: FAIL because `learning-units` and the new Challenge properties do not exist.

- [ ] **Step 3: Add the learning domain types**

Append to `src/content/types.ts`:

```ts
export type PracticeMode = "guided" | "independent" | "capstone";
export type HintPolicy = "ai_scaffold" | "none";
export type MasteryState = "not_started" | "guided_completed" | "independent_passed" | "needs_remediation";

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

Add these fields to `Challenge`:

```ts
methodSlug: string | null;
unitSlug: string;
practiceMode: PracticeMode;
hintPolicy: HintPolicy;
variantIds: string[];
```

- [ ] **Step 4: Create the exact 7-unit mapping**

Create `src/content/learning-units.ts`:

```ts
import type { LearningUnit } from "./types";

export const learningUnits: LearningUnit[] = [
  { slug: "f1-observation-http", title: "F1 觀察與 HTTP 基礎", order: 1,
    methodSlugs: ["ctf-basics", "http-devtools", "headers-methods"],
    guidedChallengeSlugs: ["welcome-flag", "source-diving", "agent-check"],
    checkpointChallengeSlugs: ["robots-map", "network-header", "method-gate"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: [] },
  { slug: "f2-state-auth-injection", title: "F2 狀態、登入與注入", order: 2,
    methodSlugs: ["cookies-sessions", "auth-logic", "sqli"],
    guidedChallengeSlugs: ["cookie-admin", "default-login", "sqli-login"],
    checkpointChallengeSlugs: ["signed-session", "reset-logic", "sqli-union"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: ["f1-observation-http"] },
  { slug: "f3-input-authz-files", title: "F3 輸入、授權與檔案", order: 3,
    methodSlugs: ["xss", "idor", "files-paths"],
    guidedChallengeSlugs: ["reflected-xss", "invoice-idor", "path-traversal"],
    checkpointChallengeSlugs: ["stored-xss", "profile-idor", "upload-filter"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: ["f2-state-auth-injection"] },
  { slug: "f4-foundations-capstone", title: "F4 Web Foundations Capstone", order: 4,
    methodSlugs: [], guidedChallengeSlugs: [], checkpointChallengeSlugs: [],
    capstoneChallengeSlugs: ["capstone-enum", "capstone-chain"],
    prerequisiteUnitSlugs: ["f3-input-authz-files"] },
  { slug: "v1-token-csrf-ssrf", title: "V1 Token、狀態請求與服務端請求", order: 5,
    methodSlugs: ["jwt-auth", "csrf-flows", "ssrf-mock"],
    guidedChallengeSlugs: ["jwt-claim-tamper", "csrf-dangerous-get", "ssrf-local-metadata"],
    checkpointChallengeSlugs: ["jwt-alg-none", "csrf-token-reuse", "ssrf-redirect-bypass"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: ["f4-foundations-capstone"] },
  { slug: "v2-api-files", title: "V2 API 與檔案處理", order: 6,
    methodSlugs: ["graphql-api", "api-authorization", "file-processing"],
    guidedChallengeSlugs: ["graphql-introspection", "api-mass-assignment", "file-magic-bytes"],
    checkpointChallengeSlugs: ["graphql-bola", "api-field-level", "zip-slip"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: ["v1-token-csrf-ssrf"] },
  { slug: "v3-template-chain", title: "V3 模板與綜合攻擊鏈", order: 7,
    methodSlugs: ["template-injection", "advanced-chain"],
    guidedChallengeSlugs: ["ssti-detect", "chain-token-api"],
    checkpointChallengeSlugs: ["ssti-sandbox-escape", "chain-file-ssrf"],
    capstoneChallengeSlugs: [], prerequisiteUnitSlugs: ["v2-api-files"] }
];

export const unitBySlug = new Map(learningUnits.map((unit) => [unit.slug, unit]));
```

- [ ] **Step 5: Derive challenge metadata from the mapping**

In `src/content/challenges.ts`, add a function that finds the single matching unit and derives mode by membership. It must throw during module load if a slug appears zero or multiple times:

```ts
function learningMetadata(slug: string) {
  const matches = learningUnits.flatMap((unit) => [
    ...(unit.guidedChallengeSlugs.includes(slug) ? [{ unit, practiceMode: "guided" as const }] : []),
    ...(unit.checkpointChallengeSlugs.includes(slug) ? [{ unit, practiceMode: "independent" as const }] : []),
    ...(unit.capstoneChallengeSlugs.includes(slug) ? [{ unit, practiceMode: "capstone" as const }] : [])
  ]);
  if (matches.length !== 1) throw new Error(`Challenge ${slug} must appear in exactly one learning unit`);
  const { unit, practiceMode } = matches[0];
  const index = practiceMode === "guided"
    ? unit.guidedChallengeSlugs.indexOf(slug)
    : practiceMode === "independent"
      ? unit.checkpointChallengeSlugs.indexOf(slug)
      : -1;
  return {
    unitSlug: unit.slug,
    practiceMode,
    methodSlug: index >= 0 ? unit.methodSlugs[index] : null,
    hintPolicy: practiceMode === "guided" ? "ai_scaffold" as const : "none" as const,
    variantIds: practiceMode === "guided" ? ["a"] : ["a", "b"]
  };
}
```

Spread `...learningMetadata(challenge.slug)` into the final `challenges` map. Export `getLearningUnit` and `getMethodChallenge` helpers from `src/lib/content.ts`.

Because `ChallengeSeed` is an `Omit<Challenge, ...>`, add all five derived fields to its omitted key union so the seed objects are not required to duplicate them:

```ts
| "methodSlug"
| "unitSlug"
| "practiceMode"
| "hintPolicy"
| "variantIds"
```

- [ ] **Step 6: Verify and commit**

Run:

```powershell
npx vitest run tests/content.test.ts tests/map.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/content src/lib/content.ts tests/content.test.ts
git commit -m "feat: classify challenges into mastery units"
```

## Task 2: Add curated method content and server-only solutions

**Files:**
- Create: `src/content/learning-methods.ts`
- Create: `src/server/method-solutions.ts`
- Create: `tests/server-only-stub.ts`
- Create: `tests/learning-methods.test.ts`
- Modify: `src/lib/content.ts`
- Modify: `vitest.config.ts`
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Write content completeness and leakage tests**

Create `tests/learning-methods.test.ts`:

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { learningMethods } from "@/content/learning-methods";

describe("learning methods", () => {
  it("ships one complete method for every non-capstone lesson", () => {
    expect(learningMethods).toHaveLength(17);
    for (const method of learningMethods) {
      expect(method.recognitionSignals.length).toBeGreaterThanOrEqual(2);
      expect(method.toolSteps.length).toBeGreaterThanOrEqual(2);
      expect(method.precheck.length).toBeGreaterThanOrEqual(1);
      expect(method.fallbackHints).toHaveLength(4);
      expect(method.reflectionRubric.map((item) => item.id)).toEqual(["observation", "reasoning", "transfer"]);
    }
  });

  it("keeps complete solutions behind a server-only module", async () => {
    const source = await readFile("src/server/method-solutions.ts", "utf8");
    expect(source).toContain('import "server-only"');
    expect(source).toContain("getFullSolution");
  });
});
```

- [ ] **Step 2: Run and confirm missing modules**

Run `npx vitest run tests/learning-methods.test.ts`.

Expected: FAIL because both modules are absent.

- [ ] **Step 3: Install and test-alias the server-only marker**

Run:

```powershell
npm install server-only@0.0.1
```

Create `tests/server-only-stub.ts`:

```ts
export {};
```

Add this exact alias before the `@` alias in `vitest.config.ts`:

```ts
"server-only": new URL("./tests/server-only-stub.ts", import.meta.url).pathname
```

Production Next.js builds still resolve the real `server-only` package; only Vitest imports the inert marker so server data can be coverage-tested.

- [ ] **Step 4: Implement shared rubric and seed expansion**

Create `src/content/learning-methods.ts`. Use one shared rubric:

```ts
import { lessons } from "./lessons";
import type { LearningMethod, ReflectionCriterion } from "./types";

const reflectionRubric: ReflectionCriterion[] = [
  { id: "observation", label: "觀察", description: "指出可重複辨識的請求、回應或狀態線索。", maxScore: 2, evidenceExamples: ["header 名稱", "參數位置", "status 或資料流"] },
  { id: "reasoning", label: "推理", description: "說明線索為何支持這個方法，而非只列 payload。", maxScore: 2, evidenceExamples: ["信任邊界", "伺服器檢查缺口", "輸入如何改變語意"] },
  { id: "transfer", label: "遷移", description: "說明在不同名稱或資料值下如何再次認出方法。", maxScore: 2, evidenceExamples: ["先觀察再選工具", "不依賴固定欄位名", "先驗證最小假設"] }
];

type MethodSeed = {
  slug: string;
  purpose: string;
  signals: [string, string];
  mistake: string;
  remediation: string;
  example: [string, string, string];
  precheck: [string, string, string];
  fallback: [string, string, string, string];
};

const seeds: MethodSeed[] = [
  {
    slug: "ctf-basics",
    purpose: "系統化找公開線索並遵守授權範圍",
    signals: ["畫面沒有目標資料", "source 或公開文字檔仍可能含線索"],
    mistake: "一開始就亂猜 payload",
    remediation: "先列出頁面、source、公開路徑，再記錄每個觀察",
    example: ["練習頁沒有代碼", "source 有 build 註解", "瀏覽器收到的內容都可檢查"],
    precheck: ["畫面沒線索先做什麼？", "查看 source 與公開檔", "對外站掃描"],
    fallback: ["你已檢查哪些可見面？", "回想瀏覽器實際下載的內容", "指向 View Source 或 robots.txt", "示範在不同頁面搜尋標記字串"]
  },
  {
    slug: "http-devtools",
    purpose: "從完整 HTTP request/response 找出不在畫面上的資訊",
    signals: ["body 沒資料但 response header 異常", "前端 source 引用未顯示 endpoint"],
    mistake: "只看 Elements 畫面",
    remediation: "依序檢查 document request、status、headers、response、source",
    example: ["API 頁面顯示空白", "Network response 有 X-Debug-Id", "資訊可能在 header 而非 body"],
    precheck: ["要看 response header 用哪裡？", "Network request details", "Local Storage 猜值"],
    fallback: ["你目前看的是哪個 request？", "資訊可能不在 body", "打開 Network 的 Headers/Response", "用另一個 header 範例示範定位"]
  },
  {
    slug: "headers-methods",
    purpose: "主動控制 HTTP method 與 request header 驗證伺服器信任",
    signals: ["頁面文字要求特定 client", "form 無法送題目要求的方法"],
    mistake: "把瀏覽器預設請求當成唯一請求",
    remediation: "用 DevTools 重送或 curl 改一個 method/header，再比較回應",
    example: ["測試 API 只回 read-only", "OPTIONS 顯示 PATCH", "方法本身是輸入"],
    precheck: ["UI 沒按鈕時能改 method 嗎？", "能，用 curl 或重送", "不能，method 固定"],
    fallback: ["目前 method/header 是什麼？", "把協定欄位視為可控輸入", "指向 Network 或 curl 的 method/header 參數", "以不同 path 示範 PATCH request 骨架"]
  },
  {
    slug: "cookies-sessions",
    purpose: "辨識客戶端狀態是否被伺服器錯誤信任",
    signals: ["Cookie 含 role、user 或 tier", "改值後 UI 或權限改變"],
    mistake: "以為 HttpOnly 代表伺服器一定驗證內容",
    remediation: "區分 Cookie 可讀性與伺服器端完整性／授權檢查",
    example: ["購物站 Cookie 有 discount=basic", "改值造成高級折扣", "權限不能只由客戶端值決定"],
    precheck: ["Cookie 中 role=user 最該驗證什麼？", "伺服器是否驗證完整性與權限", "CSS 是否隱藏按鈕"],
    fallback: ["你看到哪些 Cookie 名稱和值？", "找看似身份或角色的欄位", "在本站 lab 用 Storage 面板修改最小欄位", "示範另一個簽章缺失的 payload/signature 結構"]
  },
  {
    slug: "auth-logic",
    purpose: "檢查登入、重設與多步流程是否在每一步重新綁定使用者",
    signals: ["預設帳密提示", "hidden user/account 欄位或 token 未綁帳號"],
    mistake: "只檢查流程是否有 token",
    remediation: "每個步驟驗證 token、使用者、資源、意圖與期限的關係",
    example: ["重設表單有 account hidden field", "token 合法但 account 可改", "token 存在不等於授權正確"],
    precheck: ["reset token 還要綁定什麼？", "使用者、動作與期限", "只要長度夠"],
    fallback: ["哪個欄位決定操作對象？", "hidden input 仍是使用者輸入", "比較 token 與 account 是否綁定", "用不同帳號欄位示範最小篡改"]
  },
  {
    slug: "sqli",
    purpose: "判斷輸入是否改變 SQL 查詢語意",
    signals: ["quote 造成異常", "搜尋結果欄位固定且條件輸入疑似直接拼接"],
    mistake: "背 payload 而不先推測 query",
    remediation: "先推測輸入位置、欄位數與輸出點，再做最小布林／UNION 驗證",
    example: ["商品搜尋單引號報錯", "true/false 條件改變結果", "輸入進入 SQL 語法"],
    precheck: ["防 SQLi 的核心是？", "參數化查詢", "黑名單擋單引號"],
    fallback: ["你的輸入可能落在 query 哪裡？", "比較正常值和 quote 的回應", "先用布林條件驗證語意改變", "用不同表名的 UNION 骨架示範欄位對齊"]
  },
  {
    slug: "xss",
    purpose: "辨識未編碼輸入進入 HTML／DOM 的位置與生命週期",
    signals: ["輸入被當 HTML", "重新載入後輸入仍存在或 event handler 執行"],
    mistake: "一看到反射就直接用危險 payload",
    remediation: "先用無害標記測 context，再判斷反射或儲存並提出輸出編碼",
    example: ["暱稱 <b>x</b> 變粗", "DOM 把值當 HTML", "輸出 context 未編碼"],
    precheck: ["先用何種輸入探測？", "無害 HTML 標記", "真實竊取腳本"],
    fallback: ["輸入被放到文字、attribute 還是 script？", "先用無害標記確認解析", "觀察重新整理後是否仍存在", "用另一個 context 示範安全探測而非題目 payload"]
  },
  {
    slug: "idor",
    purpose: "驗證物件識別碼背後是否有伺服器端所有權檢查",
    signals: ["URL/API 有可控 id", "相鄰 id 回傳不同擁有者資料"],
    mistake: "把難猜 id 當授權",
    remediation: "保持身份不變，只替換物件 id，比較 owner 與 response",
    example: ["自己的 report 是 200", "report 201 回別人資料", "後端只按 id 查詢"],
    precheck: ["IDOR 修補重點？", "查詢同時限制目前使用者", "改成 UUID 就好"],
    fallback: ["目前 request 中哪個值選擇物件？", "比較自己的 id 與一個鄰近 id", "檢查回應 owner 是否改變", "用不同 API 參數示範所有權驗證"]
  },
  {
    slug: "files-paths",
    purpose: "辨識檔名、路徑與副檔名驗證的邊界",
    signals: ["file 參數可控或 ../ 未正規化", "上傳只檢查最後副檔名"],
    mistake: "只換副檔名而不理解後續處理",
    remediation: "正規化後限制根目錄，並以內容、用途和不可執行儲存驗證上傳",
    example: ["文件預覽接受 path", "../ 到上層", "程式未檢查解析後路徑"],
    precheck: ["路徑驗證在哪一步做？", "正規化後確認仍在根目錄", "只移除字串 ../"],
    fallback: ["哪個值最後成為檔案路徑？", "思考解析後的絕對位置", "指向 ../ 或雙副檔名檢查", "用不同目錄或檔名示範邊界繞過"]
  },
  {
    slug: "jwt-auth",
    purpose: "分離 JWT 可讀 payload 與必須驗證的簽章／演算法",
    signals: ["三段 token 且 header 宣告 alg", "修改 payload 後仍被接受"],
    mistake: "把 base64url 當加密",
    remediation: "固定允許演算法並驗證簽章、issuer、audience 和期限",
    example: ["測試 token role=viewer", "重編 payload 後仍接受", "server 沒驗 signature"],
    precheck: ["JWT payload 可否保密？", "通常可被任何人讀", "一定加密"],
    fallback: ["先解碼 header/payload 看到了什麼？", "修改 payload 不等於合法簽章", "檢查 server 是否固定演算法", "用另一組 claim 示範重編碼但不提供本題 token"]
  },
  {
    slug: "csrf-flows",
    purpose: "判斷瀏覽器自動帶狀態時敏感操作是否驗證意圖",
    signals: ["GET 改變狀態", "固定 token 或 token 未綁 session/action"],
    mistake: "只看到 token 就認定安全",
    remediation: "敏感操作用非 GET、same-origin token、Origin 與重新認證",
    example: ["帳號頁 link 觸發變更", "外站可誘導 GET", "瀏覽器會自動送 Cookie"],
    precheck: ["CSRF token 必須至少綁什麼？", "session 與操作意圖", "頁面顏色"],
    fallback: ["哪個請求造成狀態改變？", "瀏覽器是否會自動帶身份？", "檢查 method、token、Origin", "用不同 action 示範固定 token 重用"]
  },
  {
    slug: "ssrf-mock",
    purpose: "辨識伺服器代發請求造成的網路邊界跨越",
    signals: ["URL 由使用者控制且可指向 localhost/internal", "redirect 後進入內網"],
    mistake: "只檢查初始 URL 字串",
    remediation: "解析每一跳、解析 DNS 後套 allowlist、封鎖私網與特殊 scheme",
    example: ["圖片抓取器接受 URL", "redirect 到 127.0.0.1", "最終目的地未再驗證"],
    precheck: ["SSRF redirect 要驗證哪裡？", "每一跳與最終 IP", "只驗第一個 domain"],
    fallback: ["哪個功能會由 server 代你連線？", "比較 browser fetch 與 server fetch", "檢查 redirect 後目的地", "用不同安全網域示範 redirect 重新驗證"]
  },
  {
    slug: "graphql-api",
    purpose: "用 schema 與 resolver 輸入辨識過度暴露和物件授權",
    signals: ["單一 endpoint 且 query/variables 可控", "resolver 回傳別人的 object"],
    mistake: "認為關閉 introspection 就有授權",
    remediation: "對每個 resolver 和 object 做身份與欄位授權",
    example: ["GraphQL report(id)", "換 id 取得不同 owner", "resolver 沒比對 viewer"],
    precheck: ["GraphQL BOLA 應在哪修？", "resolver 的物件授權", "隱藏前端 query"],
    fallback: ["query 的哪個 argument 選擇物件？", "introspection 只幫助看 schema", "比較自己與另一 id 的 owner", "用不同型別示範 resolver 所有權檢查"]
  },
  {
    slug: "api-authorization",
    purpose: "辨識 request/response 欄位層級的過度信任",
    signals: ["JSON 可加入 UI 未顯示欄位", "debug 回應敏感欄位"],
    mistake: "依賴前端隱藏欄位",
    remediation: "request allowlist、response serializer 與角色欄位政策",
    example: ["profile API 傳 displayName", "加入 isStaff 生效", "server 直接套整個 body"],
    precheck: ["Mass assignment 修補？", "明確允許可修改欄位", "把欄位改名"],
    fallback: ["UI 沒顯示哪些 server 欄位？", "自行檢查 JSON request/response", "最小增加一個敏感欄位或 debug 參數", "用不同 model 示範 allowlist"]
  },
  {
    slug: "file-processing",
    purpose: "檢查檔案內容與解壓路徑在後續處理中的安全性",
    signals: ["magic bytes 與副檔名不一致", "archive entry 含 ../"],
    mistake: "驗證上傳完成就忽略後續處理",
    remediation: "在每個處理階段重新驗證內容與解析後路徑",
    example: ["ZIP entry ../public/x", "解壓寫出根目錄", "entry 名稱未正規化"],
    precheck: ["Zip Slip 防護？", "解析後路徑必須位於目標根目錄", "只檢查 zip 檔名"],
    fallback: ["哪個 archive entry 會成為輸出路徑？", "比較原字串與解析路徑", "指向 entry 名稱或 magic bytes", "用不同根目錄示範 startsWith 邊界"]
  },
  {
    slug: "template-injection",
    purpose: "區分資料變數與使用者控制模板語法",
    signals: ["{{7*7}} 被計算", "helper 可呼叫或 denylist 可繞"],
    mistake: "把 SSTI 當一般 XSS",
    remediation: "不讓使用者控制模板，僅傳純資料到固定模板",
    example: ["郵件標題接受 {{2+2}}", "結果顯示 4", "server 解析了輸入模板"],
    precheck: ["SSTI 安全設計？", "固定模板加資料變數", "黑名單危險字"],
    fallback: ["輸入被顯示還是被計算？", "先用無害算式辨識模板引擎", "找公開 helper 與資料邊界", "用不同算式示範偵測而非本題 escape"]
  },
  {
    slug: "advanced-chain",
    purpose: "將資訊洩漏、身份缺陷與 API/SSRF 串成可驗證的最小攻擊鏈",
    signals: ["第一個問題只洩漏線索", "後續 endpoint 需要前一步資料"],
    mistake: "同時亂試多種漏洞",
    remediation: "每一步記錄輸入、輸出、取得的新能力與下一個假設",
    example: ["config 洩漏 internal URL", "fetch 功能接受該 URL", "兩個低風險問題串接"],
    precheck: ["攻擊鏈筆記最重要？", "每一步新增了什麼能力", "只記最後 payload"],
    fallback: ["目前掌握的能力和缺少的能力是什麼？", "把每一步寫成輸入→輸出", "找哪個輸出能成為下一步輸入", "用不同 token→API 範例示範兩步鏈"]
  }
];

export const learningMethods: LearningMethod[] = seeds.map((seed) => {
  const lesson = lessons.find((item) => item.slug === seed.slug);
  if (!lesson) throw new Error(`Missing lesson for method ${seed.slug}`);
  return {
    slug: seed.slug,
    lessonSlug: lesson.slug,
    title: lesson.title,
    purpose: seed.purpose,
    recognitionSignals: seed.signals,
    toolSteps: lesson.guide,
    commonMistakes: [seed.mistake],
    remediation: [seed.remediation],
    workedExample: {
      scenario: seed.example[0], observation: seed.example[1],
      reasoning: [seed.example[2]], conclusion: seed.remediation
    },
    precheck: [{
      id: `${seed.slug}-precheck`, type: "single_choice", prompt: seed.precheck[0],
      options: [{ id: "a", label: seed.precheck[1] }, { id: "b", label: seed.precheck[2] }],
      correctOptionId: "a", feedback: seed.remediation
    }],
    reflectionRubric,
    fallbackHints: seed.fallback
  };
});
```

The 17 seed objects above are the complete v1 method set; do not add `mini-ctf` because it is a cross-method capstone.

- [ ] **Step 5: Build the server-only Level 4 solution source**

Create `src/server/method-solutions.ts`:

```ts
import "server-only";
import { challenges } from "@/content/challenges";

export function getFullSolution(methodSlug: string) {
  const challenge = challenges.find((item) => item.methodSlug === methodSlug && item.practiceMode === "guided");
  if (!challenge) return null;
  return {
    challengeSlug: challenge.slug,
    steps: challenge.steps,
    hints: challenge.hints,
    explanation: challenge.explanation,
    review: challenge.reviewAfterSolved
  };
}
```

Only API routes and server services may import this file. Client components receive one selected fallback hint or the explicit Level 4 response, never the whole map.

- [ ] **Step 6: Export content helpers and verify**

Add `getLearningMethod(slug)` to `src/lib/content.ts`.

Run:

```powershell
npx vitest run tests/learning-methods.test.ts tests/content.test.ts
npm run typecheck
```

Expected: PASS and `learningMethods` contains exactly 17 entries.

- [ ] **Step 7: Commit**

```powershell
git add src/content/learning-methods.ts src/server/method-solutions.ts src/lib/content.ts tests/learning-methods.test.ts tests/server-only-stub.ts vitest.config.ts package.json package-lock.json
git commit -m "content: add curated method instruction"
```

## Task 3: Add mastery, session, checkpoint, reflection, and event persistence

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260717100000_mastery_learning_core/migration.sql`
- Create: `tests/learning-schema.test.ts`
- Create: `scripts/backfill-mastery.mjs`

- [ ] **Step 1: Write a schema contract test**

Create `tests/learning-schema.test.ts` that reads `prisma/schema.prisma` and asserts all model names, unique keys and cascade relations:

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("mastery schema", () => {
  it("contains every deterministic learning model", async () => {
    const schema = await readFile("prisma/schema.prisma", "utf8");
    for (const model of ["MethodMastery", "ChallengeSession", "CheckpointAttempt", "ReflectionSubmission", "LearningEvent"]) {
      expect(schema).toContain(`model ${model}`);
    }
    expect(schema).toContain("@@unique([userId, methodSlug])");
    expect(schema).toContain("challengeSessionId String   @unique");
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run `npx vitest run tests/learning-schema.test.ts`.

Expected: FAIL because the models are missing.

- [ ] **Step 3: Add exact Prisma models and relations**

Add the models from design spec sections 6.1 through 6.6, excluding `TutorConversation` and `TutorMessage` until Phase 2. Add these implementation fields:

```prisma
model ChallengeSession {
  id                    String   @id @default(cuid())
  userId                String
  challengeSlug         String
  methodSlug            String?
  unitSlug              String
  practiceMode          String
  variantId             String
  status                String   @default("active")
  startedAt             DateTime @default(now())
  completedAt           DateTime?
  elapsedMs             Int?
  wrongSubmissions      Int      @default(0)
  maxHintLevel          Int      @default(0)
  assistedCompletion    Boolean  @default(false)
  checkpointAttemptId   String?
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  checkpointAttempt     CheckpointAttempt? @relation(fields: [checkpointAttemptId], references: [id], onDelete: Cascade)
  attempts              ChallengeAttempt[]
  labs                  LabInstance[]
  reflection            ReflectionSubmission?

  @@index([userId, challengeSlug])
  @@index([userId, unitSlug, practiceMode])
}
```

Add nullable `challengeSessionId` and a relation to both `ChallengeAttempt` and `LabInstance`. Add the corresponding arrays plus `methodMasteries`, `challengeSessions`, `checkpointAttempts`, and `learningEvents` to `User`.

Use the exact remaining model fields from the approved design; `CheckpointAttempt.status` values are validated in application code as `active | completed | abandoned`.

Add `activeKey String? @unique` to `CheckpointAttempt`. Active attempts store `${userId}:${unitSlug}`; completed or abandoned attempts set it to null. This makes concurrent start requests idempotent at the database boundary.

- [ ] **Step 4: Generate and inspect migration**

Run:

```powershell
npx prisma migrate dev --create-only --name mastery_learning_core
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_mastery_learning_core' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717100000_mastery_learning_core') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717100000_mastery_learning_core' }
npx prisma migrate dev
npx prisma validate
npx prisma generate
```

Expected: all exit 0. Inspect the generated SQL; it must not drop existing User, Session, progress, attempt, lab or hint tables.

- [ ] **Step 5: Backfill historical progress conservatively**

Create `scripts/backfill-mastery.mjs` with `--dry-run` as the default and `--apply` required for writes. For each user/method with any historical correct `ChallengeAttempt`, create at most `guided_completed`; never infer `independent_passed` because old attempts did not record mode, variant or hint exposure. Print counts only, not user names or Flag values.

- [ ] **Step 6: Verify and commit**

```powershell
npx vitest run tests/learning-schema.test.ts
npm run typecheck
git add prisma tests/learning-schema.test.ts scripts/backfill-mastery.mjs
git commit -m "feat: persist mastery learning state"
```

## Task 4: Implement the deterministic state machine and event schemas

**Files:**
- Create: `src/lib/learning/state-machine.ts`
- Create: `src/lib/learning/event-schemas.ts`
- Create: `src/lib/learning/events.ts`
- Create: `tests/state-machine.test.ts`
- Create: `tests/learning-events.test.ts`

- [ ] **Step 1: Write transition tests**

Create `tests/state-machine.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { nextMasteryState } from "@/lib/learning/state-machine";

describe("mastery state machine", () => {
  it("separates guided completion from independent mastery", () => {
    expect(nextMasteryState("not_started", "guided_completed")).toBe("guided_completed");
    expect(nextMasteryState("guided_completed", "checkpoint_failed")).toBe("needs_remediation");
    expect(nextMasteryState("needs_remediation", "checkpoint_passed")).toBe("independent_passed");
  });

  it("never downgrades independent mastery", () => {
    expect(nextMasteryState("independent_passed", "guided_completed")).toBe("independent_passed");
    expect(nextMasteryState("independent_passed", "checkpoint_failed")).toBe("independent_passed");
  });
});
```

- [ ] **Step 2: Implement the pure transition function**

Create `src/lib/learning/state-machine.ts`:

```ts
import type { MasteryState } from "@/content/types";

export type MasteryEvent = "guided_completed" | "checkpoint_passed" | "checkpoint_failed" | "remediation_completed";

export function nextMasteryState(current: MasteryState, event: MasteryEvent): MasteryState {
  if (current === "independent_passed") return current;
  if (event === "checkpoint_passed") return "independent_passed";
  if (event === "checkpoint_failed") return "needs_remediation";
  if (event === "guided_completed" && current === "not_started") return "guided_completed";
  return current;
}
```

- [ ] **Step 3: Define event names and metadata schemas**

Create `src/lib/learning/event-schemas.ts` using a discriminated Zod union for these exact names:

```ts
export const learningEventNames = [
  "precheck_submitted", "method_started", "guided_session_started", "hint_level_changed",
  "flag_submitted", "guided_completed", "checkpoint_started", "checkpoint_completed",
  "independent_passed", "independent_failed", "remediation_started", "remediation_completed",
  "review_due", "review_completed", "capstone_completed", "unit_completed"
] as const;
```

Every schema must reject unknown keys with `.strict()`. At minimum, flag events contain `{ correct: boolean, attemptNumber: number }`, hint events contain `{ from: number, to: number }`, and checkpoint events contain `{ attemptId: string, passedMethods: string[], failedMethods: string[] }`.

- [ ] **Step 4: Implement validated event writes**

Create `src/lib/learning/events.ts` with a `writeLearningEvent(tx, input)` function that selects the schema by event name, parses metadata, and writes `metadataJson: JSON.stringify(parsedMetadata)`. Accept `Prisma.TransactionClient`; do not import or call an AI provider.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npx vitest run tests/state-machine.test.ts tests/learning-events.test.ts
npm run typecheck
```

Expected: PASS.

```powershell
git add src/lib/learning tests/state-machine.test.ts tests/learning-events.test.ts
git commit -m "feat: add deterministic mastery transitions"
```

## Task 5: Create sessions and choose unseen variants

**Files:**
- Create: `src/lib/learning/variant-selection.ts`
- Create: `src/lib/learning/sessions.ts`
- Create: `src/app/api/challenges/[slug]/session/route.ts`
- Create: `tests/variant-selection.test.ts`
- Create: `tests/session-policy.test.ts`

- [ ] **Step 1: Write variant selection tests**

```ts
import { describe, expect, it } from "vitest";
import { chooseVariant } from "@/lib/learning/variant-selection";

describe("variant selection", () => {
  it("chooses an unseen variant first", () => {
    expect(chooseVariant(["a", "b"], new Set(["a"]), () => 0)).toBe("b");
  });

  it("uses the injected random index when all variants were seen", () => {
    expect(chooseVariant(["a", "b"], new Set(["a", "b"]), () => 1)).toBe("b");
  });
});
```

- [ ] **Step 2: Implement pure selection**

```ts
export function chooseVariant(ids: string[], seen: Set<string>, randomIndex: (length: number) => number) {
  if (ids.length === 0) throw new Error("Challenge has no variants");
  const unseen = ids.filter((id) => !seen.has(id));
  const pool = unseen.length ? unseen : ids;
  return pool[randomIndex(pool.length)] ?? pool[0];
}
```

- [ ] **Step 3: Implement the session service**

`createChallengeSession(userId, challengeSlug, options)` must:

1. Load static challenge metadata.
2. Reject independent challenges unless called with a valid `checkpointAttemptId` belonging to the user.
3. Reject capstones until all F1–F3 methods are independently passed.
4. Query prior `ChallengeSession.variantId` values for this user and challenge.
5. Choose an unseen variant using `crypto.randomInt`.
6. Create the session and `guided_session_started` or `checkpoint_started` event in one transaction.
7. Return only id, slug, unit, practice mode, variant id, hint policy and startedAt.

The public `POST /api/challenges/:slug/session` accepts `{ "variantPreference": "new" }`, applies Origin/auth/quota/Zod checks, and only creates guided or capstone sessions. Independent sessions are created exclusively by checkpoint service.

- [ ] **Step 4: Test policy and API response**

Use a fake repository in `tests/session-policy.test.ts` to prove independent direct creation returns `assessment_locked`, capstone prerequisites are enforced, and server selection ignores a client-supplied variant id.

Run:

```powershell
npx vitest run tests/variant-selection.test.ts tests/session-policy.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/learning src/app/api/challenges/[slug]/session tests
git commit -m "feat: create measured challenge sessions"
```

## Task 6: Add A/B variants to every independent and capstone lab

**Files:**
- Create: `src/server/challenge-variants.ts`
- Modify: `src/lib/runner.ts`
- Modify: `runner/server.mjs`
- Modify: `challenges/web-lab/server.mjs`
- Modify: `tests/lab-coverage.test.ts`
- Create: `tests/challenge-variants.test.ts`

- [ ] **Step 1: Write variant coverage tests**

Create `tests/challenge-variants.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { challenges } from "@/content/challenges";
import { challengeVariantConfigs } from "@/server/challenge-variants";

describe("challenge variants", () => {
  it("defines exact server config for every declared variant", () => {
    for (const challenge of challenges) {
      for (const variantId of challenge.variantIds) {
        expect(challengeVariantConfigs[challenge.slug]?.[variantId]).toBeDefined();
      }
    }
  });

  it("changes at least three surface fields for assessed challenges", () => {
    for (const challenge of challenges.filter((item) => item.practiceMode !== "guided")) {
      const [a, b] = challenge.variantIds.map((id) => challengeVariantConfigs[challenge.slug][id]);
      const changed = Object.keys(a).filter((key) => a[key] !== b[key]);
      expect(changed.length, challenge.slug).toBeGreaterThanOrEqual(3);
    }
  });
});
```

- [ ] **Step 2: Create the server-only config map**

Create `src/server/challenge-variants.ts` with `import "server-only"`, a `Record<string, Record<string, Record<string, string | number>>>`, one `a` config for every guided challenge, and the exact A/B configs in Appendix B for all assessed challenges. Do not export solution payloads through `src/content`.

Define guided configuration exactly as empty variant-A objects because guided lab behavior stays unchanged:

```ts
const guidedSlugs = [
  "welcome-flag", "source-diving", "agent-check", "cookie-admin", "default-login",
  "sqli-login", "reflected-xss", "invoice-idor", "path-traversal", "jwt-claim-tamper",
  "csrf-dangerous-get", "ssrf-local-metadata", "graphql-introspection",
  "api-mass-assignment", "file-magic-bytes", "ssti-detect", "chain-token-api"
] as const;

const guidedConfigs = Object.fromEntries(guidedSlugs.map((slug) => [slug, { a: {} }]));
```

Spread `guidedConfigs` together with the 19 Appendix B records into `challengeVariantConfigs`.

- [ ] **Step 3: Pass config through app and runner**

Change `startLab` to require `challengeSessionId`, verify session ownership and active status, load the selected config, and send:

```ts
variantId: session.variantId,
variantConfigBase64: Buffer.from(JSON.stringify(config), "utf8").toString("base64url")
```

The runner must validate `variantId` as `/^[a-z0-9-]{1,20}$/`, validate the encoded config length is at most 4096, and add these container environment variables:

```js
"-e", `CHALLENGE_VARIANT=${variantId}`,
"-e", `CHALLENGE_CONFIG_B64=${variantConfigBase64}`
```

The lab server parses once at startup:

```js
const variantId = process.env.CHALLENGE_VARIANT ?? "a";
const variantConfig = JSON.parse(Buffer.from(process.env.CHALLENGE_CONFIG_B64 ?? "e30", "base64url").toString("utf8"));
```

Each assessed handler must use the Appendix B config keys instead of hardcoded path, parameter, header, cookie, target value and page label.

- [ ] **Step 4: Extend executable probes to both variants**

Change `solutionProbes` to `Record<string, Record<string, Probe>>`. Add the exact B probe values from Appendix B. Spawn the lab with both `CHALLENGE_VARIANT` and encoded config; loop every declared variant.

- [ ] **Step 5: Verify every variant is actually solvable**

Run:

```powershell
npx vitest run tests/challenge-variants.test.ts tests/lab-coverage.test.ts
npm run typecheck
```

Expected: every declared variant exposes only its generated test Flag through its matching probe; mismatched A probe against B must fail for at least the 19 assessed challenges.

- [ ] **Step 6: Commit**

```powershell
git add src/server/challenge-variants.ts src/lib/runner.ts runner/server.mjs challenges/web-lab/server.mjs tests
git commit -m "feat: add transfer-safe challenge variants"
```

## Task 7: Attach Flag submission, reflection, and fallback hints to sessions

**Files:**
- Modify: `src/app/api/challenges/[slug]/start/route.ts`
- Modify: `src/app/api/challenges/[slug]/submit/route.ts`
- Modify: `src/app/api/challenges/[slug]/hint/route.ts`
- Create: `src/app/api/challenge-sessions/[id]/reflection/route.ts`
- Create: `src/app/api/challenge-sessions/[id]/give-up/route.ts`
- Create: `src/lib/learning/completion.ts`
- Create: `tests/completion-policy.test.ts`

- [ ] **Step 1: Write completion policy tests**

Test these exact rules:

```ts
expect(canCompleteGuided({ flagCorrect: true, observation: "看見 header", reasoning: "伺服器信任輸入", transferRule: "換名稱仍檢查 header" })).toBe(true);
expect(canCompleteGuided({ flagCorrect: true, observation: "", reasoning: "x", transferRule: "x" })).toBe(false);
expect(canGrantIndependentMastery({ practiceMode: "guided", flagCorrect: true })).toBe(false);
expect(canGrantIndependentMastery({ practiceMode: "independent", flagCorrect: true })).toBe(true);
```

- [ ] **Step 2: Implement pure policy and transaction service**

`src/lib/learning/completion.ts` must validate three trimmed reflection fields, update guided mastery only after both Flag and reflection exist, preserve `assistedCompletion`, and grant independent mastery only to an independent session belonging to a completed Checkpoint.

Remove the existing behavior that marks `LessonProgress` complete after any correct Flag. Upsert `LessonProgress.completedAt` only when the related method reaches `independent_passed`; for F4, do it only after both capstone sessions pass.

- [ ] **Step 3: Make all lab and Flag operations session-bound**

Start schema:

```ts
z.object({ challengeSessionId: z.string().cuid() })
```

Submit schema:

```ts
z.object({ flag: z.string().min(1).max(200), challengeSessionId: z.string().cuid() })
```

Verify the active lab has the same `challengeSessionId`; do not accept any of the user's other lab instances. Write `ChallengeAttempt`, session counters, completion state and `LearningEvent` in one Prisma transaction.

- [ ] **Step 4: Lock hints by session mode**

The hint route now accepts `challengeSessionId` and desired next level. Reject non-guided sessions with HTTP 423 and:

```json
{ "error": { "code": "assessment_locked", "message": "無提示檢核期間不提供解題提示。" } }
```

For guided sessions, allow only the next level, cap at 3, persist `maxHintLevel`, write `hint_level_changed`, and return exactly one curated fallback hint.

The give-up route requires `{ "confirm": true }`, marks level 4 and assisted completion, and returns `getFullSolution(methodSlug)`.

- [ ] **Step 5: Add reflection route**

Accept:

```ts
z.object({
  observation: z.string().trim().min(1).max(1000),
  reasoning: z.string().trim().min(1).max(1000),
  transferRule: z.string().trim().min(1).max(1000)
}).strict()
```

Upsert one `ReflectionSubmission` per session. If the guided Flag is already correct, call the same transaction service that sets `guided_completed`; otherwise store reflection and wait.

- [ ] **Step 6: Verify and commit**

```powershell
npx vitest run tests/completion-policy.test.ts tests/state-machine.test.ts
npm run typecheck
npm test
git add src/app/api src/lib/learning tests/completion-policy.test.ts
git commit -m "feat: bind guided completion to practice and reflection"
```

## Task 8: Implement atomic Checkpoints and remediation

**Files:**
- Create: `src/lib/learning/checkpoints.ts`
- Create: `src/app/api/units/[slug]/checkpoint/start/route.ts`
- Create: `src/app/api/units/[slug]/checkpoint/[attemptId]/route.ts`
- Create: `src/app/api/units/[slug]/checkpoint/[attemptId]/complete/route.ts`
- Create: `src/app/api/methods/[slug]/remediation/complete/route.ts`
- Create: `tests/checkpoints.test.ts`
- Create: `tests/checkpoint-api-policy.test.ts`

- [ ] **Step 1: Write service tests**

Test that:

- `startCheckpoint` creates exactly one active attempt per user/unit.
- all challenge sessions are created in the unit's fixed random order and returned with `aiAvailable: false`.
- already passed methods are omitted.
- results are unavailable until every included session is correct or explicitly ended.
- failed methods become `needs_remediation` while passed methods become `independent_passed`.
- remediation completion permits only a variant not seen in the failed session or Level 4 guided solution.

- [ ] **Step 2: Implement one-transaction start**

Use `prisma.$transaction` to find-or-create the active `CheckpointAttempt`, set its unique `activeKey`, select unseen variants, create all sessions, and write `checkpoint_started`. A repeated request returns the existing attempt and identical session order. If concurrent creation raises Prisma `P2002` for `activeKey`, fetch and return the winner instead of returning 500. Closing the attempt sets `activeKey=null` in the same transaction as its results.

The start response is:

```json
{
  "attempt": {
    "id": "cuid",
    "unitSlug": "f1-observation-http",
    "aiAvailable": false,
    "sessions": [
      { "id": "cuid", "challengeSlug": "network-header", "variantId": "b", "status": "active" }
    ]
  }
}
```

- [ ] **Step 3: Implement result visibility**

While active, GET returns only id, order, session status and elapsed time. After completion it returns:

```json
{
  "status": "completed",
  "methods": [
    { "methodSlug": "http-devtools", "result": "passed", "nextAction": "review_day_1" },
    { "methodSlug": "headers-methods", "result": "needs_remediation", "nextAction": "remediation" }
  ]
}
```

Do not include hints, method explanations, solution values or other users' data.

`POST /api/units/[slug]/checkpoint/[attemptId]/complete` requires `{ "confirm": true }`. It marks still-unsolved sessions failed, closes the attempt, writes passed/failed mastery transitions and returns the same completed result shape. If all sessions already passed, the final correct Flag may close the attempt automatically. The client cannot submit its own passed/failed method list.

- [ ] **Step 4: Implement deterministic remediation completion**

The remediation route requires the learner to submit one multiple-choice microcase answer defined in method content. Correct answer writes `remediation_completed`; wrong answer returns `remediation_answer_incorrect`. No model score is used. Then a new Checkpoint attempt may include the failed method with another variant.

- [ ] **Step 5: Verify and commit**

```powershell
npx vitest run tests/checkpoints.test.ts tests/checkpoint-api-policy.test.ts
npm run typecheck
git add src/lib/learning/checkpoints.ts src/app/api/units src/app/api/methods tests
git commit -m "feat: add no-hint mastery checkpoints"
```

## Task 9: Build lesson, guided, checkpoint, map, and review UI

**Files:**
- Modify: `src/app/learn/[slug]/page.tsx`
- Modify: `src/app/challenges/[slug]/page.tsx`
- Modify: `src/app/challenges/page.tsx`
- Modify: `src/components/ChallengeActions.tsx`
- Modify: `src/components/HintDetails.tsx`
- Create: `src/components/ReflectionForm.tsx`
- Create: `src/components/CheckpointRunner.tsx`
- Create: `src/app/units/[slug]/checkpoint/page.tsx`
- Modify: `src/lib/map.ts`
- Modify: `src/app/map/page.tsx`
- Modify: `src/app/review/page.tsx`
- Modify: `src/components/Nav.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/styles.css`
- Create: `tests/ui-policy.test.ts`

- [ ] **Step 1: Add a server-rendering policy test**

`tests/ui-policy.test.ts` must read source files and prove:

- challenge page branches on `practiceMode`.
- independent and capstone branches do not render `HintDetails`, method name, steps, methodology or explanation before completion.
- Checkpoint page renders `CheckpointRunner` and does not import AI components.
- Flag input has a `<label htmlFor="flag-input">` and the response uses `aria-live="polite"`.
- layout contains a skip link to `#main-content` and `<main id="main-content">`.

- [ ] **Step 2: Update the lesson page**

Render method purpose, signals, tool steps, common mistake, worked example and precheck. The primary button for a method with no guided completion is `開始 AI 輔助實作`; while Phase 2 is absent, helper text states that curated prompts will be used. Do not render `fullSolution`.

- [ ] **Step 3: Restrict challenge content by mode**

Guided page may render objective, steps, methodology, fallback hints and reflection. Independent/capstone page renders only objective, allowed tools, lab controls, Flag form and Checkpoint status. The restriction must be decided by server component before props reach client components.

Remove the linear `nextChallengeSlug` link from guided completion. Route the learner to the next method lesson; independent challenges are launched only from their unit Checkpoint. On the challenge index, label independent items `在 Checkpoint 中進行` and link them to the unit page instead of directly creating a session.

- [ ] **Step 4: Build reflection and Checkpoint clients**

`ReflectionForm` submits the three exact fields from Task 7 and announces success/errors using `aria-live`. `CheckpointRunner` receives only the public session response, allows navigation among fixed sessions, starts labs with session ids, and never requests the hint route.

`CheckpointRunner` also provides a confirmation action labeled `結束本次檢核並查看結果`; it calls the complete route from Task 8. It must warn that unsolved questions will be marked for remediation.

- [ ] **Step 5: Change map and review semantics**

Replace solved-Flag-based status with `MethodMastery.state`. Use labels `尚未開始`, `輔助完成`, `需要補強`, `獨立掌握`. Keep capstone completion as a separate unit result. Review page lists next day-1/day-7 review date derived from `independentPassedAt`.

- [ ] **Step 6: Add accessibility and mobile behavior**

Add skip link, visible `:focus-visible`, form labels, disabled/busy state, `aria-live`, and a 360 px media rule that wraps nav and makes `.lesson-body` one column. Never encode mastery state by color alone; keep text labels.

- [ ] **Step 7: Verify and commit**

```powershell
npx vitest run tests/ui-policy.test.ts tests/map.test.ts
npm run lint
npm run typecheck
npm run build
git add src tests/ui-policy.test.ts tests/map.test.ts
git commit -m "feat: present guided and independent learning flows"
```

## Task 10: Add delayed review scheduling and complete the non-AI gate

**Files:**
- Create: `src/lib/learning/reviews.ts`
- Create: `src/app/api/reviews/[methodSlug]/complete/route.ts`
- Modify: `src/app/review/page.tsx`
- Create: `tests/reviews.test.ts`
- Modify: `README.md`

- [ ] **Step 1: Write review due-date tests**

```ts
expect(reviewDueDates(new Date("2026-07-17T00:00:00Z"))).toEqual({
  day1: new Date("2026-07-18T00:00:00.000Z"),
  day7: new Date("2026-07-24T00:00:00.000Z")
});
```

Test UTC arithmetic, completed review events, and that a review result does not downgrade `independent_passed`.

- [ ] **Step 2: Implement deterministic review schedules**

Derive dates from `MethodMastery.independentPassedAt`; do not create a scheduler service. The review page labels due/overdue windows and starts an unseen variant through the same Checkpoint path. Completion writes `review_completed` metadata `{ intervalDays: 1 | 7, correct: boolean }`.

- [ ] **Step 3: Update documentation**

README must describe the four mastery labels, explain that guided completion is not independent mastery, explain why Checkpoint hides hints, and document `AI_TUTOR_ENABLED=false` as the current Phase 1 default.

- [ ] **Step 4: Run the complete Phase 1 gate**

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev
docker compose config
docker build -t whitehat-web-lab:phase1 ./challenges/web-lab
git diff --check
```

Expected: all exit 0. Manually complete F1 with AI disabled: three guided Flags + three reflections → one three-question Checkpoint → fail one method → remediation → B variant pass.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/learning/reviews.ts src/app/api/reviews src/app/review/page.tsx tests/reviews.test.ts README.md
git commit -m "feat: schedule retention reviews"
```

## Appendix A: Exact method seed content

Convert each row to one `MethodSeed` object. Each fallback cell contains Level 0 through Level 3 in order; the complete Level 4 solution remains server-only.

| slug | purpose | signals | mistake | remediation | worked example: scenario / observation / reasoning | precheck: prompt / correct A / distractor B | fallback L0 → L3 |
|---|---|---|---|---|---|---|---|
| `ctf-basics` | 系統化找公開線索並遵守授權範圍 | 畫面沒有目標資料；source 或公開文字檔仍可能含線索 | 一開始就亂猜 payload | 先列出頁面、source、公開路徑，再記錄每個觀察 | 練習頁沒有代碼 / source 有 build 註解 / 瀏覽器收到的內容都可檢查 | 畫面沒線索先做什麼？ / 查看 source 與公開檔 / 對外站掃描 | 你已檢查哪些可見面？ → 回想瀏覽器實際下載的內容 → 指向 View Source 或 robots.txt → 示範在不同頁面搜尋標記字串 |
| `http-devtools` | 從完整 HTTP request/response 找出不在畫面上的資訊 | body 沒資料但 response header 異常；前端 source 引用未顯示 endpoint | 只看 Elements 畫面 | 依序檢查 document request、status、headers、response、source | API 頁面顯示空白 / Network response 有 `X-Debug-Id` / 資訊可能在 header 而非 body | 要看 response header 用哪裡？ / Network request details / Local Storage 猜值 | 你目前看的是哪個 request？ → 資訊可能不在 body → 打開 Network 的 Headers/Response → 用另一個 header 範例示範定位 |
| `headers-methods` | 主動控制 HTTP method 與 request header 驗證伺服器信任 | 頁面文字要求特定 client；form 無法送題目要求的方法 | 把瀏覽器預設請求當成唯一請求 | 用 DevTools 重送或 curl 改一個 method/header，再比較回應 | 測試 API 只回 read-only / OPTIONS 顯示 PATCH / 方法本身是輸入 | UI 沒按鈕時能改 method 嗎？ / 能，用 curl 或重送 / 不能，method 固定 | 目前 method/header 是什麼？ → 把協定欄位視為可控輸入 → 指向 Network 或 curl 的 method/header 參數 → 以不同 path 示範 PATCH request 骨架 |
| `cookies-sessions` | 辨識客戶端狀態是否被伺服器錯誤信任 | Cookie 含 role/user/tier；改值後 UI 或權限改變 | 以為 HttpOnly 代表伺服器一定驗證內容 | 區分 Cookie 可讀性與伺服器端完整性／授權檢查 | 購物站 Cookie 有 `discount=basic` / 改值造成高級折扣 / 權限不能只由客戶端值決定 | Cookie 中 `role=user` 最該驗證什麼？ / 伺服器是否驗證完整性與權限 / CSS 是否隱藏按鈕 | 你看到哪些 Cookie 名稱和值？ → 找看似身份或角色的欄位 → 在本站 lab 用 Storage 面板修改最小欄位 → 示範另一個簽章缺失的 payload/signature 結構 |
| `auth-logic` | 檢查登入、重設與多步流程是否在每一步重新綁定使用者 | 預設帳密提示；hidden user/account 欄位；token 未綁帳號 | 只檢查流程是否有 token | 每個步驟驗證 token、使用者、資源、意圖與期限的關係 | 重設表單有 account hidden field / token 合法但 account 可改 / token 存在不等於授權正確 | reset token 還要綁定什麼？ / 使用者、動作與期限 / 只要長度夠 | 哪個欄位決定操作對象？ → hidden input 仍是使用者輸入 → 比較 token 與 account 是否綁定 → 用不同帳號欄位示範最小篡改 |
| `sqli` | 判斷輸入是否改變 SQL 查詢語意 | quote 造成異常；搜尋結果欄位固定；條件輸入直接拼接 | 背 payload 而不先推測 query | 先推測輸入位置、欄位數與輸出點，再做最小布林／UNION 驗證 | 商品搜尋單引號報錯 / true/false 條件改變結果 / 輸入進入 SQL 語法 | 防 SQLi 的核心是？ / 參數化查詢 / 黑名單擋單引號 | 你的輸入可能落在 query 哪裡？ → 比較正常值和 quote 的回應 → 先用布林條件驗證語意改變 → 用不同表名的 UNION 骨架示範欄位對齊 |
| `xss` | 辨識未編碼輸入進入 HTML／DOM 的位置與生命週期 | 輸入被當 HTML；重新載入仍存在；event handler 執行 | 一看到反射就直接用危險 payload | 先用無害標記測 context，再判斷反射或儲存並提出輸出編碼 | 暱稱 `<b>x</b>` 變粗 / DOM 把值當 HTML / 輸出 context 未編碼 | 先用何種輸入探測？ / 無害 HTML 標記 / 真實竊取腳本 | 輸入被放到文字、attribute 還是 script？ → 先用無害標記確認解析 → 觀察重新整理後是否仍存在 → 用另一個 context 示範安全探測而非題目 payload |
| `idor` | 驗證物件識別碼背後是否有伺服器端所有權檢查 | URL/API 有可控 id；相鄰 id 回傳不同擁有者資料 | 把難猜 id 當授權 | 保持身份不變，只替換物件 id，比較 owner 與 response | 自己 report 200 / report 201 回別人資料 / 後端只按 id 查詢 | IDOR 修補重點？ / 查詢同時限制目前使用者 / 改成 UUID 就好 | 目前 request 中哪個值選擇物件？ → 比較自己的 id 與一個鄰近 id → 檢查回應 owner 是否改變 → 用不同 API 參數示範所有權驗證 |
| `files-paths` | 辨識檔名、路徑與副檔名驗證的邊界 | `file=` 可控；`../` 未正規化；只檢查最後副檔名 | 只換副檔名而不理解後續處理 | 正規化後限制根目錄，並以內容、用途和不可執行儲存驗證上傳 | 文件預覽接受 path / `../` 到上層 / 程式未檢查解析後路徑 | 路徑驗證在哪一步做？ / 正規化後確認仍在根目錄 / 只移除字串 `../` | 哪個值最後成為檔案路徑？ → 思考解析後的絕對位置 → 指向 `../` 或雙副檔名檢查 → 用不同目錄或檔名示範邊界繞過 |
| `jwt-auth` | 分離 JWT 可讀 payload 與必須驗證的簽章／演算法 | 三段 token；header 宣告 alg；改 payload 仍被接受 | 把 base64url 當加密 | 固定允許演算法並驗證簽章、issuer、audience 和期限 | 測試 token role=viewer / 重編 payload 後仍接受 / server 沒驗 signature | JWT payload 可否保密？ / 通常可被任何人讀 / 一定加密 | 先解碼 header/payload 看到了什麼？ → 修改 payload 不等於合法簽章 → 檢查 server 是否固定演算法 → 用另一組 claim 示範重編碼但不提供本題 token |
| `csrf-flows` | 判斷瀏覽器自動帶狀態時敏感操作是否驗證意圖 | GET 改狀態；固定 token；token 未綁 session/action | 只看到 token 就認定安全 | 敏感操作用非 GET、same-origin token、Origin 與重新認證 | 帳號頁 link 觸發變更 / 外站可誘導 GET / 瀏覽器會自動送 Cookie | CSRF token 必須至少綁什麼？ / session 與操作意圖 / 頁面顏色 | 哪個請求造成狀態改變？ → 瀏覽器是否會自動帶身份？ → 檢查 method、token、Origin → 用不同 action 示範固定 token 重用 |
| `ssrf-mock` | 辨識伺服器代發請求造成的網路邊界跨越 | URL 由使用者控制；localhost/internal scheme；redirect 後進內網 | 只檢查初始 URL 字串 | 解析每一跳、解析 DNS 後套 allowlist、封鎖私網與特殊 scheme | 圖片抓取器接受 URL / redirect 到 127.0.0.1 / 最終目的地未再驗證 | SSRF redirect 要驗證哪裡？ / 每一跳與最終 IP / 只驗第一個 domain | 哪個功能會由 server 代你連線？ → 比較 browser fetch 與 server fetch → 檢查 redirect 後目的地 → 用不同安全網域示範 redirect 重新驗證 |
| `graphql-api` | 用 schema 與 resolver 輸入辨識過度暴露和物件授權 | 單一 endpoint；query/variables 可控；resolver 回傳別人的 object | 認為關閉 introspection 就有授權 | 對每個 resolver 和 object 做身份與欄位授權 | GraphQL report(id) / 換 id 取得不同 owner / resolver 沒比對 viewer | GraphQL BOLA 應在哪修？ / resolver 的物件授權 / 隱藏前端 query | query 的哪個 argument 選擇物件？ → introspection 只幫助看 schema → 比較自己與另一 id 的 owner → 用不同型別示範 resolver 所有權檢查 |
| `api-authorization` | 辨識 request/response 欄位層級的過度信任 | JSON 可加入 UI 未顯示欄位；debug 回敏感欄位 | 依賴前端隱藏欄位 | request allowlist、response serializer 與角色欄位政策 | profile API 傳 displayName / 加入 isStaff 生效 / server 直接套整個 body | Mass assignment 修補？ / 明確允許可修改欄位 / 把欄位改名 | UI 沒顯示哪些 server 欄位？ → 自行檢查 JSON request/response → 最小增加一個敏感欄位或 debug 參數 → 用不同 model 示範 allowlist |
| `file-processing` | 檢查檔案內容與解壓路徑在後續處理中的安全性 | magic bytes 與副檔名不一致；archive entry 含 `../` | 驗證上傳完成就忽略後續處理 | 在每個處理階段重新驗證內容與解析後路徑 | ZIP entry `../public/x` / 解壓寫出根目錄 / entry 名稱未正規化 | Zip Slip 防護？ / 解析後路徑必須位於目標根目錄 / 只檢查 zip 檔名 | 哪個 archive entry 會成為輸出路徑？ → 比較原字串與解析路徑 → 指向 entry 名稱或 magic bytes → 用不同根目錄示範 startsWith 邊界 |
| `template-injection` | 區分資料變數與使用者控制模板語法 | `{{7*7}}` 被計算；helper 可呼叫；denylist 可繞 | 把 SSTI 當一般 XSS | 不讓使用者控制模板，僅傳純資料到固定模板 | 郵件標題接受 `{{2+2}}` / 結果顯示 4 / server 解析了輸入模板 | SSTI 安全設計？ / 固定模板加資料變數 / 黑名單危險字 | 輸入被顯示還是被計算？ → 先用無害算式辨識模板引擎 → 找公開 helper 與資料邊界 → 用不同算式示範偵測而非本題 escape |
| `advanced-chain` | 將資訊洩漏、身份缺陷與 API/SSRF 串成可驗證的最小攻擊鏈 | 第一個問題只洩漏線索；後續 endpoint 需要前一步資料 | 同時亂試多種漏洞 | 每一步記錄輸入、輸出、取得的新能力與下一個假設 | config 洩漏 internal URL / fetch 功能接受該 URL / 兩個低風險問題串接 | 攻擊鏈筆記最重要？ / 每一步新增了什麼能力 / 只記最後 payload | 目前掌握的能力和缺少的能力是什麼？ → 把每一步寫成輸入→輸出 → 找哪個輸出能成為下一步輸入 → 用不同 token→API 範例示範兩步鏈 |

## Appendix B: Exact assessed variant matrix

Every row defines the keys consumed by its lab handler. Probe B must use the B path, method, parameter, header, cookie and target shown here.

| challenge | Variant A | Variant B |
|---|---|---|
| `robots-map` | `hiddenPath=/hidden-map`, `pageTitle=Hidden Map`, `clueLabel=Disallow` | `hiddenPath=/staff-archive`, `pageTitle=Staff Archive`, `clueLabel=Restricted index` |
| `network-header` | `entryPath=/`, `headerName=x-flag`, `pageTitle=Header Check` | `entryPath=/status`, `headerName=x-lab-result`, `pageTitle=Service Status` |
| `method-gate` | `method=PUT`, `targetPath=/gate`, `pageTitle=Method Gate` | `method=PATCH`, `targetPath=/vault`, `pageTitle=Vault Update` |
| `signed-session` | `cookieName=session`, `claim=user`, `target=admin`, `pageTitle=Session Portal` | `cookieName=identity`, `claim=tier`, `target=operator`, `pageTitle=Identity Console` |
| `reset-logic` | `field=user`, `target=admin`, `pageTitle=Reset Account` | `field=account`, `target=supervisor`, `pageTitle=Recovery Desk` |
| `sqli-union` | `parameter=q`, `columnCount=2`, `secretSource=secret` | `parameter=term`, `columnCount=3`, `secretSource=vault_note` |
| `stored-xss` | `field=comment`, `submitPath=/`, `marker=onerror` | `field=bio`, `submitPath=/profile`, `marker=onload` |
| `profile-idor` | `parameter=id`, `ownId=2`, `targetId=1` | `parameter=user`, `ownId=41`, `targetId=42` |
| `upload-filter` | `field=filename`, `blocked=.php`, `accepted=shell.php.txt` | `field=uploadName`, `blocked=.phtml`, `accepted=avatar.phtml.jpg` |
| `capstone-enum` | `hiddenPath=/capstone-start`, `headerName=x-lab-key`, `headerValue=open-sesame`, `cookieValue=learner-admin` | `hiddenPath=/ops-index`, `headerName=x-ops-code`, `headerValue=blue-door`, `cookieValue=reviewer-root` |
| `capstone-chain` | `searchParameter=q`, `targetId=7331`, `reportPath=/report` | `searchParameter=term`, `targetId=8422`, `reportPath=/case` |
| `jwt-alg-none` | `cookieName=token`, `claim=role`, `target=admin` | `cookieName=access`, `claim=tier`, `target=root` |
| `csrf-token-reuse` | `tokenField=csrf`, `tokenValue=static-token`, `actionField=action`, `targetAction=promote` | `tokenField=requestToken`, `tokenValue=reused-2026`, `actionField=operation`, `targetAction=enable-admin` |
| `ssrf-redirect-bypass` | `safeHost=safe.example`, `redirectParam=next`, `internalTarget=http://127.0.0.1/metadata/flag` | `safeHost=cdn.example`, `redirectParam=destination`, `internalTarget=http://localhost/private/flag` |
| `graphql-bola` | `objectName=report`, `ownId=200`, `targetId=201` | `objectName=ticket`, `ownId=610`, `targetId=611` |
| `api-field-level` | `endpoint=/api/account`, `debugParam=debug`, `secretField=privateFlag` | `endpoint=/api/profile`, `debugParam=includeInternal`, `secretField=internalFlag` |
| `zip-slip` | `parameter=entry`, `safeEntry=docs/readme.txt`, `targetEntry=../public/flag.txt` | `parameter=file`, `safeEntry=images/logo.png`, `targetEntry=../../exports/flag.txt` |
| `ssti-sandbox-escape` | `parameter=tpl`, `helper=readSecret`, `pageTitle=Template Preview` | `parameter=template`, `helper=loadPrivate`, `pageTitle=Mail Renderer` |
| `chain-file-ssrf` | `configPath=/config.txt`, `fetchPath=/fetch`, `parameter=url`, `internalTarget=internal://flag` | `configPath=/settings.ini`, `fetchPath=/preview`, `parameter=source`, `internalTarget=service://secret` |

## Phase 1 completion review

- [ ] 36 題分類計數為 17／17／2。
- [ ] 17 個方法內容全部通過 completeness test。
- [ ] independent/capstone 的 solution 或 hints 不進入 client bundle。
- [ ] 19 個 assessed challenge 的 A/B probes 都可解，且錯配 probe 不會通過。
- [ ] guided Flag 加三欄反思只產生 `guided_completed`。
- [ ] Checkpoint pass 才產生 `independent_passed`。
- [ ] Checkpoint 所有 Tutor/hint route 由伺服器回 423。
- [ ] 補強後不會拿到已看過解析的 variant。
- [ ] AI 關閉時可以完成整個 F1 驗收腳本。
- [ ] 全域 lint、typecheck、test、build、audit、Docker build 全部通過。
