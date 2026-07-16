import { afterEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("production readiness env checks", () => {
  afterEach(() => {
    vi.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  it("rejects placeholder secrets", async () => {
    process.env.NODE_ENV = "production";
    process.env.DATABASE_URL = "file:/data/whitehat.db";
    process.env.PUBLIC_BASE_URL = "https://ctf.example.com";
    process.env.COOKIE_SECURE = "true";
    process.env.SESSION_SECRET = "replace-with-a-long-random-secret-at-least-32-chars";
    process.env.RUNNER_TOKEN = "replace-with-a-long-random-runner-token";

    const { productionReadinessIssues } = await import("@/lib/env");
    expect(productionReadinessIssues()).toContain("SESSION_SECRET is using an insecure default.");
    expect(productionReadinessIssues()).toContain("RUNNER_TOKEN is using an insecure default.");
  });

  it("accepts production-safe settings", async () => {
    process.env.NODE_ENV = "production";
    process.env.DATABASE_URL = "file:/data/whitehat.db";
    process.env.PUBLIC_BASE_URL = "https://ctf.example.com";
    process.env.COOKIE_SECURE = "true";
    process.env.SESSION_SECRET = "a".repeat(64);
    process.env.RUNNER_TOKEN = "b".repeat(64);

    const { productionReadinessIssues } = await import("@/lib/env");
    expect(productionReadinessIssues()).toEqual([]);
  });
});
