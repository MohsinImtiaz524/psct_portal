import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outputFolder = "output/question-bank-39000";
const targetPerSubject = 1000;
const difficultyTarget = { EASY: 150, MEDIUM: 500, HARD: 350 };
const catalogue = JSON.parse(readFileSync("prisma/catalogues/nsct-2027.json", "utf8"));

const subjects = catalogue.subjects.map((subject) => {
  const file = `by-subject/${subject.code}.json`;
  const path = join(outputFolder, file);
  let rows = [];
  if (existsSync(path)) {
    const bank = JSON.parse(readFileSync(path, "utf8"));
    if (bank.schemaVersion !== 1 || bank.dataset !== "PRACTICE_QUESTIONS" || !Array.isArray(bank.rows)) {
      throw new Error(`${subject.code}: invalid PRACTICE_QUESTIONS file.`);
    }
    rows = bank.rows;
  }

  const difficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const row of rows) {
    if (!(row.difficulty in difficulty)) throw new Error(`${subject.code}: invalid difficulty ${row.difficulty}.`);
    difficulty[row.difficulty]++;
  }
  const newlyAuthored = rows.filter((row) => row.sourceNamespace === "nsct27-practice-v1").length;
  return {
    code: subject.code,
    name: subject.name,
    file,
    target: targetPerSubject,
    rowsPresent: rows.length,
    newlyAuthored,
    remaining: Math.max(0, targetPerSubject - rows.length),
    difficulty,
    status: rows.length === targetPerSubject && Object.keys(difficultyTarget).every((key) => difficulty[key] === difficultyTarget[key])
      ? "COMPLETE"
      : rows.length === 0 ? "NOT_STARTED" : "IN_PROGRESS",
  };
});

const manifest = {
  schemaVersion: 1,
  totalTarget: catalogue.subjects.length * targetPerSubject,
  rowsPresent: subjects.reduce((sum, subject) => sum + subject.rowsPresent, 0),
  newlyAuthored: subjects.reduce((sum, subject) => sum + subject.newlyAuthored, 0),
  remaining: subjects.reduce((sum, subject) => sum + subject.remaining, 0),
  difficultyTargetPerSubject: difficultyTarget,
  subjects,
};

writeFileSync(join(outputFolder, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ subjects: subjects.length, rowsPresent: manifest.rowsPresent, newlyAuthored: manifest.newlyAuthored, remaining: manifest.remaining, target: manifest.totalTarget }));
