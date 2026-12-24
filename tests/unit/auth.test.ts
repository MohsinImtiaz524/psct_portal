import { describe, expect, it } from "vitest";
import { changePasswordSchema, emailSchema, loginSchema, passwordSchema, signupSchema } from "../../src/modules/auth/contracts";
import { readAuthConfig } from "../../src/modules/auth/server/config";
import { clientAddress } from "../../src/modules/auth/server/rate-limit";
import { hashPassword, verifyPassword } from "../../src/modules/auth/server/password";

describe("auth contracts", () => {
  it("normalizes email and rejects role injection", () => {
    expect(emailSchema.parse(" Test@Example.com ")).toBe("test@example.com");
    const data={email:"test@example.invalid",password:"A long test password 123",confirmPassword:"A long test password 123"};
    expect(signupSchema.safeParse(data).success).toBe(true);
    expect(signupSchema.safeParse({...data,programmeId:"12345678-1234-4234-8234-123456789abc"}).success).toBe(false);
    expect(signupSchema.safeParse({...data,role:"ADMIN"}).success).toBe(false);
    expect(signupSchema.safeParse({...data,confirmPassword:"different"}).success).toBe(false);
  });
  it("rejects bcrypt truncation and invalid password change", () => {
    expect(passwordSchema.safeParse("a".repeat(73)).success).toBe(false);
    expect(passwordSchema.safeParse("😀".repeat(20)).success).toBe(false);
    expect(passwordSchema.safeParse(" ".repeat(14)).success).toBe(false);
    expect(loginSchema.safeParse({email:"test@example.invalid",password:"😀".repeat(20)}).success).toBe(false);
    expect(changePasswordSchema.safeParse({currentPassword:"old",password:"Valid new password 123",confirmPassword:"no"}).success).toBe(false);
  });
  it("hashes passwords at cost 12 and checks the exact password", async () => {
    const hash=await hashPassword("A unique test password 123");
    expect(hash.startsWith("$2b$12$")).toBe(true);
    expect(await verifyPassword("A unique test password 123",hash)).toBe(true);
    expect(await verifyPassword("A wrong test password 123",hash)).toBe(false);
  });
  it("redacts invalid configuration and rejects insecure remote SMTP", () => {
    expect(()=>readAuthConfig({AUTH_SECRET:"do-not-print-this-short-secret"})).toThrow(/^Invalid auth configuration: AUTH_SECRET$/);
    expect(()=>readAuthConfig({AUTH_SECRET:"a".repeat(48),SMTP_HOST:"smtp.gmail.com",SMTP_SECURE:"false"})).toThrow("SMTP_SECURE");
    expect(readAuthConfig({AUTH_SECRET:"a".repeat(48),PUBLIC_REGISTRATION_ENABLED:"false"}).registrationEnabled).toBe(false);
  });
  it("does not trust caller IP headers outside the configured Vercel platform", () => {
    if(process.env.VERCEL!=="1") expect(clientAddress(new Headers({"x-forwarded-for":"1.2.3.4"}))).toBe("untrusted-local-network");
  });
});
