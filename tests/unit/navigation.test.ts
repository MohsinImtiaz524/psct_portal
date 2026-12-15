import { expect, it } from "vitest";
import { accountNavigation } from "../../src/components/layouts/navigation";
it("exposes only ready routes and the role-specific home",()=>{
  expect(accountNavigation("STUDENT").map(item=>item.href)).toEqual(["/dashboard","/subjects","/history","/performance","/profile","/settings"]);
  expect(accountNavigation("ADMIN").map(item=>item.href)).toEqual(["/admin","/admin/programmes","/admin/subjects","/admin/questions","/admin/imports","/admin/reports","/profile","/settings"]);
});
