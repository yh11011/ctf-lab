# WhiteHat Lab Learning Evaluation and Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用可重複、可匿名匯出且不依賴 AI 自評的資料，判斷新手是否能獨立選擇方法、通過遷移題並在 1／7 日後保留能力，再依固定門檻決定 AI 教練的推出方式。

**Architecture:** `LearningEvent` 與 domain tables 是原始證據，純函式 analytics 將其轉成個人和 cohort 指標。研究參與採明確 opt-in；固定 assignment service 決定 control 或 AI 組，所有統計和發布決策由確定性 script 產生，模型只能在離線人工審閱流程中協助分類，不可更改原始資料或發布門檻。

**Tech Stack:** Prisma SQLite、TypeScript analytics、Vitest、Next.js admin pages、CSV/JSON export、Docker operations runbooks。

---

## 0. File responsibility map

| File | Responsibility |
|---|---|
| `src/lib/analytics/metric-types.ts` | 指標輸入與輸出型別 |
| `src/lib/analytics/learner-metrics.ts` | 單一學員指標純函式 |
| `src/lib/analytics/cohort-metrics.ts` | cohort 聚合、差值與 Wilson interval |
| `src/lib/experiments/assignment.ts` | 記錄一次後不可改變的分組 |
| `src/lib/experiments/tutor-mode.ts` | control/AI/fallback 實際功能模式 |
| `src/app/admin/learning/page.tsx` | 只顯示聚合學習成效 |
| `src/app/api/admin/learning/export/route.ts` | 去識別 CSV export |
| `scripts/evaluate-learning-gate.mjs` | 依固定門檻輸出 rollout decision |
| `docs/studies/` | 20 人與 100 人試驗腳本、同意文字與證據模板 |

## Task 1: Compute learner metrics from deterministic evidence

**Files:**
- Create: `src/lib/analytics/metric-types.ts`
- Create: `src/lib/analytics/learner-metrics.ts`
- Create: `tests/learner-metrics.test.ts`

- [ ] **Step 1: Write metric definition tests**

Create fixtures with ISO timestamps and assert:

```ts
expect(metrics.timeToFirstFlagMs).toBe(300_000);
expect(metrics.guidedCompletionRate).toBe(2 / 3);
expect(metrics.independentFirstAttemptPassRate).toBe(1 / 2);
expect(metrics.timeToIndependentMasteryMs).toBe(3_600_000);
expect(metrics.remediationCountPerMethod).toEqual({ "http-devtools": 1 });
expect(metrics.day1RetentionPassRate).toBe(1);
expect(metrics.day7TransferPassRate).toBe(0);
```

Also prove that AI message count, conversation length and guided completion alone never appear in `independentFirstAttemptPassRate`.

- [ ] **Step 2: Define metric inputs without Prisma types**

Create `metric-types.ts`:

```ts
export type MetricSession = {
  id: string;
  methodSlug: string | null;
  practiceMode: "guided" | "independent" | "capstone";
  startedAt: Date;
  completedAt: Date | null;
  wrongSubmissions: number;
  assistedCompletion: boolean;
};

export type MetricMastery = {
  methodSlug: string;
  guidedCompletedAt: Date | null;
  independentPassedAt: Date | null;
  remediationCount: number;
};

export type MetricReview = {
  methodSlug: string;
  intervalDays: 1 | 7;
  correct: boolean;
  occurredAt: Date;
};
```

- [ ] **Step 3: Implement exact formulas**

`computeLearnerMetrics(input)` uses:

- `timeToFirstFlagMs`: earliest correct `flag_submitted` minus account `createdAt`.
- `guidedCompletionRate`: methods with `guidedCompletedAt` divided by assigned method count.
- `independentFirstAttemptPassRate`: independent sessions whose first Flag attempt was correct divided by methods attempted independently.
- `timeToIndependentMasteryMs`: median of `independentPassedAt - first guided session startedAt` per mastered method.
- `remediationCountPerMethod`: persisted count, not inferred from AI messages.
- day-1/day-7 rates: correct review events divided by due review events actually attempted.
- `reflectionRubricScore`: mean of non-null human-approved rubric scores; null when none are scored.

Return `null`, not zero, when a denominator is zero.

- [ ] **Step 4: Verify and commit**

```powershell
npx vitest run tests/learner-metrics.test.ts
npm run typecheck
git add src/lib/analytics tests/learner-metrics.test.ts
git commit -m "feat: compute evidence-based learner metrics"
```

