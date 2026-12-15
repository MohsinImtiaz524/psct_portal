import "server-only";
import { hash, compare } from "bcryptjs";
import { passwordSchema } from "../contracts.ts";

export async function hashPassword(value: string) {
  return hash(passwordSchema.parse(value), 12);
}
// Same cost on unknown accounts; this hash is not attached to any user.
const dummyHash = "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6Ttx5z2FQ5oyMjkFHm9tFljw4S.jq";
export async function verifyPassword(value: string, storedHash?: string | null) {
  return compare(value, storedHash || dummyHash);
}
