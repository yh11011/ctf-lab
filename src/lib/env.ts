const INSECURE_VALUES = new Set([
  "change-this-before-public-use",
  "dev-runner-token",
  "replace-with-a-long-random-secret",
  "replace-with-a-long-random-secret-at-least-32-chars",
  "replace-with-a-long-random-runner-token",
  "dev-secret"
]);

export function publicBaseUrl() {
  return process.env.PUBLIC_BASE_URL ?? "http://localhost:3000";
}

export function runnerUrl() {
  return process.env.RUNNER_URL ?? "http://localhost:4100";
}

export function runnerToken() {
  return process.env.RUNNER_TOKEN ?? "dev-runner-token";
}

export function sessionSecret() {
  return process.env.SESSION_SECRET ?? "dev-secret";
}

export function productionReadinessIssues() {
  const issues: string[] = [];
  const isProduction = process.env.NODE_ENV === "production";

  if (!process.env.DATABASE_URL) issues.push("DATABASE_URL is not set.");
  if (!process.env.PUBLIC_BASE_URL) issues.push("PUBLIC_BASE_URL is not set.");
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    issues.push("SESSION_SECRET must be at least 32 characters.");
  }
  if (INSECURE_VALUES.has(sessionSecret())) issues.push("SESSION_SECRET is using an insecure default.");
  if (!process.env.RUNNER_TOKEN || process.env.RUNNER_TOKEN.length < 32) {
    issues.push("RUNNER_TOKEN must be at least 32 characters.");
  }
  if (INSECURE_VALUES.has(runnerToken())) issues.push("RUNNER_TOKEN is using an insecure default.");
  if (isProduction && process.env.COOKIE_SECURE !== "true") {
    issues.push("COOKIE_SECURE must be true in production.");
  }
  if (isProduction && !publicBaseUrl().startsWith("https://")) {
    issues.push("PUBLIC_BASE_URL must use https in production.");
  }

  return issues;
}

export function assertProductionReady() {
  if (process.env.NODE_ENV !== "production") return;
  const issues = productionReadinessIssues();
  if (issues.length) {
    throw new Error(`Production configuration is unsafe: ${issues.join(" ")}`);
  }
}