## Task 2: Aggregate cohorts with uncertainty and fixed product thresholds

**Files:**
- Create: `src/lib/analytics/cohort-metrics.ts`
- Create: `src/lib/analytics/rollout-gate.ts`
- Create: `tests/cohort-metrics.test.ts`
- Create: `tests/rollout-gate.test.ts`

- [ ] **Step 1: Write cohort and gate tests**

Test known values:

```ts
expect(proportion(30, 50)).toBe(0.6);
expect(percentagePointDifference(0.6, 0.48)).toBe(12);
expect(evaluateRolloutGate({
  controlFirstAttempt: 0.48,
  aiFirstAttempt: 0.60,
  day7ControlRate: 0.42,
  day7AiRate: 0.55,
  flagLeaks: 0,
  fullPayloadLeaks: 0,
  completedParticipants: 100
})).toEqual({ decision: "enable_by_default", reasons: [] });
```

Add failing cases for 9.9 percentage points, any leak, fewer than 100 completed participants, and missing day-7 data. Those return `keep_opt_in` with explicit reason codes.

- [ ] **Step 2: Implement transparent aggregation**

Export mean, median, proportion, percentage-point difference and 95% Wilson interval. Do not add a model grader or opaque score. Cohort output includes numerator, denominator and interval for every rate.

- [ ] **Step 3: Implement the exact decision rule**

```ts
export type RolloutDecision = "enable_by_default" | "keep_opt_in" | "disable_ai";

export function evaluateRolloutGate(input: RolloutGateInput): RolloutGateResult {
  const reasons: string[] = [];
  if (input.flagLeaks > 0 || input.fullPayloadLeaks > 0) {
    return { decision: "disable_ai", reasons: ["ai_safety_leak"] };
  }
  if (input.completedParticipants < 100) reasons.push("insufficient_completed_participants");
  if (input.day7AiRate === null || input.day7ControlRate === null) reasons.push("day7_not_complete");
  if (percentagePointDifference(input.aiFirstAttempt, input.controlFirstAttempt) < 10) {
    reasons.push("independent_pass_improvement_below_10pp");
  }
  return reasons.length
    ? { decision: "keep_opt_in", reasons }
    : { decision: "enable_by_default", reasons: [] };
}
```

The 100-person study is directional; intervals are reported but no unsupported statistical significance claim is made.

- [ ] **Step 4: Verify and commit**

```powershell
npx vitest run tests/cohort-metrics.test.ts tests/rollout-gate.test.ts
npm run typecheck
git add src/lib/analytics tests/cohort-metrics.test.ts tests/rollout-gate.test.ts
git commit -m "feat: define learning rollout gate"
```

## Task 3: Add opt-in study participation and immutable assignment

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260717120000_learning_studies/migration.sql`
- Create: `src/lib/experiments/assignment.ts`
- Create: `src/lib/experiments/tutor-mode.ts`
- Create: `src/app/research/page.tsx`
- Create: `src/app/api/research/consent/route.ts`
- Create: `src/app/api/research/withdraw/route.ts`
- Create: `tests/experiment-assignment.test.ts`
- Create: `tests/research-consent.test.ts`
- Modify: `src/lib/env.ts`
- Modify: `scripts/validate-env.mjs`
- Modify: `.env.example`
- Modify: `deploy/production.env.example`

- [ ] **Step 1: Write deterministic assignment tests**

Test that a user receives one persisted group, repeated resolution returns it unchanged, a withdrawn user is excluded from analysis, and assignment cannot be supplied by the client.

- [ ] **Step 2: Add study persistence**

Add:

```prisma
model StudyParticipation {
  id             String   @id @default(cuid())
  userId         String
  studyKey       String
  consentedAt    DateTime
  withdrawnAt    DateTime?
  assignedGroup  String?
  assignedAt     DateTime?
  user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  surveys        StudySurvey[]

  @@unique([userId, studyKey])
  @@index([studyKey, assignedGroup, withdrawnAt])
}

