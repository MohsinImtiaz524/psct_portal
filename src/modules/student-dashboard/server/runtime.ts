import "server-only";
import { getDb } from "@/lib/server/db";
import { createStudentDashboard } from "./service";
export const studentDashboard = () => createStudentDashboard(getDb());
