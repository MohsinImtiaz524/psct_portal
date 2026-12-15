import "server-only";
import { getDb } from "@/lib/server/db";
import { readAuthConfig } from "./config";
import { createGmailMailer } from "./mail";
import { createAuthService } from "./service";
import { parseServerEnv } from "@/lib/server/env";

let service: ReturnType<typeof createAuthService> | undefined;
export function getAuthService() {
  if (!service) {
    const config = readAuthConfig();
    service = createAuthService({ db: getDb(), mail: createGmailMailer(config), secret: config.secret,
      appUrl: config.appUrl, registrationEnabled: config.registrationEnabled, schema: parseServerEnv(process.env).DATABASE_SCHEMA });
  }
  return service;
}