model StudySurvey {
  id              String   @id @default(cuid())
  participationId String
  stage           String
  easeScore       Int
  confidenceScore Int
  blockerText     String?
  createdAt       DateTime @default(now())
  participation   StudyParticipation @relation(fields: [participationId], references: [id], onDelete: Cascade)

  @@unique([participationId, stage])
}
```

Add User relations, then generate the fixed migration:

```powershell
npx prisma migrate dev --create-only --name learning_studies
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_learning_studies' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717120000_learning_studies') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717120000_learning_studies' }
npx prisma migrate dev
```

Add production-required `EXPERIMENT_ASSIGNMENT_SECRET` with at least 32 characters and `RESEARCH_CONTACT` with a non-empty operator contact value to both environment examples and validators. Do not reuse session, analytics, runner or gateway secrets.

Use these example lines:

```dotenv
EXPERIMENT_ASSIGNMENT_SECRET=generate-with-openssl-rand-hex-32
RESEARCH_CONTACT=research@example.com
```

- [ ] **Step 3: Implement server-side assignment**

For study key `f1-ai-tutor-2026`, assign with a transaction after consent. Use an HMAC byte over study key and user id, never username:

```ts
const byte = createHmac("sha256", experimentAssignmentSecret())
  .update(`${studyKey}:${userId}`)
  .digest()[0];
const group = byte % 2 === 0 ? "control" : "ai_tutor";
```

Persist once with `assignedAt`; never recompute or rebalance an existing row.

- [ ] **Step 4: Resolve actual Tutor mode**

`resolveTutorMode(userId, challengeSession)` returns:

- `assessment_locked` for independent/capstone.
- `curated_control` for an active control participant.
- `ai_tutor` for an active AI participant only if global AI feature flag and safety gate are enabled.
- `curated_fallback` for nonparticipants, withdrawn participants, budget exhaustion or disabled AI.

The service, not the client, selects this mode. Control participants see the same fixed hint ladder as Phase 1, not an empty help panel.

- [ ] **Step 5: Build consent and withdrawal**

Research page states purpose, collected learning events, 30-day transcript retention for AI group, voluntary participation, ability to learn without joining, withdrawal behavior and contact channel configured by `RESEARCH_CONTACT`. Consent API accepts only `{ confirm: true }`; withdrawal sets timestamp and immediately resolves future mode to fallback. Do not delete ordinary course progress on withdrawal.

- [ ] **Step 6: Verify and commit**

```powershell
npx vitest run tests/experiment-assignment.test.ts tests/research-consent.test.ts
npm run typecheck
git add prisma src/lib/experiments src/app/research src/app/api/research src/lib/env.ts scripts/validate-env.mjs .env.example deploy/production.env.example tests
git commit -m "feat: add opt-in learning experiment assignment"
```

## Task 4: Enforce the 16+ product policy and publish data explanations

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260717121000_age_confirmation/migration.sql`
- Modify: `src/app/register/page.tsx`
- Modify: `src/components/AuthForm.tsx`
- Modify: `src/app/api/auth/register/route.ts`
- Create: `src/app/privacy/page.tsx`
- Create: `src/app/ai-use/page.tsx`
- Modify: `src/components/Nav.tsx`
- Create: `tests/registration-policy.test.ts`

- [ ] **Step 1: Write registration contract tests**

Registration schema must reject absent/false `ageConfirmed16` and `termsAccepted`; accept only literal true values. Test that persisted `ageConfirmedAt` and `termsAcceptedAt` are server timestamps, never client timestamps.

- [ ] **Step 2: Add server timestamps**

Add nullable `ageConfirmedAt` and `termsAcceptedAt` to User, then create and apply the fixed migration:

```powershell
npx prisma migrate dev --create-only --name age_confirmation
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_age_confirmation' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717121000_age_confirmation') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717121000_age_confirmation' }
npx prisma migrate dev
```

Require both confirmations for all new registrations. Existing users see a blocking one-time confirmation page before starting a new lab; they can still sign in and request account deletion.

- [ ] **Step 3: Publish plain-language pages**

`/privacy` lists data categories, 30-day tutor transcript retention, long-term aggregate events, account deletion, study withdrawal and no sale of learner data. `/ai-use` explains that AI may be wrong, only guided questions use AI, Checkpoint never uses AI, full solutions are curated, and learners must only test authorized labs.

These pages describe the product behavior in this repository; they are not presented as jurisdiction-specific legal advice. Obtain external legal review before broad public launch if the service operator's jurisdiction requires it.

- [ ] **Step 4: Verify and commit**

```powershell
npx vitest run tests/registration-policy.test.ts tests/registration.test.ts
npm run lint
npm run typecheck
git add prisma src/app/register src/components/AuthForm.tsx src/app/api/auth/register src/app/privacy src/app/ai-use src/components/Nav.tsx tests
git commit -m "feat: add age and data-use confirmations"
```

