import { expect, it } from "vitest";
import { createAcademicSchema, datedActionSchema, listSchema, subjectActionSchema } from "../../src/modules/taxonomy/contracts";
it("normalizes stable codes and bounds list inputs",()=>{
  expect(createAcademicSchema.parse({code:" cs ",name:"Computer Science"}).code).toBe("CS");
  expect(createAcademicSchema.safeParse({code:"bad code",name:"Example"}).success).toBe(false);
  expect(listSchema.safeParse({limit:101}).success).toBe(false);
  expect(listSchema.safeParse({page:0}).success).toBe(false);
});
it("requires conflict tokens and refuses undocumented mutations",()=>{
  expect(subjectActionSchema.safeParse({action:"enable"}).success).toBe(false);
  expect(subjectActionSchema.safeParse({action:"enable",expectedRevision:0,role:"ADMIN"}).success).toBe(false);
  expect(datedActionSchema.safeParse({action:"edit",name:"Example",expectedUpdatedAt:"invalid"}).success).toBe(false);
});
