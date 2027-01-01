import { expect, it } from "vitest";
import { accountNavigation } from "../../src/components/layouts/navigation";
it("exposes only ready routes and the role-specific home",()=>{
  expect(accountNavigation("STUDENT").map(item=>item.href)).toEqual(["/dashboard","/friends","/subjects","/history","/performance","/chat"]);
  expect(accountNavigation("ADMIN").map(item=>item.href)).toEqual(["/admin","/admin/programmes","/admin/universities","/admin/subjects","/admin/questions","/admin/ai-keys","/admin/imports","/admin/reports"]);
});