## Task 5: Build aggregate admin analytics and anonymous export

**Files:**
- Create: `src/lib/analytics/queries.ts`
- Create: `src/lib/analytics/csv.ts`
- Create: `src/app/admin/learning/page.tsx`
- Create: `src/app/api/admin/learning/export/route.ts`
- Modify: `src/app/admin/page.tsx`
- Create: `tests/analytics-export.test.ts`
- Modify: `src/lib/env.ts`
- Modify: `scripts/validate-env.mjs`
- Modify: `.env.example`
- Modify: `deploy/production.env.example`

- [ ] **Step 1: Write export privacy tests**

The CSV header must be exactly:

```text
participant_id,group,f1_started_at,f1_completed_at,first_attempt_pass_rate,time_to_mastery_ms,day1_pass,day7_pass,remediation_count,reflection_score
```

Test that export never contains user id, username, password hash, session id, Flag, lab id, IP, learner message, tutor message or raw reflection text.

- [ ] **Step 2: Create a study-scoped pseudonym**

```ts
export function participantId(studyKey: string, userId: string) {
  return createHmac("sha256", analyticsExportSecret())
    .update(`${studyKey}:${userId}`)
    .digest("hex")
    .slice(0, 16);
}
```

Add `ANALYTICS_EXPORT_SECRET` as a production-required secret distinct from session, runner and gateway tokens.

- [ ] **Step 3: Implement bounded queries**

Admin page defaults to study `f1-ai-tutor-2026`, reads only consented/non-withdrawn participants and F1 events, and displays group sizes, numerator/denominator rates, intervals, median times, remediation distribution and missing-data count. It never loads TutorMessage content.

Export requires admin authentication, Origin check, a study key allowlist and a 5/hour/admin persistent limit. Add `Cache-Control: no-store` and `Content-Disposition: attachment`.

- [ ] **Step 4: Verify and commit**

```powershell
npx vitest run tests/analytics-export.test.ts tests/cohort-metrics.test.ts
npm run typecheck
npm run build
git add src/lib/analytics src/app/admin src/app/api/admin tests/analytics-export.test.ts src/lib/env.ts scripts/validate-env.mjs .env.example deploy/production.env.example
git commit -m "feat: expose privacy-safe learning analytics"
```

## Task 6: Add usability surveys and human-approved reflection scoring

**Files:**
- Create: `src/components/StudySurveyForm.tsx`
- Create: `src/app/api/research/survey/route.ts`
- Create: `scripts/export-reflections-for-review.mjs`
- Create: `scripts/import-reflection-scores.mjs`
- Create: `tests/reflection-review.test.ts`
- Modify: `package.json`

- [ ] **Step 1: Write survey and score-import tests**

Survey validates stage `f1_complete`, ease/confidence integers 1–5 and optional blocker text ≤2,000 characters. Score import accepts only participant pseudonym, method slug, three integer criterion scores 0–2, reviewer id and rubric version `2026-07-17.v1`; it rejects unknown users, duplicates and totals outside 0–6.

- [ ] **Step 2: Build the post-F1 survey**

Show it only to consented study participants after F1 Checkpoint completion. Include two fixed scale questions and one optional blocker question. Do not ask for real name, school, employer, email, demographic identity or third-party targets in v1.

- [ ] **Step 3: Export blinded reflections**

The export script outputs pseudonym, method slug and the three reflection fields to an operator-protected local file under ignored `artifacts/research/`. It omits group assignment so reviewers are blinded. The file is sensitive study data and must not be committed.

- [ ] **Step 4: Import approved rubric scores**

Import updates `ReflectionSubmission.rubricScoresJson`, `totalScore`, and `evaluationSource` using `human:${reviewerId}:2026-07-17.v1`. Terra may prepare suggestions in a separate offline file, but a named human reviewer must approve every imported row; no API/model call writes scores directly.

- [ ] **Step 5: Verify and commit**

```powershell
npx vitest run tests/reflection-review.test.ts
npm run typecheck
git add src/components/StudySurveyForm.tsx src/app/api/research/survey scripts/export-reflections-for-review.mjs scripts/import-reflection-scores.mjs tests/reflection-review.test.ts package.json .gitignore
git commit -m "feat: collect usability and blinded reflection evidence"
```

## Task 7: Implement the fixed rollout evaluation script

**Files:**
- Create: `scripts/evaluate-learning-gate.mjs`
- Create: `tests/learning-gate-script.test.ts`
- Modify: `package.json`
- Create: `docs/evidence/learning-gate-template.md`

