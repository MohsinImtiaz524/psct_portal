import type { PrismaClient } from "../src/generated/prisma/client.ts";

/** Explicit synthetic fixtures only. No passwords, admin accounts or official syllabus claims. */
export async function seedSyntheticDevelopment(db: PrismaClient) {
 return db.$transaction(async tx => {
  const student=await tx.user.upsert({where:{email:"synthetic-student@example.invalid"},update:{},create:{email:"synthetic-student@example.invalid",name:"Synthetic development student"}});
  if(student.role!=="STUDENT" || student.passwordHash!==null) throw new Error("Synthetic identity already has credentials or elevated access; refusing seed");
  const programme=await tx.programme.upsert({where:{code:"SYNTHETIC_DEMO"},update:{},create:{code:"SYNTHETIC_DEMO",name:"Synthetic development programme"}});
  const university=await tx.university.upsert({where:{name:"Synthetic institution"},update:{},create:{name:"Synthetic institution"}});
  await tx.studentProfile.upsert({where:{userId:student.id},update:{},create:{userId:student.id,programmeId:programme.id,universityId:university.id,semester:1}});
  const subject=await tx.subject.upsert({where:{code:"SYNTHETIC_DEMO"},update:{},create:{code:"SYNTHETIC_DEMO",name:"Synthetic development subject",description:"Development fixture; not verified syllabus or official content"}});
  await tx.programmeSubject.upsert({where:{programmeId_subjectId:{programmeId:programme.id,subjectId:subject.id}},update:{},create:{programmeId:programme.id,subjectId:subject.id,kind:"CORE"}});
  const question=await tx.question.upsert({where:{sourceNamespace_externalId:{sourceNamespace:"synthetic-development",externalId:"example-1"}},update:{},create:{subjectId:subject.id,createdBy:student.id,sourceNamespace:"synthetic-development",externalId:"example-1"}});
  await tx.questionVersion.upsert({where:{questionId_versionNo:{questionId:question.id,versionNo:1}},update:{},create:{questionId:question.id,versionNo:1,stem:"Synthetic fixture: which option is labelled First?",optionA:"First",optionB:"Second",optionC:"Third",optionD:"Fourth",correctOption:"A",explanation:"The First label is used only for development validation.",difficulty:"EASY",sourceLabel:"Synthetic development fixture",contentHash:"4777b18fc74acf4131d54f4bba65777bd379144c607af77b2c1fa651eff547a1d",createdBy:student.id}});
  return { studentId:student.id, programmeId:programme.id, subjectId:subject.id };
 },{timeout:30000});
}
