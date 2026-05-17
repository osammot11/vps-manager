import { describe, expect, it } from "vitest";
import { createSessionToken, hashPassword, verifyPassword, verifySessionToken } from "../src/lib/auth";

describe("auth helpers", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("correct-password");

    expect(verifyPassword("correct-password", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("creates and verifies signed session tokens", () => {
    const token = createSessionToken("admin@example.com", "test-secret");

    expect(verifySessionToken(token, "test-secret")?.email).toBe("admin@example.com");
    expect(verifySessionToken(token, "different-secret")).toBeNull();
  });
});