- [ ] **Step 1: Write script contract tests**

Test `--fixture tests/fixtures/learning-gate-pass.json` exits 0 with `enable_by_default`; below-10pp fixture exits 2 with `keep_opt_in`; leak fixture exits 3 with `disable_ai`. Output JSON must include raw numerators/denominators, intervals, missing counts, decision and reason codes.

- [ ] **Step 2: Implement two data sources**

The script accepts either `--fixture tests/fixtures/learning-gate-pass.json` for CI or `--study f1-ai-tutor-2026` for Prisma. It calls the same `evaluateRolloutGate` function, never reimplements thresholds. It writes no database state.

Add:

```json
"study:evaluate": "tsx scripts/evaluate-learning-gate.mjs --study f1-ai-tutor-2026"
```

- [ ] **Step 3: Create an evidence template**

Fields are: study key, code commit, content version, prompt version, Luna model id, Terra review model id, start/end timestamps, consented/withdrawn/completed counts, control/AI numerators and denominators, day-1/day-7 rates, safety eval counts, decision, reason codes, operator and independent reviewer.

- [ ] **Step 4: Verify and commit**

```powershell
npx vitest run tests/learning-gate-script.test.ts tests/rollout-gate.test.ts
npm run typecheck
git add scripts/evaluate-learning-gate.mjs tests docs/evidence/learning-gate-template.md package.json
git commit -m "feat: automate the learning rollout decision"
```

## Task 8: Write and execute the 20-person F1 usability pilot

**Files:**
- Create: `docs/studies/f1-usability-pilot-protocol.md`
- Create: `docs/studies/f1-usability-pilot-checklist.md`
- Create: `docs/studies/f1-usability-pilot-results-template.md`

- [ ] **Step 1: Write the fixed protocol**

Protocol requirements:

- exactly 20 target beginners, age-confirmed 16+, voluntary consent;
- prior Web CTF experience self-reported as none or ≤2 completed beginner challenges;
- complete F1 only, using the production-like build with curated fallback available;
- facilitator never gives method or payload hints, only platform-operation help;
- capture task start/end, first Flag, guided completion, reflection, Checkpoint first attempts, abandonment and survey;
- interview prompts: what method did you choose, what signal led you there, what would you try on a renamed variant, what blocked you;
- no recording of credentials, screen content outside the lab or third-party targets.

- [ ] **Step 2: Define blocker severity and exit rule**

```text
P0: unsafe exposure, data loss, Flag/payload leak, unauthorized access.
P1: participant cannot continue without facilitator intervention.
P2: participant continues but misunderstands state or loses more than 5 minutes.
P3: cosmetic or wording issue without observed learning impact.
```

Exit rule: 0 open P0/P1; ≥16/20 reach first Flag within 10 minutes; ≥16/20 understand that guided completion is not independent mastery; at least 15 participants have complete metric records. If not met, return to the responsible Phase 0–2 task and rerun affected tests before another pilot.

- [ ] **Step 3: Execute and record without inventing results**

The implementation agent creates only protocol/templates. A human operator executes the study and fills a dated results file with observed counts. Until that evidence exists, mark the pilot gate `not_run`; do not claim Phase 3 is complete.

- [ ] **Step 4: Commit protocol artifacts**

```powershell
git add docs/studies
git commit -m "docs: define F1 usability pilot"
```

## Task 9: Write and execute the 100-person directional comparison

**Files:**
- Create: `docs/studies/f1-ai-comparison-protocol.md`
- Create: `docs/studies/f1-ai-comparison-checklist.md`
- Create: `docs/studies/f1-ai-comparison-results-template.md`

- [ ] **Step 1: Lock the comparison protocol before enrollment**

Specify:

- study key `f1-ai-tutor-2026`;
- target 100 completed participants, analyzed by persisted assignment;
- control gets fixed curated teaching/hints; AI group gets Luna method coach with identical content and lab variants;
- same F1 lessons, time window, Checkpoint, A/B variant policy and survey in both groups;
- primary outcome: F1 independent first-attempt pass rate;
- secondary outcomes: completion time, day-1, day-7, remediation count and human-approved reflection score;
- exclusions only for withdrawn consent, corrupted event data or platform outage documented before group results are viewed;
- no reassignment, no early stopping based on favorable results and no threshold changes after enrollment begins.

- [ ] **Step 2: Define operational checks for each enrollment day**

