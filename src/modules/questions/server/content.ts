import { createHash } from "node:crypto";
import type { QuestionContent } from "../contracts";
// Identity ignores answer/review metadata, so changing the key cannot bypass duplicate detection.
export function contentHash(content: QuestionContent) {
  const normalize = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  return createHash("sha256").update(JSON.stringify([normalize(content.stem), ...[content.optionA, content.optionB, content.optionC, content.optionD].map(normalize).sort(), content.codeLanguage.toLowerCase(), content.codeText.replace(/\r\n/g, "\n").trim()])).digest("hex");
}
