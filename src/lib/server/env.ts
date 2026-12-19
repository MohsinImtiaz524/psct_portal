import { z } from "zod";
const databaseUrl = z.string().url().refine((value) => {
  const url = new URL(value);
  return ["postgres:", "postgresql:"].includes(url.protocol);
}, "Use a PostgreSQL connection URL");
const schema = z.object({
  DATABASE_URL: databaseUrl,
  DATABASE_SCHEMA: z.string().regex(/^[a-z_][a-z0-9_]{0,62}$/).default("public"),
  DIRECT_DATABASE_URL: databaseUrl.optional(),
  AUTH_SECRET: z.string().min(32).optional(),
  AI_ENCRYPTION_KEY: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Use a base64url-encoded 256-bit key").optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
});
export function parseServerEnv(input: Record<string, string | undefined>) {
  const result = schema.safeParse(Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value === "" ? undefined : value])));
  if (!result.success) {
    // Field names only: never echo connection URLs, secret values, or Zod inputs.
    throw new Error("Invalid server configuration: " + [...new Set(result.error.issues.map((issue) => issue.path.join(".")))].join(", "));
  }
  return result.data;
}
