import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import { sessionSecret } from "@/lib/env";

export function makeSessionId() {
  return randomBytes(32).toString("base64url");
}

export function makeFlag() {
  return `WHITEHAT{${randomBytes(12).toString("hex")}}`;
}

export function hashFlag(flag: string) {
  return createHash("sha256").update(`${sessionSecret()}:${flag.trim()}`).digest("hex");
}

export function verifyFlag(submitted: string, expectedHash: string) {
  const actual = Buffer.from(hashFlag(submitted), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function hashPassword(password: string) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
}

export async function verifyPassword(hash: string, password: string) {
  return argon2.verify(hash, password);
}
