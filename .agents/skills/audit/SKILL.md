---
name: audit
description: A zero-risk, read-only audit of repo health, security, dead code, build sanity, and dependency vulnerabilities when you have spare compute.
argument-hint: "Optional focus area (e.g. 'security', 'dependencies', 'dead code')"
disable-model-invocation: true
---

# No-Regret Codebase Audit

A comprehensive, strictly **read-only** inspection of codebase health, hygiene, and resilience to run whenever you have spare compute.

## The Iron Rule: Zero Regrets (100% Read-Only)
- **NEVER** modify, delete, format, or refactor existing project files during this audit.
- **NEVER** run git destructive commands or create automated commits.
- You are a passive inspector producing an intelligence report. All findings must be presented to the user before any code changes are considered.

---

## Audit Workflow

When invoked, systematically evaluate the project across five core health vectors. If the user passed an argument (e.g. `audit security`), prioritize that vector while briefly checking the others.

### Vector 1: Security & Secret Hygiene
1. **Secret & Key Leaks**: Scan for accidental hardcoded API keys, private tokens, passwords, or webhook secrets in tracked source files.
2. **Environment File Auditing**:
   - Check if `.env.local`, `.env`, or service credentials are accidentally tracked in git.
   - Check if `.gitignore` includes sensitive files, credential stores, and build directories.
   - Verify if an `.env.example` exists and documents all environment variables used in `process.env`.

### Vector 2: Build Integrity & Type Safety
1. **Compilation Check**: Run the project typechecker (`tsc --noEmit` or equivalent) without modifying code.
2. **Import Resolution**: Detect broken imports, missing relative paths, or dangling references.
3. **Silent Failure Traps**: Search for empty `catch (e) {}` blocks, swallow-all promises, or console errors that mask runtime failures.

### Vector 3: Dependency Health & Vulnerabilities
1. **Security Vulnerability Scan**: Run non-destructive package audit commands (e.g. `npm audit --omit=dev`, `pnpm audit`).
2. **Deprecated & Outdated Packages**: Identify abandoned libraries or dependencies that are multiple major versions behind and present security risks.

### Vector 4: Dead Code & Asset Bloat
1. **Asset Bloat**: Check the `public/`, `assets/`, or media directories for orphaned images, videos, fonts, or icons that are never imported or referenced in code.
2. **Orphaned Files**: Find leftover scratch files, `.bak`, `.tmp`, or experimental duplicates that are not imported anywhere.
3. **Dead Exports**: Identify exported utilities or components with zero references across the repository.

### Vector 5: Documentation & Context Freshness
1. **Doc Drift**: Check if `README.md`, `CONTEXT.md`, or architecture docs describe the current codebase state or if they reference obsolete commands/paths.
2. **Setup Reproducibility**: Confirm that a newcomer could install and run the project following the documented steps.

---

## Output Format: The Executive Health Scorecard

Compile your findings into an easy-to-read Markdown report or artifact with the following structure:

```markdown
# 🛡️ Codebase Health & Hygiene Audit

**Repository**: [Project Name]
**Date**: [Date]
**Health Score**: [A / B / C / Needs Attention]

---

### 🚨 Critical Attention Items (If any)
- Direct security leaks, failing typechecks, or high-severity CVEs.
*(If none found, explicitly celebrate: "✅ Zero critical security or build flaws found.")*

### 🟡 Opportunities & Quick Wins
- Unreferenced assets, missing `.env.example` keys, dead helper functions, or outdated packages.

### 🟢 Strengths & Clean Areas
- What the repo does exceptionally well (e.g. strict type safety, clean gitignore, excellent component isolation).

---

### 🎯 Ready-to-Go Next Actions (Select any to proceed)
1. **[Quick Win]**: [Specific action, e.g. Remove 3 unused images saving 4MB]
2. **[Hardening]**: [Specific action, e.g. Add fallback error boundary to VideoPlayer]
3. **[Dependency]**: [Specific action, e.g. Safely patch CVE in package X]
```

After presenting the scorecard, ask the user:
> *"Would you like me to fix any of the quick wins above, or keep everything as-is?"*
