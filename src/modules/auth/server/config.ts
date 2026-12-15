import "server-only";
import { z } from "zod";

const schema = z.object({
  AUTH_SECRET: z.string().min(32),
  APP_URL: z.url().default("http://localhost:3000"),
  SMTP_USER: z.email().optional(), SMTP_PASSWORD: z.string().min(1).optional(),
  SMTP_HOST: z.string().min(1).default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: z.enum(["true", "false"]).default("true"),
  PUBLIC_REGISTRATION_ENABLED: z.enum(["true", "false"]).default("false"),
});
export function readAuthConfig(input: Record<string, string | undefined> = process.env) {
  const values = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value === "" ? undefined : value]));
  const parsed = schema.safeParse(values);
  if (!parsed.success) throw new Error("Invalid auth configuration: " + [...new Set(parsed.error.issues.map((v) => v.path[0]))].join(", "));
  const origin = new URL(parsed.data.APP_URL);
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/" ||
    (input.VERCEL === "1" && origin.protocol !== "https:")) throw new Error("Invalid auth configuration: APP_URL");
  const localTest = input.ALLOW_INSECURE_LOCAL_SMTP === "true" && input.VERCEL !== "1" && ["localhost", "127.0.0.1"].includes(parsed.data.SMTP_HOST);
  if (parsed.data.SMTP_SECURE !== "true" && !localTest) throw new Error("Invalid auth configuration: SMTP_SECURE");
  return { secret: parsed.data.AUTH_SECRET, appUrl: origin.origin, smtpUser: parsed.data.SMTP_USER,
    smtpPassword: parsed.data.SMTP_PASSWORD, smtpHost: parsed.data.SMTP_HOST, smtpPort: parsed.data.SMTP_PORT,
    smtpSecure: parsed.data.SMTP_SECURE === "true", registrationEnabled: parsed.data.PUBLIC_REGISTRATION_ENABLED === "true" };
}
