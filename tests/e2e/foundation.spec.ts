import { expect, test } from "@playwright/test";
test("root renders with application metadata", async ({page}) => {
 const warnings: string[]=[];
 page.on("console", message=>{if(message.type()==="error" || message.type()==="warning") warnings.push(message.text());});
 await page.goto("/");
 await expect(page).toHaveTitle("NSCT Practice Portal");
 await expect(page.getByRole("main")).toBeVisible();
 await expect(page.getByRole("link",{name:"Create student account"})).toHaveAttribute("href","/signup");
 expect(warnings.filter(message=>message.includes("nativeButton") || message.includes("Base UI:"))).toEqual([]);
});
