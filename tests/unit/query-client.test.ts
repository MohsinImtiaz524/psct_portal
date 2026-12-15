import { expect, it } from "vitest";
import { createQueryClient } from "../../src/lib/query-client";
it("isolates query data between provider instances", () => {
 const first=createQueryClient(); const second=createQueryClient();
 first.setQueryData(["user","a"], { private: true });
 expect(second.getQueryData(["user","a"])).toBeUndefined();
 first.clear(); second.clear();
});
