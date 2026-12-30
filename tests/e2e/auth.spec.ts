import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

test.skip(process.env.AUTH_E2E_TESTS !== "1", "Run the isolated auth launcher with a confirmed development database and local SMTP capture.");
test.setTimeout(120000);
const origin="http://127.0.0.1:3100";
const password=process.env.AUTH_TEST_PASSWORD || "";
async function linkFor(request: APIRequestContext, email: string, purpose: "verify-email"|"reset-password") {
  let result="";
  await expect.poll(async()=>{
    const response=await request.get(process.env.AUTH_CAPTURE_URL!,{headers:{"x-test-secret":process.env.AUTH_CAPTURE_SECRET!}});
    const mail=(await response.json() as {to:string;text:string}[]).filter(m=>m.to===email).reverse();
    result=mail.map(m=>m.text.match(new RegExp(origin+"/"+purpose+"#token=[A-Za-z0-9_-]+"))?.[0]).find(Boolean)||"";
    return Boolean(result);
  }).toBe(true);
  return result;
}
async function login(page:Page,email:string,secret=password) {
  await page.goto("/login");await page.getByLabel("Email address",{exact:false}).fill(email);
  await page.getByLabel(/^Password\b/).fill(secret);await page.getByRole("button",{name:"Sign in",exact:true}).click();
}
async function createVerified(request:APIRequestContext) {
  const email=randomUUID()+"@example.invalid";
  const response=await request.post("/api/v1/auth/signup",{headers:{Origin:origin},data:{name:"Synthetic Browser Student",email,password,confirmPassword:password}});
  expect(response.status()).toBe(200);
  const link=await linkFor(request,email,"verify-email");const token=new URLSearchParams(new URL(link).hash.slice(1)).get("token");
  expect((await request.post("/api/v1/auth/verify-email",{headers:{Origin:origin},data:{token}})).status()).toBe(200);
  return email;
}

test("edit profile opens the full dialog after a student postpones the reminder", async ({ page }) => {
  const email = randomUUID() + "@example.invalid";
  const signup = await page.request.post("/api/v1/auth/signup", {
    headers: { Origin: origin },
    data: { email, password, confirmPassword: password },
  });
  expect(signup.ok()).toBe(true);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30000 });

  const postpone = await page.request.post("/api/v1/me/profile-progress", { headers: { Origin: origin } });
  expect(postpone.ok()).toBe(true);
  expect((await postpone.json()).data.promptVisible).toBe(false);

  await page.goto("/profile");
  await page.getByRole("link", { name: "Edit profile" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  await expect(dialog).toBeVisible({ timeout: 30000 });
  await dialog.getByRole("textbox", { name: /Full name/ }).fill("Updated Browser Student");
  const university = dialog.getByRole("combobox", { name: "Search and choose a university" });
  await university.fill("Synthetic University");
  await dialog.getByRole("option", { name: "Synthetic University" }).click();
  await dialog.getByRole("combobox", { name: /Programme/ }).click();
  await page.getByRole("option", { name: "Synthetic test programme" }).click();
  await dialog.getByRole("spinbutton", { name: /Semester/ }).fill("2");
  await dialog.getByRole("button", { name: "Save profile" }).click();
  await expect(dialog.getByText("Profile updated.")).toBeVisible({ timeout: 30000 });

  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/profile$/, { timeout: 30000 });
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Updated Browser Student" })).toBeVisible();
});

