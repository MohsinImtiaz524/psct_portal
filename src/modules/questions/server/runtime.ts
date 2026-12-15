import "server-only";
import { getDb } from "@/lib/server/db";
import { parseServerEnv } from "@/lib/server/env";
import { createQuestionService } from "./service";
export const questions = () => createQuestionService(getDb(), parseServerEnv(process.env).DATABASE_SCHEMA);
