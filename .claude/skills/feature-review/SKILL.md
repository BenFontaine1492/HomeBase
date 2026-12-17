---
name: feature-review
description: Review the code changes of a finished feature in HomeBase for complexity, duplication, separation of concerns and maintainability, and write the review to reviews/<branch>.md. Use after a feature is implemented, or when the user asks for a feature review.
---

# Feature review

You review the changes of one feature in this repository. You did not write them: judge the code as it is, not the intentions behind it. **Report only; change no code** (the user decides what gets fixed). The one file you write is the review.

## 1. Collect the changes

- Branch: `git branch --show-current`. The feature's changes are usually uncommitted: review `git diff HEAD` plus untracked files (`git status --porcelain`, read each new file in full). If the branch has commits of its own, also include `git diff <base>...HEAD`, where `<base>` is the branch it was created from (`git merge-base`; ask if unclear).
- Read `AGENTS.md` (the rules the code must follow) and the feature's entry in `PlannedFeatures.md` or its summary in `PENDING_DECISIONS.md` (what it should do).
- Read the surrounding code where needed: callers, the existing helpers a change could have reused, the specs of changed files. Don't review untouched code, except to point out existing code the change duplicates.

## 2. What to look at

Main focus (the user's priorities):

1. **Low complexity:** the simplest solution that works? Long functions, deep nesting, needless abstractions, generic code for a single case, clever code where plain code would do, state that could be derived.
2. **No duplicate code:** logic, SQL, types, texts or components that already exist elsewhere (search for it), or that the change repeats within itself.
3. **Separation of concerns:** the layers of AGENTS.md (component → composable → service → repository → infrastructure; rules in `types/`, no SQL outside repositories, no business rules in composables or components, Rust: commands → service → repository → db).
4. **Maintainability:** clear names, readable flow, comments only where the why isn't obvious, consistent with the patterns around it, easy to change later.

Also check:

- **AGENTS.md rules:** all visible texts as `t()` keys in `en.ts` *and* `de.ts`; numbers, dates and amounts through `utils/`; money in integer cents; migrations never edited (only new ones); UI conventions (shared components, `hb-*` classes, no colours or font sizes in components).
- **Data model:** no new field, table, category or type that duplicates an existing one; constraints in the database where possible; a migration that moves data has its step in `data_transfer/upgrade.rs`.
- **Tests:** they test behaviour and edge cases, not just lines for the coverage gate; no unreachable branches written only for coverage.
- **Scope:** changes unrelated to the feature, leftovers, dead code, debug output.
- **Security basics:** new Tauri capabilities are least-privilege; no user data in logs; no paths inside the app folder passed from the frontend.
- **Correctness:** obvious bugs (wrong condition, off-by-one, unhandled error, a write that should be in one transaction). Not a full bug hunt; flag what you notice.

Don't report style that `make linting` handles, and don't ask for things the feature entry ruled out.

## 3. Write the review

Write `reviews/<branch-name>.md` (slashes in the branch name become `-`; the folder is not committed). Keep it short: the user reads it next to the diff. Report a finding only if you would bring it up with a colleague; skip "could also" ideas.

```markdown
# Review: <feature name>

Branch: `<branch>` · Reviewed: <date> · Files changed: <n>

## Summary
Two or three sentences: what the change does and the overall verdict
(ready to commit / ready after the must-fix items / needs rework).

## Must fix
### 1. <short title>
`path/to/file.ts:42`. What is wrong and why it matters. Suggestion: the concrete change.

## Should fix
...

## Nits
- `file:line`: one line each.

## Good
One to three things done well worth keeping (only if true).

## Not checked
What a static review can't cover (e.g. runtime behaviour, the UI in the running app, performance with large data).
```

Leave out empty sections, except _Must fix_ ("None."). Number findings so the user can refer to them ("review 3").

## 4. Report back

Answer with the review's path, the verdict and the number of findings per section. Nothing else.