test("student self-signup, SMTP link, explicit verification, login, own profile and logout",async({page})=>{
  const email=randomUUID()+"@example.invalid";
  await page.goto("/signup");await page.getByLabel("Full name",{exact:false}).fill("Synthetic Browser Student");
  await page.getByLabel("Email address",{exact:false}).fill(email);
  await expect(page.getByLabel("University",{exact:false})).toHaveCount(0);
  await expect(page.getByRole("combobox",{name:/Programme/})).toHaveCount(0);
  await page.getByLabel("New password",{exact:false}).fill(password);await page.getByLabel("Confirm password",{exact:false}).fill(password);
  await page.getByRole("button",{name:"Create student account"}).click();await expect(page.getByText(/Request received/)).toBeVisible({timeout:30000});
  const url=await linkFor(page.request,email,"verify-email");await page.goto(url);
  await page.getByRole("button",{name:"Verify email address",exact:true}).click();await expect(page.getByText("Email verified. You can now sign in.")).toBeVisible({timeout:30000});
  await expect(page).not.toHaveURL(/#token=/);
  await login(page,email);await expect(page).toHaveURL(/\/dashboard$/,{timeout:30000});
  await page.getByRole("link",{name:"Edit profile"}).click();
  const profileEditor = page.getByRole("dialog", { name: "Edit profile" });
  await profileEditor.getByLabel("Full name",{exact:false}).fill("Updated Browser Student");
  await profileEditor.getByRole("combobox", { name: "Search and choose a university" }).fill("Synthetic University");
  await profileEditor.getByRole("option", { name: "Synthetic University" }).click();
  await profileEditor.getByRole("combobox",{name:/Programme/}).click();await page.getByRole("option",{name:"Synthetic test programme"}).click();
  await profileEditor.getByRole("spinbutton", { name: /Semester/ }).fill("1");
  await profileEditor.getByRole("button",{name:"Save profile"}).click();await expect(profileEditor.getByText("Profile updated.",{exact:true})).toBeVisible({timeout:30000});
  await profileEditor.getByRole("button", { name: "Close" }).click();
  await expect(profileEditor).toHaveCount(0);
  const me=await page.request.get("/api/v1/me");const json=await me.json();expect(json.data.role).toBe("STUDENT");expect(json.data.name).toBe("Updated Browser Student");expect(JSON.stringify(json)).not.toMatch(/passwordHash|tokenHash|access_token/);
  // Navigate below the persistent account layout; its parent Suspense cannot cover these transitions.
  await page.getByRole("link",{name:"NSCT Prep Portal",exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard$/,{timeout:30000});
  await expect(page.getByRole("heading",{name:"Welcome, Updated Browser Student"})).toBeVisible({timeout:30000});
  await page.getByRole("link",{name:"Security",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Account security"})).toBeVisible({timeout:30000});
  await page.setViewportSize({width:1440,height:900});
  await expect(page.getByRole("navigation",{name:"Workspace navigation",exact:true}).getByRole("link",{name:"Security"})).toHaveAttribute("aria-current","page");
  await page.evaluate(()=>{(window as Window & {shellMarker?:Element|null}).shellMarker=document.querySelector('[data-slot="app-shell"]');});
  await page.getByRole("navigation",{name:"Workspace navigation",exact:true}).getByRole("link",{name:"Profile"}).click();
  await expect(page.getByRole("heading",{name:"Your profile"})).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>(window as Window & {shellMarker?:Element|null}).shellMarker===document.querySelector('[data-slot="app-shell"]'))).toBe(true);
  await page.screenshot({path:"test-results/student-shell-desktop.png",fullPage:true});
  await page.setViewportSize({width:360,height:900});
  await page.getByRole("button",{name:"Open navigation"}).click();
  const mobileMenu=page.getByRole("dialog",{name:"Student workspace"});await expect(mobileMenu).toBeVisible();
  await mobileMenu.getByRole("link",{name:"Security"}).click();
  await expect(mobileMenu).toBeHidden();
  await expect(page.getByRole("heading",{name:"Account security"})).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/student-shell-mobile.png",fullPage:true});
  await page.getByRole("button",{name:"Sign out",exact:true}).click();await expect(page).toHaveURL(/\/login$/,{timeout:30000});
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});

test("password recovery resets through SMTP link and revokes the existing session",async({page,browser})=>{
  const email=await createVerified(page.request);await login(page,email);await expect(page).toHaveURL(/\/dashboard$/,{timeout:30000});
  const recovery=await browser.newPage();
  try {
    await recovery.goto(origin+"/forgot-password");await recovery.getByLabel("Email address",{exact:false}).fill(email);await recovery.getByRole("button",{name:"Request a link"}).click();
    await expect(recovery.getByText(/Request received/)).toBeVisible({timeout:30000});await recovery.goto(await linkFor(recovery.request,email,"reset-password"));
    const next="A new synthetic browser password 456!";await recovery.getByLabel("New password",{exact:false}).fill(next);await recovery.getByLabel("Confirm password",{exact:false}).fill(next);
    await recovery.getByRole("button",{name:"Reset password",exact:true}).click();await expect(recovery.getByText("Password updated. Sign in with your new password.")).toBeVisible({timeout:30000});
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
    await login(recovery,email,next);await expect(recovery).toHaveURL(/\/dashboard$/,{timeout:30000});
  }finally{await recovery.close();}
});

test("student cannot administer accounts and disabled/reactivated accounts reject old sessions",async({page,browser})=>{
  const email=await createVerified(page.request);await login(page,email);await expect(page).toHaveURL(/\/dashboard$/,{timeout:30000});
  const me=(await (await page.request.get("/api/v1/me")).json()).data;
  const path="/api/v1/admin/students/"+me.id+"/status";
  expect((await page.request.patch(path,{headers:{Origin:origin},data:{status:"DISABLED",expectedAuthVersion:0}})).status()).toBe(403);
  await page.goto("/admin");await expect(page.getByRole("heading",{name:"Administrator access required"})).toBeVisible();
  const admin=await browser.newPage();
  try {
    await login(admin,"admin@example.invalid");await expect(admin).toHaveURL(/\/admin$/,{timeout:30000});
    expect((await admin.request.patch(origin+path,{headers:{Origin:origin},data:{status:"DISABLED",expectedAuthVersion:0}})).status()).toBe(200);
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
    expect((await admin.request.patch(origin+path,{headers:{Origin:origin},data:{status:"ACTIVE",expectedAuthVersion:1}})).status()).toBe(200);
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  }finally{await admin.close();}
});

test("private APIs reject guests, cross-origin writes, oversized input and role injection",async({page})=>{
  const me=await page.request.get("/api/v1/me");expect(me.status()).toBe(401);expect(me.headers()["cache-control"]).toContain("no-store");
  expect((await page.request.post("/api/v1/auth/signup",{headers:{Origin:"https://untrusted.example"},data:{}})).status()).toBe(403);
  expect((await page.request.post("/api/v1/auth/signup",{headers:{Origin:origin,"Content-Type":"application/json"},data:" ".repeat(17000)})).status()).toBe(413);
  expect((await page.request.post("/api/v1/auth/signup",{headers:{Origin:origin},data:{role:"ADMIN"}})).status()).toBe(422);
});

test("invalid reset links show visible recovery feedback",async({page})=>{
  await page.goto("/reset-password#token=invalid");await page.getByLabel("New password",{exact:false}).fill(password);await page.getByLabel("Confirm password",{exact:false}).fill(password);
  await page.getByRole("button",{name:"Reset password",exact:true}).click();await expect(page.locator('[data-slot="alert"][role="alert"]')).toContainText("invalid or expired");
  await expect(page.getByLabel("New password",{exact:false})).toHaveValue(password);
});

test("mobile auth fits and solid iOS-style dialog becomes a bottom sheet",async({page})=>{
  await page.setViewportSize({width:360,height:900});await page.goto("/login");
  await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/auth-login-mobile.png",fullPage:true});
  await page.goto("/design-system");await page.getByRole("button",{name:"Review preview action"}).click();
  const dialog=page.getByRole("dialog",{name:"Confirm preview action"});await expect(dialog).toBeVisible();
  const box=await dialog.boundingBox();expect(box!.x).toBe(0);expect(Math.abs(box!.y+box!.height-900)).toBeLessThan(2);
  expect(await page.locator('[data-slot="dialog-overlay"]').evaluate(e=>getComputedStyle(e).backdropFilter)).toBe("none");
  await dialog.getByRole("button",{name:"Cancel"}).click();
});

test("question bank drafts, publishes, versions and restores topic MCQs", async ({page, browser}) => {
  test.setTimeout(240000);
  page.setDefaultTimeout(30000);
  await login(page,"admin@example.invalid"); await expect(page).toHaveURL(/\/admin$/,{timeout:30000});
  async function post(path:string,data:unknown) { const response=await page.request.post(path,{headers:{origin},data});expect(response.ok()).toBe(true);return (await response.json()).data; }
  const subject=await post("/api/v1/admin/subjects",{code:"MCQ_BROWSER",name:"MCQ browser subject"});
  const topic=await post(`/api/v1/admin/subjects/${subject.id}/topics`,{code:"MCQ_TOPIC",name:"MCQ browser topic",expectedRevision:0});
  await page.goto(`/admin/subjects/${subject.id}`); await page.getByRole("row").filter({hasText:"MCQ browser topic"}).getByRole("link",{name:"MCQs",exact:true}).click();
  await page.getByRole("button",{name:"Create MCQ",exact:true}).click(); let dialog=page.getByRole("dialog",{name:"Create MCQ",exact:true});
  await dialog.getByLabel("Question",{exact:false}).fill("Synthetic browser MCQ: which option is second?");
  for (const [key,value] of [["A","First"],["B","Second"],["C","Third"],["D","Fourth"]]) await dialog.getByLabel(`Option ${key}`,{exact:false}).first().fill(value);
  await dialog.getByRole("combobox",{name:/Correct answer/}).click();await page.getByRole("option",{name:"B",exact:true}).click();
  await dialog.getByLabel("Explanation",{exact:false}).fill("The second option is Second.");await dialog.getByLabel("Source",{exact:false}).fill("Synthetic browser fixture");
  await dialog.getByLabel("Code",{exact:true}).fill("<script>window.mcqExecuted = true</script>");
  await dialog.getByRole("button",{name:"Save draft",exact:true}).click();await expect(page).toHaveURL(/\/admin\/questions\/[a-f0-9-]+$/,{timeout:60000});
  const id=page.url().split("/").at(-1)!;
  await expect(page.getByRole("heading",{name:"MCQ details"})).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>Boolean((window as Window & {mcqExecuted?:boolean}).mcqExecuted))).toBe(false);
  await page.getByRole("button",{name:"Approve version",exact:true}).click();dialog=page.getByRole("dialog",{name:"Approve this version?"});await dialog.getByRole("button",{name:"Approve",exact:true}).click();await expect(dialog).toBeHidden({timeout:60000});
  await page.getByRole("button",{name:"Publish version",exact:true}).click();dialog=page.getByRole("dialog",{name:"Publish this version?"});await dialog.getByRole("button",{name:"Publish",exact:true}).click();await expect(dialog).toBeHidden({timeout:60000});
  const original=(await (await page.request.get(`/api/v1/admin/questions/${id}`)).json()).data;expect(original.status).toBe("PUBLISHED");
  await page.getByRole("button",{name:"Edit MCQ",exact:true}).click();dialog=page.getByRole("dialog",{name:"Edit MCQ",exact:true});await dialog.getByLabel("Question",{exact:false}).fill("Synthetic updated MCQ");await dialog.getByRole("button",{name:"Save new version"}).click();await expect(dialog).toBeHidden({timeout:60000});
  await expect(page.getByText("Published version retained",{exact:true})).toBeVisible({timeout:30000});
  const updated=(await (await page.request.get(`/api/v1/admin/questions/${id}`)).json()).data;expect(updated.currentPublishedVersionId).toBe(original.latest.id);expect(updated.latest.versionNo).toBe(2);
  await page.getByRole("button",{name:"Archive MCQ",exact:true}).click();dialog=page.getByRole("dialog",{name:"Archive MCQ?"});await dialog.getByRole("button",{name:"Archive",exact:true}).click();await expect(dialog).toBeHidden({timeout:60000});
  await page.getByRole("button",{name:"Restore MCQ",exact:true}).click();dialog=page.getByRole("dialog",{name:"Restore MCQ to draft?"});await dialog.getByRole("button",{name:"Restore",exact:true}).click();await expect(dialog).toBeHidden({timeout:60000});
  const restored=(await (await page.request.get(`/api/v1/admin/questions/${id}`)).json()).data;expect(restored.status).toBe("DRAFT");expect(restored.latest.versionNo).toBe(3);expect(restored.currentPublishedVersionId).toBeNull();
  await page.getByRole("button",{name:"Show version history"}).click();await expect(page.getByRole("region",{name:"Version history"}).getByRole("heading",{name:"Version 1 · APPROVED",exact:true})).toBeVisible({timeout:30000});
  await page.setViewportSize({width:360,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:"test-results/question-bank-mobile.png",fullPage:true});
  const student=await browser.newPage();try { await login(student,"student@example.invalid");await expect(student).toHaveURL(/\/dashboard$/,{timeout:30000});expect((await student.request.get(`/api/v1/admin/questions/${id}`)).status()).toBe(403);expect((await student.request.get(`/api/v1/admin/questions/${id}/history`)).status()).toBe(403); } finally { await student.close(); }
  expect(topic.id).toBeTruthy();
});

