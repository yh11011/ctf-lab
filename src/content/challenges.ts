import type { Challenge } from "./types";

type ChallengeSeed = Omit<
  Challenge,
  | "track"
  | "recommendedOrder"
  | "estimatedMinutes"
  | "concepts"
  | "tools"
  | "reviewAfterSolved"
  | "proficiency"
  | "pathStage"
  | "methodology"
  | "successCriteria"
> &
  Partial<Pick<Challenge, "concepts" | "tools" | "reviewAfterSolved" | "prerequisites">>;

type V2ChallengeSeed = Omit<Challenge, "proficiency" | "pathStage" | "methodology" | "successCriteria">;

const foundationChallenges: ChallengeSeed[] = [
  {
    slug: "welcome-flag",
    lessonSlug: "ctf-basics",
    title: "第一個 Flag",
    difficulty: "Warmup",
    objective: "找到頁面上藏起來的 flag。",
    steps: ["啟動靶場。", "觀察頁面文字與 HTML source。", "提交 WHITEHAT{...} 格式的 flag。"],
    hints: ["CTF 常把線索藏在註解。", "瀏覽器的 View Source 比畫面更完整。", "搜尋 WHITEHAT。"],
    explanation: "這題練習最基本的觀察：畫面上沒有，不代表回應中沒有。"
  },
  {
    slug: "robots-map",
    lessonSlug: "ctf-basics",
    title: "Robots Map",
    difficulty: "Warmup",
    objective: "從 robots.txt 找到被提示的路徑。",
    steps: ["打開 /robots.txt。", "找到不該被索引的路徑。", "進入該路徑取得 flag。"],
    hints: ["robots.txt 是公開檔案。", "Disallow 不是存取控制。", "直接拜訪被列出的路徑。"],
    explanation: "robots.txt 只能提示搜尋引擎，不是安全邊界。"
  },
  {
    slug: "source-diving",
    lessonSlug: "http-devtools",
    title: "Source Diving",
    difficulty: "Warmup",
    objective: "從前端 JavaScript 註解找到下一步。",
    steps: ["開啟 DevTools。", "查看 Sources 或頁面 script。", "依照提示拜訪隱藏 endpoint。"],
    hints: ["前端程式碼會交給使用者。", "搜尋 endpoint、debug、flag。", "留意 /api/ 開頭的路徑。"],
    explanation: "不要把秘密放在前端；所有下載到瀏覽器的內容都可被閱讀。"
  },
  {
    slug: "network-header",
    lessonSlug: "http-devtools",
    title: "Network Header",
    difficulty: "Easy",
    objective: "從 response header 找到 flag。",
    steps: ["開啟 Network 面板。", "重新整理頁面。", "查看 document request 的 response headers。"],
    hints: ["不是所有資訊都在 body。", "點第一個 document request。", "找 X-Flag 類似欄位。"],
    explanation: "HTTP headers 是除 HTML 以外的重要觀察面。"
  },
  {
    slug: "agent-check",
    lessonSlug: "headers-methods",
    title: "Agent Check",
    difficulty: "Easy",
    objective: "用指定 User-Agent 取得 flag。",
    steps: ["觀察頁面要求的 agent。", "用 curl 或 DevTools 修改 User-Agent。", "重送請求。"],
    hints: ["User-Agent 是可控 header。", "curl -A 可以指定。", "設定為 WhiteHatBrowser。"],
    explanation: "伺服器不應信任 User-Agent 作為真正權限。"
  },
  {
    slug: "method-gate",
    lessonSlug: "headers-methods",
    title: "Method Gate",
    difficulty: "Easy",
    objective: "使用正確 HTTP method 打開 gate。",
    steps: ["觀察允許的 method 提示。", "送出非 GET 請求。", "讀取回應中的 flag。"],
    hints: ["HTML form 不是唯一送請求方式。", "curl -X PUT 可以改 method。", "試試 PUT /gate。"],
    explanation: "HTTP method 是協定的一部分，也能被工具直接控制。"
  },
  {
    slug: "cookie-admin",
    lessonSlug: "cookies-sessions",
    title: "Cookie Admin",
    difficulty: "Easy",
    objective: "理解為什麼不能把權限直接放在可修改 cookie。",
    steps: ["查看 cookie。", "修改 role 值。", "重新整理頁面。"],
    hints: ["Application 面板能改 cookie。", "role=user 很可疑。", "改成 admin。"],
    explanation: "client-side cookie 可被使用者修改，權限應在伺服器端驗證。"
  },
  {
    slug: "signed-session",
    lessonSlug: "cookies-sessions",
    title: "Signed Session?",
    difficulty: "Medium",
    objective: "找出假簽章 session 的弱點。",
    steps: ["觀察 session cookie 格式。", "解碼 base64 JSON。", "修改 user 並移除弱簽章假設。"],
    hints: ["點號分隔常代表 payload.signature。", "payload 可能只是 base64url。", "這題的 server 只檢查 payload，不檢查簽章。"],
    explanation: "自己設計 session 格式很容易漏檢；應使用成熟 session 機制。"
  },
  {
    slug: "default-login",
    lessonSlug: "auth-logic",
    title: "Default Login",
    difficulty: "Easy",
    objective: "利用題目提示找到預設帳密。",
    steps: ["讀登入頁提示。", "嘗試常見預設帳號。", "登入取得 flag。"],
    hints: ["admin 是常見預設帳號。", "密碼可能也在提示語裡。", "試 admin / changeme。"],
    explanation: "預設帳密是實務中仍常見的風險。"
  },
  {
    slug: "reset-logic",
    lessonSlug: "auth-logic",
    title: "Reset Logic",
    difficulty: "Medium",
    objective: "找出重設流程缺少驗證的問題。",
    steps: ["觀察 reset 表單欄位。", "修改 target 使用者。", "使用回傳 token 取 flag。"],
    hints: ["hidden input 也能改。", "流程只檢查 token 是否存在。", "把 user 改成 admin。"],
    explanation: "流程中的每一步都要重新驗證使用者與資源關係。"
  },
  {
    slug: "sqli-login",
    lessonSlug: "sqli",
    title: "SQLi Login",
    difficulty: "Easy",
    objective: "用布林條件繞過登入查詢。",
    steps: ["在 username 輸入單引號觀察錯誤。", "加入 OR 條件。", "登入後取得 flag。"],
    hints: ["查詢可能是 WHERE username='...' AND password='...'。", "' OR '1'='1 會改變條件。", "注意註解掉後半段。"],
    explanation: "字串拼接 SQL 會讓使用者輸入改變查詢語意。"
  },
  {
    slug: "sqli-union",
    lessonSlug: "sqli",
    title: "SQLi Union",
    difficulty: "Medium",
    objective: "用 UNION 類型思維抽出 hidden row。",
    steps: ["觀察 search 參數。", "嘗試讓查詢回傳額外資料。", "找出 flag row。"],
    hints: ["搜尋 q 參數。", "結果欄位有兩欄。", "UNION SELECT 'flag', secret。"],
    explanation: "UNION 題型練習欄位數、資料來源和輸出位置。"
  },
  {
    slug: "reflected-xss",
    lessonSlug: "xss",
    title: "Reflected XSS",
    difficulty: "Easy",
    objective: "讓頁面反射指定 HTML 片段並顯示 flag。",
    steps: ["在 name 參數輸入測試字串。", "確認字串未被 escape。", "輸入指定 payload 觸發 flag。"],
    hints: ["先輸入 <b>test</b>。", "如果變粗，代表 HTML 被解析。", "payload 用 <script>alert(1)</script>。"],
    explanation: "反射型 XSS 來自立即把請求輸入輸出成 HTML。"
  },
  {
    slug: "stored-xss",
    lessonSlug: "xss",
    title: "Stored XSS",
    difficulty: "Medium",
    objective: "把 payload 存入留言板並觸發檢查。",
    steps: ["新增留言。", "觀察留言是否保留 HTML。", "提交含 onerror 的 payload。"],
    hints: ["留言會被存在靶場記憶體。", "img onerror 是常見測試。", "使用 <img src=x onerror=alert(1)>。"],
    explanation: "儲存型 XSS 會影響後續讀取該資料的人。"
  },
  {
    slug: "invoice-idor",
    lessonSlug: "idor",
    title: "Invoice IDOR",
    difficulty: "Easy",
    objective: "修改 invoice id 讀取 admin 發票。",
    steps: ["查看自己的 invoice。", "修改 URL 中的 id。", "找到 admin invoice 的 flag。"],
    hints: ["自己的 id 是 1001。", "試附近數字。", "1002 屬於 admin。"],
    explanation: "只靠不可猜 id 或前端隱藏是不夠的，後端必須驗證擁有者。"
  },
  {
    slug: "profile-idor",
    lessonSlug: "idor",
    title: "Profile IDOR",
    difficulty: "Medium",
    objective: "修改 API id 讀取另一位使用者 profile。",
    steps: ["查看 Network 中的 profile API。", "修改 id 參數。", "找到 admin note。"],
    hints: ["前端可能只顯示自己的資料。", "API URL 裡有 user id。", "試 /api/profile?id=1。"],
    explanation: "IDOR 不只在頁面 URL，也常出現在 API 參數。"
  },
  {
    slug: "path-traversal",
    lessonSlug: "files-paths",
    title: "Path Traversal",
    difficulty: "Easy",
    objective: "用 ../ 讀取允許目錄外的 flag 檔。",
    steps: ["觀察 file 參數。", "嘗試讀取不同檔案。", "用 ../ 找到 /flag.txt。"],
    hints: ["file=readme.txt 是起點。", "../ 代表上一層。", "試 file=../flag.txt。"],
    explanation: "檔案路徑輸入必須正規化並限制在白名單目錄。"
  },
  {
    slug: "upload-filter",
    lessonSlug: "files-paths",
    title: "Upload Filter",
    difficulty: "Medium",
    objective: "繞過只看副檔名的上傳檢查。",
    steps: ["讀上傳規則。", "觀察 server 檢查方式。", "提交符合題目條件的檔名與內容。"],
    hints: ["題目只擋 .php。", "雙副檔名常造成誤判。", "上傳 shell.php.txt。"],
    explanation: "檔案安全不能只看副檔名，還要限制用途、存放位置與執行權限。"
  },
  {
    slug: "capstone-enum",
    lessonSlug: "mini-ctf",
    title: "Capstone Enum",
    difficulty: "Medium",
    objective: "串聯 robots、header 與 cookie 取得 flag。",
    steps: ["先枚舉公開路徑。", "找到需要特殊 header 的 endpoint。", "設定 cookie 取得 flag。"],
    hints: ["從 /robots.txt 開始。", "endpoint 會要求 X-Lab-Key。", "cookie role=learner-admin。"],
    explanation: "綜合題重點是系統化枚舉，而不是一次猜中 payload。"
  },
  {
    slug: "capstone-chain",
    lessonSlug: "mini-ctf",
    title: "Capstone Chain",
    difficulty: "Medium",
    objective: "用 SQLi 找 id，再用 IDOR 讀取 final flag。",
    steps: ["在 search 找到 admin id。", "把 id 套到 report API。", "讀取 final flag。"],
    hints: ["搜尋框可能有 SQLi。", "admin id 不是 1。", "找到 id 後拜訪 /report?id=...。"],
    explanation: "真實攻擊常是多個低風險問題串成高影響路徑。"
  }
];

