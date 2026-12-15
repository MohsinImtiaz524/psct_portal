import "server-only";
import { getDb } from "@/lib/server/db";
import { parseServerEnv } from "@/lib/server/env";
import { createTransferService } from "./service";
export const transfers = () => createTransferService(getDb(), parseServerEnv(process.env).DATABASE_SCHEMA);