test("academic admin creates programme, subject, topic and mapping with independent lifecycle",async({page})=>{
  test.setTimeout(180000);
  await login(page,"admin@example.invalid");await expect(page).toHaveURL(/\/admin$/,{timeout:30000});
  await page.getByRole("navigation",{name:"Workspace navigation",exact:true}).getByRole("link",{name:"Programmes"}).click();
  await page.getByRole("button",{name:"Create programme",exact:true}).click();
  let dialog=page.getByRole("dialog",{name:"Create programme",exact:true});
  await dialog.getByLabel("Code",{exact:false}).fill("BROWSER");await dialog.getByLabel("Name",{exact:false}).fill("Browser Programme");await dialog.getByRole("button",{name:"Create programme",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});
  await page.getByRole("navigation",{name:"Workspace navigation",exact:true}).getByRole("link",{name:"Subjects",exact:true}).click();
  await page.getByRole("button",{name:"Create subject",exact:true}).click();dialog=page.getByRole("dialog",{name:"Create subject",exact:true});
  await dialog.getByLabel("Code",{exact:false}).fill("BROWSER_SUB");await dialog.getByLabel("Name",{exact:false}).fill("Browser Subject");await dialog.getByRole("button",{name:"Create subject",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});
  await page.getByRole("link",{name:"Browser Subject",exact:true}).click();await expect(page.getByText("Practice disabled",{exact:true}).filter({visible:true})).toBeVisible({timeout:30000});
  await page.getByRole("button",{name:"Create topic",exact:true}).click();dialog=page.getByRole("dialog",{name:"Create topic",exact:true});
  await dialog.getByLabel("Code",{exact:false}).fill("TOP");await dialog.getByLabel("Name",{exact:false}).fill("Browser Topic");await dialog.getByRole("button",{name:"Create topic",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});
  await page.getByRole("button",{name:"Assign programme",exact:true}).click();dialog=page.getByRole("dialog",{name:"Assign programme",exact:true});
  await dialog.getByRole("combobox",{name:/Programme/}).click();await page.getByRole("option",{name:"Browser Programme (BROWSER)"}).click();
  await dialog.getByRole("button",{name:"Save mapping"}).click();await expect(dialog).toBeHidden({timeout:30000});await expect(page.getByText("Browser Programme (BROWSER)",{exact:true})).toBeVisible({timeout:30000});
  await page.getByRole("button",{name:"Enable practice"}).click();dialog=page.getByRole("dialog",{name:"Enable practice?"});await dialog.getByRole("button",{name:"Enable",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});await expect(page.getByText("Practice enabled",{exact:true}).filter({visible:true})).toBeVisible({timeout:30000});
  await page.getByRole("link",{name:"Back to subjects"}).click();const row=page.getByRole("row").filter({hasText:"BROWSER_SUB"});await row.getByRole("button",{name:"Archive",exact:true}).click();dialog=page.getByRole("dialog",{name:"Archive Browser Subject?"});await dialog.getByRole("button",{name:"Archive",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});await expect(row).toContainText("ARCHIVED",{timeout:30000});
  await row.getByRole("button",{name:"Restore",exact:true}).click();dialog=page.getByRole("dialog",{name:"Restore Browser Subject?"});await dialog.getByRole("button",{name:"Restore",exact:true}).click();await expect(dialog).toBeHidden({timeout:30000});await expect(row).toContainText("Practice disabled",{timeout:30000});
  await page.getByRole("link",{name:"Browser Subject",exact:true}).click();await expect(page.getByRole("row").filter({hasText:"Browser Topic"})).toBeVisible({timeout:30000});await expect(page.getByText("Browser Programme (BROWSER)",{exact:true})).toBeVisible({timeout:30000});
  await page.screenshot({path:"test-results/academic-subject-desktop.png",fullPage:true});
});
