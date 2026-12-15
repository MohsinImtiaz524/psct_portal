import { describe, expect, it } from "vitest";
import { parseServerEnv } from "../../src/lib/server/env";
describe("server configuration", () => {
 it("accepts PostgreSQL and optional unconfigured services", () => {
  expect(parseServerEnv({ DATABASE_URL: "postgresql://user:pass@localhost/db", AUTH_SECRET: "" }).AUTH_SECRET).toBeUndefined();
 });
 it("rejects a non-PostgreSQL database without leaking its value", () => {
  expect(() => parseServerEnv({DATABASE_URL:"https://private:secret@example.com"})).toThrow(/^Invalid server configuration: DATABASE_URL$/);
 });
 it("rejects missing configuration and short authentication secrets", () => {
  expect(() => parseServerEnv({})).toThrow("DATABASE_URL");
  expect(() => parseServerEnv({DATABASE_URL:"postgresql://localhost/db",AUTH_SECRET:"short"})).toThrow("AUTH_SECRET");
 });
});
