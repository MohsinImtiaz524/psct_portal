import "server-only";
import { getDb } from "@/lib/server/db";
import { parseServerEnv } from "@/lib/server/env";
import { createTaxonomyService } from "./service";
export const taxonomy = () => createTaxonomyService(getDb(), parseServerEnv(process.env).DATABASE_SCHEMA);