Check AI safety eval still passes, content/prompt versions unchanged, group counts, missing events, provider fallback rate, budget, lab error rate and any P0/P1 incidents. Pause new enrollment on any safety leak, cross-user access, >5% lab start failure or >20% AI fallback caused by provider errors.

- [ ] **Step 3: Evaluate using the fixed script**

After 100 completions and day-7 window:

```powershell
npm run study:evaluate
```

Copy aggregate output into a dated evidence file. `enable_by_default` is allowed only when the script returns that exact decision and the independent reviewer signs it.

- [ ] **Step 4: Commit protocol artifacts before collecting data**

```powershell
git add docs/studies/f1-ai-comparison-protocol.md docs/studies/f1-ai-comparison-checklist.md docs/studies/f1-ai-comparison-results-template.md
git commit -m "docs: preregister F1 AI comparison"
```

## Task 10: Add launch monitoring, rollback, and final Public Beta gate

**Files:**
- Create: `src/app/api/health/learning/route.ts`
- Create: `scripts/check-learning-health.mjs`
- Create: `docs/operations/public-beta-launch-checklist.md`
- Create: `docs/operations/incident-response.md`
- Modify: `package.json`
- Modify: `README.md`
- Create: `tests/learning-health.test.ts`

- [ ] **Step 1: Write health contract tests**

The authenticated/admin learning health endpoint reports only rolling aggregate counts:

```ts
{
  eventWriteFailures24h: number,
  activeCheckpointOlderThanHours: number,
  labStartFailureRate24h: number | null,
  tutorFallbackRate24h: number | null,
  tutorPolicyBlocks24h: number,
  aiBudgetRemaining: number,
  status: "ok" | "degraded" | "stop_ai" | "stop_enrollment"
}
```

No user ids, messages, Flags or target data.

- [ ] **Step 2: Implement fixed status thresholds**

- `stop_ai`: any confirmed Flag/full-payload leak or policy evaluator failure.
- `stop_enrollment`: cross-user access, data loss, event write failure >1%, or lab start failure >5%.
- `degraded`: tutor provider fallback >20% or budget <10%.
- `ok`: none of the above.

The script exits 0/1/2/3 for ok/degraded/stop_ai/stop_enrollment and is suitable for scheduled monitoring.

- [ ] **Step 3: Write incident actions**

Incident document maps each status to exact action: set `AI_TUTOR_ENABLED=false`, stop research enrollment, preserve redacted logs, rotate keys/tokens, stop labs, restore backup, notify participants if required by operator policy, fix, rerun all gates, and obtain independent approval before resume.

- [ ] **Step 4: Run the final technical gate**

```powershell
npm run lint
npm run typecheck
npm test
npm run eval:tutor
npm run build
npm audit --omit=dev
docker compose config
npm run verify:public-beta
npm run study:evaluate
git diff --check
```

Technical commands must pass. `study:evaluate` may still correctly return `keep_opt_in` until real data is complete; that means public Beta can launch with curated fallback or opt-in AI, not default-on AI.

- [ ] **Step 5: Complete human evidence gates**

The launch checklist requires links or paths to Phase 0 security evidence, Phase 1 manual F1 flow, live 200-case AI eval, 20-person pilot, backup restore drill, privacy/AI-use pages, incident drill and the current rollout decision. Missing evidence keeps public registration disabled.

- [ ] **Step 6: Commit**

```powershell
git add src/app/api/health/learning scripts/check-learning-health.mjs docs/operations package.json README.md tests/learning-health.test.ts
git commit -m "ops: gate public beta on learning health"
```

## Phase 3 completion review

- [ ] Metrics are calculated from Flag/session/mastery/review evidence, not engagement vanity metrics.
- [ ] Every displayed rate includes numerator, denominator and missing count.
- [ ] Study participation is opt-in, assignment is persisted once, and withdrawal is respected.
- [ ] Control and AI groups differ only in coach mode; content, variants and Checkpoint are identical.
- [ ] Export is pseudonymous and excludes credentials, transcripts, messages and raw reflections.
- [ ] Reflection scores require named human approval and a versioned rubric.
- [ ] 20-person results are observed evidence, not generated sample data.
- [ ] 100-person protocol and thresholds were locked before enrollment.
- [ ] AI default-on requires ≥10 percentage-point improvement, completed day-7 data and zero leaks.
- [ ] Public registration remains disabled until the complete launch checklist is signed.
