# Multi-Agent Collaboration & Handoff Runbook

This runbook defines the collaborative workflows, branching hygiene, and handoff protocols when Antigravity, Codex, or human developers work within the Family Movie Night repository (`c:\Antigravity\familymovienight`).

---

## 1. Pre-Flight Inspection & Ownership Rules

Before modifying files in this repository:
1. **Check Status**: Run `git status` and `git log -n 5 --oneline`. Identify the current branch, uncommitted diffs, and recent commits.
2. **Resolve Active Ownership**:
   - If uncommitted changes exist in files you need to edit, determine if another agent or the user is actively working on them.
   - Do NOT overwrite, discard (`git checkout -- .`, `git reset --hard`), or stash unrelated work unless explicitly authorized by the user.
3. **Scoped Commits**:
   - Commit only the files relevant to the active task.
   - Use Conventional Commits (`feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`, `chore(...)`).

---

## 2. Git Worktrees for Parallel Edits

When multiple agents must edit the repository concurrently:
- **Worktree Isolation**: Create an isolated worktree instead of sharing a dirty working directory:
  ```powershell
  git worktree add ..\familymovienight-feature-name -b feature/feature-name
  ```
- **Shared Resource Caution**:
  - Separate worktrees isolate source code on disk, but they **DO NOT** isolate:
    1. The live Firestore database (`movienight` in project `family-movie-night-a0ee5`).
    2. Cloudflare Pages or Firebase Hosting deployments.
    3. Local dev server ports (e.g. `localhost:5173`).
  - Coordinate database schema modifications and deployments across all agents.

---

## 3. Evidence-Calibrated Verification Standards

Report verification outcomes accurately based on actual evidence:
- **Planned Checks**: Checks that are intended or designed, but not yet executed.
- **Passing Automated Checks**: Explicitly executed automated commands with exact exit codes and outputs (e.g., `npx tsc --noEmit` exited code 0; `npm run build` completed bundle generation).
- **Untested / Manual Verification Needed**: UI flows, mobile touch gestures, PWA offline behavior, or hardware-specific rendering that cannot be verified solely via headless CLI.

---

## 4. Standard Handoff Template

When handing off work to another agent or recording session completion, copy and fill out this template:

```markdown
### Multi-Agent Handoff Report

- **Date & Timestamp**: YYYY-MM-DD HH:MM UTC
- **Agent / Contributor**: [Antigravity / Codex / User]
- **Active Branch**: `main` (or feature branch)
- **Latest Commit**: `<commit-hash>` [Commit title]
- **Working Tree State**: [Clean / Uncommitted changes in specific files]

#### 1. Completed Work
- [Concise bulleted list of completed functional or architectural changes]

#### 2. Modified Files
- `path/to/file1.ts` — [Summary of edits]
- `path/to/file2.tsx` — [Summary of edits]

#### 3. Verification Results
- **Automated Checks**:
  - `npx tsc --noEmit`: [PASSED / FAILED / NOT RUN] (Exit code: 0)
  - `npm run build`: [PASSED / FAILED / NOT RUN] (Output: dist generated in X.XXs)
- **Manual / Visual Checks**:
  - [E.g., Browser preview inspected at localhost:5173 / Mobile safe area verified]
- **Known Limitations & Untested Areas**:
  - [E.g., Production Cloudflare Zero Trust Access requires end-to-end device login; Live Firestore mutations were not executed]

#### 4. Remaining Work / Next Steps
- [Next immediate task or backlog item]

#### 5. Rollback Considerations
- **Build Invariant**: Switching branches (`git switch <branch>`) does NOT rebuild `dist/`.
- If rolling back deployed hosting, the target commit must be checked out, `npm run build` must be rerun to regenerate `dist/`, and then deployment commands must be executed.
```

---

## 5. Practicality & Momentum

- Historical handoff notes or unrelated dormant branches do NOT block authorized, scoped work.
- If a previous handoff is outdated, inspect the current source of truth in the checkout, verify with the user if ambiguity exists, and proceed.

## 2026-11-17 -- Handoff kit (Claude Opus 5.5)
- Added `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `scripts/test-logic.mjs` (6 tests: average rating with half stars and cleared zeros, history order, watched list, poster URLs) and the `test:logic` npm script.
- `CLAUDE.md` was an untracked file from another agent; committed now with mis-encoded characters and dead `c:/Antigravity` links repaired, the worktree advice overridden by the workspace no-branch rule, and a section 10 added.
- Verified (offline, against a tree that included another agent's uncommitted auth/rules edits): `npx tsc --noEmit`, `npm run typecheck:edge`, `npm run build`, `test:auth` 23 passed, `test:runtime` passed, `test:pwa` passed, `test:logic` 6 passed.
- Not verified: `test:rules:isolated`, `test:browser:isolated` (need emulators); anything live. Nothing deployed.
- Left uncommitted (not mine): `AGENTS.md`, `edge/auth.ts`, `edge/crypto.ts`, `firestore.rules`, `index.html`, `public/robots.txt`, `public/_headers`, `scripts/test-auth.mjs`, `scripts/test-rules.mjs`, `.migration-doc-backup/`, and the other agent's own edits to this file (this entry was committed on top of the last committed version of HANDOFF.md only).