const v2Challenges: V2ChallengeSeed[] = [
  {
    slug: "jwt-claim-tamper",
    lessonSlug: "jwt-auth",
    track: "web-v2",
    recommendedOrder: 21,
    title: "JWT Claim Tamper",
    difficulty: "Easy",
    estimatedMinutes: 25,
    concepts: ["JWT", "base64url", "role claim"],
    prerequisites: ["capstone-chain"],
    tools: ["Browser DevTools", "JWT debugger"],
    objective: "解碼 JWT，修改 role claim，理解編碼不等於簽章驗證。",
    steps: ["啟動靶場。", "查看 token cookie。", "解碼 payload 並把 role 改成 admin。"],
    hints: ["JWT 有 header.payload.signature 三段。", "payload 通常是 base64url JSON。", "這題刻意沒有驗證簽章。"],
    explanation: "JWT payload 可被任何人讀取與重編碼；安全性來自正確簽章驗證與固定演算法。",
    reviewAfterSolved: ["正式系統應拒絕未驗證或被竄改的 token。", "role/scope claim 必須來自可信簽章。"]
  },
  {
    slug: "jwt-alg-none",
    lessonSlug: "jwt-auth",
    track: "web-v2",
    recommendedOrder: 22,
    title: "JWT alg none",
    difficulty: "Medium",
    estimatedMinutes: 35,
    concepts: ["JWT", "alg none", "algorithm confusion"],
    prerequisites: ["jwt-claim-tamper"],
    tools: ["Browser DevTools", "JWT debugger"],
    objective: "把 token header 改成 alg none，觀察錯誤驗證流程。",
    steps: ["解碼 token header。", "把 alg 改成 none。", "移除 signature 並帶上 admin payload。"],
    hints: ["Header 也只是 base64url JSON。", "none 代表不簽章。", "這題 server 錯誤接受 none。"],
    explanation: "JWT 驗證必須指定允許演算法，不能信任 token 自己宣告的 alg。",
    reviewAfterSolved: ["固定允許演算法。", "拒絕 none 與非預期 key type。"]
  },
  {
    slug: "csrf-dangerous-get",
    lessonSlug: "csrf-flows",
    track: "web-v2",
    recommendedOrder: 23,
    title: "Dangerous GET",
    difficulty: "Easy",
    estimatedMinutes: 25,
    concepts: ["CSRF", "state change", "GET safety"],
    prerequisites: ["jwt-alg-none"],
    tools: ["Browser", "DevTools"],
    objective: "找到會改變狀態的 GET endpoint，理解為什麼它容易被跨站觸發。",
    steps: ["查看帳號頁連結。", "找到 transfer endpoint。", "用 GET 觸發狀態改變並取得 flag。"],
    hints: ["GET 不應造成敏感狀態改變。", "找 /transfer?to=...。", "to=attacker 會完成題目。"],
    explanation: "瀏覽器可被第三方頁面誘導載入 GET URL，因此敏感動作應使用 token 保護的非 GET 請求。",
    reviewAfterSolved: ["狀態改變不用 GET。", "使用 CSRF token 與 SameSite cookie。"]
  },
  {
    slug: "csrf-token-reuse",
    lessonSlug: "csrf-flows",
    track: "web-v2",
    recommendedOrder: 24,
    title: "Reusable CSRF Token",
    difficulty: "Medium",
    estimatedMinutes: 35,
    concepts: ["CSRF token", "token reuse", "origin checks"],
    prerequisites: ["csrf-dangerous-get"],
    tools: ["DevTools Network", "curl"],
    objective: "重放可重複使用的 CSRF token，理解 token 生命週期。",
    steps: ["從表單中擷取 csrf 值。", "重送相同 token。", "改變 action 參數取得 flag。"],
    hints: ["hidden input 可以被讀到。", "token 若不綁 session/action 會被濫用。", "action=promote 是目標。"],
    explanation: "CSRF token 應綁定 session、意圖和有效時間，敏感操作也可檢查 Origin/Referer。",
    reviewAfterSolved: ["Token 不應全站共用。", "敏感操作要驗證使用者意圖。"]
  },
  {
    slug: "ssrf-local-metadata",
    lessonSlug: "ssrf-mock",
    track: "web-v2",
    recommendedOrder: 25,
    title: "Local Metadata",
    difficulty: "Easy",
    estimatedMinutes: 30,
    concepts: ["SSRF", "localhost", "metadata"],
    prerequisites: ["csrf-token-reuse"],
    tools: ["Browser", "curl"],
    objective: "利用 URL fetch 功能讀取 mock metadata endpoint。",
    steps: ["觀察 fetch?url= 參數。", "嘗試 localhost 目標。", "讀取 /metadata/flag。"],
    hints: ["server 代你送請求。", "內部服務常在 localhost。", "試 http://127.0.0.1/metadata/flag。"],
    explanation: "SSRF 讓攻擊者借用伺服器網路位置讀取內部資源；防護應限制目標 allowlist。",
    reviewAfterSolved: ["封鎖 loopback/private IP。", "使用明確 allowlist，不接受任意 URL。"]
  },
  {
    slug: "ssrf-redirect-bypass",
    lessonSlug: "ssrf-mock",
    track: "web-v2",
    recommendedOrder: 26,
    title: "Redirect Bypass",
    difficulty: "Medium",
    estimatedMinutes: 40,
    concepts: ["SSRF", "redirect", "allowlist bypass"],
    prerequisites: ["ssrf-local-metadata"],
    tools: ["Browser", "DevTools Network"],
    objective: "利用允許網域的 redirect 觸達內部 mock endpoint。",
    steps: ["找到允許的 safe.example redirect。", "讓 redirect 指向 metadata。", "讀取 flag。"],
    hints: ["只檢查第一個 URL 不夠。", "redirect 目標也要驗證。", "next=http://127.0.0.1/metadata/flag。"],
    explanation: "SSRF 防護必須驗證每次 redirect 後的最終目標，而不是只檢查初始 URL。",
    reviewAfterSolved: ["禁止或重新驗證 redirect。", "解析 DNS 和 IP 後再判斷網段。"]
  },
  {
    slug: "graphql-introspection",
    lessonSlug: "graphql-api",
    track: "web-v2",
    recommendedOrder: 27,
    title: "GraphQL Introspection",
    difficulty: "Easy",
    estimatedMinutes: 30,
    concepts: ["GraphQL", "introspection", "schema discovery"],
    prerequisites: ["ssrf-redirect-bypass"],
    tools: ["DevTools Network", "curl"],
    objective: "用 introspection 找到隱藏欄位 secretNote。",
    steps: ["觀察 /graphql POST body。", "送出 introspection query。", "查詢 secretNote。"],
    hints: ["GraphQL body 通常有 query 字串。", "__schema 可列出型別。", "secretNote 會回傳 flag。"],
    explanation: "Introspection 在內部工具很方便，但公開 API 仍必須對 resolver 做授權。",
    reviewAfterSolved: ["不要只靠隱藏 schema 防護。", "Resolver 要做欄位授權。"]
  },
  {
    slug: "graphql-bola",
    lessonSlug: "graphql-api",
    track: "web-v2",
    recommendedOrder: 28,
    title: "GraphQL BOLA",
    difficulty: "Medium",
    estimatedMinutes: 40,
    concepts: ["GraphQL", "BOLA", "resolver authorization"],
    prerequisites: ["graphql-introspection"],
    tools: ["DevTools Network", "curl"],
    objective: "修改 GraphQL 變數 id，讀取不屬於自己的 report。",
    steps: ["查看 report query。", "修改 variables.id。", "讀取 admin report。"],
    hints: ["GraphQL 參數常放在 variables。", "自己的 report id 是 200。", "admin report id 是 201。"],
    explanation: "GraphQL resolver 必須檢查物件擁有者，不能只依賴前端傳入自己的 id。",
    reviewAfterSolved: ["每個 resolver 檢查授權。", "不要把 BOLA 檢查留給前端。"]
  },
  {
    slug: "api-mass-assignment",
    lessonSlug: "api-authorization",
    track: "web-v2",
    recommendedOrder: 29,
    title: "Mass Assignment",
    difficulty: "Easy",
    estimatedMinutes: 30,
    concepts: ["mass assignment", "JSON API", "field allowlist"],
    prerequisites: ["graphql-bola"],
    tools: ["DevTools Network", "curl"],
    objective: "在 JSON body 加入 isAdmin 欄位，觀察後端錯誤套用所有欄位。",
    steps: ["送出 profile update。", "加入 isAdmin=true。", "重新讀取 profile 取得 flag。"],
    hints: ["前端沒顯示的欄位也能送。", "JSON body 可自行加欄位。", "isAdmin 是敏感欄位。"],
    explanation: "Mass assignment 來自直接把 request body 全部套到資料模型；應使用欄位 allowlist。",
    reviewAfterSolved: ["使用 DTO/allowlist。", "敏感欄位只能由可信流程修改。"]
  },
  {
    slug: "api-field-level",
    lessonSlug: "api-authorization",
    track: "web-v2",
    recommendedOrder: 30,
    title: "Field-Level Auth",
    difficulty: "Medium",
    estimatedMinutes: 35,
    concepts: ["field authorization", "API response", "overexposure"],
    prerequisites: ["api-mass-assignment"],
    tools: ["DevTools Network"],
    objective: "透過 debug 參數讓 API 回傳原本不該暴露的欄位。",
    steps: ["查看 /api/account response。", "加入 debug=true。", "找到 privateFlag 欄位。"],
    hints: ["過度回傳資料也是漏洞。", "debug 模式不應公開。", "privateFlag 是目標欄位。"],
    explanation: "API 回應要依角色過濾欄位；不要把敏感欄位交給前端再隱藏。",
    reviewAfterSolved: ["Response 也要做授權。", "移除公開環境 debug 參數。"]
  },
  {
    slug: "file-magic-bytes",
    lessonSlug: "file-processing",
    track: "web-v2",
    recommendedOrder: 31,
    title: "Magic Bytes",
    difficulty: "Easy",
    estimatedMinutes: 30,
    concepts: ["magic bytes", "MIME", "upload validation"],
    prerequisites: ["api-field-level"],
    tools: ["Browser", "hex viewer"],
    objective: "用正確 magic bytes 通過弱檔案檢查。",
    steps: ["閱讀上傳規則。", "提交 content 開頭 PNG magic bytes。", "取得 flag。"],
    hints: ["PNG 開頭是 89 50 4E 47。", "題目用文字模擬 hex。", "content=89504e47 即可通過。"],
    explanation: "檔案驗證應綜合內容、用途、存放位置與後續處理，不只看副檔名或 MIME。",
    reviewAfterSolved: ["不要信任 client MIME。", "上傳檔案放在不可執行位置。"]
  },
  {
    slug: "zip-slip",
    lessonSlug: "file-processing",
    track: "web-v2",
    recommendedOrder: 32,
    title: "ZIP Slip",
    difficulty: "Medium",
    estimatedMinutes: 40,
    concepts: ["zip slip", "path normalization", "archive extraction"],
    prerequisites: ["file-magic-bytes"],
    tools: ["Browser"],
    objective: "用壓縮檔 entry 路徑穿越寫到目標位置。",
    steps: ["觀察 entry 參數。", "提交含 ../ 的檔名。", "覆寫 flag target。"],
    hints: ["解壓時每個 entry 都要檢查。", "../ 會跳出目錄。", "entry=../public/flag.txt。"],
    explanation: "ZIP slip 來自解壓縮時信任 archive 內的檔名；防護要正規化並限制根目錄。",
    reviewAfterSolved: ["解壓前驗證 canonical path。", "拒絕絕對路徑與 traversal。"]
  },
  {
    slug: "ssti-detect",
    lessonSlug: "template-injection",
    track: "web-v2",
    recommendedOrder: 33,
    title: "SSTI Detect",
    difficulty: "Easy",
    estimatedMinutes: 30,
    concepts: ["SSTI", "template expression", "render context"],
    prerequisites: ["zip-slip"],
    tools: ["Browser"],
    objective: "用簡單算式證明輸入被當成模板執行。",
    steps: ["在 name 輸入普通字串。", "輸入 {{7*7}}。", "看到 49 後取得 flag。"],
    hints: ["模板引擎會計算表達式。", "{{7*7}} 是常見探測。", "結果若是 49 就命中。"],
    explanation: "SSTI 的核心是使用者控制模板本身，而不是只控制模板變數。",
    reviewAfterSolved: ["只把使用者資料當變數。", "不要動態組模板字串。"]
  },
  {
    slug: "ssti-sandbox-escape",
    lessonSlug: "template-injection",
    track: "web-v2",
    recommendedOrder: 34,
    title: "Sandbox Escape Mock",
    difficulty: "Medium",
    estimatedMinutes: 45,
    concepts: ["SSTI", "sandbox", "denylist bypass"],
    prerequisites: ["ssti-detect"],
    tools: ["Browser"],
    objective: "繞過只擋 keyword 的弱 sandbox，讀取 mock secret。",
    steps: ["測試模板運算。", "觀察被擋的 keyword。", "使用 allowed helper 讀取 secret。"],
    hints: ["Denylist 很脆弱。", "helper 名稱在頁面註解。", "使用 {{readSecret()}}。"],
    explanation: "模板沙箱不能靠關鍵字 denylist；安全設計應避免使用者控制模板。",
    reviewAfterSolved: ["避免 expose 危險 helper。", "使用 allowlist 與隔離執行環境。"]
  },
  {
    slug: "chain-token-api",
    lessonSlug: "advanced-chain",
    track: "web-v2",
    recommendedOrder: 35,
    title: "Token to API Chain",
    difficulty: "Medium",
    estimatedMinutes: 45,
    concepts: ["attack chain", "JWT", "BOLA"],
    prerequisites: ["ssti-sandbox-escape"],
    tools: ["DevTools", "curl"],
    objective: "先取得 admin token，再用 API id 越權讀取 flag。",
    steps: ["修改 token role。", "查看 reports API。", "用 admin id 讀取 final report。"],
    hints: ["第一步像 JWT Claim Tamper。", "reports id 有規律。", "id=9001 是 final report。"],
    explanation: "低風險 token 驗證缺陷加上 API 越權，會形成完整資料外洩鏈。",
    reviewAfterSolved: ["每一層都要防護。", "不要假設前一步一定安全。"]
  },
  {
    slug: "chain-file-ssrf",
    lessonSlug: "advanced-chain",
    track: "web-v2",
    recommendedOrder: 36,
    title: "File to SSRF Chain",
    difficulty: "Medium",
    estimatedMinutes: 50,
    concepts: ["attack chain", "file clues", "SSRF"],
    prerequisites: ["chain-token-api"],
    tools: ["Browser", "DevTools"],
    objective: "從檔案線索找到內部 endpoint，再用 SSRF mock 讀取 flag。",
    steps: ["讀取公開設定檔。", "找到 internal host。", "交給 fetcher 讀取 internal flag。"],
    hints: ["先看 /config.txt。", "設定檔會透露 internal URL。", "fetch?url=internal://flag。"],
    explanation: "攻擊鏈常從資訊洩漏開始，再串到可代發請求的功能。",
    reviewAfterSolved: ["設定檔不要公開敏感內網資訊。", "Fetcher 必須限制 protocol 和目的地。"]
  }
];

