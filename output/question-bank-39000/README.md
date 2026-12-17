# NSCT subject-wise practice questions

## Target

- One JSON file per subject, using the existing `PRACTICE_QUESTIONS` import format.
- 1,000 MCQs per each of the 39 catalogue subjects (39,000 total).
- Per subject: 150 EASY, 500 MEDIUM, and 350 HARD.
- Each question has four distinct options, one best answer, an explanation, a valid topic code, and a stable external ID.
- The Annex's approximate cognitive mix (understand 25%, apply 30%, analyze 25%, evaluate 20%) is tracked separately from difficulty. Questions should use scenarios, code/algorithm tracing, debugging, calculations, data interpretation, and design evaluation where appropriate. Part B prompt-writing is outside this MCQ collection.

## Current authoring status

This folder has one JSON file for each of the 39 subjects and is still in progress. The files include the earlier 500-question starter set (12-13 per subject) plus 20 newly authored Programming Fundamentals questions. The Programming Fundamentals file has 33 questions: 14 EASY, 12 MEDIUM, and 7 HARD. The other files contain only their starter questions. No subject has reached 1,000, and the folder is not a complete 39,000-question bank. `manifest.json` records each subject's current row and difficulty counts. If starter questions were uploaded previously, use the importer's SKIP duplicate policy.

## Upload

Use the admin Import & export page, select the matching subject, upload its JSON file, preview, and import as drafts. The importer accepts up to 1,000 questions and 3 MiB per file. Review, approve, and publish questions in the question bank before students use them.
