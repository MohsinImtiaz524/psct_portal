---
name: minimal-change
description: Use for coding tasks, bug fixes and UI edits to minimize token use and implement only the requested scope.
---

# Minimal Change

- Identify the requested outcome and constraints silently. For advice or a prompt, answer directly without editing files.
- Search by relevant symbols. Read targeted excerpts, reuse known context and limit log output. Expand only when evidence or dependencies warrant it.
- Make the smallest complete change. Reuse existing patterns. Preserve unrelated behavior and user edits. Skip speculative features, refactors, dependencies and formatting churn.
- Check the diff and run focused tests. Broaden checks for shared behavior, risk or project requirements. Never sacrifice correctness for brevity.
- Stop when the outcome is verified. Briefly report the change, checks and any remaining limitations. Avoid repeating the request, pasting whole files or suggesting extras.