const baseChallenges = [
  ...foundationChallenges.map((challenge, index) => ({
    track: "web-foundations" as const,
    recommendedOrder: index + 1,
    estimatedMinutes: challenge.difficulty === "Medium" ? 35 : 25,
    concepts: challenge.concepts ?? [challenge.lessonSlug],
    tools: challenge.tools ?? ["Browser", "DevTools"],
    reviewAfterSolved: challenge.reviewAfterSolved ?? [challenge.explanation],
    ...challenge
  })),
  ...v2Challenges
];

export const challenges: Challenge[] = baseChallenges.map((challenge) => ({
  ...challenge,
  proficiency: proficiencyForOrder(challenge.recommendedOrder),
  pathStage: stageForOrder(challenge.recommendedOrder),
  methodology: methodologyForChallenge(challenge),
  successCriteria: successCriteriaForChallenge(challenge)
}));

function proficiencyForOrder(order: number): Challenge["proficiency"] {
  if (order <= 8) return "Beginner";
  if (order <= 20) return "Intermediate";
  if (order <= 30) return "Advanced";
  return "Expert";
}

function stageForOrder(order: number) {
  if (order <= 8) return "入門觀察與請求控制";
  if (order <= 20) return "核心 Web 漏洞利用";
  if (order <= 30) return "現代 API 與身份安全";
  return "進階檔案、模板與攻擊鏈";
}

function methodologyForChallenge(challenge: (typeof baseChallenges)[number]) {
  return [
    `Recon: 先列出 ${challenge.tools.join("、")} 能觀察到的入口、參數、header、cookie 與回應位置。`,
    `Exploit: 只針對題目目標修改最小必要輸入，驗證 ${challenge.concepts.slice(0, 2).join("、")} 假設。`,
    "Verify: 取得 WHITEHAT{...} 後提交平台，確認不是只看到提示或假陽性。",
    `Remediate: 解完後回看 ${challenge.explanation}`
  ];
}

function successCriteriaForChallenge(challenge: (typeof baseChallenges)[number]) {
  return [
    "能說明 flag 藏在哪個攻擊面或資料流中。",
    "能重現最小請求或最短操作路徑，不依賴亂猜。",
    `能把漏洞歸類到 ${challenge.concepts.join("、")}，並說出一個實務防護。`
  ];
}
