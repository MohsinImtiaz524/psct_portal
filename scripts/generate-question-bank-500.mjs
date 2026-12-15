import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { questionContentSchema } from "../src/modules/questions/contracts.ts";
import { contentHash } from "../src/modules/questions/server/content.ts";
import { banks } from "./question-bank-500-data.mjs";

const catalogue = JSON.parse(readFileSync("prisma/catalogues/nsct-2027.json", "utf8"));
const folder = "output/question-bank-500";
mkdirSync(`${folder}/upload-by-subject`, { recursive: true });
const hash = value => createHash("sha256").update(value).digest("hex");
// A reproducible shuffled answer-key deck: exactly 125 correct answers in each position.
const answerPositions = Array.from({ length: 500 }, (_, index) => ({ position: index % 4, order: hash(`nsct-bank-500-answer-${index}`) })).sort((a, b) => a.order.localeCompare(b.order)).map(x => x.position);
const keys = ["A", "B", "C", "D"], questions = [], files = [], seenStems = new Set(), seenContents = new Set();
const counts = { A: 0, B: 0, C: 0, D: 0 };
for (const [subjectIndex, subject] of catalogue.subjects.entries()) {
  const authored = banks[subject.code];
  const expected = subjectIndex < 32 ? 13 : 12;
  if (!authored || authored.length !== expected) throw Error(`${subject.code}: expected ${expected}, got ${authored?.length}`);
  const rows = [];
  for (const [index, item] of authored.entries()) {
    if (item.length < 7 || item.length > 8) throw Error(`${subject.code} row ${index + 1}: malformed item (${item.length} fields)`);
    const [topicIndex, stem, correctText, wrong1, wrong2, wrong3, explanation, declaredDifficulty] = item;
    const topic = subject.topics[Number(topicIndex)]; if (!topic) throw Error(`${subject.code}: invalid topic ${topicIndex}`);
    const globalIndex = questions.length, correctIndex = answerPositions[globalIndex];
    const wrong = [wrong1, wrong2, wrong3].map((value, i) => ({ value, order: hash(`${subject.code}-${index}-${i}`) })).sort((a, b) => a.order.localeCompare(b.order)).map(x => x.value);
    const options = []; for (let i = 0; i < 4; i++) options.push(i === correctIndex ? correctText : wrong.shift());
    const content = questionContentSchema.parse({ stem, optionA: options[0], optionB: options[1], optionC: options[2], optionD: options[3], correctOption: keys[correctIndex], explanation, difficulty: declaredDifficulty || (/^(Why|How should|When should|When might)/.test(stem) ? "MEDIUM" : "EASY"), sourceLabel: "Original educational practice material aligned to NSCT 2027 course outlines; not official exam questions; faculty review required", codeLanguage: "", codeText: "", rationaleA: "", rationaleB: "", rationaleC: "", rationaleD: "", cognitiveLevel: "", graduateAttribute: "", competency: "" });
    if (content[`option${content.correctOption}`] !== correctText) throw Error("Answer-key placement error");
    const normalizedStem = stem.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
    const fingerprint = contentHash(content);
    if (seenStems.has(normalizedStem) || seenContents.has(fingerprint)) throw Error(`Duplicate question: ${stem}`);
    seenStems.add(normalizedStem); seenContents.add(fingerprint); counts[content.correctOption]++;
    const row = { sourceNamespace: "nsct27-original-v1", externalId: `nsct27-${subject.code.toLowerCase().replaceAll("_", "-")}-${String(index + 1).padStart(3, "0")}`, topicCode: topic.code, visibility: "PRACTICE", ...content };
    rows.push(row); questions.push({ subjectCode: subject.code, subjectName: subject.name, topicTitle: topic.name, ...row });
  }
  const filename = `${subject.code.toLowerCase().replaceAll("_", "-")}-${rows.length}.json`;
  const serialized = JSON.stringify({ schemaVersion: 1, dataset: "PRACTICE_QUESTIONS", rows }, null, 2) + "\n";
  if (Buffer.byteLength(serialized) > 1024 * 1024 || rows.length > 100) throw Error("Upload exceeds application limits");
  writeFileSync(`${folder}/upload-by-subject/${filename}`, serialized);
  files.push({ subjectCode: subject.code, targetSubject: subject.name, questionCount: rows.length, topicCount: new Set(rows.map(r => r.topicCode)).size, file: `upload-by-subject/${filename}` });
}
if (questions.length !== 500 || catalogue.subjects.length !== 39 || Object.values(counts).some(n => n !== 125)) throw Error("Unexpected total or answer-key balance");
writeFileSync(`${folder}/all-subjects-500.json`, JSON.stringify({ schemaVersion: 1, dataset: "NSCT_PRACTICE_COLLECTION", questionCount: 500, subjectCount: 39, note: "Master collection for review. Do not upload this mixed-subject file to the single-subject importer. Use upload-by-subject files and select the matching target subject. Original practice content, not official exam material; review before publication.", questions }, null, 2) + "\n");
writeFileSync(`${folder}/upload-manifest.json`, JSON.stringify({ questionCount: 500, subjectCount: 39, answerDistribution: counts, files }, null, 2) + "\n");
const readme = ["# 500-question NSCT practice collection", "", "500 distinct original MCQs across all 39 configured subjects. Each includes four different options, one correct letter, an explanation, difficulty estimate, stable source ID and an existing topic code. No questions were imported or published automatically.", "", "## Files", "", "- all-subjects-500.json: all 500 questions with subject/topic context, for review or future tooling. This is a collection format, not a direct import file.", "- upload-by-subject/: 39 ready-to-upload JSON files, 12 or 13 questions each.", "- upload-manifest.json: target-subject names, files and counts.", "", "## Upload", "", "1. Open Admin > Import & export.", "2. Select the exact target subject shown below.", "3. Upload its corresponding JSON file and review the preview.", "4. Confirm to create drafts. Review, approve and publish through Question bank.", "5. Repeat for the remaining subjects. Do not rename topic codes or combine different subjects into one upload.", "", "Repeat uploads use the same source namespace and external IDs: REJECT prevents duplicates and SKIP leaves existing questions intact. The Machine Learning file includes the existing MACHINE_LEARNING introductory topic code.", "", "## Content notes", "", "These are original educational practice items aligned to the configured course outlines, not copied or official examination questions. The bank is introductory/conceptual and does not claim to reproduce an official examination blueprint, difficulty distribution or validated psychometric properties. Difficulty is an author estimate. Faculty should verify content, keys and suitability before publication. Per-option rationales and official graduate-attribute/competency mappings are left blank rather than invented; each main explanation is populated.", "", "There are exactly 125 correct answers in each position A/B/C/D, arranged in a deterministic shuffled sequence. Structural validation checked counts, existing topic codes, answer-key placement, distinct options, unique stems and normalized content fingerprints, and per-file upload size limits. This is artifact validation, not application test execution or expert content certification.", "", "## Upload map", "", "| Target subject | Questions | File |", "|---|---:|---|"];
for (const file of files) readme.push(`| ${file.targetSubject} | ${file.questionCount} | [${file.file}](${file.file}) |`);
writeFileSync(`${folder}/README.md`, readme.join("\n") + "\n");
console.log(JSON.stringify({ questions: questions.length, subjects: files.length, topicAssignments: files.reduce((n, f) => n + f.topicCount, 0), answerDistribution: counts, output: folder }));
