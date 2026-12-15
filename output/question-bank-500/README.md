# 500-question NSCT practice collection

500 distinct original MCQs across all 39 configured subjects. Each includes four different options, one correct letter, an explanation, difficulty estimate, stable source ID and an existing topic code. No questions were imported or published automatically.

## Files

- all-subjects-500.json: all 500 questions with subject/topic context, for review or future tooling. This is a collection format, not a direct import file.
- upload-by-subject/: 39 ready-to-upload JSON files, 12 or 13 questions each.
- upload-manifest.json: target-subject names, files and counts.

## Upload

1. Open Admin > Import & export.
2. Select the exact target subject shown below.
3. Upload its corresponding JSON file and review the preview.
4. Confirm to create drafts. Review, approve and publish through Question bank.
5. Repeat for the remaining subjects. Do not rename topic codes or combine different subjects into one upload.

Repeat uploads use the same source namespace and external IDs: REJECT prevents duplicates and SKIP leaves existing questions intact. The Machine Learning file includes the existing MACHINE_LEARNING introductory topic code.

## Content notes

These are original educational practice items aligned to the configured course outlines, not copied or official examination questions. The bank is introductory/conceptual and does not claim to reproduce an official examination blueprint, difficulty distribution or validated psychometric properties. Difficulty is an author estimate. Faculty should verify content, keys and suitability before publication. Per-option rationales and official graduate-attribute/competency mappings are left blank rather than invented; each main explanation is populated.

There are exactly 125 correct answers in each position A/B/C/D, arranged in a deterministic shuffled sequence. Structural validation checked counts, existing topic codes, answer-key placement, distinct options, unique stems and normalized content fingerprints, and per-file upload size limits. This is artifact validation, not application test execution or expert content certification.

## Upload map

| Target subject | Questions | File |
|---|---:|---|
| Programming Fundamentals | 13 | [upload-by-subject/programming-fundamentals-13.json](upload-by-subject/programming-fundamentals-13.json) |
| Object Oriented Programming | 13 | [upload-by-subject/object-oriented-programming-13.json](upload-by-subject/object-oriented-programming-13.json) |
| Database Systems | 13 | [upload-by-subject/database-systems-13.json](upload-by-subject/database-systems-13.json) |
| Data Structures | 13 | [upload-by-subject/data-structures-13.json](upload-by-subject/data-structures-13.json) |
| Information Security | 13 | [upload-by-subject/information-security-13.json](upload-by-subject/information-security-13.json) |
| Artificial Intelligence | 13 | [upload-by-subject/artificial-intelligence-13.json](upload-by-subject/artificial-intelligence-13.json) |
| Computer Networks | 13 | [upload-by-subject/computer-networks-13.json](upload-by-subject/computer-networks-13.json) |
| Software Engineering | 13 | [upload-by-subject/software-engineering-13.json](upload-by-subject/software-engineering-13.json) |
| Operating Systems | 13 | [upload-by-subject/operating-systems-13.json](upload-by-subject/operating-systems-13.json) |
| Analysis of Algorithms | 13 | [upload-by-subject/analysis-of-algorithms-13.json](upload-by-subject/analysis-of-algorithms-13.json) |
| Machine Learning | 13 | [upload-by-subject/machine-learning-13.json](upload-by-subject/machine-learning-13.json) |
| Artificial Neural Networks & Deep Learning | 13 | [upload-by-subject/neural-networks-deep-learning-13.json](upload-by-subject/neural-networks-deep-learning-13.json) |
| Natural Language Processing | 13 | [upload-by-subject/natural-language-processing-13.json](upload-by-subject/natural-language-processing-13.json) |
| Data Mining | 13 | [upload-by-subject/data-mining-13.json](upload-by-subject/data-mining-13.json) |
| Data Visualization | 13 | [upload-by-subject/data-visualization-13.json](upload-by-subject/data-visualization-13.json) |
| Big Data Analytics | 13 | [upload-by-subject/big-data-analytics-13.json](upload-by-subject/big-data-analytics-13.json) |
| Network Security | 13 | [upload-by-subject/network-security-13.json](upload-by-subject/network-security-13.json) |
| Secure Software Design and Development | 13 | [upload-by-subject/secure-software-design-dev-13.json](upload-by-subject/secure-software-design-dev-13.json) |
| Digital Forensics | 13 | [upload-by-subject/digital-forensics-13.json](upload-by-subject/digital-forensics-13.json) |
| Theory of Automata & Formal Languages | 13 | [upload-by-subject/automata-formal-languages-13.json](upload-by-subject/automata-formal-languages-13.json) |
| Computer Architecture | 13 | [upload-by-subject/computer-architecture-13.json](upload-by-subject/computer-architecture-13.json) |
| Parallel & Distributed Computing | 13 | [upload-by-subject/parallel-distributed-computing-13.json](upload-by-subject/parallel-distributed-computing-13.json) |
| Software Construction & Development | 13 | [upload-by-subject/software-construction-dev-13.json](upload-by-subject/software-construction-dev-13.json) |
| Software Quality Engineering | 13 | [upload-by-subject/software-quality-engineering-13.json](upload-by-subject/software-quality-engineering-13.json) |
| Software Requirement Engineering | 13 | [upload-by-subject/software-requirement-engineering-13.json](upload-by-subject/software-requirement-engineering-13.json) |
| Evolutionary Biology | 13 | [upload-by-subject/evolutionary-biology-13.json](upload-by-subject/evolutionary-biology-13.json) |
| Intro to Bioinformatics & Computational Biology | 13 | [upload-by-subject/bioinformatics-comp-biology-13.json](upload-by-subject/bioinformatics-comp-biology-13.json) |
| Fundamentals of Genetics | 13 | [upload-by-subject/fundamentals-of-genetics-13.json](upload-by-subject/fundamentals-of-genetics-13.json) |
| System Analysis | 13 | [upload-by-subject/system-analysis-13.json](upload-by-subject/system-analysis-13.json) |
| Enterprise Resource Planning Systems | 13 | [upload-by-subject/erp-systems-13.json](upload-by-subject/erp-systems-13.json) |
| Management of Information Systems | 13 | [upload-by-subject/management-information-systems-13.json](upload-by-subject/management-information-systems-13.json) |
| Mobile Multimedia | 13 | [upload-by-subject/mobile-multimedia-13.json](upload-by-subject/mobile-multimedia-13.json) |
| Game Design and Development | 12 | [upload-by-subject/game-design-development-12.json](upload-by-subject/game-design-development-12.json) |
| Video Production Techniques | 12 | [upload-by-subject/video-production-techniques-12.json](upload-by-subject/video-production-techniques-12.json) |
| Web Technologies | 12 | [upload-by-subject/web-technologies-12.json](upload-by-subject/web-technologies-12.json) |
| DB Administration & Management | 12 | [upload-by-subject/db-administration-management-12.json](upload-by-subject/db-administration-management-12.json) |
| System & Network Administration | 12 | [upload-by-subject/system-network-administration-12.json](upload-by-subject/system-network-administration-12.json) |
| Digital Logic Design | 12 | [upload-by-subject/digital-logic-design-12.json](upload-by-subject/digital-logic-design-12.json) |
| Signals & Systems | 12 | [upload-by-subject/signals-systems-12.json](upload-by-subject/signals-systems-12.json) |
