import { expect, it } from "vitest";
import { redirect } from "next/navigation";
import { endpoint, jsonBody } from "../../src/lib/server/http";
import { DomainError } from "../../src/lib/server/errors";
it("preserves Next.js control flow instead of returning a misleading 503", async () => {
  await expect(endpoint(async () => redirect("/login"))).rejects.toThrow("NEXT_REDIRECT");
  const denied = await endpoint(async () => { throw new DomainError("FORBIDDEN", "Denied", 403); });
  expect(denied.status).toBe(403); expect(denied.headers.get("Cache-Control")).toBe("private, no-store");
});
it("allows a bounded MCQ body without loosening the default body limit", async () => {
  const request = () => new Request("http://localhost/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ stem: "x".repeat(17000) }) });
  await expect(jsonBody(request())).rejects.toMatchObject({ status: 413 });
  expect((await jsonBody(request(), 65536)).stem).toHaveLength(17000);
  await expect(jsonBody(request(), 100)).rejects.toMatchObject({ status: 413 });
});
