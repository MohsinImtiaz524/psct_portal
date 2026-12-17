import "server-only";
import ExcelJS from "exceljs";
import { DomainError } from "@/lib/server/errors";
import { MAX_BYTES, MAX_ROWS, importRowSchema, type CanonicalRow } from "../contracts";
const invalid = (message: string) => new DomainError("INVALID_FILE", message, 422);
export const columns = Object.keys(importRowSchema.shape);
// Inspect the ZIP directory before decompression. Never trust only compressed file size.
function inspectXlsx(bytes: Buffer) {
  if (bytes.readUInt32LE(0) !== 0x04034b50) throw invalid("Choose an XLSX workbook.");
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (bytes.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0 || bytes.readUInt16LE(end + 4) !== 0 || bytes.readUInt16LE(end + 6) !== 0) throw invalid("Unsupported workbook archive.");
  const count = bytes.readUInt16LE(end + 10); let cursor = bytes.readUInt32LE(end + 16), total = 0;
  if (count > 100 || count === 0 || cursor >= end) throw invalid("Workbook contains too many archive entries.");
  for (let n = 0; n < count; n++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) throw invalid("Workbook archive is damaged.");
    const flags = bytes.readUInt16LE(cursor + 8), method = bytes.readUInt16LE(cursor + 10), compressed = bytes.readUInt32LE(cursor + 20), expanded = bytes.readUInt32LE(cursor + 24);
    const nameLength = bytes.readUInt16LE(cursor + 28), extra = bytes.readUInt16LE(cursor + 30), comment = bytes.readUInt16LE(cursor + 32);
    const name = bytes.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8"); total += expanded;
    if (flags & 1 || ![0, 8].includes(method) || expanded > 8 * MAX_BYTES || total > 12 * MAX_BYTES || expanded > Math.max(100000, compressed * 200) || /vbaProject|externalLinks|\.\.|^\//i.test(name)) throw invalid("Workbook is encrypted, unsafe or too large after decompression.");
    cursor += 46 + nameLength + extra + comment; if (cursor > end) throw invalid("Workbook archive is damaged.");
  }
}
function inspectJson(text: string) {
  let depth = 0, quoted = false, escape = false;
  for (const char of text) {
    if (quoted) { if (escape) escape = false; else if (char === "\\") escape = true; else if (char === '"') quoted = false; }
    else if (char === '"') quoted = true;
    else if (char === "{" || char === "[") { if (++depth > 6) throw invalid("JSON is nested too deeply."); }
    else if (char === "}" || char === "]") depth--;
  }
}
export async function parseFile(bytes: Buffer, format: "JSON" | "EXCEL", fileName: string): Promise<unknown[]> {
  if (bytes.length < 4 || bytes.length > MAX_BYTES) throw invalid(`Files must be between 4 bytes and ${MAX_BYTES / 1024 / 1024} MiB.`);
  let rows: unknown[];
  if (format === "JSON") {
    if (!fileName.toLowerCase().endsWith(".json")) throw invalid("Choose a .json file.");
    const text = bytes.toString("utf8").replace(/^\uFEFF/, ""); inspectJson(text);
    let value: unknown; try { value = JSON.parse(text); } catch { throw invalid("The JSON file is invalid."); }
    const object = value as { schemaVersion?: unknown; dataset?: unknown; rows?: unknown };
    if (!object || object.schemaVersion !== 1 || object.dataset !== "PRACTICE_QUESTIONS" || !Array.isArray(object.rows) || Object.keys(object).some(key => !["schemaVersion", "dataset", "rows"].includes(key))) throw invalid("Use the version 1 PRACTICE_QUESTIONS template.");
    rows = object.rows;
  } else {
    if (!fileName.toLowerCase().endsWith(".xlsx")) throw invalid("Choose a .xlsx file; macros and legacy Excel are unsupported.");
    inspectXlsx(bytes);
    const workbook = new ExcelJS.Workbook();
    try { await workbook.xlsx.load(bytes as unknown as Parameters<typeof workbook.xlsx.load>[0]); } catch { throw invalid("The workbook could not be read."); }
    if (workbook.worksheets.length !== 2 || !workbook.getWorksheet("Questions") || !workbook.getWorksheet("Schema")) throw invalid("Use the template sheets Questions and Schema.");
    const meta = workbook.getWorksheet("Schema")!;
    if (meta.getCell("A1").value !== "PRACTICE_QUESTIONS" || meta.getCell("B1").value !== 1) throw invalid("Unsupported workbook schema version.");
    const sheet = workbook.getWorksheet("Questions")!;
    if (sheet.rowCount > MAX_ROWS + 1 || sheet.columnCount > columns.length) throw invalid(`Use at most ${MAX_ROWS} rows and the template columns.`);
    const headers: string[] = [];
    sheet.getRow(1).eachCell({ includeEmpty: true }, cell => { if (typeof cell.value !== "string") throw invalid("Column headers must be text."); headers.push(cell.value); });
    if (new Set(headers).size !== headers.length || columns.some(c => !headers.includes(c)) || headers.some(c => !columns.includes(c))) throw invalid("Keep the template column headers unchanged.");
    rows = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const row: Record<string, unknown> = {}; let nonempty = false;
      headers.forEach((header, index) => { const value = sheet.getRow(i).getCell(index + 1).value; if (value !== null && typeof value !== "string" && typeof value !== "number") throw invalid(`Row ${i}: formulas, links, rich text and objects are unsupported.`); const text = value === null ? "" : String(value); if (text.length > 8000) throw invalid(`Row ${i}: a cell exceeds 8,000 characters.`); row[header] = text; if (text) nonempty = true; });
      if (nonempty) { if (!row.visibility) row.visibility = "PRACTICE"; rows.push(row); }
    }
  }
  if (!rows.length || rows.length > MAX_ROWS) throw invalid(`Include 1–${MAX_ROWS} rows per file.`);
  if (rows.some(row => Buffer.byteLength(JSON.stringify(row)) > 50000)) throw invalid("A row exceeds the 50 KiB limit.");
  return rows;
}
export async function serialize(rows: Record<string, unknown>[], format: "JSON" | "EXCEL", report = false) {
  if (format === "JSON") return { bytes: Buffer.from(JSON.stringify({ schemaVersion: 1, dataset: report ? "IMPORT_ERRORS" : "PRACTICE_QUESTIONS", rows }, null, 2)), mime: "application/json", extension: "json" };
  const book = new ExcelJS.Workbook();
  const schema = book.addWorksheet("Schema"); schema.addRow([report ? "IMPORT_ERRORS" : "PRACTICE_QUESTIONS", 1]); schema.addRow(["Import limit", MAX_ROWS]); schema.addRow(["Rules", "UTF-8 text. Required: namespace, external ID, topic code, question, four distinct options, key A-D, explanation, difficulty EASY/MEDIUM/HARD, source. New rows stay draft. REJECT blocks duplicates; SKIP ignores duplicates. Invalid rows block confirmation. Subject is selected in the portal. No formulas or macros."]);
  const sheet = book.addWorksheet(report ? "Errors" : "Questions");
  const keys = report ? ["rowNo", "state", "errors", "externalId", "stem"] : columns;
  sheet.columns = keys.map(key => ({ header: key, key, width: key === "stem" || key === "explanation" ? 50 : 24 }));
  rows.forEach(row => { const added = sheet.addRow(keys.map(key => Array.isArray(row[key]) ? (row[key] as unknown[]).join("; ") : String(row[key] ?? ""))); added.eachCell(cell => { cell.numFmt = "@"; }); });
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  return { bytes: Buffer.from(await book.xlsx.writeBuffer()), mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension: "xlsx" };
}
export function sample(): CanonicalRow {
  return importRowSchema.parse({ sourceNamespace: "prepared", externalId: "sample-001", topicCode: "REPLACE_TOPIC", stem: "Synthetic example: which value equals 1 + 1?", optionA: "1", optionB: "2", optionC: "3", optionD: "4", correctOption: "B", explanation: "One plus one equals two.", difficulty: "EASY", sourceLabel: "Synthetic template example; replace before importing" });
}
